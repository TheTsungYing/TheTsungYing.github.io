/**
 * 網站內容的資料型別。
 *
 * 新增專案或能力時只需要修改 `projects.ts`、`capabilities.ts`，
 * 版面元件一律從這些型別讀取，不在元件內寫死內容。
 */

/** 三大支柱的識別碼。 */
export type PillarId = 'tooling' | 'cross-domain' | 'verification'

export interface Pillar {
  readonly id: PillarId
  readonly title: string
  readonly description: string
}

export type LinkKind = 'repo' | 'package' | 'docs' | 'example'

export interface ExternalLink {
  readonly kind: LinkKind
  readonly label: string
  readonly href: string
}

/**
 * 專案中由作者決定的設計取捨。
 * `source` 指向 repo 內可佐證該決定的公開文件。
 */
export interface Decision {
  /** 穩定的識別碼，同一專案內不重複；其他語言的文字以它對應，不依陣列順序。 */
  readonly id: string
  readonly title: string
  readonly detail: string
  readonly source?: string
}

/** 專案建立於其上的第三方作品，必須標明出處。 */
export interface Credit {
  readonly label: string
  readonly href: string
  readonly note: string
}

export interface ProjectImage {
  /** 以網站根目錄為基準的路徑，例如 `/images/annealbridge.webp`。 */
  readonly src: string
  readonly alt: string
  readonly width: number
  readonly height: number
  readonly caption?: string
}

export type ProjectTier = 'featured' | 'secondary'

/** 專案公開 README 裡查得到的單行指令，訪客可以一鍵複製。 */
export interface InstallCommand {
  /** 指令前的簡短說明，例如「從 PyPI 安裝」。 */
  readonly label: string
  /** 與 README 逐字相同的一行指令，不寫版本號。 */
  readonly command: string
  /** 指令所在的 README 段落，供查證，不顯示在頁面上。 */
  readonly source: string
}

export interface Project {
  /** 網址錨點與資料關聯用的唯一識別碼，僅限小寫英數與連字號。 */
  readonly slug: string
  readonly name: string
  /** 一句話定位。 */
  readonly tagline: string
  /** 兩到三句的說明。 */
  readonly summary: string
  readonly tier: ProjectTier
  /** 同一層級內的顯示順序，數字小的在前。 */
  readonly order: number
  readonly pillars: readonly PillarId[]
  /** 專案使用的技術。描述專案，不代表個人熟練度。 */
  readonly stack: readonly string[]
  /** 目前階段的簡短標示，不寫會過期的版本號。 */
  readonly stage: string
  /** 可由公開 repo 或套件頁面查證的事實。 */
  readonly facts: readonly string[]
  readonly decisions: readonly Decision[]
  /** 範圍與限制。 */
  readonly caveats: readonly string[]
  readonly credits?: readonly Credit[]
  readonly links: readonly ExternalLink[]
  readonly license?: string
  /** 單行安裝或取得指令；README 沒有單行指令的專案不設定。 */
  readonly install?: InstallCommand
  readonly image?: ProjectImage
  /** 專案列上的展示縮圖，取自該專案展示的實際畫面，640×400（16:10）。 */
  readonly thumbnail?: ProjectImage
}

/**
 * 作者實際負責的工作類型。
 * `evidence` 以專案 slug 佐證，取代熟練度評分。
 */
export interface Capability<Slug extends string = string> {
  readonly id: string
  readonly title: string
  readonly description: string
  readonly evidence: readonly Slug[]
}

export type WorkflowActor = 'human' | 'agent'

/** 開發流程中的一個步驟。`actor` 標示該步驟由誰執行。 */
export interface WorkflowStep {
  readonly id: string
  readonly title: string
  readonly detail: string
  readonly actor: WorkflowActor
  /** `trunk` 是整個工作只經過一次的主幹步驟，`batch` 是每一批各自經過的步驟。 */
  readonly scope: 'trunk' | 'batch'
  /** 流程在此停下，作者決定後才繼續。 */
  readonly gate?: boolean
  /** 視情況才進行的步驟。 */
  readonly optional?: boolean
}

/** 流程退回先前步驟的情況。`from` 與 `to` 是步驟的 id。 */
export interface WorkflowLoop<Id extends string = string> {
  readonly id: string
  readonly from: readonly Id[]
  readonly to: Id
  readonly reason: string
}

/** 流程圖與文字版共用的標示文字。 */
export interface WorkflowLabels {
  readonly human: string
  readonly agent: string
  readonly gate: string
  readonly optional: string
  /** 批次步驟群組的標題。 */
  readonly batch: string
  readonly viewFullWorkflow: string
  /** 重播流程動畫按鈕的無障礙名稱。 */
  readonly replay: string
}

/** 首頁以下有大標題的四個區塊。 */
export type SectionId = 'projects' | 'approach' | 'capabilities' | 'more'

export interface SiteProfileLink {
  readonly label: string
  readonly href: string
}

export interface Site {
  /** 正式網址，結尾含斜線。 */
  readonly url: string
  readonly name: string
  readonly handle: string
  readonly role: string
  readonly tagline: string
  /** 首頁標語下方的一行成果：做了哪一類工具、發佈在哪裡。 */
  readonly highlight: string
  /** 搜尋結果與分享預覽使用的描述。 */
  readonly description: string
  /** 首頁的簡短自我介紹段落。 */
  readonly intro: readonly string[]
  /** 首頁幽靈旁的招呼。 */
  readonly greeting: string
  /** 頁尾名字下方的文字，寫成 commit 訊息結尾的 trailer，一個元素一行。 */
  readonly footerNote: readonly string[]
  /** 首頁以下四個區塊大標題上方的路徑（裝飾，對輔助技術隱藏）。 */
  readonly sectionPaths: Readonly<Record<SectionId, string>>
  /**
   * 404 頁：標題上方的終端機輸出（一個元素一行）、載入時印在瀏覽器 console 的一次測試輸出、標題、內文與回到首頁的連結文字。
   * 只有一張 404 頁，console 的文字只用預設語言（頁面的 `<html lang>`）的那一份。
   */
  readonly notFound: {
    readonly terminal: readonly string[]
    readonly console: { readonly command: string; readonly fail: string; readonly failed: string }
    readonly title: string
    readonly description: string
    readonly home: string
  }
  /** 開發方式的說明，包含 AI 協作的聲明。 */
  readonly approach: {
    readonly title: string
    readonly statement: string
    readonly responsibilities: readonly string[]
    /** 開發流程的步驟，依序排列。流程圖與文字版共用這份資料。 */
    readonly workflow: readonly WorkflowStep[]
    readonly workflowLoops: readonly WorkflowLoop[]
    readonly workflowLabels: WorkflowLabels
    /** 流程圖下方的補充說明。 */
    readonly workflowNote: string
  }
  readonly profiles: readonly SiteProfileLink[]
  /** 公開的聯絡信箱。頁尾、`/llms.txt`、終端機的 `contact` 與 Person JSON-LD 都從這裡取用。 */
  readonly email: string
  /** 分享預覽圖，設計完成前可省略。 */
  readonly ogImage?: {
    readonly src: string
    readonly width: number
    readonly height: number
    readonly alt: string
  }
}
