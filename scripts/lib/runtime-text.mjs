/**
 * 瀏覽器檢查（check-site-browser.mjs）用的頁面內程式：非中文頁在執行後的 DOM 不含中文字。
 *
 * - SCAN：在頁面內執行的運算式，回傳 DOM 裡不在中文 `lang` 範圍內的中文字（文字節點與屬性值，網址類屬性除外），
 *   最多 SAMPLE 筆含上下文的例子。規則與 check-site.mjs 檢查建置輸出時相同；script 與 style 的內容不算頁面文字。
 * - INTERACTIONS：能自動觸發的主要互動，依序執行，每一步之後各掃描一次。每一步是頁面內執行的 async 函式本體，
 *   回傳一段說明（例如按了幾個按鈕）；找不到該區塊時回傳「略過」開頭的說明，由呼叫端記成失敗。
 *
 * 帶 `consoleLog` 的步驟（終端機）另外列出這一步會讓瀏覽器 console 依序多印哪幾件事，由呼叫端比對；
 * 中文頁也執行這幾步，確認兩種語言各印各的文字。`touchLog` 是觸控裝置上不同時的清單。
 *
 * 互動以 element.click() 與合成的指標事件觸發，不依賴元素是否在畫面內，也不需要真的移動滑鼠。
 */

/** 中文字（漢字）與中日韓標點、全形符號；與 check-site.mjs 相同。 */
const HAN = String.raw`[\p{Script=Han}\u3000-\u303f\uff00-\uffef]`
/** 值是網址的屬性；與 check-site.mjs 相同。 */
const URL_ATTRIBUTES = ['href', 'src', 'srcset', 'poster', 'action', 'cite', 'data-src']
const SAMPLE = 8

export const SCAN = `(() => {
  const han = new RegExp(${JSON.stringify(HAN)}, 'u')
  const urls = new Set(${JSON.stringify(URL_ATTRIBUTES)})
  const chinese = (element) => /^zh\\b/i.test(element?.closest('[lang]')?.getAttribute('lang') ?? '')
  const name = (element) => element.tagName.toLowerCase()
    + (element.id ? '#' + element.id : '')
    + (element.classList.length ? '.' + [...element.classList].slice(0, 2).join('.') : '')
  const found = []
  const report = (where, value) => {
    const index = value.search(han)
    found.push(where + '：「' + value.slice(Math.max(0, index - 12), index + 24).replace(/\\s+/g, ' ').trim() + '」')
  }
  const walker = document.createTreeWalker(document.documentElement, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT)
  for (let node = walker.currentNode; node; node = walker.nextNode()) {
    if (node.nodeType === Node.TEXT_NODE) {
      const parent = node.parentElement
      if (!parent || ['SCRIPT', 'STYLE', 'NOSCRIPT'].includes(parent.tagName)) continue
      if (han.test(node.data) && !chinese(parent)) report('<' + name(parent) + '> 的文字', node.data)
      continue
    }
    if (chinese(node)) continue
    for (const attribute of node.attributes) {
      if (!urls.has(attribute.name) && han.test(attribute.value)) report('<' + name(node) + ' ' + attribute.name + '>', attribute.value)
    }
    // 表單欄位目前的值不在屬性裡（例如輸入後的文字），另外檢查。
    if ('value' in node && typeof node.value === 'string' && han.test(node.value)) report('<' + name(node) + '> 的值', node.value)
  }
  return { count: found.length, sample: found.slice(0, ${SAMPLE}) }
})()`

/** 頁面內共用的小工具，放在每一步的函式本體前面。 */
const HELPERS = `
  const wait = (ms) => new Promise((done) => setTimeout(done, ms))
  const until = async (test, ms = 8000) => {
    for (const end = Date.now() + ms; Date.now() < end; await wait(100)) if (test()) return true
    return false
  }
  const exhibit = async (selector) => {
    const box = document.querySelector(selector)
    if (!box) return undefined
    box.scrollIntoView({ block: 'center', behavior: 'instant' })
    await until(() => box.dataset.state === 'live' || box.dataset.state === 'failed')
    return box
  }
  const clickAll = async (buttons, ms) => {
    for (const button of buttons) {
      button.click()
      await wait(ms)
    }
    return buttons.length
  }
`

