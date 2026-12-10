import './register-pwa.js'
import './style.css'
import { createCharts } from './charts.js'
import { getCategoriesByType, loadCategories } from './categories.js'
import { hasStorageLoadFailed } from './storage.js'
import { deleteTransaction, getTransactions, saveTransaction, validateTransaction } from './transactions.js'

const byId = (id) => document.getElementById(id)
const month = byId('month')
const year = byId('year')
const search = byId('search')
const categoryFilter = byId('category-filter')
const categoryStatus = byId('category-status')
const storageStatus = byId('storage-status')
const list = byId('transaction-list')
const dialog = byId('transaction-dialog')
const form = byId('transaction-form')
const fields = form.elements
const validationMessage = byId('transaction-validation')
const fieldNames = ['transactionName', 'type', 'category', 'amount', 'date']
const touchedFields = new Set()
let editingId = null
const money = new Intl.NumberFormat('id-ID', {
  style: 'currency', currency: 'IDR', maximumFractionDigits: 0,
})
const dateFormat = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeZone: 'UTC' })
const monthFormat = new Intl.DateTimeFormat('id-ID', { month: 'long', timeZone: 'UTC' })
const shortMonth = new Intl.DateTimeFormat('id-ID', { month: 'short', year: '2-digit', timeZone: 'UTC' })
const editIcon = byId('edit-icon')
const deleteIcon = byId('delete-icon')
const today = new Date()
const currentPeriod = today.getFullYear() + '-' + String(today.getMonth() + 1).padStart(2, '0')
const initialTransactions = getTransactions()
const defaultPeriod = initialTransactions.reduce(
  (latest, { date }) => (date.slice(0, 7) > latest ? date.slice(0, 7) : latest),
  '',
) || currentPeriod
const storageError = 'Perubahan tidak dapat disimpan di browser. Muat ulang halaman dan periksa penyimpanan browser sebelum mencoba lagi.'
const updateCharts = createCharts(byId('cash-flow'), byId('expense-chart'), byId('no-expenses'), money.format)

let periodTransactions = []
let categoriesByType = getCategoriesByType(initialTransactions)

for (let index = 0; index < 12; index += 1) {
  const label = monthFormat.format(Date.UTC(2026, index, 1))
  month.add(new Option(label, String(index + 1).padStart(2, '0')))
}

populateYears(initialTransactions, defaultPeriod.slice(0, 4))
month.value = defaultPeriod.slice(5)

function populateYears(transactions, selectedYear) {
  const availableYears = new Set([currentPeriod.slice(0, 4), selectedYear])
  for (const { date } of transactions) availableYears.add(date.slice(0, 4))

  year.replaceChildren()
  for (const value of [...availableYears].sort().reverse()) {
    year.add(new Option(value, value))
  }
  year.value = selectedYear
}

function refreshCategories(transactions) {
  categoriesByType = getCategoriesByType(transactions)
  const selected = categoryFilter.value
  const categories = [...new Set(Object.values(categoriesByType).flat())]
    .sort((first, second) => first.localeCompare(second, 'id-ID'))

  categoryFilter.replaceChildren(new Option('Semua kategori', ''))
  for (const category of categories) categoryFilter.add(new Option(category, category))
  if (categories.includes(selected)) categoryFilter.value = selected
}

function renderTable() {
  const query = search.value.trim().toLocaleLowerCase('id-ID')
  const visibleTransactions = periodTransactions.filter(({ name, category }) => {
    const matchesName = name.toLocaleLowerCase('id-ID').includes(query)
    return matchesName && (!categoryFilter.value || category === categoryFilter.value)
  })

  list.replaceChildren()
  if (visibleTransactions.length === 0) {
    const row = list.insertRow()
    row.setAttribute('role', 'row')
    const cell = row.insertCell()
    cell.setAttribute('role', 'cell')
    cell.colSpan = 5
    cell.className = 'empty'
    cell.textContent = 'Tidak ada transaksi yang ditemukan.'
    return
  }

  for (const transaction of visibleTransactions) {
    const row = list.insertRow()
    row.insertCell().textContent = dateFormat.format(new Date(transaction.date))
    row.insertCell().textContent = transaction.name

    const category = document.createElement('span')
    category.className = 'category'
    category.textContent = transaction.category
    row.insertCell().append(category)

    const amount = row.insertCell()
    amount.className = 'amount ' + transaction.type
    amount.textContent = (transaction.type === 'income' ? '+' : '−') + money.format(transaction.amount)

    const actions = row.insertCell()
    actions.className = 'actions'
    const edit = document.createElement('button')
    edit.type = 'button'
    edit.title = 'Edit transaksi'
    edit.append(editIcon.content.cloneNode(true))
    edit.setAttribute('aria-label', 'Edit ' + transaction.name)
    edit.addEventListener('click', () => openDialog(transaction))

    const remove = document.createElement('button')
    remove.type = 'button'
    remove.className = 'delete-action'
    remove.title = 'Hapus transaksi'
    remove.setAttribute('aria-label', 'Hapus ' + transaction.name)
    remove.append(deleteIcon.content.cloneNode(true))
    remove.addEventListener('click', () => {
      if (!window.confirm('Hapus transaksi “' + transaction.name + '”?')) return
      if (!deleteTransaction(transaction.id)) {
        window.alert(storageError)
        return
      }
      renderDashboard()
    })
    actions.append(edit, remove)
    row.setAttribute('role', 'row')
    for (const cell of row.cells) cell.setAttribute('role', 'cell')
  }
}

