# TheTsungYing.github.io

TsungYing 的個人作品集網站，以 Astro、React（只在建置時渲染）、Tailwind CSS v4 與 TypeScript 建置為靜態網站，發佈於 GitHub Pages：<https://thetsungying.github.io/>

## 開發指令

需要 Node.js 24（版本記錄於 `.nvmrc`）與 npm。

| 指令 | 用途 |
| --- | --- |
| `npm ci` | 依 `package-lock.json` 安裝相依套件 |
| `npm run dev` | 啟動開發伺服器（`astro dev`，預設 <http://localhost:4321/>） |
| `npm run lint` | 以 oxlint 檢查 `.ts`／`.tsx` |
| `npm run typecheck` | 以 `astro check` 執行型別檢查，涵蓋 `.astro`、`.ts`、`.tsx` |
| `npm run build` | 型別檢查後建置至 `dist/`，包含 `index.html`、`404.html`、`sitemap-index.xml`、`sitemap-0.xml`、`robots.txt`、`llms.txt` 與 `humans.txt`；英文頁在 `en/`，同樣有自己的 `index.html`、`llms.txt` 與 `humans.txt`；GitHub 個人頁引用的貢獻格子動畫在 `profile/` |
| `npm run preview` | 在本機預覽 `dist/` 的建置結果 |
| `npm run check:site` | 建置結果的靜態檢查（不需要瀏覽器），見下方「建置結果的檢查」 |
| `npm run check:browser` | 以無頭 Chrome 或 Edge 檢查三種寬度的橫向捲動與 console 錯誤 |

`astro check`（`@astrojs/check`）目前不支援 TypeScript 7，因此 `typescript` 固定在 6.x。

### 建置結果的檢查

兩支檢查都讀 `npm run build` 產生的 `dist/`，只依賴 Node.js 內建模組，任何一項不通過時結束碼為 1。CI 在建置之後依序執行，失敗時不上傳、不部署。

- `npm run check:site`（`scripts/check-site.mjs`）：靜態解析每一個 HTML 檔。頁內錨點（`href="#…"`）都有對應的 id；指向本站的 `href`、`src`、`srcset`、`poster`、head 的圖片網址與 CSS 的 `url()` 檔案都存在；全頁一個 h1、標題階層不跳級；連到其他網站的連結都有 `rel="noreferrer"`（mailto 與站內連結除外）；og:image 宣告的寬高、icon 的 `sizes` 與 `<img>` 宣告的寬高比和圖檔相同。另外依 `src/data/locales.ts` 檢查各語言頁：`<html lang>` 相符；非中文的語言頁，文字、屬性值與 JSON-LD 都不含中文字與全形標點（標了中文 `lang` 的元素除外）；每種語言都有 `llms.txt` 與 `humans.txt`，首頁開頭都有給看原始碼的人的註解；未公開的語言頁有 `noindex`、不在 sitemap、沒有被其他頁面連結；canonical 與 og:url 是自己的網址；已公開的語言超過一種時，每一頁的 hreflang 與語言切換連結都列出其他語言。
- `npm run check:browser`（`scripts/check-site-browser.mjs`）：以本機的 127.0.0.1 提供 `dist/`，用無頭瀏覽器透過 DevTools Protocol 開啟每一頁，在 320、768、1280 寬由上到下捲過整頁，確認沒有橫向捲動、console 沒有錯誤（含資源 404），以及 console 印出的訊息：有終端機的頁面在載入時印出提示剛好一次，之後每個事件各多印一行、不重複；404 頁只印自己的那一則。每種寬度各開一個瀏覽器同時進行。瀏覽器依序找環境變數 `BROWSER_PATH`、本機安裝的 Edge 或 Chrome、Linux 的 `google-chrome` 等指令；CI 使用 runner 內建的 Google Chrome，在 CI 的 Linux 上關閉 Chrome 的沙箱（只載入本機的建置結果）。結束時直接關閉啟動的瀏覽器與它的整棵程序樹，再依本次的暫存設定檔查詢並確認沒有殘留；仍有殘留、查詢失敗或逾時都算不通過，並印出手動清理用的標籤與指令。

