import './register-pwa.js'
import './style.css'
import { renderFinancialInsights, createCategoryIcon, showToast } from './dashboard-ui.js'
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
const deleteDialog = byId('delete-dialog')
let editingId = null
let pendingDelete = null
let balanceHidden = false
let currentBalance = 0n
let totalTransactions = 0
const money = new Intl.NumberFormat('id-ID', {
  style: 'currency', currency: 'IDR', maximumFractionDigits: 0,
})
const dateFormat = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeZone: 'UTC' })
const monthFormat = new Intl.DateTimeFormat('id-ID', { month: 'long', timeZone: 'UTC' })
const shortMonth = new Intl.DateTimeFormat('id-ID', { month: 'short', year: '2-digit', timeZone: 'UTC' })
const editIcon = byId('edit-icon')
const deleteIcon = byId('delete-icon')
function localDate(date = new Date()) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((value, index) => String(value).padStart(index === 0 ? 4 : 2, '0')).join('-')
}

const currentPeriod = localDate().slice(0, 7)
const initialTransactions = getTransactions()
const formatDigits = new Intl.NumberFormat('id-ID')
const storageError = 'Perubahan tidak dapat disimpan di browser. Muat ulang halaman dan periksa penyimpanan browser sebelum mencoba lagi.'
const updateCharts = createCharts(byId('cash-flow'), byId('expense-chart'), byId('no-expenses'), money.format)

let periodTransactions = []
let categoriesByType = getCategoriesByType(initialTransactions)

for (let index = 0; index < 12; index += 1) {
  const label = monthFormat.format(Date.UTC(new Date().getFullYear(), index, 1))
  month.add(new Option(label, String(index + 1).padStart(2, '0')))
}

populateYears(initialTransactions, currentPeriod.slice(0, 4))
month.value = currentPeriod.slice(5)

function populateYears(transactions, selectedYear) {
  const currentYear = new Date().getFullYear()
  const availableYears = new Set([String(currentYear), selectedYear])
  for (let value = 2026; value <= currentYear + 5; value += 1) availableYears.add(String(value))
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
  const noHistory = totalTransactions === 0 && !hasStorageLoadFailed() && !query && !categoryFilter.value
  byId('empty-history').hidden = !noHistory
  byId('history-table').hidden = noHistory
  if (noHistory) return
  if (visibleTransactions.length === 0) {
    const row = list.insertRow()
    row.setAttribute('role', 'row')
    const cell = row.insertCell()
    cell.setAttribute('role', 'cell')
    cell.colSpan = 5
    cell.className = 'empty'
    cell.textContent = query || categoryFilter.value
      ? 'Tidak ada transaksi yang sesuai dengan pencarian atau filter.'
      : 'Belum ada transaksi pada periode ini.'
    return
  }

  for (const transaction of visibleTransactions) {
    const row = list.insertRow()
    row.insertCell().textContent = dateFormat.format(new Date(transaction.date))
    const nameCell = row.insertCell()
    const identity = document.createElement('span')
    identity.className = 'transaction-identity'
    const name = document.createElement('span')
    name.textContent = transaction.name
    identity.append(createCategoryIcon(transaction.category), name)
    nameCell.append(identity)
    row.dataset.transactionId = transaction.id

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
      pendingDelete = transaction.id
      byId('delete-name').textContent = transaction.name
      deleteDialog.returnValue = 'cancel'
      deleteDialog.showModal()
    })
    actions.append(edit, remove)
    row.setAttribute('role', 'row')
    for (const cell of row.cells) cell.setAttribute('role', 'cell')
  }
}

function renderDashboard() {
  const transactions = getTransactions()
  totalTransactions = transactions.length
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

  currentBalance = income - expense
  renderBalance()
  renderFinancialInsights(income, expense, periodTransactions, money.format)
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
    amount: /^\d+(\.\d{3})*$/.test(fields.amount.value)
      ? Number(fields.amount.value.replaceAll('.', ''))
      : NaN,
    date: fields.date.value,
  }
}

function showValidation(errors) {
  for (const name of fieldNames) {
    const message = byId('error-' + name)
    const error = touchedFields.has(name) ? errors[name] : ''
    message.textContent = error || ''
    message.hidden = !error
    const inputs = name === 'type' ? fields.type : [fields[name]]
    for (const input of inputs) {
      if (error) {
        input.setAttribute('aria-invalid', 'true')
        input.setAttribute('aria-describedby', message.id)
      } else {
        input.removeAttribute('aria-invalid')
        input.removeAttribute('aria-describedby')
      }
    }
  }
}

