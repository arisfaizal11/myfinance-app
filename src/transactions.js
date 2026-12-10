import { loadTransactions, storeTransactions } from './storage.js'

export function validateTransaction(transaction, allowedCategories) {
  const errors = {}
  const { type, category } = transaction

  if (!transaction.name.trim()) errors.transactionName = 'Isi nama transaksi.'
  if (type !== 'income' && type !== 'expense') errors.type = 'Pilih jenis transaksi.'
  if (typeof category !== 'string' || !category.trim()
    || (allowedCategories && !allowedCategories.includes(category))) {
    errors.category = 'Pilih kategori sesuai jenis transaksi.'
  }
  if (!Number.isSafeInteger(transaction.amount) || transaction.amount <= 0) {
    errors.amount = 'Masukkan nominal dalam rupiah utuh yang lebih besar dari nol.'
  }

  const date = new Date(transaction.date)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(transaction.date)
    || transaction.date.startsWith('0000-')
    || !Number.isFinite(date.getTime())
    || date.toISOString().slice(0, 10) !== transaction.date) {
    errors.date = 'Isi tanggal transaksi yang valid.'
  }

  return errors
}

function isStoredTransaction(transaction) {
  return transaction !== null
    && typeof transaction === 'object'
    && Number.isSafeInteger(transaction.id)
    && transaction.id > 0
    && typeof transaction.name === 'string'
    && typeof transaction.date === 'string'
    && Object.keys(validateTransaction(transaction)).length === 0
}

let transactions = loadTransactions(isStoredTransaction)
let nextId = transactions.reduce((highest, { id }) => Math.max(highest, id), 0) + 1

export function getTransactions() {
  return transactions.map((transaction) => ({ ...transaction }))
}

function commitTransactions(updatedTransactions) {
  if (!storeTransactions(updatedTransactions)) return false
  transactions = updatedTransactions
  return true
}

export function saveTransaction(transaction, id = null) {
  if (Object.keys(validateTransaction(transaction)).length) return false

  const updatedTransactions = [...transactions]
  const entry = { ...transaction, name: transaction.name.trim(), id: id ?? nextId }
  if (id === null) {
    if (!Number.isSafeInteger(entry.id)) return false
    updatedTransactions.push(entry)
    if (!commitTransactions(updatedTransactions)) return false
    nextId += 1
    return true
  }

  const index = updatedTransactions.findIndex((item) => item.id === id)
  if (index < 0) return false
  updatedTransactions[index] = entry
  return commitTransactions(updatedTransactions)
}

export function deleteTransaction(id) {
  const updatedTransactions = transactions.filter((transaction) => transaction.id !== id)
  if (updatedTransactions.length === transactions.length) return false
  return commitTransactions(updatedTransactions)
}

