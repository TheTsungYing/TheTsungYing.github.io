/**
 * 產生各語言的分享預覽圖（1200×630）：public/images/og-image.jpg 與 og-image-en.jpg。一般建置不需要執行。
 *
 *   npm run build
 *   node scripts/build-og-image.mjs           兩種語言都產生
 *   node scripts/build-og-image.mjs en        只產生指定的語言（locales.ts 的 id）
 *
 * 做法：以本機的 Microsoft Edge（無頭模式）開啟 dist/ 裡該語言的首頁，固定觀測時刻並開啟「減少動態」，
 * 隱藏首頁的文字與介面，只留下天空、地球弧面與幽靈；再把名字、職稱與標語
 * 以首頁同樣的字型排在幽靈左側，擷取 1200×630 的範圍存成 JPEG。夜空因此與首頁同一個繪製程式、
 * 同一份星表，不另外合成。
 *
 * 首頁天空需要 WebGL2；Edge 無法建立 WebGL2 時中止，不輸出檔案。
 * 結束時依本次的設定檔路徑關閉所有相關的 Edge 程序，確認沒有殘留，並刪除暫存的設定檔。
 * Edge 的位置可以用環境變數 EDGE 指定。
 */
import { spawn, spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { extname, join, normalize, resolve, sep } from 'node:path'
import { siteText as enSiteText } from '../src/data/en/site.ts'
import { site } from '../src/data/site.ts'

const root = resolve(import.meta.dirname, '..')
const dist = join(root, 'dist')

/**
 * 各語言的圖：開啟的頁面、輸出的檔案、文字與三段文字的上緣（px）。標語一個元素一行。
 * 英文標語排成一行會碰到幽靈，在逗號後換行，整組文字因此往上移，第二行仍在地球弧面上方。
 */
const cards = [
  {
    id: 'zh-Hant',
    path: '/',
    file: 'og-image.jpg',
    role: site.role,
    tagline: [site.tagline],
    top: { name: 168, role: 302, tagline: 384 },
    pixelSize: 48,
  },
  {
    id: 'en',
    path: '/en/',
    file: 'og-image-en.jpg',
    role: enSiteText.role,
    tagline: enSiteText.tagline.split(/(?<=,) /),
    top: { name: 130, role: 264, tagline: 340 },
    pixelSize: 48,
  },
]

/** 冬季、無月的夜晚，獵戶座在畫面中央偏左，與首頁在同一時刻看到的天空相同。 */
const observedAt = '2026-12-09T21:30'
const size = { width: 1200, height: 630 }
/** 擷取時的視窗寬度。比圖寬，地球弧面因此較平緩，弧頂可以放在幽靈腳下而不在圖的正中央。 */
const viewport = { width: 1800, height: 900 }
/** 幽靈在圖中的左上角。1:1 置中裁切（x 285–915）時幽靈完整，底部在下緣 60px 的安全範圍內。 */
const ghostAt = { x: 704, y: 350 }
/** 文字欄的左緣與四邊的安全距離。 */
const inset = 80
const safe = 60
const quality = 90
const budget = 300 * 1024

const edgeCandidates = [
  process.env.EDGE,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/microsoft-edge',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
].filter(Boolean)

const contentTypes = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.json': 'application/json',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml',
}

const sleep = (ms) => new Promise((done) => setTimeout(done, ms))

/** 只提供 dist/ 底下的檔案，只聽 127.0.0.1。 */
async function serveDist() {
  const server = createServer(async (request, response) => {
    let path = decodeURIComponent(new URL(request.url ?? '/', 'http://localhost').pathname)
    if (path.endsWith('/')) path += 'index.html'
    const file = normalize(join(dist, path))
    if (!file.startsWith(dist + sep)) {
      response.writeHead(403).end()
      return
    }
    try {
      const body = await readFile(file)
      response.writeHead(200, { 'content-type': contentTypes[extname(file)] ?? 'application/octet-stream' }).end(body)
    } catch {
      response.writeHead(404).end()
    }
  })
  await new Promise((listening) => server.listen(0, '127.0.0.1', listening))
  return server
}

