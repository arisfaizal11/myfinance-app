import { createHash } from 'node:crypto'
import { readFile, readdir, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [{
    name: 'myfinance-offline',
    apply: 'build',
    async writeBundle({ dir }, bundle) {
      const publicFiles = ['categories.json', 'manifest.json', 'finance-banner.jpg', 'favicon.svg']
      const icons = await readdir(resolve(dir, 'icons'))
      const files = [...new Set([
        ...Object.keys(bundle),
        ...publicFiles,
        ...icons.map((icon) => 'icons/' + icon),
      ])].sort()

      const worker = await readFile(new URL('./src/service-worker.js', import.meta.url), 'utf8')
      const hash = createHash('sha256').update(worker)
      for (const file of files) {
        hash.update(file)
        hash.update(await readFile(resolve(dir, file)))
      }

      const version = hash.digest('hex').slice(0, 16)
      const buildInfo = { version, files }
      await writeFile(resolve(dir, 'service-worker.js'), 'const build = ' + JSON.stringify(buildInfo) + '\n\n' + worker)
    },
  }],
})
