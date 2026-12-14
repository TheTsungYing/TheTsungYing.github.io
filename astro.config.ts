import react from '@astrojs/react'
import sitemap from '@astrojs/sitemap'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'astro/config'
import { site } from './src/data/site'

// https://docs.astro.build/en/reference/configuration-reference/
export default defineConfig({
  // 正式網址的唯一來源是 src/data/site.ts；canonical、sitemap 與 robots.txt 都由它組出。
  site: site.url,
  output: 'static',
  outDir: './dist',
  integrations: [react(), sitemap()],
  vite: {
    plugins: [tailwindcss()],
  },
})