/** 終端機各步驟共用：開啟、送出一行指令，以及讀取輸出。頁面沒有終端機時 `openTerminal` 回傳 false。 */
const TERMINAL = `
  const touch = matchMedia('(pointer: coarse)').matches
  const dialogOpen = () => document.querySelector('dialog.term[open]')
  const docked = () => document.querySelector('dialog.term[open][data-docked]:not(:modal)')
  const openTerminal = async () => {
    await until(() => !dialogOpen(), 3000)
    document.querySelector('.ending-term')?.click()
    return until(dialogOpen)
  }
  const field = () => document.querySelector('.term-input')
  const submit = () => document.querySelector('.term-line').requestSubmit()
  const enter = (command) => {
    field().value = command
    submit()
  }
  const lines = () => [...document.querySelectorAll('.term-log p')].map((row) => row.textContent)
  const expect = (ok, message) => {
    if (!ok) throw new Error(message)
  }
`

/** 自己排路線的每一種說明：還沒開始、排到一半（單複數各一），以及四種檢查結果。 */
const OWN_ROUTES = [
  ['起點', ''],
  ['剩兩座', 'B'],
  ['剩一座', 'BC'],
  ['一樣短', 'BCD'],
  ['繞遠路', 'CBD'],
  ['重複又漏站', 'BCB'],
  ['太早回到起點', 'BA'],
]

