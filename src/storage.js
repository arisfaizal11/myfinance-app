const STORAGE_KEY = 'myfinance_transactions'
let lastRead

export function hasStorageLoadFailed() {
  return lastRead === undefined
}

export function loadTransactions(isValidTransaction) {
  lastRead = undefined
  try {
    const storedValue = localStorage.getItem(STORAGE_KEY)
    const transactions = storedValue === null ? [] : JSON.parse(storedValue)
    if (!Array.isArray(transactions) || !transactions.every(isValidTransaction)) {
      throw new Error('Format transaksi tidak valid.')
    }

    const ids = new Set(transactions.map(({ id }) => id))
    if (ids.size !== transactions.length) throw new Error('ID transaksi duplikat.')

    lastRead = storedValue
    return transactions
  } catch (error) {
    console.warn('Data transaksi MyFinance tidak dapat dimuat.', error)
    return []
  }
}

export function storeTransactions(transactions) {
  try {
    if (hasStorageLoadFailed() || localStorage.getItem(STORAGE_KEY) !== lastRead) {
      return false
    }

    const serialized = JSON.stringify(transactions)
    localStorage.setItem(STORAGE_KEY, serialized)
    lastRead = serialized
    return true
  } catch (error) {
    console.warn('Data transaksi MyFinance tidak dapat disimpan.', error)
    return false
  }
}

