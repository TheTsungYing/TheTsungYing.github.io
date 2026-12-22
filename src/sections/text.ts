/**
 * 瀏覽器端模組取得介面文字的方式。
 *
 * 執行時才寫進頁面的文字，由各區塊的元件在建置時以 JSON 寫進根元素的 `data-*` 屬性（預設 `data-text`），
 * 內容取自該語言頁面的資料（`contentFor(locale)`）。瀏覽器端模組只讀屬性、不匯入 `src/data/`，
 * 所以每一種語言的頁面只帶自己的文字，也不需要另外下載語言檔。
 *
 * 帶數值的句子寫成樣板，以 `{名稱}` 標示要填入的位置，由 `fill()` 填入。
 */

/** 讀取元素上以 JSON 寫入的文字；屬性不存在時丟出錯誤，避免默默顯示空白。 */
export function readText<T>(element: HTMLElement, name = 'text'): T {
  const raw = element.dataset[name]
  if (raw === undefined) throw new Error(`缺少 data-${name}`)
  return JSON.parse(raw) as T
}

/** 把樣板裡的 `{名稱}` 換成對應的值；樣板用到沒有提供的名稱時丟出錯誤。 */
export function fill(template: string, values: Readonly<Record<string, string | number>>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => {
    if (!Object.hasOwn(values, key)) throw new Error(`樣板缺少 ${key}：${template}`)
    return String(values[key])
  })
}

/** 依數量選擇單數或複數的樣板；複數規則依頁面的語言（`<html lang>`）。 */
export function plural(forms: { readonly one: string; readonly other: string }, count: number): string {
  return new Intl.PluralRules(document.documentElement.lang).select(count) === 'one' ? forms.one : forms.other
}
