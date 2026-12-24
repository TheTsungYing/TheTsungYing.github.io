import { ExternalLink } from '../components/ExternalLink'
import { ProfileLinks } from '../components/ProfileLinks'
import type { SiteContent } from '../data/content'
import { contactAnchorId } from '../lib/anchors'
import { container, link } from '../styles/classes'
import type { BuildInfo } from './buildInfo'
import { consoleHintArgs } from './terminal/consoleHint'
import './footer.css'

/** commit 結尾的一行 trailer。欄寬不夠時只在冒號後換行。 */
function Trailer({ line }: { readonly line: string }) {
  const split = line.indexOf(': ')
  if (split < 0) return <span className="block whitespace-nowrap">{line}</span>
  return (
    <span className="block">
      <span className="whitespace-nowrap">{line.slice(0, split + 1)}</span>{' '}
      <span className="whitespace-nowrap">{line.slice(split + 2)}</span>
    </span>
  )
}

/** 連結下方的「最後更新 日期 · 短代碼」，短代碼連到 GitHub 上的那一筆提交。 */
function BuildLine({
  build,
  sourceRepository,
  labels,
}: {
  readonly build: BuildInfo
  readonly sourceRepository: string
  readonly labels: SiteContent['labels']['buildInfoLabels']
}) {
  const short = build.commit.slice(0, 7)
  return (
    <p className="ending-build">
      <span className="whitespace-nowrap">
        {labels.updated} <time dateTime={build.date}>{build.date}</time>
      </span>{' '}
      <span aria-hidden="true">·</span>{' '}
      <a
        href={`${sourceRepository}/commit/${build.commit}`}
        rel="noreferrer"
        aria-label={labels.viewCommit.replace('{commit}', short)}
      >
        {short}
      </a>
    </p>
  )
}

/**
 * 頁尾：左欄是名字與下方的一句話，右欄是聯絡位置（導覽列「聯絡」的目的地）、其他連結與回到頂端，右欄對齊名字的基線。
 * 連結下方一行是建置時 HEAD 提交的日期與短代碼；取不到時（build 為 undefined）不輸出。
 * 回到頂端是幽靈加上細線箭頭；點擊時幽靈往上飄走再回到頁首（backToTop.ts），
 * 停用 JS 或偏好減少動態效果時是一般的頁內連結。
 * `data-console` 是 launcher.ts 要印在瀏覽器 console 的內容，只在有終端機的語言輸出。
 */
export function SiteFooter({
  content,
  build,
}: {
  readonly content: SiteContent
  readonly build?: BuildInfo | undefined
}) {
  const { site, emailHref, sourceRepository } = content
  const { buildInfoLabels, contactLabels, footerLabels, phrasing } = content.labels
  return (
    <footer
      className="site-ending border-t border-line bg-horizon"
      data-reveal="pen"
      data-console={content.terminal && JSON.stringify(consoleHintArgs(content.terminal))}
    >
      <div className={`${container} ending-layout`}>
        <div className="ending-identity" data-reveal-item="">
          <div className="ending-sign">
            <p className="font-display text-3xl leading-none tracking-[-0.03em] text-fg">
              {site.name}
            </p>
            {/* 隱藏的終端機的入口（src/sections/terminal/）。停用 JS 時維持 hidden。
                終端機尚未翻譯的語言不輸出按鈕，瀏覽器端也就不註冊快速鍵。 */}
            {content.terminal !== undefined && (
              <button
                type="button"
                className="ending-term"
                data-term-open=""
                aria-label={content.terminal.terminal.openLabel}
                aria-haspopup="dialog"
                aria-keyshortcuts="/ `"
                hidden
              >
                <span aria-hidden="true">&gt;_</span>
              </button>
            )}
          </div>
          <p className="ending-note">
            {site.footerNote.map((line) => (
              <Trailer key={line} line={line} />
            ))}
          </p>
        </div>
        <div id={contactAnchorId} className="ending-actions" data-reveal-item="">
          <div className="ending-links">
            {/* 主要的聯絡管道，比旁邊的連結大一級。寄信不是開新頁面，不帶對外連結的 rel 與箭頭（footer.css）。 */}
            <p className="ending-mail">
              <a
                href={emailHref}
                className={link}
                aria-label={contactLabels.mailTo.replace('{name}', site.name)}
              >
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  fill="none"
                  aria-hidden="true"
                >
                  <path d="M3.5 5.5h17v13h-17zM4 6.5l8 6.5 8-6.5" />
                </svg>
                {contactLabels.email}
              </a>
            </p>
            <ProfileLinks site={site} phrasing={phrasing} label={footerLabels.profiles} />
            <ExternalLink href={sourceRepository}>{footerLabels.source}</ExternalLink>
          </div>
          <a href="#main" className="ending-up" aria-label={footerLabels.backToTop}>
            <span className="ending-ghost">
              <img
                src="/images/ghost-hello.webp"
                alt=""
                width="640"
                height="669"
                loading="lazy"
                decoding="async"
                draggable={false}
              />
            </span>
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
              aria-hidden="true"
            >
              <path d="M12 20V4m-7 7 7-7 7 7" />
            </svg>
          </a>
          {build && <BuildLine build={build} sourceRepository={sourceRepository} labels={buildInfoLabels} />}
        </div>
      </div>
    </footer>
  )
}
