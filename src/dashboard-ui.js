const iconPaths = {
  Gaji: ['finance', 'M3 7h18v10H3z M12 9v6m2-5h-3a1 1 0 0 0 0 2h2a1 1 0 0 1 0 2h-3'],
  Bonus: ['violet', 'M4 10h16v10H4z M3 7h18v3H3z M12 7v13 M12 7C6 7 6 2 9 3l3 4 3-4c3-1 3 4-3 4'],
  Freelance: ['blue', 'M3 7h18v13H3z M8 7V4h8v3 M3 12h18 M10 12v2h4v-2'],
  Investasi: ['blue', 'm3 17 6-6 4 3 7-9 M15 5h5v5'],
  Hadiah: ['violet', 'M4 10h16v10H4z M3 7h18v3H3z M12 7v13 M12 7C6 7 6 2 9 3l3 4 3-4c3-1 3 4-3 4'],
  Makanan: ['amber', 'M4 3v6a3 3 0 0 0 6 0V3 M7 3v18 M19 3c-4 2-5 7-4 10h4m0-10v18'],
  Transportasi: ['blue', 'M5 17H3v-5l2-5h14l2 5v5h-2 M3 12h18 M7 17h10 M6 17v2m12-2v2'],
  Belanja: ['violet', 'M4 8h16l1 12H3z M8 9V7a4 4 0 0 1 8 0v2'],
  Tagihan: ['blue', 'M5 3h14v18l-3-2-4 2-4-2-3 2V3z M8 8h8m-8 4h8m-8 4h4'],
  Hunian: ['violet', 'm3 10 9-7 9 7M5 9v11h14V9 M10 20v-6h4v6'],
  Pendidikan: ['blue', 'm2 9 10-5 10 5-10 5z M6 11v5c4 3 8 3 12 0v-5 M22 9v6'],
  Kesehatan: ['violet', 'M4 7h16v13H4z M8 7V4h8v3 M12 10v7m-3-3.5h6'],
  Hiburan: ['amber', 'M4 5h16v14H4z M10 9l5 3-5 3z'],
}
const svgNamespace = 'http://www.w3.org/2000/svg'

export function createCategoryIcon(category) {
  const [tone, shape] = Object.hasOwn(iconPaths, category)
    ? iconPaths[category]
    : ['violet', 'M3 7h16v13H3z M19 11h2v5h-5a2.5 2.5 0 0 1 0-5z M3 7l13-4']
  const icon = document.createElement('span')
  icon.className = 'transaction-icon icon-' + tone
  icon.setAttribute('aria-hidden', 'true')
  const svg = document.createElementNS(svgNamespace, 'svg')
  svg.setAttribute('viewBox', '0 0 24 24')
  svg.setAttribute('width', '20')
  svg.setAttribute('height', '20')
  svg.setAttribute('fill', 'none')
  svg.setAttribute('stroke', 'currentColor')
  svg.setAttribute('stroke-width', '1.7')
  svg.setAttribute('stroke-linecap', 'round')
  svg.setAttribute('stroke-linejoin', 'round')
  const path = document.createElementNS(svgNamespace, 'path')
  path.setAttribute('d', shape)
  svg.append(path)
  icon.append(svg)
  return icon
}

export function renderFinancialInsights(income, expense, transactions, formatMoney) {
  const ratio = document.getElementById('expense-ratio')
  const progress = document.getElementById('expense-progress')
  const note = document.getElementById('expense-ratio-note')
  const percent = income > 0n ? (expense * 1000n + income / 2n) / income : 0n
  const whole = new Intl.NumberFormat('id-ID').format(percent / 10n)
  ratio.textContent = income === 0n && expense > 0n
    ? '—'
    : whole + (percent % 10n ? ',' + percent % 10n : '') + '%'
  progress.value = Number(percent > 1000n ? 1000n : percent) / 10
  progress.setAttribute('aria-valuetext', ratio.textContent === '—' ? 'Belum ada pemasukan' : ratio.textContent)
  note.textContent = income === 0n
    ? 'Belum ada pemasukan pada periode ini.'
    : expense > income
      ? 'Pengeluaran melebihi pemasukan sebesar ' + formatMoney(expense - income) + '.'
      : ''

  const amounts = new Map()
  for (const { type, category, amount } of transactions) {
    if (type === 'expense') amounts.set(category, (amounts.get(category) ?? 0n) + BigInt(amount))
  }

  let topCategory = ''
  let topAmount = 0n
  for (const [category, amount] of amounts) {
    if (amount <= topAmount) continue
    topCategory = category
    topAmount = amount
  }

  const topIcon = document.getElementById('top-expense-icon')
  topIcon.replaceChildren()
  topIcon.hidden = !topCategory
  if (topCategory) topIcon.append(createCategoryIcon(topCategory))
  document.getElementById('top-expense-category').textContent = topCategory || 'Belum ada pengeluaran'
  document.getElementById('top-expense-amount').textContent = topCategory ? formatMoney(topAmount) : ''
}

const toast = document.getElementById('toast')
let toastTimer

function hideToast() {
  clearTimeout(toastTimer)
  toast.hidden = true
  document.body.append(toast)
}

document.getElementById('close-toast').addEventListener('click', hideToast)

export function showToast(message, status = 'success', container = document.body) {
  clearTimeout(toastTimer)
  container.append(toast)
  toast.dataset.status = status
  document.getElementById('toast-icon').textContent = status === 'error' ? '!' : '✓'
  toast.hidden = false
  document.getElementById('toast-message').textContent = message
  toastTimer = setTimeout(hideToast, 3000)
}