### GitHub 貢獻格子

「開發方式」區塊結尾的 GitHub 貢獻格子（最近 27 週）於建置時向 GitHub GraphQL API 取得，需要環境變數 `GITHUB_TOKEN`。沒有設定、請求失敗或回傳格式不符時，建置照常完成，頁面不輸出這一塊，建置紀錄會印一行 `[activity]` 開頭的警告。

權杖只用來查詢帳號的貢獻日曆（每日次數與等級），不查詢任何 repo。

### GitHub 個人頁的貢獻格子動畫

建置時另外輸出 `dist/profile/contributions-dark.svg` 與 `dist/profile/contributions-light.svg`，由 GitHub 個人頁的 README 以網站的絕對網址引用，跟著網站每天重建更新。內容是最近一年的貢獻格子：橘色游標先掃過，有貢獻的格子以草稿色出現；幽靈跟在後面飛過，經過的那一週跳一下、變成正式的等級顏色。動畫只播一次，之後只有幽靈小幅飄動；「減少動態」與不播動畫的環境看到的是完整的格子。

- 端點是 `src/pages/profile/contributions-[theme].svg.ts`，畫面與時序在 `src/profile/contributions.ts`；幽靈、配色與畫方格的函式在 `src/profile/pixelArt.ts`，與個人頁的橫幅共用。
- 資料與上面的貢獻格子來自同一次查詢（`src/sections/activity/fetchCalendar.ts`），圖上只有每天的等級，`<title>` 是日期範圍與總次數，不含任何 repo 名稱。
- 取不到資料時照樣輸出兩張圖，格子全部是空格，`<title>` 改用英文標語，個人頁不會出現破圖。
- 個人頁的 README 直接寫這兩個網址，檔名或路徑有變動時要一起更新。圖片網址要先部署到網站上，個人頁的 README 才能引用。

### 專案狀態列

每個主要專案的標語下方有一行狀態，以 `projects.ts` 的 `stage`（目前階段）開頭，後面接自動檢查是否通過、最近更新日期與最新發佈日期。後三項同樣於建置時以同一個 `GITHUB_TOKEN` 向 GitHub REST API 取得。查詢的 repo 只有 `tier` 為 `featured` 的專案，取自各專案 `kind: 'repo'` 的連結。使用的端點對公開 repo 不需要額外權限，權杖只是讓請求上限較高。任何一項取不到時只有那一項不輸出；沒有設定權杖或全部請求失敗時，所有卡片的狀態列只剩 `stage`，建置照常完成，建置紀錄會印一行 `[status]` 開頭的警告。

### 頁尾的最後更新

頁尾連結下方的「最後更新」顯示建置當下 HEAD 那一筆提交的日期（台灣時間）與短代碼，代碼連到 GitHub 上的該筆提交。資料於建置時以 `git log -1` 取得，不需要權杖；顯示的是提交日期而不是建置時間，每日排程重建不會改變它。取不到時（沒有 git 或不在 repo 內）頁面不輸出這一行，建置照常完成，建置紀錄會印一行 `[build-info]` 開頭的警告。

### 本機建置

本機已以 GitHub CLI 登入時，可以在 PowerShell 這樣建置，貢獻格子與專案狀態列使用同一個權杖：

```powershell
$env:GITHUB_TOKEN = gh auth token; npm run build; Remove-Item Env:GITHUB_TOKEN
```

`npm run dev` 也讀同一個環境變數。權杖不要寫進 `.env` 或任何會進版控的檔案。

## 新增或修改專案

網站內容全部集中在 `src/data/`，版面元件只從這裡讀取資料，不在元件內寫死內容。