function openDialog(transaction) {
  form.reset()
  editingId = transaction?.id ?? null
  touchedFields.clear()
  showValidation({})
  validationMessage.textContent = ''
  byId('dialog-title').textContent = transaction ? 'Edit transaksi' : 'Tambah transaksi'
  fields.transactionName.value = transaction?.name ?? ''
  fields.type.value = transaction?.type ?? 'expense'
  populateFormCategories(transaction?.category)
  fields.amount.value = transaction ? formatDigits.format(transaction.amount) : ''
  fields.date.value = transaction?.date ?? localDate()
  dialog.showModal()
}

function renderBalance() {
  byId('balance').textContent = balanceHidden ? '••••••' : money.format(currentBalance)
  const button = byId('toggle-balance')
  button.classList.toggle('is-hidden', balanceHidden)
  button.setAttribute('aria-label', balanceHidden ? 'Tampilkan saldo' : 'Sembunyikan saldo')
}

function focusHistory(transactionId) {
  const row = [...list.rows].find((item) => item.dataset.transactionId === String(transactionId))
  if (row) row.querySelector('button').focus()
  else (byId('add').getClientRects().length ? byId('add') : byId('add-mobile')).focus()
}

function updateAmountFormatting(input) {
  if (!/^[\d.]+$/.test(input.value)) return
  const digits = input.value.replaceAll('.', '')
  if (!digits) return
  const digitsToRight = input.value.slice(input.selectionEnd).replaceAll('.', '').length
  const formatted = formatDigits.format(BigInt(digits))
  if (input.value === formatted) return
  input.value = formatted
  let end = formatted.length
  for (let remaining = digitsToRight; end > 0 && remaining > 0;) {
    end -= 1
    if (formatted[end] !== '.') remaining -= 1
  }
  input.setSelectionRange(end, end)
}

byId('toggle-balance').addEventListener('click', () => {
  balanceHidden = !balanceHidden
  renderBalance()
})
byId('current-period').addEventListener('click', () => {
  const now = localDate()
  populateYears(getTransactions(), now.slice(0, 4))
  month.value = now.slice(5, 7)
  renderDashboard()
})

deleteDialog.addEventListener('close', () => {
  const id = pendingDelete
  pendingDelete = null
  if (deleteDialog.returnValue !== 'delete' || id === null) return
  if (!deleteTransaction(id)) {
    showToast(storageError, 'error')
    return
  }
  renderDashboard()
  focusHistory(id)
  showToast('Transaksi berhasil dihapus.')
})

for (const button of form.querySelectorAll('.quick-amounts button')) {
  button.addEventListener('click', () => {
    fields.amount.value = button.value
    fields.amount.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

month.addEventListener('change', renderDashboard)
year.addEventListener('change', renderDashboard)
search.addEventListener('input', renderTable)
categoryFilter.addEventListener('change', renderTable)
form.addEventListener('input', (event) => {
  const { name } = event.target
  if (!fieldNames.includes(name)) return
  validationMessage.textContent = ''
  if (name === 'amount') updateAmountFormatting(fields.amount)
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
    const target = firstInvalid === 'type' ? fields.type[0] : fields[firstInvalid]
    target.focus()
    return
  }

  if (!saveTransaction(transaction, editingId)) {
    validationMessage.textContent = storageError
    showToast(storageError, 'error', dialog)
    return
  }
  dialog.close()
  renderDashboard()
  focusHistory(editingId)
  showToast(editingId === null ? 'Transaksi berhasil ditambahkan.' : 'Transaksi berhasil diedit.')
})
for (const id of ['add', 'add-mobile', 'add-first']) {
  byId(id).addEventListener('click', () => openDialog())
}
byId('close-dialog').addEventListener('click', () => dialog.close())
byId('cancel-transaction').addEventListener('click', () => dialog.close())

async function initializeCategories() {
  const loaded = await loadCategories()
  if (!loaded) {
    categoryStatus.textContent = 'Daftar kategori gagal dimuat. Kategori dari transaksi tersimpan tetap tersedia. Muat ulang halaman untuk mencoba lagi.'
    categoryStatus.hidden = false
    showToast('Daftar kategori gagal dimuat.', 'error', dialog.open ? dialog : undefined)
  }

  refreshCategories(getTransactions())
  if (dialog.open) {
    populateFormCategories(fields.category.value)
    showValidation(validateTransaction(readForm(), categoriesByType[fields.type.value]))
  }
  renderTable()
}

storageStatus.hidden = !hasStorageLoadFailed()
if (!storageStatus.hidden) showToast(storageStatus.textContent, 'error')
renderDashboard()
initializeCategories()
