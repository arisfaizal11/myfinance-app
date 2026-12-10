let catalog = { income: [], expense: [] }

export async function loadCategories() {
  try {
    const response = await fetch(import.meta.env.BASE_URL + 'categories.json')
    if (!response.ok) throw new Error('HTTP ' + response.status)

    const data = await response.json()
    for (const type of Object.keys(catalog)) {
      const categories = data?.[type]
      if (!Array.isArray(categories) || !categories.length
        || !categories.every((category) => typeof category === 'string' && category.trim())) {
        throw new Error('Format daftar kategori tidak valid.')
      }
    }

    catalog = data
    return true
  } catch (error) {
    console.warn('Kategori MyFinance tidak dapat dimuat.', error)
    return false
  }
}

export function getCategoriesByType(transactions) {
  const income = new Set(catalog.income)
  const expense = new Set(catalog.expense)
  for (const transaction of transactions) {
    const categories = transaction.type === 'income' ? income : expense
    categories.add(transaction.category)
  }
  return { income: [...income], expense: [...expense] }
}