| 檔案 | 內容 |
| --- | --- |
| `types.ts` | 所有資料的型別定義 |
| `projects.ts` | 專案清單 |
| `capabilities.ts` | 能力項目與佐證專案 |
| `site.ts` | 網站標題、描述、自我介紹、開發方式聲明、個人連結、聯絡信箱與三大支柱 |
| `activity.ts` | GitHub 貢獻格子的說明文字與格子裡幽靈的台詞 |
| `labels.ts` | 區塊標題、專案小節標題與欄位標籤；頁面、終端機與 `llms.txt` 共用 |
| `humans.ts` | 給看原始碼的人的文字：首頁 HTML 開頭的註解與 `humans.txt` |
| `sky.ts` | 首頁天空的行星與星座中文名稱；只有延後載入的星空模組使用 |
| `index.ts` | 對外匯出，彙整技術標籤，並在建置時檢查資料一致性 |
| `locales.ts` | 網站提供的語言、各語言頁的路徑與是否已公開 |
| `content.ts` | 各語言的全部內容（`contentFor(locale)`）與其他語言資料的型別 |
| `localize.ts` | 把其他語言的文字依 id、slug 與網址合回共用資料，對不上時讓建置失敗 |
| `en/` | 英文文字，結構與中文的資料檔相同；連結、出處、技術名稱等與語言無關的欄位只在中文資料留一份 |

### 專案（`projects.ts`）

在 `projectData` 陣列加入一筆物件，該專案就會出現在頁面上。

- `slug`：唯一識別碼，同時作為網址錨點，僅限小寫英數與連字號，不可重複。格式不符或重複時建置會失敗。
- `tier`：`'featured'` 顯示於主要區，`'secondary'` 只在主要專案末尾列成一行（名稱、`stage` 與 repo 連結）。
- `order`：同一 `tier` 內的顯示順序，數字小的在前。
- `pillars`：所屬支柱，可為 `'tooling'`、`'cross-domain'`、`'verification'`，可留空陣列。
- `links`：`kind` 為 `'repo'`、`'package'`、`'docs'`、`'example'` 之一；網址必須使用 `https://`。
- `credits`、`license`、`image` 為選填欄位。`image.src` 以網站根目錄為基準，例如 `/images/example.webp`，檔案放在 `public/images/`。

最小範例（必填欄位齊全，選填欄位省略）：

```ts
{
  slug: 'example-project',
  name: 'Example Project',
  tagline: '一句話定位',
  summary: '兩到三句的說明。',
  tier: 'secondary',
  order: 2,
  pillars: [],
  stack: ['TypeScript'],
  stage: '早期版本',
  facts: [],
  decisions: [],
  caveats: [],
  links: [
    { kind: 'repo', label: 'GitHub', href: 'https://github.com/TheTsungYing/example-project' },
  ],
},
```

`projectData` 以 `as const satisfies readonly Project[]` 宣告，欄位缺漏、多出或型別不符都會在型別檢查時失敗。

### 能力（`capabilities.ts`）

每項能力以 `evidence` 列出佐證的專案 slug。`evidence` 的型別由 `projects.ts` 中的 slug 推導而來，slug 拼錯或專案被移除時型別檢查會失敗。

### 技術標籤

技術標籤由各專案的 `stack` 自動彙整（`index.ts` 的 `techIndex`），依使用的專案數量排序，不需要另外維護。

### 網站資訊（`site.ts`）

`site` 放網站網址、標題、描述、自我介紹、開發方式聲明（`approach`）與聯絡信箱（`email`，頁尾、`llms.txt`、終端機與 JSON-LD 共用）；`pillars` 定義三大支柱的標題與說明。`site.url` 必須以 `https://` 開頭並以斜線結尾。

## 內容原則

- 只寫公開 repo 或套件頁面查得到的事實。
- 不寫會過期的版本號與統計數字。
- 不顯示 GitHub star 數。
- 不使用技能百分比或進度條，能力以專案佐證。
- 只放個人專案。

## 架構

單頁網站，以 Astro 靜態輸出。`src/pages/index.astro` 依序組合各頁面區塊；區塊與共用元件是 React 元件，未加 `client:*` 指示，只在建置時渲染成 HTML，瀏覽器端不載入框架 JS。需要瀏覽器端互動時，優先以 `.astro` 檔中的 `<script>` 實作。