export const INTERACTIONS = [
  {
    name: '開觀測面板、切換每個場景、播放與暫停今晚',
    run: `
      const toggle = document.querySelector('#profile-sky')
      if (!toggle) return '略過：找不到觀測面板'
      window.scrollTo(0, 0)
      await until(() => !toggle.disabled)
      if (toggle.getAttribute('aria-expanded') !== 'true') toggle.click()
      await wait(600)
      const scenes = await clickAll([...document.querySelectorAll('#events button')], 500)
      const tonight = document.querySelector('#tonight')
      if (tonight && !tonight.hidden) {
        tonight.click()
        await wait(1200)
        tonight.click()
        await wait(300)
      }
      return '場景 ' + scenes + ' 個'
    `,
  },
  {
    name: '路線展示的每條路線',
    run: `
      const box = await exhibit('.exhibit.bridge')
      if (!box) return '略過：找不到路線展示'
      return '路線 ' + await clickAll([...box.querySelectorAll('.pick-route button')], 900) + ' 條，狀態 ' + box.dataset.state
    `,
  },
  ...OWN_ROUTES.map(([name, stops]) => ({
    name: `自己排路線：${name}`,
    run: `
      const box = await exhibit('.exhibit.bridge')
      if (!box) return '略過：找不到路線展示'
      // 先回到預設路線，再點 A 從起點開始。
      box.querySelector('.pick-route button').click()
      const pads = [...'A${stops}'].map((city) => box.querySelector('.tour-cities [data-city="' + city + '"]'))
      if (pads.includes(null)) return '略過：找不到城市按鈕'
      await clickAll(pads, 150)
      return '${name} ' + box.querySelector('.visit-order').textContent
    `,
  })),
  {
    name: '量測展示的每個量測項目',
    run: `
      const box = await exhibit('.exhibit.workshop')
      if (!box) return '略過：找不到量測展示'
      return '量測 ' + await clickAll([...box.querySelectorAll('.pick-size button')], 700) + ' 項，狀態 ' + box.dataset.state
    `,
  },
  {
    name: '快取展示的每個情境、進階模擬與滑桿',
    run: `
      const box = await exhibit('.exhibit.cache-lab')
      if (!box) return '略過：找不到快取展示'
      const scenarios = await clickAll([...box.querySelectorAll('.scenarios button')], 1800)
      const tune = box.querySelector('details.tune')
      if (tune) tune.open = true
      await wait(200)
      const choices = await clickAll([...box.querySelectorAll('.cache-choice button')], 300)
      const range = box.querySelector('input[type="range"]')
      // 涵蓋整分鐘、不足一分鐘與超過預設效期的時間。
      for (const value of ['0', '125', '305', '360']) {
        range.value = value
        range.dispatchEvent(new Event('input', { bubbles: true }))
        await wait(200)
      }
      box.querySelector('.again')?.click()
      await wait(1800)
      return '情境 ' + scenarios + ' 個、快取選項 ' + choices + ' 個，狀態 ' + box.dataset.state
    `,
  },
  {
    name: '水族箱的短片、原始截圖、進入 3D 後餵食與輕敲',
    run: `
      const box = await exhibit('.exhibit.tank-lab')
      if (!box) return '略過：找不到水族箱'
      const movie = box.querySelector('.movie-toggle')
      movie?.click()
      await wait(400)
      movie?.click()
      await wait(400)
      const scenes = await clickAll([...box.querySelectorAll('.scene-picker button')], 300)
      box.querySelector('.return-video')?.click()
      await wait(300)
      box.querySelector('.enter-tank')?.click()
      const entered = await until(() => !box.querySelector('.live-tank')?.hidden || /failed|unsupported/.test(box.dataset.state ?? ''), 20000)
      await wait(1500)
      const actions = await clickAll([...box.querySelectorAll('.give, .tap, .tank-focus, .tank-focus, .give, .start-over')], 900)
      return '原始截圖 ' + scenes + ' 張、3D ' + (entered ? '已進入' : '未進入') + '、操作 ' + actions + ' 次，狀態 ' + box.dataset.state
    `,
  },
  {
    name: '貢獻格子：點幾天、戳幽靈與拖曳',
    run: `
      const root = document.querySelector('.activity')
      if (!root) return '略過：沒有貢獻格子'
      root.scrollIntoView({ block: 'center', behavior: 'instant' })
      const svg = root.querySelector('.activity-grid')
      const ghost = root.querySelector('.activity-ghost')
      // 等幽靈開場結束（模組延後載入，開場約數秒）。
      await until(() => root.dataset.live !== undefined && root.dataset.intro === undefined, 15000)
      await wait(1000)
      const box = svg.getBoundingClientRect()
      let clicks = 0
      for (const [fx, fy] of [[0.98, 0.9], [0.5, 0.5], [0.02, 0.1], [0.75, 0.3], [0.3, 0.7]]) {
        const at = { clientX: box.left + box.width * fx, clientY: box.top + box.height * fy, bubbles: true }
        svg.dispatchEvent(new PointerEvent('pointermove', { ...at, pointerType: 'mouse' }))
        svg.dispatchEvent(new MouseEvent('click', at))
        clicks += 1
        await wait(1500)
      }
      const poke = async (n) => {
        const g = ghost.getBoundingClientRect()
        const at = { clientX: g.left + g.width / 2, clientY: g.top + g.height / 2, bubbles: true, isPrimary: true, pointerId: 7, pointerType: 'mouse', button: 0 }
        for (let i = 0; i < n; i++) {
          ghost.dispatchEvent(new PointerEvent('pointerdown', at))
          ghost.dispatchEvent(new PointerEvent('pointerup', at))
          await wait(250)
        }
      }
      await poke(1)
      await wait(1200)
      await poke(4)
      await wait(1500)
      await poke(1)
      await wait(1200)
      const g = ghost.getBoundingClientRect()
      const from = { clientX: g.left + g.width / 2, clientY: g.top + g.height / 2, bubbles: true, isPrimary: true, pointerId: 8, pointerType: 'mouse', button: 0 }
      ghost.dispatchEvent(new PointerEvent('pointerdown', from))
      ghost.dispatchEvent(new PointerEvent('pointermove', { ...from, clientX: from.clientX - 60, clientY: from.clientY + 10 }))
      await wait(400)
      ghost.dispatchEvent(new PointerEvent('pointerup', { ...from, clientX: from.clientX - 60, clientY: from.clientY + 10 }))
      await wait(1500)
      return '點格子 ' + clicks + ' 次、戳與拖曳幽靈'
    `,
  },
  {
    name: '展開所有專案細節與區塊清單',
    run: `
      const list = [...document.querySelectorAll('details')]
      for (const details of list) details.open = true
      await wait(500)
      return '展開 ' + list.length + ' 個'
    `,
  },
  {
    name: '終端機：每一個指令，含用法說明、找不到與藏起來的',
    consoleLog: ['opened', 'command', 'sudo', 'rm'],
    run: `
      const button = document.querySelector('.ending-term')
      if (!button) return '略過：找不到終端機按鈕'
      const open = async () => {
        await until(() => !document.querySelector('dialog.term[open]'), 3000)
        button.click()
        return until(() => document.querySelector('dialog.term[open]'))
      }
      if (!await open()) return '略過：終端機沒有開啟'
      const log = document.querySelector('.term-log')
      const enter = (command) => {
        document.querySelector('.term-input').value = command
        document.querySelector('.term-line').requestSubmit()
      }
      const names = [...document.querySelectorAll('#projects article[data-project]')].map((card) => card.dataset.project)
      const install = document.querySelector('#projects [data-install] code')?.textContent ?? 'pip install x'
      // 留在終端機裡的指令。
      const stay = ['help', 'ls', 'ls -a', 'ls projects', 'ls role', 'ls nope', 'cd ..', 'cd nope', 'cd ghost.txt', 'cd humans.txt', 'ls humans.txt', 'cd a b',
        'whoami', 'contact', 'cat', 'cat ghost.txt', 'cat llms.txt', 'cat humans.txt', 'cat .env', 'cat projects', 'cat nope',
        ...names.map((name) => 'cat projects/' + name), 'ghost', 'ghost x', 'ghost goto', 'ghost goto abc', 'ghost hint', 'git log', 'git push',
        // sudo 與 rm 各打兩次：console 的紀錄只能各有一行。
        'pwd', 'sudo rm', 'rm -rf /', 'sudo', 'rm', 'nope', 'sky', 'sky 2026-02-30', 'sky 3000-01-01', 'moon', 'open', 'open nope', 'flow', 'neofetch', 'pip install nope', install,
        'ghostsay', 'ghostsay hello', 'ghostsay ' + 'x'.repeat(60), 'vim', 'emacs', 'nano', 'code', 'claude', 'codex', 'achievements',
        'man', 'man sky', 'man pip', 'man nope', 'man vim', 'history', 'date', 'test']
      const silent = []
      for (const command of stay) {
        const before = log.childElementCount
        enter(command)
        // 第一行是回顯的指令；另外至少要有一行回應。
        if (!await until(() => log.childElementCount >= before + 2, 5000)) silent.push(command)
      }
      await wait(1600)
      // 操控頁面的指令：印出一行後停靠在畫面底部，接著就能打下一個；觸控裝置則是關閉後前往。輸出留在 DOM 裡，結束後再掃描。
      const touch = matchMedia('(pointer: coarse)').matches
      const docked = () => document.querySelector('dialog.term[open][data-docked]:not(:modal)')
      const wrong = []
      // 首頁的天空建立不起來時（沒有 WebGL 2，例如 CI 的無頭瀏覽器），sky 只回一句說明、不動頁面，也就不停靠。
      // 天空建立成功才會顯示畫布（hero/controls.ts 的 init 與 fallback）。
      const skyReady = document.querySelector('#skySurface')?.hidden === false
      const leave = ['sky 2000-01-01', 'sky 12/25', 'sky night', 'sky meteor', 'sky now', 'feed', 'open ' + names[0], 'flow play', 'ghost sleep']
      for (const command of leave) {
        if (touch) await open()
        const before = log.childElementCount
        enter(command)
        if (!await until(() => log.childElementCount >= before + 2, 5000)) silent.push(command)
        const still = !skyReady && command.startsWith('sky ')
        if (!touch && !still && !await until(docked, 3000)) wrong.push(command + ' 沒有停靠')
        await wait(500)
      }
      if (!touch) {
        // 天空真的切到指定的日期；短回應不展開。
        enter('sky 2000-01-01')
        if (skyReady && !await until(() => document.querySelector('#horizon #when')?.value === '2000-01-01', 3000)) wrong.push('sky 2000-01-01 沒有切換日期')
        await wait(500)
        const before = log.childElementCount
        enter('date')
        // 回顯、現在的時間，以及天空顯示的時刻；天空不能用時沒有最後那一行。
        if (!await until(() => log.childElementCount >= before + (skyReady ? 3 : 2), 3000)) wrong.push(skyReady ? 'date 沒有印出天空的時刻' : 'date 沒有回應')
        await wait(300)
        // 天空不能用時，前面那句較長的說明在窄畫面放不進停靠高度，終端機已經展開，這一項不適用。
        if (skyReady && !docked()) wrong.push('date 不該展開')
        // 停靠時輸出很長的指令回到完整大小；展開按鈕也是。
        enter('help')
        if (!await until(() => document.querySelector('dialog.term:modal:not([data-docked])'), 3000)) wrong.push('help 沒有展開')
        enter('cd')
        await until(docked, 3000)
        await wait(300)
        document.querySelector('.term-expand').click()
        if (!await until(() => document.querySelector('dialog.term:modal:not([data-docked])'), 3000)) wrong.push('展開按鈕沒有作用')
        document.querySelector('.term-close').click()
      }
      if (!await until(() => !document.querySelector('dialog.term[open]'), 3000)) wrong.push('沒有關閉')
      if (wrong.length) throw new Error('終端機的停靠狀態不對：' + wrong.join('、'))
      if (silent.length) throw new Error('終端機沒有回應：' + silent.join('、'))
      return '指令 ' + (stay.length + leave.length) + ' 個、輸出 ' + log.childElementCount + ' 行'
    `,
  },
  {
    // 位置是隨機的，但不會連續兩次相同：一直換到四處都出現過為止，不需要另外提供指定位置的做法。
    name: '終端機：找幽靈，四個位置都躲過、提示、找到與成就',
    // 前一步已經找到其他彩蛋，這裡找到最後一個。
    consoleLog: ['ghost', 'eggs'],
    run: `${TERMINAL}
      if (!await openTerminal()) return '略過：終端機沒有開啟'
      // 記錄有行數上限，前面的步驟可能已經填滿；清空後才能以行數判斷有沒有印出來。
      enter('clear')
      // 等上一步的平滑捲動停下來，才量得出 ghost hide 有沒有捲動頁面。
      let still = NaN
      await until(() => scrollY === still || (still = scrollY, false))
      const ghosts = () => document.querySelectorAll('.seek-ghost:not([aria-disabled])')
      const seen = new Set()
      let previous
      let tries = 0
      while (seen.size < 4 && tries < 60) {
        tries += 1
        const top = scrollY
        enter('ghost hide')
        expect(await until(() => ghosts().length === 1 && ghosts()[0].closest('section').id !== previous, 8000), '幽靈沒有躲到新的地方')
        const { id } = ghosts()[0].closest('section')
        previous = id
        await until(() => touch ? !dialogOpen() : docked(), 3000)
        expect(touch || docked(), 'ghost hide 沒有停靠')
        expect(scrollY === top, 'ghost hide 捲動了頁面')
        if (touch) await openTerminal()
        await wait(250)
        enter('ghost hint')
        // 首頁第一屏沒有路徑按鈕，提示是家目錄；補上後面的標點，才不會把 ~/projects 也算進去。
        const path = id === 'horizon' ? '~' : document.querySelector('#' + id + ' .section-path').textContent
        expect(new RegExp(path + '[，.]').test(lines().at(-1)), 'ghost hint 沒有回答 ' + path)
        expect(touch || docked(), 'ghost hint 不該展開')
        seen.add(id)
      }
      expect(seen.size === 4, '只躲過 ' + [...seen].join('、'))
      if (touch) {
        document.querySelector('.term-close').click()
        await until(() => !dialogOpen(), 3000)
      }
      const [ghost] = ghosts()
      const box = ghost.getBoundingClientRect()
      expect(box.width >= 44 && box.height >= 44, '可點範圍小於 44×44')
      expect(ghost.tabIndex === 0 && ghost.getAttribute('aria-label'), '幽靈不能用鍵盤找到或沒有名稱')
      const before = lines().length
      ghost.click()
      expect(document.querySelector('.seek [role="status"]').textContent && document.querySelector('.seek-bubble'), '找到之後幽靈沒有說話')
      expect(lines().length > before, '找到之後終端機沒有印出來')
      expect(localStorage.getItem('tsungying:terminal:found').includes('seeker'), '沒有解鎖成就')
      // 停留期間掃描得到對話框的文字，之後整組移除。
      expect(await until(() => !document.querySelector('.seek'), 6000), '找到之後幽靈沒有離開')
      if (!dialogOpen()) await openTerminal()
      enter('ghost hint')
      enter('achievements')
      document.querySelector('.term-close').click()
      await until(() => !dialogOpen(), 3000)
      return '找幽靈 ' + tries + ' 次走完四個位置'
    `,
  },
  {
    name: '終端機：導覽，走完五步、三種離開的方式',
    consoleLog: ['tour'],
    touchLog: [],
    run: `${TERMINAL}
      if (!await openTerminal()) return '略過：終端機沒有開啟'
      // 記錄有行數上限，前面的步驟可能已經填滿；清空後才能以行數判斷有沒有印出來。
      enter('clear')
      const step = (at) => until(() => field().value && lines().at(-1).startsWith(at + '/5 '), 8000)
      if (touch) {
        const before = lines().length
        enter('tour')
        expect(lines().length === before + 2 && !field().value, '觸控裝置上不該開始導覽')
        document.querySelector('.term-close').click()
        await until(() => !dialogOpen(), 3000)
        return '觸控裝置：只回說明'
      }
      // 照預填的一路送出。
      enter('tour')
      const sent = []
      for (let at = 1; at <= 5; at++) {
        expect(await step(at), '導覽沒有進到第 ' + at + ' 步')
        sent.push(field().value)
        submit()
        await wait(300)
      }
      expect(await until(() => !/^\\d\\/5 /.test(lines().at(-1)) && lines().at(-1).includes('achievements'), 8000), '導覽沒有收尾')
      expect(!field().value, '導覽結束後輸入列不是空的')
      const first = document.querySelector('#projects article[data-project]').dataset.project
      expect(sent.join() === ['ls projects', 'open ' + first, 'flow play', 'sky night', 'sky meteor'].join(), '導覽的指令不對：' + sent.join())
      // q：不當作指令執行。
      enter('tour')
      await step(1)
      const before = lines().length
      // 預填的指令是全選的：直接打 q 會取代它。
      expect(field().selectionStart === 0 && field().selectionEnd === field().value.length, '預填的指令沒有全選')
      enter('q')
      const ended = lines().at(-1)
      expect(lines().length === before + 2 && !field().value, 'q 沒有結束導覽')
      // 改成別的指令：照常執行，再說導覽結束。
      enter('tour')
      await step(1)
      enter('pwd')
      expect(await until(() => lines().at(-1) === ended, 3000) && lines().at(-2).startsWith('/home/'), '改打別的指令沒有結束導覽')
      submit()
      await wait(200)
      expect(!field().value, '離開之後還在預填指令')
      // Esc：關閉終端機，再開啟時輸入列是空的。
      enter('tour')
      await step(1)
      field().dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
      expect(await until(() => !dialogOpen(), 3000), 'Esc 沒有關閉終端機')
      await openTerminal()
      expect(!field().value && lines().at(-1) === ended, 'Esc 沒有結束導覽')
      document.querySelector('.term-close').click()
      await until(() => !dialogOpen(), 3000)
      return '導覽：' + sent.join('、')
    `,
  },
]

/** 把一步互動包成頁面內執行的運算式。 */
export const interaction = (step) => `(async () => {${HELPERS}${step.run}})()`
