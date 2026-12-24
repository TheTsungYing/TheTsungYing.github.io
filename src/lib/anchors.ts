/**
 * 頁內錨點 id 的產生規則。與語言無關、不含任何文字，元件可以直接匯入；
 * 兩種語言的頁面因此使用相同的錨點。
 */

/** 頁尾聯絡位置的錨點 id，導覽列的「聯絡」連到這裡。 */
export const contactAnchorId = 'contact'

/** 專案在頁面上的錨點 id，卡片與頁內連結共用。 */
export function projectAnchorId(slug: string): string {
  return `project-${slug}`
}