由於元件只在 Node.js 環境中渲染，元件在 render 階段不可讀取 `window`、`document` 等瀏覽器物件，輸出必須確定；effect 與事件處理函式不會在瀏覽器執行。

- SEO：head 標籤與 JSON-LD 由 `src/seo/` 從 `src/data/` 的資料產生，`src/layouts/BaseLayout.astro` 輸出。首頁輸出 canonical、Open Graph、Twitter 與 JSON-LD；404 頁只輸出標題與 `noindex`。
- 語言：每種語言一頁，繁體中文在 `/`（`src/pages/index.astro`），英文在 `/en/`（`src/pages/en/index.astro`），兩者都只是以語言呼叫共用版面 `src/layouts/HomePage.astro`。語言清單在 `src/data/locales.ts`；英文文字放 `src/data/en/`，由 `src/data/localize.ts` 以 id、slug 與網址合回共用資料。已公開的語言（`published: true`）列入 sitemap，各頁都輸出 hreflang（語言不符的訪客以 `fallbackLocaleId` 為準）與語言切換連結（`src/sections/LanguageSwitch.tsx`）；未公開的語言頁輸出 `noindex`、不列入 sitemap，也沒有其他頁面連到它。
- 404 頁：GitHub Pages 整個網站只有一張，所以各語言並列；其他語言公開後才出現。載入時往瀏覽器的 console 印一次測試輸出，文字是 `src/data/site.ts` 的 `notFound.console`。
- 終端機：文字在 `src/data/terminal.ts` 與 `src/data/en/terminal.ts`，訪客第一次開啟時只下載頁面語言的那一份。頁面載入、確認終端機可用後，`launcher.ts` 會往瀏覽器的 console 印一次提示；內容由 `src/sections/terminal/consoleHint.ts` 於建置時組好，寫在頁尾的 `data-console`。之後訪客第一次做到某些事（開啟終端機、下指令、走完導覽、找到幽靈等）時，由 `terminal.ts` 往 console 各多印一行；兩者的格式與顏色共用 `consoleLine.ts`。
- sitemap：由 `@astrojs/sitemap` 產生 `sitemap-index.xml` 與 `sitemap-0.xml`，只列已公開語言的首頁，404 頁自動排除。
- robots.txt：由 `src/pages/robots.txt.ts` 產生，指向 `sitemap-index.xml` 的絕對網址。
- llms.txt：給 AI 讀的 Markdown，把整個網站的內容整理成文字，由 `src/seo/llms.ts` 從 `src/data/` 產生、`src/pages/llms.txt.ts` 輸出；英文版由 `src/pages/en/llms.txt.ts` 輸出在 `/en/llms.txt`，兩種語言都公開後互相連結。內容依序為介紹、我在意的三件事、開發方式、我負責的工作、主要專案的完整細節與其他專案；每一段文字都取自 `src/data/`，小節標題與欄位標籤和頁面共用同一份資料（`collection`、`site.approach` 與 `labels.ts`），產生器只加上 Markdown 標記與連接用的標點。輸出只取決於 `src/data/`，不讀時間、不連網，不含貢獻格子與專案狀態列的資料，有沒有 `GITHUB_TOKEN` 結果都相同。頁面上沒有連到它的連結，入口是隱藏終端機的 `cat llms.txt`（向同源取得同一個檔案）。修改 `src/data/` 後重新建置即會更新。
- humans.txt：與 llms.txt 成對，那一份給 AI 讀，這一份給人讀：誰做了什麼、網站使用的技術與連結。由 `src/seo/humans.ts` 從 `src/data/` 產生，`src/pages/humans.txt.ts` 輸出中文版（`/humans.txt`）、`src/pages/en/humans.txt.ts` 輸出英文版（`/en/humans.txt`）；文字在 `src/data/humans.ts`，使用的技術與終端機的 `neofetch` 共用同一份資料。同樣只取決於 `src/data/`，入口是終端機的 `cat humans.txt`。
- 原始碼註解：兩種語言的首頁在 `<!doctype html>` 之後各有一段 HTML 註解（幽靈、一句話與本 repo 的網址），由 `src/seo/humans.ts` 的 `renderSourceComment()` 產生；404 頁沒有。
- 首頁星空：亮星與星座連線來自 `src/sections/hero/assets/stars.bin`，由 `node scripts/build-stars.mjs [快取目錄]` 從 Wikidata（CC0）重新產生，一般建置不需要執行；資料來源與修改內容記在同目錄的 `credits.txt`。星表與 `src/sections/hero/stars.ts` 在首頁天空建立後才延後載入。
- 分享預覽圖：每種語言一張（1200×630），中文是 `public/images/og-image.jpg`，英文是 `public/images/og-image-en.jpg`，由 `node scripts/build-og-image.mjs` 重新產生（加上 `zh-Hant` 或 `en` 只產生那一種）：先執行 `npm run build`，腳本以本機的 Microsoft Edge 開啟 `dist/` 裡該語言的首頁，只留天空、地球弧面與幽靈，加上名字、職稱與標語後擷取。名字、職稱、標語或首頁天空有變動時重新產生；一般建置不需要執行。
- GitHub 個人頁的橫幅：`profile/` 放個人頁 README 的草稿與動畫 SVG 橫幅（深色與淺色主題各一張），不屬於網站，不會進到 `dist/`；草稿在橫幅下方引用網站輸出的貢獻格子動畫（見「GitHub 個人頁的貢獻格子動畫」）。由 `node scripts/build-profile-banner.mjs` 重新產生，需要 Python 與 fonttools、brotli；英文標語或像素字型有變動時執行，再把兩張橫幅複製到個人頁的 repo。
- 網站網址只在 `src/data/site.ts` 的 `site.url` 設定，`astro.config.ts` 的 `site` 由此讀取。
- 樣式：Tailwind CSS v4。設計值集中在 `src/styles/global.css` 的 `@theme`，元件以 utility class 取用；多個元件共用的 class 組合放在 `src/styles/classes.ts`。

