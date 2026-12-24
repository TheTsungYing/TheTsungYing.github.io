/**
 * 建置結果的瀏覽器檢查：以無頭 Chrome 或 Edge 開啟 dist/ 的每一頁，在 320、768、1280 三種寬度確認
 *   1. 沒有橫向捲動：由上到下捲過整頁（讓捲動時才載入或才出現的內容都出現），每一步量 scrollWidth。
 *   2. console 沒有錯誤：未捕捉的例外、console.error，以及瀏覽器記錄的錯誤（例如資源 404）。
 *   3. 非中文頁（`<html lang>` 不是 zh）執行後的 DOM 不含中文字（標了中文 `lang` 的元素除外）：
 *      捲過整頁之後掃描一次，再依序觸發能自動觸發的主要互動（觀測面板、四個展示的每個情境、貢獻格子的幽靈、
 *      展開所有細節），每一步之後各掃描一次。互動與掃描的程式在 lib/runtime-text.mjs。
 *   4. 有終端機入口的頁面載入時在 console 印出提示剛好一次，內容與頁面語言相符；沒有入口的頁面（404）只印自己的那一則。
 *      接著操作終端機（中文頁只執行終端機的那幾步）：每個事件發生的那一步各多印一行，語言相符、不重複，也沒有別的訊息。
 *      只看 log、info、debug：console.warn 可能來自環境（例如沒有 WebGL），不列入。
 *   5. 首頁的版面規則（LAYOUT）：
 *      - 每張主要專案卡片的名稱、標語與狀態列都在展示之前，畫面與 DOM 的順序都是。
 *      - 按鈕列從第一次繪製起就完整顯示、可以點，內部排列之後不再改變。以載入時逐格取樣判斷（ACTIONS_PROBE）。
 *      - 展示的畫布以 touch-action 把垂直滑動留給頁面。只看樣式，不模擬手勢：沒有 WebGL 時（CI）模型不會出現。
 *
 * 每種寬度各開一個瀏覽器同時檢查，彼此不共用分頁與設定檔；一頁檢查完才印出那一頁的結果，所以不同寬度的順序不固定。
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
import { INTERACTIONS, SCAN, interaction } from './lib/runtime-text.mjs'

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
    // 各語言的首頁（例如 en/index.html）以目錄網址開啟，與訪客實際造訪的網址相同。
    .map((file) => (file.endsWith('index.html') ? `/${file.slice(0, -'index.html'.length)}` : `/${file}`))
    .toSorted()
}

/** console 訊息去掉格式後的純文字：`%c` 移除、`%%` 還原，樣式參數不列入。 */
function plainText(args) {
  const [template, ...rest] = args.map((arg) => String(arg.value ?? arg.description ?? ''))
  if (template === undefined) return ''
  const styles = template.match(/%[%c]/g)?.filter((token) => token === '%c').length ?? 0
  return [template.replace(/%([%c])/g, (_, token) => (token === '%' ? '%' : '')), ...rest.slice(styles)].join(' ')
}

/** 各語言提示裡的測試結果；幽靈與指令每種語言相同。 */
const HINT = {
  zh: ['PASS  打開了 DevTools', 'PASS  會看 console', 'SKIP  還沒開終端機（按 / 開啟）'],
  en: ['PASS  Opened DevTools', 'PASS  Reads the console', 'SKIP  Terminal not opened yet (press / to open)'],
}

/** 沒有終端機的頁面（404）載入時印出的完整內容。 */
const NOT_FOUND = { zh: '$ test page\n  FAIL  找到這個頁面' }

/** 終端機各事件在 console 多印的那一行，鍵與 lib/runtime-text.mjs 的 `consoleLog` 相同。 */
const EVENTS = {
  zh: {
    opened: '  PASS  開了終端機',
    command: '  PASS  下了第一個指令',
    tour: '  PASS  走完導覽',
    ghost: '  PASS  找到幽靈',
    eggs: '  PASS  彩蛋全部找到',
    sudo: '  WARN  有人想 sudo',
    rm: '  FAIL  rm 沒有成功（這是好事）',
  },
  en: {
    opened: '  PASS  Terminal opened',
    command: '  PASS  Ran a first command',
    tour: '  PASS  Finished the tour',
    ghost: '  PASS  Found the ghost',
    eggs: '  PASS  Found every Easter egg',
    sudo: '  WARN  Someone tried sudo',
    rm: '  FAIL  rm did not work (good)',
  },
}

