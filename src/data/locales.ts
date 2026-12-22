/**
 * 網站提供的語言。語言清單只寫在這裡：頁面路徑、`<html lang>`、JSON-LD 的 `inLanguage`、
 * hreflang 與 og:locale 都從這份清單取用，各語言頁的完整網址由 `site.url` 加上 `path` 推導。
 *
 * 新增語言時：在這裡加一筆（尚未對外公開時 `published` 為 `false`），再於 `content.ts` 提供該語言的內容。
 * 第一筆是預設語言，放在網站根目錄。
 */

export interface Locale {
  /** 內部識別碼，也是 `contentFor()` 的參數。 */
  readonly id: string
  /** 該語言自己的名稱，語言切換連結的文字。 */
  readonly name: string
  /** 該語言首頁的路徑，以斜線開頭與結尾；預設語言是 `/`。 */
  readonly path: string
  /** `<html lang>` 與 JSON-LD `inLanguage` 使用的 BCP 47 語言標籤；`Intl.Segmenter` 等也依它建立。 */
  readonly htmlLang: string
  /** `<link rel="alternate" hreflang>` 使用的語言標籤。 */
  readonly hreflang: string
  /** Open Graph 的 `og:locale`。 */
  readonly ogLocale: string
  /** 是否已對外公開：未公開的語言頁不列入 sitemap、加上 noindex，也不出現在語言切換裡。 */
  readonly published: boolean
}

export const locales = [
  {
    id: 'zh-Hant',
    name: '繁體中文',
    path: '/',
    htmlLang: 'zh-Hant-TW',
    hreflang: 'zh-Hant',
    ogLocale: 'zh_TW',
    published: true,
  },
  {
    id: 'en',
    name: 'English',
    path: '/en/',
    htmlLang: 'en',
    hreflang: 'en',
    ogLocale: 'en_US',
    published: false,
  },
] as const satisfies readonly Locale[]

export type LocaleId = (typeof locales)[number]['id']

/** 清單裡的語言，識別碼可以直接交給 `contentFor()`。 */
export type KnownLocale = Locale & { readonly id: LocaleId }

/** 預設語言：網站根目錄的那一個。 */
export const defaultLocale: Locale = locales[0]

/** 訪客的語言與每一種都不符時，搜尋引擎提供的語言（hreflang 的 `x-default`）；尚未公開時不輸出。 */
export const fallbackLocaleId: LocaleId = 'en'

/** 依識別碼取得語言設定；識別碼不在清單中時讓建置失敗。 */
export function localeOf(id: LocaleId): Locale {
  const locale = locales.find((candidate) => candidate.id === id)
  if (locale === undefined) {
    throw new Error(`沒有這個語言：${id}`)
  }
  return locale
}

/**
 * 某一頁的所有語言版本：已公開的語言，包含這一頁自己，順序與 `locales` 相同。
 * 這個語言尚未公開，或只有一種語言公開時是空的（沒有可以切換的對象）。
 */
export function alternatesOf(id: LocaleId): readonly KnownLocale[] {
  const published = (locales as readonly KnownLocale[]).filter((locale) => locale.published)
  return published.length > 1 && published.some((locale) => locale.id === id) ? published : []
}