```text
astro.config.ts               Astro 設定（React、sitemap 整合與 Tailwind 外掛）
src/data/                     內容資料
src/pages/                    頁面與端點（index.astro、404.astro、robots.txt.ts、llms.txt.ts、humans.txt.ts；英文在 en/；個人頁的貢獻格子動畫在 profile/）
src/layouts/                  共用版面（BaseLayout.astro）
src/sections/                 頁面區塊（React 元件，只在建置時渲染）
src/components/               共用元件（React 元件，只在建置時渲染）
src/profile/                  GitHub 個人頁的動畫 SVG：共用的像素素材與貢獻格子動畫
src/seo/                      head 標籤、JSON-LD、robots.txt、llms.txt 與 humans.txt 內容
src/styles/                   Tailwind 進入點與設計值（global.css）、共用 class 組合（classes.ts）
public/                       原樣複製到輸出目錄的靜態檔（圖示與圖片）
profile/                      GitHub 個人頁的 README 草稿與動畫橫幅（產生的檔案，不進網站）
.github/workflows/deploy.yml  部署
```

## 部署

推送到 `main` 分支後，GitHub Actions 會依序執行安裝、程式碼檢查、型別檢查、建置與建置結果的檢查，再將 `dist/` 發佈到 GitHub Pages。也可以在 Actions 頁面手動執行 workflow。

另外每天 UTC 00:23（台灣 08:23）排程重建一次，讓貢獻格子與專案狀態列更新到當天。建置步驟使用 Actions 內建的 `GITHUB_TOKEN`，workflow 的權限維持 `contents: read`。公開 repo 連續 60 天沒有活動時，GitHub 會停用排程，需要到 Actions 頁面重新啟用。

第一次使用前，需要在 repo 的 Settings › Pages 將 Source 設為 GitHub Actions。