/**
 * 頁面載入前植入：從按鈕列出現在 DOM 的第一格起逐格取樣，內容與前一格不同才記一筆。
 * 只記按鈕列自己的狀態與內部排列，不記它在頁面上的位置：像素字到達前後標語的行數可能不同，與這項檢查無關。
 */
const ACTIONS_PROBE = `(() => {
  const states = (window.__actionStates = [])
  const sample = () => {
    const actions = document.querySelector('#horizon .actions')
    if (actions) {
      const { opacity, visibility, pointerEvents } = getComputedStyle(actions)
      const { left, top } = actions.getBoundingClientRect()
      const items = [...actions.children].map((item) => {
        const box = item.getBoundingClientRect()
        return box.width === 0 ? '不顯示' : Math.round(box.left - left) + ',' + Math.round(box.top - top)
      })
      const state = '不透明度 ' + opacity + '、' + visibility + '、pointer-events ' + pointerEvents + '、位置 ' + items.join(' ')
      if (states.at(-1) !== state) states.push(state)
    }
    if (performance.now() < 5000) requestAnimationFrame(sample)
  }
  requestAnimationFrame(sample)
})()`

/** 在頁面內執行的版面檢查，回傳問題清單；沒有主要專案的頁面（404）回傳 undefined。都不依賴 WebGL。 */
const LAYOUT = `(() => {
  const cards = [...document.querySelectorAll('#projects article[data-project]')]
  if (cards.length === 0) return undefined
  const problems = []
  const states = window.__actionStates ?? []
  if (states.length !== 1 || !/^不透明度 1、visible、pointer-events auto、/.test(states[0]) || states[0].includes('不顯示')) {
    problems.push('按鈕列應該從第一次繪製起就完整顯示且不再變動，實際依序是：' + (states.join('｜') || '沒有取樣到'))
  }
  for (const card of cards) {
    const head = card.querySelector('.case-head')
    const exhibit = card.querySelector('.exhibit')
    // offsetTop 不受進場動畫的位移影響。左右並排時展示的上緣可以與名稱齊平，其餘情形要在名稱區塊的下方。
    const beside = exhibit.offsetLeft >= head.offsetLeft + head.offsetWidth
    const limit = head.offsetTop + (beside ? 0 : head.offsetHeight)
    if (exhibit.offsetTop < limit) problems.push(card.dataset.project + ' 的展示排在專案名稱之前（高了 ' + (limit - exhibit.offsetTop) + 'px）')
    if (!(head.compareDocumentPosition(exhibit) & Node.DOCUMENT_POSITION_FOLLOWING)) problems.push(card.dataset.project + ' 的展示在 DOM 裡排在專案名稱之前')
  }
  for (const canvas of document.querySelectorAll('#projects .exhibit canvas')) {
    const action = getComputedStyle(canvas).touchAction
    if (!/pan-y|auto|manipulation/.test(action)) {
      problems.push(canvas.closest('article').dataset.project + ' 的畫布 touch-action 是 ' + action + '，手指垂直滑過時頁面不會捲動')
    }
  }
  return problems
})()`

/** 檢查一頁載入時印出的訊息，回傳問題清單；`hasTerminal` 是頁面上有沒有終端機的入口。 */
function hintProblems(logs, lang, hasTerminal) {
  if (logs.length !== 1) return [`應該印出 1 則，實際 ${logs.length} 則`, ...logs]
  const [text] = logs
  if (!hasTerminal) {
    const expected = NOT_FOUND[lang.split('-')[0]]
    return text === expected ? [] : [`應該是「${expected}」，實際是「${text}」`]
  }
  const results = HINT[lang.split('-')[0]]
  if (!results) return [`沒有 lang="${lang}" 的預期內容，請補上`]
  const problems = ['.-----.', '$ test visitor', ...results]
    .filter((line) => !text.split('\n').some((actual) => actual.trim() === line))
    .map((line) => `缺少「${line}」`)
  if (!/^zh\b/i.test(lang) && /[\p{Script=Han}\u3000-\u303f\uff00-\uffef]/u.test(text)) problems.push('含有中文字')
  return problems.length > 0 ? [...problems, text] : []
}

