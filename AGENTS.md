# AGENTS.md

給在這個 repo 工作的 AI coding agent。人類讀者請看 `README.md`。專案根目錄若有 `notes.md`，先讀它。

## 專案與目前狀態

TsungYing 的個人作品集，單頁網站，之後部署到 GitHub Pages（`https://thetsungying.github.io/`）。以 Astro 建置為靜態 HTML，頁面區塊是只在建置時渲染的 React 元件，瀏覽器端不載入任何框架 JS；樣式使用 Tailwind v4。

## 指令

| 指令 | 用途 |
| --- | --- |
| `npm run dev` | 開發伺服器（`astro dev`，預設 4321 埠） |
| `npm run lint` | 程式碼檢查（oxlint，檢查 `.ts`／`.tsx`） |
| `npm run typecheck` | 型別檢查（`astro check`，涵蓋 `.astro`、`.ts`、`.tsx`） |
| `npm run build` | 型別檢查後建置靜態網站至 `dist/` |
| `npm run preview` | 預覽 `dist/` 的建置結果 |

`astro check` 目前不支援 TypeScript 7，`typescript` 固定在 6.x；升級前先確認 `@astrojs/check` 的 peer 相依已支援新版本。

## 設計方向

- 深色、乾淨的工程風。重點是內容好讀，不是特效。
- 品牌元素是擁有者的白色幽靈頭像，用法要保持專業：小尺寸、單色，用在導覽列、favicon、分享預覽圖、404 頁。原檔尚未提供；拿到之前不要自行繪製或生成替代的幽靈圖，`public/favicon.svg` 目前是暫代圖示。
- 繁體中文為主，使用台灣用語（專案、程式碼、檔案、設定、預設、連結、資料、支援、執行），介面文字正式、不開玩笑。
- 手機優先。320px 寬不可出現水平捲軸。
- 字型使用系統字型堆疊，不載入中文 webfont。可以加一個等寬字型做點綴，須自行託管並只取用到的字元。
- 設計值集中在 `src/styles/global.css` 的 `@theme`（顏色、字型堆疊、字級、行高、間距單位、圓角、內容最大寬度），元件以 Tailwind utility class 取用。多個元件重複使用的 class 組合放在 `src/styles/classes.ts`。

## 不可違反的內容規則

- 不顯示 GitHub star 數，不使用技能百分比或進度條。
- 只放個人專案。不提任何公司、雇主或客戶。
- 不放 GitHub 活動或貢獻統計。
- 頁面內容一律來自 `src/data/`，元件內不寫死專案內容。
- `src/data/` 的文案與事實由擁有者逐條審過。設計工作不要改寫文案、不要新增事實或數字；覺得文案需要調整時，在回報中提出，不要直接改。
- 不寫會過期的版本號，不寫測試數、commit 數、程式行數這類量體數字。
- 描述作者的角色時使用「設計、定義規格、訂驗收條件、審查、發佈」。語言與框架是「專案使用的技術」，不是個人熟練度宣告。
- 使用第三方作品的專案必須保留出處（`credits`）。

## 架構限制

- 單頁、無路由。不要加入 router。
- 頁面由 `src/pages/index.astro` 組合 `src/sections/` 的區塊，版面是 `src/layouts/BaseLayout.astro`。區塊與共用元件是 React `.tsx`，不加 `client:*` 指示，只在建置時於 Node.js 渲染成 HTML，瀏覽器端不執行。因此元件內的 effect 與事件處理函式不會執行，互動不能寫在這些元件裡。
- 元件在 render 階段不可讀取 `window`、`document`、`navigator`、`Date.now()`、`Math.random()`，輸出必須確定。
- 需要瀏覽器端互動時，優先在 `.astro` 檔中以一小段 `<script>` 實作。確實需要 React 島嶼（`client:*`）時，先說明理由，並回報加入前後 `dist/` 內被頁面載入的 JS 大小。
- 建置會在 `dist/_astro/` 產生一個 React 用戶端 renderer 的 JS 檔（Astro 對已註冊的 renderer 一律建置），目前沒有任何頁面載入它；判斷是否載入 JS 時，以 HTML 實際引用的資源為準。
- 專案錨點 id 一律用 `src/data` 匯出的 `projectAnchorId(slug)`。
- head 標籤與 JSON-LD 由 `src/seo/` 從資料產生，版面以 `set:html` 輸出；`BaseLayout` 的 `head` 參數決定輸出首頁完整標籤（`home`）或只有標題與 `noindex`（`noindex`，用於 404）。`robots.txt` 由 `src/pages/robots.txt.ts` 產生，sitemap 由 `@astrojs/sitemap` 產生（`sitemap-index.xml`，404 頁自動排除）。網站網址只在 `src/data/site.ts` 的 `site.url` 設定，`astro.config.ts` 由此讀取。分享預覽圖做好後，在 `src/data/site.ts` 設定 `ogImage`（1200×630）。
- 專案圖片放 `public/images/`，在 `projects.ts` 以 `image` 欄位設定，必須帶寬高與替代文字。
- TypeScript 設定啟用 `verbatimModuleSyntax` 與 `erasableSyntaxOnly`：型別用 `import type`，不使用 enum。元件檔只匯出元件。
- 除 Paper Shaders 外，新增相依套件前先說明理由。樣式使用 Tailwind v4，設計值集中在 `src/styles/global.css` 的 `@theme`；全域樣式只放必要的基礎規則（`color-scheme`、focus 樣式），其餘寫成元件上的 utility class，不另建一套 CSS class。

## 無障礙

- 全頁只有一個 h1，標題階層不跳級。
- 可見的 focus 樣式；對外連結 `rel="noreferrer"`；連結文字要能獨立理解（必要時用 `aria-label`）。
- 文字與背景對比至少達 WCAG AA。

## 完成的定義

1. `npm run lint`、`npm run typecheck`、`npm run build` 全部通過。
2. 用 `npm run preview` 在 320、768、1280 三種寬度實際看過，沒有水平捲軸。
3. 瀏覽器 console 沒有錯誤。
4. 回報中說明：改了哪些檔案、哪些項目實際驗證過、哪些沒有。
