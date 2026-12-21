/**
 * 建置結果的瀏覽器檢查：以無頭 Chrome 或 Edge 開啟 dist/ 的每一頁，在 320、768、1280 三種寬度確認
 *   1. 沒有橫向捲動：由上到下捲過整頁（讓捲動時才載入或才出現的內容都出現），每一步量 scrollWidth。
 *   2. console 沒有錯誤：未捕捉的例外、console.error，以及瀏覽器記錄的錯誤（例如資源 404）。
 *
 *   npm run check:browser            檢查 dist/
 *   node scripts/check-site-browser.mjs <目錄>
 *
 * 瀏覽器依序找環境變數 BROWSER_PATH、本機安裝的 Edge／Chrome、Linux 的 google-chrome 等指令。
 * 動態效果維持預設（不開「減少動態」），與多數訪客相同。不需要網路：只連到本機的 127.0.0.1。
 * 有任何一項不通過時結束碼為 1。
 */
import { existsSync } from 'node:fs'
import { readdir } from 'node:fs/promises'
import { join, relative, resolve, sep } from 'node:path'
import { launchBrowser, serveDist, sleep } from './lib/headless.mjs'

const root = resolve(import.meta.dirname, '..')
const dist = resolve(process.argv[2] ?? join(root, 'dist'))
const WIDTHS = [320, 768, 1280]
const HEIGHT = 800
/** 頁面載入完成後、每次捲動後與捲到底之後各等多久（毫秒），讓延後載入的模組與閒置時才做的工作跑完。 */
const SETTLE = { load: 1500, step: 250, end: 1500 }

async function pages() {
  const entries = await readdir(dist, { recursive: true, withFileTypes: true })
  return entries
    .filter((entry) => entry.isFile() && entry.name.endsWith('.html'))
    .map((entry) => relative(dist, join(entry.parentPath, entry.name)).split(sep).join('/'))
    .map((file) => (file === 'index.html' ? '/' : `/${file}`))
    .toSorted()
}

async function main() {
  if (!existsSync(join(dist, 'index.html'))) {
    console.error(`找不到 ${join(dist, 'index.html')}，請先執行 npm run build。`)
    process.exit(1)
  }
  const server = await serveDist(dist)
  const browser = await launchBrowser()
  let failed = 0
  try {
    const { page, evaluate, listeners, sessionId } = browser
    const errors = []
    listeners.add((message) => {
      if (message.sessionId !== sessionId) return
      if (message.method === 'Runtime.exceptionThrown') {
        const details = message.params.exceptionDetails
        errors.push(details.exception?.description?.split('\n')[0] ?? details.text)
      }
      if (message.method === 'Runtime.consoleAPICalled' && ['error', 'assert'].includes(message.params.type)) {
        errors.push(message.params.args.map((arg) => arg.value ?? arg.description ?? '').join(' '))
      }
      if (message.method === 'Log.entryAdded' && message.params.entry.level === 'error') {
        const { text, url } = message.params.entry
        errors.push(url ? `${text}（${url.replace(server.origin, '')}）` : text)
      }
    })
    await page('Runtime.enable')
    await page('Page.enable')
    await page('Log.enable')

    console.log(`瀏覽器：${browser.name}`)
    for (const path of await pages()) {
      for (const width of WIDTHS) {
        errors.length = 0
        await page('Emulation.setDeviceMetricsOverride', { width, height: HEIGHT, deviceScaleFactor: 1, mobile: width < 768 })
        await page('Page.navigate', { url: `${server.origin}${path}` })
        for (let i = 0; i < 100; i++) {
          await sleep(100)
          if (await evaluate('document.readyState === "complete"').catch(() => false)) break
        }
        await sleep(SETTLE.load)
        // 由上到下捲過整頁，每一步記下最寬的 scrollWidth；捲到底之後再量一次。
        let widest = 0
        let culprit = ''
        const measure = async () => {
          const result = await evaluate(`(() => {
            const de = document.documentElement
            if (de.scrollWidth <= de.clientWidth) return { scroll: de.scrollWidth, client: de.clientWidth }
            // 找出右緣超出視窗最多的元素，方便定位。
            let worst, right = de.clientWidth
            for (const element of document.body.querySelectorAll('*')) {
              const box = element.getBoundingClientRect()
              if (box.width > 0 && box.right > right) { right = box.right; worst = element }
            }
            const name = worst ? worst.tagName.toLowerCase() + (worst.id ? '#' + worst.id : '') + (worst.classList.length ? '.' + [...worst.classList].slice(0, 2).join('.') : '') : ''
            return { scroll: de.scrollWidth, client: de.clientWidth, name }
          })()`)
          if (result.scroll - result.client > widest) {
            widest = result.scroll - result.client
            culprit = result.name ?? ''
          }
        }
        await measure()
        const steps = await evaluate('Math.ceil(document.documentElement.scrollHeight / (innerHeight * 0.8))')
        for (let step = 1; step <= steps; step++) {
          await evaluate(`window.scrollTo(0, ${step} * innerHeight * 0.8)`)
          await sleep(SETTLE.step)
          await measure()
        }
        await sleep(SETTLE.end)
        await measure()

        const label = `${path} ${width}px`
        if (widest > 0) {
          failed += 1
          console.log(`FAIL ${label}：橫向捲動 ${widest}px${culprit ? `（最寬的元素：${culprit}）` : ''}`)
        } else {
          console.log(`PASS ${label}：沒有橫向捲動`)
        }
        const unique = [...new Set(errors)]
        if (unique.length > 0) {
          failed += 1
          console.log(`FAIL ${label}：console 有 ${unique.length} 個錯誤`)
          for (const error of unique.slice(0, 5)) console.log(`     ${error}`)
        } else {
          console.log(`PASS ${label}：console 沒有錯誤`)
        }
      }
    }
  } finally {
    const left = await browser.close()
    await server.close()
    if (left > 0) {
      failed += 1
      console.log(`FAIL 瀏覽器結束後仍有 ${left} 個程序沒有結束`)
    } else {
      console.log('瀏覽器程序已全部結束。')
    }
  }
  console.log(failed === 0 ? '全部通過。' : `${failed} 項沒有通過。`)
  process.exitCode = failed === 0 ? 0 : 1
}

await main()