/** 以自己的瀏覽器檢查一種寬度的每一頁，回傳沒有通過的項數。 */
async function checkWidth(server, paths, width) {
  const browser = await launchBrowser()
  let failed = 0
  let current = ''
  try {
    const { page, evaluate, listeners, sessionId } = browser
    const errors = []
    const logs = []
    listeners.add((message) => {
      if (message.sessionId !== sessionId) return
      if (message.method === 'Runtime.exceptionThrown') {
        const details = message.params.exceptionDetails
        errors.push(details.exception?.description?.split('\n')[0] ?? details.text)
      }
      if (message.method === 'Runtime.consoleAPICalled' && ['error', 'assert'].includes(message.params.type)) {
        errors.push(message.params.args.map((arg) => arg.value ?? arg.description ?? '').join(' '))
      }
      if (message.method === 'Runtime.consoleAPICalled' && ['log', 'info', 'debug'].includes(message.params.type)) {
        logs.push(plainText(message.params.args))
      }
      if (message.method === 'Log.entryAdded' && message.params.entry.level === 'error') {
        const { text, url } = message.params.entry
        errors.push(url ? `${text}（${url.replace(server.origin, '')}）` : text)
      }
    })
    await page('Runtime.enable')
    await page('Page.enable')
    await page('Log.enable')
    await page('Page.addScriptToEvaluateOnNewDocument', { source: ACTIONS_PROBE })

    console.log(`${width}px：${browser.name}`)
    for (const path of paths) {
      current = path
      errors.length = 0
      logs.length = 0
      const lines = []
      const report = (line) => lines.push(line)
      await page('Emulation.setDeviceMetricsOverride', { width, height: HEIGHT, deviceScaleFactor: 1, mobile: width < 768 })
      const navigated = Date.now()
      await page('Page.navigate', { url: `${server.origin}${path}` })
      for (let i = 0; i < 100; i++) {
        await sleep(100)
        if (await evaluate('document.readyState === "complete"').catch(() => false)) break
      }
      await sleep(SETTLE.load)
      // 由上到下捲過整頁，每一步記下最寬的 scrollWidth；捲到底之後再量一次。
      // 不通過時要能判斷原因：記下發生在哪一次量測（第幾步、捲動位置、載入後幾毫秒），
      // 以及右緣超出視窗、而且沒有被祖先裁掉的元素（含祖先路徑與方框位置）。
      let widest = 0
      let culprit
      const measure = async (when) => {
        const result = await evaluate(`(() => {
          const de = document.documentElement
          const client = de.clientWidth
          if (de.scrollWidth <= client) return { scroll: de.scrollWidth, client }
          const name = (element) => element.tagName.toLowerCase()
            + (element.id ? '#' + element.id : '')
            + (element.classList.length ? '.' + [...element.classList].slice(0, 3).join('.') : '')
          const path = (element) => {
            const parts = []
            for (let node = element; node && node !== document.body && parts.length < 5; node = node.parentElement) parts.unshift(name(node))
            return parts.join(' > ')
          }
          // 祖先的 overflow 不是 visible（或是 SVG 的內部元素）時，超出的部分被裁掉，不會造成捲動。
          const clipped = (element) => {
            // SVG 的內部元素由最近的 <svg> 決定：<svg> 預設裁掉超出 viewport 的內容。
            const svg = element instanceof SVGElement ? element.ownerSVGElement : null
            if (svg) return getComputedStyle(svg).overflowX !== 'visible' || clipped(svg)
            for (let node = element.parentElement; node && node !== document.body; node = node.parentElement) {
              if (getComputedStyle(node).overflowX !== 'visible') return node.getBoundingClientRect().right <= client
            }
            return false
          }
          const offenders = []
          for (const element of document.body.querySelectorAll('*')) {
            const box = element.getBoundingClientRect()
            if (box.width <= 0 || box.right <= client + 0.5 || clipped(element)) continue
            // 元素自己或祖先正在位移（translate、transform 或進行中的動畫）時，超出可能只是動畫途中的暫時狀態。
            let moving = ''
            for (let node = element; node && node !== document.body; node = node.parentElement) {
              const style = getComputedStyle(node)
              const running = node.getAnimations().map((a) => a.animationName ?? a.transitionProperty ?? a.constructor.name)
              const shifted = [style.translate, style.transform].filter((value) => value && value !== 'none')
              if (running.length || shifted.length) {
                moving = name(node) + (running.length ? ' 動畫 ' + running.join(',') : '') + (shifted.length ? ' 位移 ' + shifted.join(' ') : '')
                break
              }
            }
            offenders.push({
              path: path(element),
              left: Math.round(box.left),
              right: Math.round(box.right),
              width: Math.round(box.width),
              moving,
            })
          }
          offenders.sort((a, b) => b.right - a.right)
          return { scroll: de.scrollWidth, client, scrollY: Math.round(scrollY), offenders: offenders.slice(0, 5) }
        })()`)
        if (result.scroll - result.client > widest) {
          widest = result.scroll - result.client
          culprit = { ...result, when, elapsed: Date.now() - navigated }
        }
      }
      await measure('載入後')
      const steps = await evaluate('Math.ceil(document.documentElement.scrollHeight / (innerHeight * 0.8))')
      for (let step = 1; step <= steps; step++) {
        await evaluate(`window.scrollTo(0, ${step} * innerHeight * 0.8)`)
        await sleep(SETTLE.step)
        await measure(`捲動第 ${step}/${steps} 步`)
      }
      await sleep(SETTLE.end)
      await measure('捲到底之後')

      const label = `${path} ${width}px`
      if (widest > 0) {
        failed += 1
        const { when, elapsed, scrollY, scroll, client, offenders } = culprit
        report(`FAIL ${label}：橫向捲動 ${widest}px（${when}，scrollY ${scrollY}，導覽後 ${elapsed}ms，scrollWidth ${scroll}／clientWidth ${client}）`)
        if (offenders.length === 0) report('     找不到沒被裁掉的超出元素（可能是捲動列、偽元素或已經消失的動畫造成）')
        for (const item of offenders) {
          report(`     ${item.path}：left ${item.left}、right ${item.right}、width ${item.width}`
            + (item.moving ? `；正在移動的是 ${item.moving}` : ''))
        }
      } else {
        report(`PASS ${label}：沒有橫向捲動`)
      }
      // 載入時的訊息：在操作頁面之前檢查。
      const lang = await evaluate('document.documentElement.lang')
      const hasTerminal = await evaluate('document.querySelector("[data-term-open]") !== null')
      const hint = hintProblems(logs, lang, hasTerminal)
      if (hint.length > 0) {
        failed += 1
        report(`FAIL ${label}：載入時 console 印出的訊息不正確（lang="${lang}"）`)
        for (const problem of hint) report(`     ${problem}`)
      } else {
        report(`PASS ${label}：console 印出${hasTerminal ? '終端機提示' : ' 404 頁的測試輸出'}一次，內容與語言相符`)
      }

      const layout = await evaluate(LAYOUT)
      if (layout?.length > 0) {
        failed += 1
        report(`FAIL ${label}：首頁的版面規則不符`)
        for (const problem of layout) report(`     ${problem}`)
      } else if (layout) {
        report(`PASS ${label}：首頁的版面規則都符合`)
      }

      // 互動：非中文頁執行全部，每一步之後確認執行後的 DOM 不含中文字；中文頁只執行終端機的步驟，檢查 console 的紀錄。
      // 互動會改變捲動位置與畫面狀態，所以放在橫向捲動的量測之後。
      const chinese = /^zh\b/i.test(lang)
      const interactions = chinese ? INTERACTIONS.filter((step) => hasTerminal && step.consoleLog) : INTERACTIONS
      const problems = []
      const notes = []
      const events = []
      const scan = async (when) => {
        if (chinese) return
        const result = await evaluate(SCAN)
        if (result.count > 0) problems.push({ when, ...result })
      }
      // 彩蛋進度存在瀏覽器裡，同一個瀏覽器先檢查過的頁面會留下來；清掉才會再發生「全部找到」。
      await evaluate('localStorage.clear()')
      const touch = await evaluate('matchMedia("(pointer: coarse)").matches')
      await scan('捲過整頁之後')
      for (const step of interactions) {
        const printed = logs.length
        const note = await evaluate(interaction(step)).catch((error) => `略過：執行失敗（${error.message}）`)
        if (typeof note === 'string' && note.startsWith('略過')) problems.push({ when: step.name, count: 0, sample: [note] })
        notes.push(note)
        await scan(`${step.name}（${note}）`)
        const expected = (touch && step.touchLog ? step.touchLog : step.consoleLog ?? []).map((event) => EVENTS[lang.split('-')[0]]?.[event] ?? event)
        const actual = logs.slice(printed)
        if (actual.join('\n') !== expected.join('\n')) {
          events.push(`${step.name}：應該印出「${expected.join('｜')}」，實際「${actual.join('｜')}」`)
        }
      }
      if (interactions.length > 0) {
        if (problems.length > 0) {
          failed += 1
          report(`FAIL ${label}：${chinese ? '' : '執行後的頁面有中文字或'}互動無法執行（lang="${lang}"）`)
          for (const problem of problems) {
            report(`     ${problem.when}${problem.count ? `：${problem.count} 處` : ''}`)
            for (const item of problem.sample) report(`       ${item}`)
          }
        } else {
          report(`PASS ${label}：${chinese ? '' : '載入與 '}${interactions.length} 組互動${chinese ? '都能執行' : '之後都沒有中文字'}`)
          report(`     ${notes.join('；')}`)
        }
        if (events.length > 0) {
          failed += 1
          report(`FAIL ${label}：操作終端機時 console 的紀錄不正確（lang="${lang}"）`)
          for (const problem of events) report(`     ${problem}`)
        } else {
          report(`PASS ${label}：終端機的每個事件在 console 各印一行，語言相符、沒有重複`)
        }
      }

      const unique = [...new Set(errors)]
      if (unique.length > 0) {
        failed += 1
        report(`FAIL ${label}：console 有 ${unique.length} 個錯誤`)
        for (const error of unique.slice(0, 5)) report(`     ${error}`)
      } else {
        report(`PASS ${label}：console 沒有錯誤`)
      }
      // 一頁的結果一次印出，同時進行的其他寬度不會插在中間。
      console.log(lines.join('\n'))
    }
  } catch (error) {
    failed += 1
    console.log(`FAIL ${current} ${width}px：檢查中斷（${error.message}）`)
  } finally {
    // 無法確認瀏覽器已經關閉也算沒有通過。
    await browser.close().catch((error) => {
      failed += 1
      console.log(`FAIL ${width}px：${error.message}`)
    })
  }
  return failed
}