function renderDashboard() {
  const transactions = getTransactions()
  populateYears(transactions, year.value)
  refreshCategories(transactions)
  const monthlyTotals = Array.from({ length: 6 }, (_, index) => {
    const date = new Date(0)
    date.setUTCFullYear(Number(year.value), Number(month.value) - 6 + index, 1)
    const period = date.toISOString().slice(0, 7)
    const entries = transactions.filter(({ date }) => date.startsWith(period + '-'))
    const totals = { income: 0n, expense: 0n }

    for (const transaction of entries) totals[transaction.type] += BigInt(transaction.amount)
    return { label: shortMonth.format(date), entries, ...totals }
  })

  const { entries, income, expense } = monthlyTotals.at(-1)
  periodTransactions = entries.sort((first, second) => second.date.localeCompare(first.date))

  byId('balance').textContent = money.format(income - expense)
  byId('income').textContent = money.format(income)
  byId('expense').textContent = money.format(expense)
  updateCharts(monthlyTotals, periodTransactions, expense)
  renderTable()
}

function populateFormCategories(selectedCategory = '') {
  fields.category.replaceChildren(new Option('Pilih kategori', ''))
  for (const category of categoriesByType[fields.type.value] ?? []) {
    fields.category.add(new Option(category, category))
  }
  if (selectedCategory) fields.category.value = selectedCategory
}

function readForm() {
  return {
    name: fields.transactionName.value.trim(),
    type: fields.type.value,
    category: fields.category.value,
    amount: fields.amount.valueAsNumber,
    date: fields.date.value,
  }
}

function showValidation(errors) {
  const messages = []
  for (const name of fieldNames) {
    const hasError = touchedFields.has(name) && Boolean(errors[name])
    if (hasError) {
      fields[name].setAttribute('aria-invalid', 'true')
      fields[name].setAttribute('aria-describedby', validationMessage.id)
      messages.push(errors[name])
    } else {
      fields[name].removeAttribute('aria-invalid')
      fields[name].removeAttribute('aria-describedby')
    }
  }
  validationMessage.textContent = messages.join(' ')
}

function openDialog(transaction) {
  form.reset()
  editingId = transaction?.id ?? null
  touchedFields.clear()
  showValidation({})
  byId('dialog-title').textContent = transaction ? 'Edit transaksi' : 'Tambah transaksi'
  fields.transactionName.value = transaction?.name ?? ''
  fields.type.value = transaction?.type ?? 'expense'
  populateFormCategories(transaction?.category)
  fields.amount.value = transaction?.amount ?? ''
  fields.date.value = transaction?.date ?? (year.value + '-' + month.value + '-01')
  dialog.showModal()
}

month.addEventListener('change', renderDashboard)
year.addEventListener('change', renderDashboard)
search.addEventListener('input', renderTable)
categoryFilter.addEventListener('change', renderTable)
form.addEventListener('input', (event) => {
  const { name } = event.target
  if (!fieldNames.includes(name)) return
  if (name === 'type') {
    populateFormCategories()
    touchedFields.delete('category')
  }
  touchedFields.add(name)
  showValidation(validateTransaction(readForm(), categoriesByType[fields.type.value]))
})

form.addEventListener('submit', (event) => {
  event.preventDefault()
  const transaction = readForm()
  const errors = validateTransaction(transaction, categoriesByType[transaction.type])
  const firstInvalid = fieldNames.find((name) => errors[name])

  if (firstInvalid) {
    for (const name of fieldNames) touchedFields.add(name)
    showValidation(errors)
    fields[firstInvalid].focus()
    return
  }

  if (!saveTransaction(transaction, editingId)) {
    validationMessage.textContent = storageError
    return
  }
  dialog.close()
  renderDashboard()
})
byId('add').addEventListener('click', () => openDialog())
byId('close-dialog').addEventListener('click', () => dialog.close())
byId('cancel-transaction').addEventListener('click', () => dialog.close())

async function initializeCategories() {
  const loaded = await loadCategories()
  if (!loaded) {
    categoryStatus.textContent = 'Daftar kategori gagal dimuat. Kategori dari transaksi tersimpan tetap tersedia. Muat ulang halaman untuk mencoba lagi.'
    categoryStatus.hidden = false
  }

  refreshCategories(getTransactions())
  if (dialog.open) {
    populateFormCategories(fields.category.value)
    showValidation(validateTransaction(readForm(), categoriesByType[fields.type.value]))
  }
  renderTable()
}

storageStatus.hidden = !hasStorageLoadFailed()
renderDashboard()
initializeCategories()