/** 依設定檔路徑找出本次啟動的 Edge 程序；子程序不一定掛在主程序底下，所以不以程序樹判斷。 */
function edgeProcesses(tag) {
  if (process.platform === 'win32') {
    const result = spawnSync('powershell', ['-NoProfile', '-Command',
      `@(Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -like '*${tag}*' -and $_.Name -ne 'powershell.exe' } | ForEach-Object { $_.ProcessId }) -join ','`,
    ], { encoding: 'utf8' })
    return result.stdout.trim().split(',').filter(Boolean).map(Number)
  }
  const result = spawnSync('pgrep', ['-f', tag], { encoding: 'utf8' })
  return result.stdout.trim().split('\n').filter(Boolean).map(Number)
}

async function closeEdge(tag) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const ids = edgeProcesses(tag)
    if (ids.length === 0) return
    for (const id of ids) {
      try {
        process.kill(id, 'SIGKILL')
      } catch {
        // 程序已經結束。
      }
    }
    await sleep(400)
  }
  const left = edgeProcesses(tag)
  if (left.length > 0) throw new Error(`仍有 ${left.length} 個 Edge 程序沒有結束：${left.join(', ')}`)
}

/** 最小的 Chrome DevTools Protocol 用戶端，使用 Node.js 內建的 WebSocket。 */
async function connect(url) {
  const socket = new WebSocket(url)
  await new Promise((open, fail) => {
    socket.addEventListener('open', open, { once: true })
    socket.addEventListener('error', () => fail(new Error('無法連上 Edge 的除錯介面')), { once: true })
  })
  let next = 0
  const pending = new Map()
  const listeners = new Set()
  socket.addEventListener('message', (event) => {
    const message = JSON.parse(String(event.data))
    const waiting = message.id === undefined ? undefined : pending.get(message.id)
    if (waiting) {
      pending.delete(message.id)
      if (message.error) waiting.fail(new Error(`${waiting.method}：${message.error.message}`))
      else waiting.done(message.result)
    } else {
      for (const listener of listeners) listener(message)
    }
  })
  const send = (method, params = {}, sessionId) =>
    new Promise((done, fail) => {
      const id = ++next
      pending.set(id, { done, fail, method })
      socket.send(JSON.stringify({ id, method, params, sessionId }))
    })
  return { send, listeners, close: () => socket.close() }
}

