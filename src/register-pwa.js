if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', async () => {
    try {
      await navigator.serviceWorker.register(import.meta.env.BASE_URL + 'service-worker.js', {
        updateViaCache: 'none',
      })
    } catch (error) {
      console.warn('Mode offline MyFinance tidak dapat disiapkan.', error)
    }
  })
}
