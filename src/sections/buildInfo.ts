/** 建置時取得的 HEAD 提交資訊（fetchBuildInfo.ts 產生，SiteFooter 只透過 props 使用）。 */
export interface BuildInfo {
  /** 完整的 40 碼提交代碼。 */
  readonly commit: string
  /** 提交日期，台灣時間（UTC+8）的 YYYY-MM-DD。 */
  readonly date: string
}
