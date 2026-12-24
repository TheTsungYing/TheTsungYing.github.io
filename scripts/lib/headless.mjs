/**
 * 以無頭 Chrome 或 Edge 檢查建置結果的共用工具，只依賴 Node.js 內建模組（http、child_process、全域 WebSocket）。
 *
 * - serveDist：只聽 127.0.0.1、只提供輸出目錄底下的檔案；找不到的檔案回 404，瀏覽器會把它記成載入錯誤。
 * - launchBrowser：找本機或 CI runner 已安裝的瀏覽器，以 Chrome DevTools Protocol 連線。
 * - startBrowser：啟動瀏覽器程序並負責關閉它，launchBrowser 與 build-og-image.mjs 共用。
 *   關閉時先直接結束啟動的程序與它的整棵程序樹，再依本次的設定檔路徑查詢並結束其餘的程序
 *   （子程序不一定掛在主程序底下）。只有查詢成功而且結果為 0 才算關閉完成；查詢失敗、逾時或仍有殘留都會丟出例外。
 *   以例外、process.exit() 或 Ctrl+C 結束時，也會關閉還在執行的瀏覽器。
 */
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, rmSync } from 'node:fs'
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
  const close = () =>
    new Promise((done) => {
      server.close(done)
      // 瀏覽器沒有關掉時連線會一直開著；主動切斷，close() 才會完成。
      server.closeAllConnections()
    })
  return { origin: `http://127.0.0.1:${port}`, close }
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

/** 外部指令的時間上限（毫秒）。CPU 滿載時 PowerShell 可能要十幾秒才啟動，所以查詢留得比較長。 */
const TIMEOUT = { query: 30_000, kill: 15_000 }

/** 還沒確認結束的瀏覽器：子程序 → 暫存設定檔的路徑。 */
const running = new Map()

const profileTag = (profile) => profile.split(/[\\/]/).pop()

/**
 * 命令列含有 tag 的瀏覽器程序。無法判定時丟出例外，不回傳空陣列：「查不到」不等於「沒有」。
 *
 * Windows 的 CIM 查詢失敗時，PowerShell 仍可能以 0 結束且沒有輸出，所以不能只看結束碼。
 * 查詢結果必須包含目前的 node 程序與它的命令列，並印出 ok 開頭的一行，才算查詢成功。
 */
function browserProcesses(tag) {
  const windows = process.platform === 'win32'
  const [command, args] = windows
    ? ['powershell', ['-NoProfile', '-NonInteractive', '-Command', [
        "$ErrorActionPreference = 'Stop'",
        '$all = @(Get-CimInstance Win32_Process)',
        `if (-not ($all | Where-Object { $_.ProcessId -eq ${process.pid} -and $_.CommandLine })) { exit 3 }`,
        `'ok ' + (@($all | Where-Object { $_.CommandLine -like '*${tag}*' -and $_.ProcessId -ne $PID } | ForEach-Object { $_.ProcessId }) -join ' ')`,
      ].join('; ')]]
    : ['pgrep', ['-f', tag]]
  const result = spawnSync(command, args, { encoding: 'utf8', timeout: TIMEOUT.query, killSignal: 'SIGKILL', windowsHide: true })
  if (result.error) {
    throw new Error(result.error.code === 'ETIMEDOUT' ? `${command} 超過 ${TIMEOUT.query / 1000} 秒沒有回應` : result.error.message)
  }
  // pgrep 以 1 表示沒有符合的程序，其他非 0 的結束碼才是錯誤。
  if (result.status !== 0 && (windows || result.status !== 1)) {
    throw new Error(`${command} 的結束碼是 ${result.status ?? result.signal}`)
  }
  const output = result.stdout.trim()
  if (windows && !/^ok( \d+)*$/.test(output)) throw new Error(`${command} 沒有回傳查詢結果`)
  return (output.match(/\d+/g) ?? []).map(Number).filter((id) => id !== process.pid)
}

const isAlive = (browser) => browser.pid !== undefined && browser.exitCode === null && browser.signalCode === null

/** 直接結束啟動的程序與它的整棵程序樹，不需要先查詢。子程序還在時作業系統不會重用它的 pid。 */
function killTree(browser) {
  if (!isAlive(browser)) return
  if (process.platform === 'win32') {
    spawnSync('taskkill', ['/PID', String(browser.pid), '/T', '/F'], { stdio: 'ignore', timeout: TIMEOUT.kill, windowsHide: true })
  } else {
    // 以 detached 啟動，瀏覽器是自己的程序群組的組長。
    killProcess(-browser.pid)
  }
  // taskkill 失敗或逾時的時候，至少結束主程序。
  browser.kill('SIGKILL')
}

function killProcess(id) {
  try {
    process.kill(id, 'SIGKILL')
  } catch {
    // 程序已經結束。
  }
}

