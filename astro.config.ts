import react from '@astrojs/react'
import sitemap from '@astrojs/sitemap'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'astro/config'
import { locales } from './src/data/locales'
import { site } from './src/data/site'

/** 尚未公開的語言頁的完整網址（結尾含斜線），不列入 sitemap。 */
const unpublishedPages: readonly string[] = locales
  .filter((locale) => !locale.published)
  .map((locale) => new URL(locale.path, site.url).href)

// https://docs.astro.build/en/reference/configuration-reference/
export default defineConfig({
  // 正式網址的唯一來源是 src/data/site.ts；canonical、sitemap 與 robots.txt 都由它組出。
  site: site.url,
  output: 'static',
  outDir: './dist',
  integrations: [react(), sitemap({ filter: (page) => !unpublishedPages.includes(page) })],
  vite: {
    plugins: [tailwindcss()],
  },
})