async function main() {
  if (!existsSync(join(dist, 'index.html'))) {
    console.error(`找不到 ${join(dist, 'index.html')}，請先執行 npm run build。`)
    process.exit(1)
  }
  const started = Date.now()
  const server = await serveDist(dist)
  const paths = await pages()
  console.log(`檢查 ${paths.length} 頁 × ${WIDTHS.length} 種寬度，每種寬度各用一個瀏覽器同時進行。`)
  // allSettled：其中一種寬度的瀏覽器開不起來時，仍等其他寬度跑完並關閉各自的瀏覽器。
  const results = await Promise.allSettled(WIDTHS.map((width) => checkWidth(server, paths, width)))
  await server.close()
  let failed = 0
  results.forEach((result, index) => {
    if (result.status === 'fulfilled') {
      failed += result.value
      return
    }
    failed += 1
    console.log(`FAIL ${WIDTHS[index]}px：無法開始檢查（${result.reason?.message ?? result.reason}）`)
  })
  const seconds = Math.round((Date.now() - started) / 1000)
  console.log(failed === 0 ? `全部通過，共 ${seconds} 秒。` : `${failed} 項沒有通過，共 ${seconds} 秒。`)
  process.exitCode = failed === 0 ? 0 : 1
  // 正常情況下 node 會自己結束。還有東西讓它停不下來時，五秒後強制結束；計時器本身不會讓 node 多等。
  setTimeout(() => process.exit(), 5000).unref()
}

await main()
