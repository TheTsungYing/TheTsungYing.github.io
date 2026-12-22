/**
 * 以無頭 Chrome 或 Edge 檢查建置結果的共用工具，只依賴 Node.js 內建模組（http、child_process、全域 WebSocket）。
 *
 * - serveDist：只聽 127.0.0.1、只提供輸出目錄底下的檔案；找不到的檔案回 404，瀏覽器會把它記成載入錯誤。
 * - launchBrowser：找本機或 CI runner 已安裝的瀏覽器，以 Chrome DevTools Protocol 連線。
 *   結束時依本次的設定檔路徑關閉所有相關程序（子程序不一定掛在主程序底下），確認沒有殘留，並刪除暫存的設定檔。
 */
import { spawn, spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { extname, join, normalize, sep } from 'node:path'

const CONTENT_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.glb': 'model/gltf-binary',
}

export const sleep = (ms) => new Promise((done) => setTimeout(done, ms))

/** 提供輸出目錄的靜態檔案伺服器，回傳 { origin, close }。 */
export async function serveDist(dist) {
  const server = createServer(async (request, response) => {
    let path
    try {
      path = decodeURIComponent(new URL(request.url ?? '/', 'http://localhost').pathname)
    } catch {
      response.writeHead(400).end()
      return
    }
    if (path.endsWith('/')) path += 'index.html'
    const file = normalize(join(dist, path))
    if (!file.startsWith(dist + sep)) {
      response.writeHead(403).end()
      return
    }
    try {
      const body = await readFile(file)
      response.writeHead(200, { 'content-type': CONTENT_TYPES[extname(file)] ?? 'application/octet-stream' }).end(body)
    } catch {
      response.writeHead(404).end()
    }
  })
  await new Promise((listening) => server.listen(0, '127.0.0.1', listening))
  const { port } = server.address()
  return { origin: `http://127.0.0.1:${port}`, close: () => new Promise((done) => server.close(done)) }
}

/** 依序找環境變數 BROWSER_PATH、Windows／macOS 的安裝路徑、Linux 的指令名稱。 */
function findBrowser() {
  const paths = [
    process.env.BROWSER_PATH,
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  ].filter(Boolean)
  const found = paths.find((path) => existsSync(path))
  if (found || process.platform === 'win32') return found
  for (const name of ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'microsoft-edge', 'microsoft-edge-stable']) {
    const result = spawnSync('sh', ['-c', `command -v ${name}`], { encoding: 'utf8' })
    const path = result.stdout.trim()
    if (result.status === 0 && path) return path
  }
  return undefined
}

/** 命令列含有本次設定檔路徑的瀏覽器程序。 */
function browserProcesses(tag) {
  if (process.platform === 'win32') {
    const result = spawnSync('powershell', ['-NoProfile', '-Command',
      `@(Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -like '*${tag}*' -and $_.Name -ne 'powershell.exe' } | ForEach-Object { $_.ProcessId }) -join ','`,
    ], { encoding: 'utf8' })
    return result.stdout.trim().split(',').filter(Boolean).map(Number)
  }
  const result = spawnSync('pgrep', ['-f', tag], { encoding: 'utf8' })
  return result.stdout.trim().split('\n').filter(Boolean).map(Number).filter((id) => id !== process.pid)
}

/** 最小的 CDP 用戶端：send 送出指令並等回覆，listeners 收事件。 */
async function connect(url) {
  const socket = new WebSocket(url)
  await new Promise((open, fail) => {
    socket.addEventListener('open', open, { once: true })
    socket.addEventListener('error', () => fail(new Error('無法連上瀏覽器的除錯介面')), { once: true })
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
  // 瀏覽器中途當掉時連線會關閉：讓等待中與之後的指令都失敗，檢查才會結束並回報，不會一直等下去。
  let closed = false
  const lost = (method) => new Error(`${method}：與瀏覽器的連線已中斷`)
  socket.addEventListener('close', () => {
    closed = true
    for (const { fail, method } of pending.values()) fail(lost(method))
    pending.clear()
  })
  const send = (method, params = {}, sessionId) =>
    new Promise((done, fail) => {
      if (closed) {
        fail(lost(method))
        return
      }
      const id = ++next
      pending.set(id, { done, fail, method })
      socket.send(JSON.stringify({ id, method, params, sessionId }))
    })
  return { send, listeners, close: () => socket.close() }
}

/**
 * 啟動無頭瀏覽器並開一個分頁。回傳 { name, page, evaluate, listeners, sessionId, close }；
 * close() 回傳結束後仍殘留的程序數（正常是 0）。
 */
export async function launchBrowser() {
  const executable = findBrowser()
  if (!executable) {
    throw new Error('找不到 Chrome 或 Edge，請以環境變數 BROWSER_PATH 指定瀏覽器執行檔的路徑。')
  }
  const profile = await mkdtemp(join(tmpdir(), 'check-site-browser-'))
  const tag = profile.split(/[\\/]/).pop()
  const args = [
    '--headless=new',
    '--remote-debugging-port=0',
    `--user-data-dir=${profile}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--hide-scrollbars',
    '--mute-audio',
    '--window-size=1280,900',
  ]
  // GitHub Actions 的 Ubuntu runner 以 AppArmor 限制非特權的 user namespace，Chrome 的沙箱可能無法啟動。
  // 這裡只載入本機 127.0.0.1 上自己的建置結果，因此只在 CI 的 Linux 上關閉沙箱。
  if (process.env.CI === 'true' && process.platform === 'linux') args.push('--no-sandbox')
  const browser = spawn(executable, [...args, 'about:blank'], { stdio: 'ignore' })
  browser.on('error', () => {})

  async function shutdown(client) {
    client?.close()
    let left = browserProcesses(tag)
    for (let attempt = 0; attempt < 6 && left.length > 0; attempt++) {
      for (const id of left) {
        try {
          process.kill(id, 'SIGKILL')
        } catch {
          // 程序已經結束。
        }
      }
      await sleep(400)
      left = browserProcesses(tag)
    }
    await rm(profile, { recursive: true, force: true }).catch(() => {})
    return left.length
  }

  let client
  try {
    let endpoint
    for (let i = 0; i < 150 && !endpoint; i++) {
      await sleep(100)
      try {
        const [port, path] = (await readFile(join(profile, 'DevToolsActivePort'), 'utf8')).split('\n')
        if (port && path) endpoint = `ws://127.0.0.1:${port}${path}`
      } catch {
        // 瀏覽器尚未寫出除錯埠。
      }
    }
    if (!endpoint) throw new Error('瀏覽器沒有在時限內開啟除錯介面')
    client = await connect(endpoint)
    const { targetId } = await client.send('Target.createTarget', { url: 'about:blank' })
    const { sessionId } = await client.send('Target.attachToTarget', { targetId, flatten: true })
    const page = (method, params) => client.send(method, params, sessionId)
    const evaluate = async (expression) => {
      const result = await page('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })
      if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text)
      return result.result.value
    }
    return {
      name: executable,
      page,
      evaluate,
      sessionId,
      listeners: client.listeners,
      close: () => shutdown(client),
    }
  } catch (error) {
    const left = await shutdown(client)
    if (left > 0) error.message += `（仍有 ${left} 個瀏覽器程序沒有結束）`
    throw error
  }
}
