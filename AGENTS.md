# AGENTS.md

TsungYing 的個人作品集：Astro 建置的單頁靜態網站，部署於 GitHub Pages。目錄結構與新增專案的方式見 `README.md`。

開始工作前先讀專案根目錄的 `notes.md`（未追蹤，存放當前階段的需求與待決事項；不存在就略過）。

## 工作方式

- 每次工作停在「等待核准」：改完並驗證後回報，提交、推送與部署由擁有者執行。
- 回報分三段：改了哪些檔案、哪些項目實際驗證過、哪些沒有驗證。
- 新增相依套件前先說明理由。
- 提交訊息採 Conventional Commits：`type(scope): 主旨`。type 用 `feat`、`fix`、`docs`、`style`、`refactor`、`chore`、`ci`；scope 用 `data`、`sections`、`seo`、`styles`、`build`、`agents`，跨多處時省略。主旨用繁體中文、50 字以內、句尾不加標點；內文說明為什麼改，一個提交只做一件事；不加 AI 署名行。

## 內容規則

頁面上的每一句話都來自 `src/data/`，而且是公開 repo 或套件頁面查得到的事實。

- `src/data/` 的文案由擁有者審定。設計與重構工作保持文案原樣；認為需要調整時，在回報中提出。
- 只收錄個人專案，內容只談專案本身，不涉及任何公司、雇主或客戶。
- 以事實取代量化指標：不放 GitHub star，不放技能百分比或進度條，不寫版本號、測試數、commit 數、程式行數。GitHub 貢獻格子可以放：資料於建置時取得，標明包含私人 repo，不列出私人 repo 的名稱或內容。
- 描述作者的角色用「設計、定義規格、訂驗收條件、審查、發佈」。語言與框架標示為「專案使用的技術」。
- 建立在第三方作品上的專案，以 `credits` 標明出處。
- 繁體中文介面使用台灣用語（專案、程式碼、檔案、設定、預設、連結、資料、支援、執行）。英文介面使用美式拼寫，標題只有第一個字大寫。兩種語言的語氣都是輕鬆、可以自嘲，但不誇大；專案內文（`summary`、`facts`、`decisions`、`caveats`）維持事實陳述。
- 英文文案是中文定稿的翻譯或改寫，同樣由擁有者審定。專案事實句優先採用該 repo 英文 README 的原文。中文改了，英文要在同一個提交內跟上，或在回報中列為待翻譯。英文不使用 passionate、expert、seamless、robust、cutting-edge、leverage、empower、innovative、built from scratch、single-handedly；描述作者角色的動詞用 design、write specs、set acceptance criteria、review、release。

## 架構

瀏覽器端預設不載入任何 JS。頁面區塊（`src/sections/`、`src/components/`）是只在建置時於 Node.js 渲染的 React 元件。

- 元件的輸出必須確定：render 階段只使用 props 與 `src/data/`，不讀取 `window`、`document`、時間或亂數。元件內的 effect 與事件處理函式不會執行。
- 瀏覽器端互動寫在 `.astro` 檔的 `<script>` 裡。要用 React 島嶼（`client:*`）時，先說明理由，並回報加入前後頁面實際載入的 JS 大小。
- 判斷頁面是否載入 JS，以 HTML 實際引用的資源為準。`dist/_astro/` 裡固定會有一個 React renderer 的 JS 檔，沒有頁面引用它。
- 每種語言一頁（`/` 為繁體中文、`/en/` 為英文），語言之外不加路由；語言清單只寫在 `src/data/locales.ts`，各語言頁的網址由 `site.url` 推導。錨點 id 兩種語言相同，專案錨點一律由 `projectAnchorId(slug)` 產生。
- 網站網址只設定在 `src/data/site.ts` 的 `site.url`。head 標籤與 JSON-LD 由 `src/seo/` 從資料產生；分享預覽圖（1200×630）以 `site.ogImage` 設定。
- 頁面上所有給人看或給輔助技術讀的文字，包括區塊標題、小節標題、欄位標籤、`aria-label`、替代文字，以及組字用的連接詞與標點，都放 `src/data/`，不寫死在元件或瀏覽器端模組裡；`/llms.txt` 與終端機共用同一份。
- 元件不在模組頂層匯入 `src/data/` 的內容，語言相關的資料一律由頁面以 props 傳入（以 lint 規則強制）。
- 瀏覽器端模組不匯入 `src/data/` 的內容：執行時才顯示的文字，由元件在建置時以 JSON 寫進根元素的 `data-*`（慣例是 `data-text`）；帶數值的句子寫成 `{名稱}` 樣板，以 `src/sections/text.ts` 的 `fill()` 填入。例外是終端機：文字量大且多數訪客不會開啟，第一次開啟時才依頁面的 `lang` 動態載入那一種語言的檔案。
- 專案圖片放 `public/images/`，以 `projects.ts` 的 `image` 欄位設定，帶寬高與替代文字。
- 型別以 `import type` 匯入，以聯集型別取代 enum，元件檔只匯出元件。
- `typescript` 固定在 6.x：`astro check` 尚不支援 TypeScript 7。

## 樣式

- 深色、乾淨的工程風，以內容好讀為先。
- Tailwind v4。設計值集中在 `src/styles/global.css` 的 `@theme`，元件以 utility class 取用；多個元件共用的 class 組合放 `src/styles/classes.ts`。
- 手機優先，320px 寬時內容完整顯示、不需橫向捲動。
- 內文與介面文字使用系統字型堆疊。
- 首頁標語與區塊大標題使用自行託管的像素字（俐方體 11 號，SIL OFL 1.1），只取用到的字元；字級為 12px 的整數倍，不用在其他文字。所有語言的標語與區塊大標題合併計算子集；英文的這些文字只用 ASCII 字元。這些文字有變動時重新產生字型子集。
- 等寬字型可作點綴，須自行託管並只取用到的字元。
- 動態效果遵守 `prefers-reduced-motion`。

## 無障礙

- 每個語言頁各一個 h1，標題階層連續。
- 混在另一種語言頁裡的文字（例如語言切換連結）加 `lang` 屬性。
- 互動元素有可見的 focus 樣式；連結文字可獨立理解，必要時以 `aria-label` 補足；對外連結加 `rel="noreferrer"`。
- 文字與背景對比達 WCAG AA。

## 完成的定義

1. `npm run lint`、`npm run typecheck`、`npm run build`、`npm run check:site`、`npm run check:browser` 全部通過。
2. 以 `npm run preview` 在 320、768、1280 三種寬度檢視每一個改動過的區塊，每種語言的頁面都要檢視。
3. 瀏覽器 console 沒有錯誤，三種寬度都不需橫向捲動（由 `check:browser` 檢查）。
4. 頁內每一個 `href="#…"` 都有對應的 id（由 `check:site` 檢查）。
5. 英文頁的 HTML 不含中文字（標了中文 `lang` 的元素除外）。
