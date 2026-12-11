import {
  ArcElement, BarController, BarElement, CategoryScale, Chart, DoughnutController,
  Legend, LinearScale, Tooltip,
} from 'chart.js'

Chart.register(
  ArcElement, BarController, BarElement, CategoryScale, DoughnutController,
  Legend, LinearScale, Tooltip,
)

const categoryColors = {
  Hunian: '#5145F5',
  Makanan: '#748CEF',
  Transportasi: '#E6A456',
  Tagihan: '#9B83C7',
  Belanja: '#5C91BF',
  Pendidikan: '#B36D57',
  Kesehatan: '#4386C4',
  Hiburan: '#C16C9A',
  Lainnya: '#64748B',
}
const compactNumber = new Intl.NumberFormat('id-ID', { notation: 'compact' })

export function createCharts(cashCanvas, expenseCanvas, emptyMessage, formatMoney) {
  Chart.defaults.font.family = 'Poppins, system-ui, sans-serif'
  Chart.defaults.color = '#64748B'

  const legend = {
    position: 'bottom',
    onClick: null,
    labels: { usePointStyle: true, boxWidth: 8, padding: 14 },
  }

  let monthlyAmounts = []
  let expensesByCategory = new Map()

  const cashFlow = new Chart(cashCanvas, {
    type: 'bar',
    data: {
      labels: [],
      datasets: [
        { label: 'Pemasukan', data: [], backgroundColor: '#16A34A', borderRadius: 5 },
        { label: 'Pengeluaran', data: [], backgroundColor: '#EF4444', borderRadius: 5 },
      ],
    },
    options: {
      maintainAspectRatio: false,
      datasets: { bar: { maxBarThickness: 32 } },
      scales: {
        x: { grid: { display: false }, ticks: { autoSkip: false, maxRotation: 0, font: { size: 10 } } },
        y: {
          beginAtZero: true,
          suggestedMax: 100000,
          border: { display: false },
          grid: { color: '#EDF0F8' },
          ticks: { maxTicksLimit: 5, callback: (value) => compactNumber.format(value) },
        },
      },
      plugins: {
        legend,
        tooltip: {
          callbacks: {
            label(item) {
              const month = monthlyAmounts[item.dataIndex]
              const amount = item.datasetIndex === 0 ? month.income : month.expense
              return item.dataset.label + ': ' + formatMoney(amount)
            },
          },
        },
      },
    },
  })

  let expenseTotal = 0
  const centerTotal = {
    id: 'expenseTotal',
    afterDatasetsDraw(chart) {
      const ring = chart.getDatasetMeta(0).data[0]
      if (!ring) return

      const { ctx } = chart
      const { x, y, innerRadius } = ring
      ctx.save()
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      const maxWidth = innerRadius * 1.7
      ctx.font = '11px Poppins, system-ui, sans-serif'
      ctx.fillStyle = '#64748B'
      ctx.fillText('Total pengeluaran', x, y - 9, maxWidth)
      ctx.font = '600 15px Poppins, system-ui, sans-serif'
      ctx.fillStyle = '#1E293B'
      ctx.fillText(formatMoney(expenseTotal), x, y + 9, maxWidth)
      ctx.restore()
    },
  }

  const expenses = new Chart(expenseCanvas, {
    plugins: [centerTotal],
    type: 'doughnut',
    data: { labels: [], datasets: [{ data: [], borderColor: '#fff', borderWidth: 3 }] },
    options: {
      maintainAspectRatio: false,
      cutout: '69%',
      plugins: {
        legend,
        tooltip: { callbacks: { label: (item) => item.label + ': ' + formatMoney(expensesByCategory.get(item.label)) } },
      },
    },
  })

  return function updateCharts(monthlyTotals, periodTransactions, totalExpense) {
    monthlyAmounts = monthlyTotals
    cashFlow.data.labels = monthlyTotals.map(({ label }) => label)
    cashFlow.data.datasets[0].data = monthlyTotals.map(({ income }) => Number(income))
    cashFlow.data.datasets[1].data = monthlyTotals.map(({ expense }) => Number(expense))
    cashFlow.update()

    expenseTotal = totalExpense
    expenseCanvas.setAttribute('aria-label', 'Grafik kategori pengeluaran, total ' + formatMoney(totalExpense))
    expensesByCategory = new Map()
    for (const { type, category, amount } of periodTransactions) {
      if (type !== 'expense') continue
      const previous = expensesByCategory.get(category) ?? 0n
      expensesByCategory.set(category, previous + BigInt(amount))
    }

    expenses.data.labels = [...expensesByCategory.keys()]
    const expenseDataset = expenses.data.datasets[0]
    // Chart.js needs numbers for geometry. Tooltips use the exact rupiah totals.
    expenseDataset.data = Array.from(expensesByCategory.values(), Number)
    expenseDataset.backgroundColor = expenses.data.labels.map((category) => Object.hasOwn(categoryColors, category) ? categoryColors[category] : '#64748B')
    expenseCanvas.hidden = expensesByCategory.size === 0
    emptyMessage.hidden = !expenseCanvas.hidden
    expenses.resize()
    expenses.update()
  }
}