/** 以一個新的 Edge 產生一種語言的圖。 */
async function buildCard(entry) {
  const output = join(root, 'public/images', entry.file)
  const source = `dist${entry.path}index.html`
  if (!existsSync(join(root, source))) throw new Error(`找不到 ${source}，請先執行 npm run build。`)
  const edge = edgeCandidates.find((path) => existsSync(path))
  if (!edge) throw new Error('找不到 Microsoft Edge，請以環境變數 EDGE 指定 msedge 的路徑。')

  const server = await serveDist()
  const port = /** @type {import('node:net').AddressInfo} */ (server.address()).port
  const profile = await mkdtemp(join(tmpdir(), 'og-image-edge-'))
  const tag = profile.split(/[\\/]/).pop()
  const browser = spawn(edge, [
    '--headless=new',
    '--remote-debugging-port=0',
    `--user-data-dir=${profile}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--hide-scrollbars',
    '--mute-audio',
    `--window-size=${viewport.width},${viewport.height}`,
    'about:blank',
  ], { stdio: 'ignore' })
  browser.on('error', () => {})

  let client
  try {
    let endpoint
    for (let i = 0; i < 100 && !endpoint; i++) {
      await sleep(100)
      try {
        const [debugPort, path] = (await readFile(join(profile, 'DevToolsActivePort'), 'utf8')).split('\n')
        endpoint = `ws://127.0.0.1:${debugPort}${path}`
      } catch {
        // Edge 尚未寫出除錯埠。
      }
    }
    if (!endpoint) throw new Error('Edge 沒有在時限內開啟除錯介面')
    client = await connect(endpoint)

    const { targetId } = await client.send('Target.createTarget', { url: 'about:blank' })
    const { sessionId } = await client.send('Target.attachToTarget', { targetId, flatten: true })
    const page = (method, params) => client.send(method, params, sessionId)
    const errors = []
    client.listeners.add((message) => {
      if (message.sessionId !== sessionId) return
      if (message.method === 'Runtime.exceptionThrown') errors.push(message.params.exceptionDetails.exception?.description ?? message.params.exceptionDetails.text)
      if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') errors.push(message.params.args.map((arg) => arg.value ?? arg.description).join(' '))
    })
    const evaluate = async (expression) => {
      const result = await page('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })
      if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text)
      return result.result.value
    }

    await page('Runtime.enable')
    await page('Page.enable')
    await page('Emulation.setDeviceMetricsOverride', { ...viewport, deviceScaleFactor: 1, mobile: false })
    await page('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] })
    const loaded = new Promise((done) => {
      const listener = (message) => {
        if (message.sessionId === sessionId && message.method === 'Page.loadEventFired') {
          client.listeners.delete(listener)
          done()
        }
      }
      client.listeners.add(listener)
    })
    await page('Page.navigate', { url: `http://127.0.0.1:${port}${entry.path}?at=${observedAt}` })
    await loaded

    // 天空建立後 canvas 才會顯示；星表延後載入，畫上星名後 #skyNames 才標記 data-ready。
    const ready = await evaluate(`(async () => {
      const start = performance.now()
      const canvas = document.querySelector('#skySurface')
      const names = document.querySelector('#skyNames')
      while (performance.now() - start < 20000) {
        if (canvas && !canvas.hidden && names && names.hasAttribute('data-ready')) return true
        await new Promise((tick) => setTimeout(tick, 100))
      }
      return false
    })()`)
    if (!ready) throw new Error('首頁天空沒有在時限內完成繪製；Edge 可能無法建立 WebGL2。')
    await sleep(1500)

    const card = {
      ...size,
      ghostAt,
      inset,
      name: site.name,
      role: entry.role,
      tagline: entry.tagline,
      top: entry.top,
      pixelSize: entry.pixelSize,
    }
    const layout = await evaluate(`(async () => {
      const card = ${JSON.stringify(card)}
      const ghost = document.querySelector('[data-ghost]').getBoundingClientRect()
      const left = Math.round(ghost.x + scrollX - card.ghostAt.x)
      const top = Math.round(ghost.y + scrollY - card.ghostAt.y)

      const style = document.createElement('style')
      style.textContent = [
        'body * { visibility: hidden !important; animation: none !important; transition: none !important }',
        '#sky, #skySurface, [data-ghost], #ogCard, #ogCard * { visibility: visible !important }',
        '#ogCard { position: absolute; z-index: 100; pointer-events: none; text-align: left; color: var(--color-horizon-fg) }',
        '#ogCard > * { position: absolute; left: ' + card.inset + 'px; margin: 0; white-space: nowrap; text-shadow: 0 0 18px #05070b, 0 0 4px #05070bcc }',
        '#ogName { top: ' + card.top.name + 'px; font-size: 120px; line-height: 1; letter-spacing: -0.035em }',
        '#ogRole { top: ' + card.top.role + 'px; font-size: 30px; line-height: 1.3; font-weight: 500; letter-spacing: 0.025em; color: var(--color-horizon-light) }',
        '#ogTagline { top: ' + card.top.tagline + 'px; line-height: 1.25; --pixel-size: ' + card.pixelSize + 'px }',
      ].join('\\n')
      document.head.append(style)

      const box = document.createElement('div')
      box.id = 'ogCard'
      Object.assign(box.style, { left: left + 'px', top: top + 'px', width: card.width + 'px', height: card.height + 'px' })
      const line = (id, className, text) => {
        const element = document.createElement('p')
        element.id = id
        element.className = className
        element.textContent = text
        box.append(element)
        return element
      }
      const name = line('ogName', 'font-display', card.name)
      const role = line('ogRole', '', card.role)
      const tagline = line('ogTagline', 'pixel-text', '')
      for (const text of card.tagline) {
        const row = document.createElement('span')
        row.style.display = 'block'
        row.textContent = text
        tagline.append(row)
      }
      const pixelFont = card.pixelSize + 'px "TsungYing Pixel"'
      const pixelText = card.tagline.join('')
      document.body.append(box)

      await document.fonts.load(pixelFont, pixelText)
      await document.fonts.ready
      await new Promise((frame) => requestAnimationFrame(() => requestAnimationFrame(frame)))
      const pixelLoaded = document.fonts.check(pixelFont, pixelText)
      const rect = (element) => {
        const r = element.getBoundingClientRect()
        return { left: r.left + scrollX - left, right: r.right + scrollX - left, top: r.top + scrollY - top, bottom: r.bottom + scrollY - top }
      }
      return {
        clip: { x: left, y: top },
        pixelLoaded,
        ghost: rect(document.querySelector('[data-ghost]')),
        lines: { name: rect(name), role: rect(role), tagline: rect(tagline) },
      }
    })()`)

    if (!layout.pixelLoaded) throw new Error('像素字沒有載入，標語會改用系統字型。')
    const { clip, ghost, lines } = layout
    if (clip.x < 0 || clip.y < 0 || clip.x + size.width > viewport.width || clip.y + size.height > viewport.height) {
      throw new Error(`擷取範圍超出視窗：${JSON.stringify(clip)}`)
    }
    // 文字欄不可碰到幽靈，也不可超出四邊的安全範圍；文案變長時在這裡中止，而不是輸出排版壞掉的圖。
    for (const [key, box] of Object.entries(lines)) {
      if (box.left < safe || box.top < safe || box.bottom > size.height - safe || box.right > ghost.left - 24) {
        throw new Error(`「${key}」超出版面：${JSON.stringify(box)}，幽靈左緣 ${ghost.left}`)
      }
    }
    if (ghost.left < (size.width - size.height) / 2 || ghost.right > (size.width + size.height) / 2 || ghost.bottom > size.height - safe) {
      throw new Error(`幽靈不在 1:1 置中裁切或下緣的安全範圍內：${JSON.stringify(ghost)}`)
    }

    const shot = await page('Page.captureScreenshot', {
      format: 'jpeg',
      quality,
      clip: { ...clip, ...size, scale: 1 },
    })
    if (errors.length > 0) throw new Error(`頁面有錯誤：\n${errors.join('\n')}`)
    await writeFile(output, Buffer.from(shot.data, 'base64'))
    const bytes = (await stat(output)).size
    console.log(`已輸出 ${output}（${size.width}×${size.height}，${(bytes / 1024).toFixed(1)} KB）`)
    if (bytes > budget) console.warn(`檔案超過 ${budget / 1024} KB，請調低 quality。`)
    console.log(JSON.stringify({ ghost, lines }))
  } finally {
    client?.close()
    server.close()
    await closeEdge(tag)
    await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
    console.log('Edge 程序已全部關閉。')
  }
}

const wanted = process.argv.slice(2)
const unknown = wanted.filter((id) => !cards.some((card) => card.id === id))
if (unknown.length > 0) throw new Error(`沒有這個語言：${unknown.join('、')}（可用：${cards.map((card) => card.id).join('、')}）`)
for (const card of cards.filter(({ id }) => wanted.length === 0 || wanted.includes(id))) await buildCard(card)
