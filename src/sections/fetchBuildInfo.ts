/**
 * 建置時取得 HEAD 那一筆提交的代碼與日期，供頁尾「最後更新」一行使用。只在 Node.js 執行（index.astro 的 frontmatter）。
 *
 * - 以 `git log -1` 讀取 HEAD：完整代碼與提交者時間（committer date，也就是這一筆進入歷史的時間）。
 *   GitHub Actions 預設的淺層 checkout（深度 1）仍包含 HEAD 這一筆，不需要調整 checkout。
 * - 日期以台灣時間（UTC+8）換算成 YYYY-MM-DD；不使用建置時間，每天的排程重建不會改變日期。
 * - 工作目錄有未提交的變更時仍顯示 HEAD，不加任何標記。
 * - 沒有 git、不是 git repo 或輸出格式不符時回傳 undefined，頁尾不輸出這一行；建置照常完成，印一行 `[build-info]` 警告。
 * - 在 GitHub Actions 上 HEAD 與 GITHUB_SHA 不一致時只印警告，仍以 HEAD 為準。
 */
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import type { BuildInfo } from './buildInfo'

const run = promisify(execFile)
const TAIPEI_OFFSET_MS = 8 * 60 * 60 * 1000

function warn(reason: string): undefined {
  console.warn(`[build-info] 取不到最新提交，頁尾不輸出「最後更新」：${reason}`)
  return undefined
}

export async function loadBuildInfo(): Promise<BuildInfo | undefined> {
  let output: string
  try {
    const result = await run('git', ['log', '-1', '--format=%H %ct'], {
      cwd: process.cwd(),
      timeout: 10_000,
      windowsHide: true,
    })
    output = result.stdout.trim()
  } catch (error) {
    const code = error instanceof Error && 'code' in error ? String(error.code) : ''
    return warn(code === 'ENOENT' ? '找不到 git 指令' : 'git log 執行失敗（可能不是 git repo）')
  }

  const match = /^([0-9a-f]{40}) (\d+)$/.exec(output)
  if (!match) return warn('git log 的輸出格式不符')
  const [, commit = '', seconds = ''] = match

  const expected = process.env.GITHUB_SHA
  if (expected && expected !== commit) {
    console.warn(`[build-info] HEAD（${commit.slice(0, 7)}）與 GITHUB_SHA（${expected.slice(0, 7)}）不一致，以 HEAD 為準。`)
  }

  const date = new Date(Number(seconds) * 1000 + TAIPEI_OFFSET_MS).toISOString().slice(0, 10)
  return { commit, date }
}