/** 無法確認關閉完成時的訊息，附上手動清理需要的標籤與指令。 */
function cleanupMessage(reason, tag) {
  const command = process.platform === 'win32'
    ? `Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -like '*${tag}*' -and $_.ProcessId -ne $PID } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force }`
    : `pkill -9 -f ${tag}`
  return `${reason}。設定檔資料夾的標籤：${tag}；手動清理：${command}`
}

/** node 結束前的最後一次清理。exit 事件裡只能做同步的工作。 */
function cleanUpOnExit() {
  for (const browser of running.keys()) killTree(browser)
  for (const profile of running.values()) {
    const tag = profileTag(profile)
    try {
      let left = browserProcesses(tag)
      for (let attempt = 0; attempt < 3 && left.length > 0; attempt++) {
        for (const id of left) killProcess(id)
        left = browserProcesses(tag)
      }
      if (left.length > 0) console.error(cleanupMessage(`仍有 ${left.length} 個瀏覽器程序沒有結束`, tag))
    } catch (error) {
      console.error(cleanupMessage(`無法確認瀏覽器是否已經關閉（${error.message}）`, tag))
    }
    try {
      rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
    } catch {
      // 暫存的設定檔刪不掉不影響結果。
    }
  }
}

let exitHandled = false
function handleExit() {
  if (exitHandled) return
  exitHandled = true
  process.on('exit', cleanUpOnExit)
  // 收到訊號時預設會直接終止，不觸發 exit 事件；改成呼叫 process.exit()，結束碼依慣例為 128 加訊號編號。
  for (const [signal, code] of [['SIGINT', 130], ['SIGTERM', 143], ['SIGHUP', 129]]) {
    process.on(signal, () => process.exit(code))
  }
}

/**
 * 以新的暫存設定檔啟動瀏覽器，回傳 { profile, stop }。
 * stop() 確認所有程序都結束後才完成；仍有殘留或無法確認時丟出例外。
 */
export async function startBrowser(executable, args, prefix) {
  const profile = await mkdtemp(join(tmpdir(), prefix))
  const tag = profileTag(profile)
  handleExit()
  const browser = spawn(executable, [`--user-data-dir=${profile}`, ...args, 'about:blank'], {
    stdio: 'ignore',
    detached: process.platform !== 'win32',
  })
  running.set(browser, profile)
  browser.on('error', () => {})
  // 瀏覽器還在時 node 也能退出；退出前由 cleanUpOnExit 結束它。
  browser.unref()

  async function stop() {
    let left = []
    let failure
    let failures = 0
    for (let attempt = 0; attempt < 7 && failures < 3; attempt++) {
      killTree(browser)
      for (const id of left) killProcess(id)
      await sleep(400)
      try {
        left = browserProcesses(tag)
        failure = undefined
        if (left.length === 0 && !isAlive(browser)) break
      } catch (error) {
        // 負載高時查詢可能只是暫時失敗，最多試三次。上一輪的 pid 可能已被別的程序重用，不再沿用。
        left = []
        failure = error
        failures += 1
      }
    }
    await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }).catch(() => {})
    // 主程序還在的話留在 running，node 結束前會再試一次。
    if (!isAlive(browser)) running.delete(browser)
    if (failure) throw new Error(cleanupMessage(`無法確認瀏覽器是否已經關閉（${failure.message}）`, tag))
    const count = Math.max(left.length, isAlive(browser) ? 1 : 0)
    if (count > 0) throw new Error(cleanupMessage(`瀏覽器結束後仍有 ${count} 個程序沒有結束`, tag))
  }

  return { profile, stop }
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
 * close() 確認沒有殘留的程序後回傳 0，仍有殘留或無法確認時丟出例外。
 */
export async function launchBrowser() {
  const executable = findBrowser()
  if (!executable) {
    throw new Error('找不到 Chrome 或 Edge，請以環境變數 BROWSER_PATH 指定瀏覽器執行檔的路徑。')
  }
  const args = [
    '--headless=new',
    '--remote-debugging-port=0',
    '--no-first-run',
    '--no-default-browser-check',
    '--hide-scrollbars',
    '--mute-audio',
    '--window-size=1280,900',
  ]
  // GitHub Actions 的 Ubuntu runner 以 AppArmor 限制非特權的 user namespace，Chrome 的沙箱可能無法啟動。
  // 這裡只載入本機 127.0.0.1 上自己的建置結果，因此只在 CI 的 Linux 上關閉沙箱。
  if (process.env.CI === 'true' && process.platform === 'linux') args.push('--no-sandbox')
  const { profile, stop } = await startBrowser(executable, args, 'check-site-browser-')

  async function shutdown(client) {
    client?.close()
    await stop()
    return 0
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
    await shutdown(client).catch((failure) => {
      error.message += `；${failure.message}`
    })
    throw error
  }
}
