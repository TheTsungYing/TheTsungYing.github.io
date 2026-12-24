/**
 * 建置時向 GitHub REST API 取得主要專案的狀態列資料。只在 Node.js 執行（index.astro 的 frontmatter）。
 *
 * - 只查 `tier` 為 `featured` 的專案，repo 的擁有者與名稱取自該專案 `kind: 'repo'` 的連結，不查任何其他 repo。
 * - 權杖取自環境變數 GITHUB_TOKEN。使用的四個端點對公開 repo 不需要任何額外權限（GitHub 文件註明
 *   「只要求公開資源時可以不帶驗證或權限」），所以 GitHub Actions 的內建權杖也能使用；帶權杖只是為了較高的請求上限。
 * - 每個專案的三項各自取得：最近更新（預設分支最新提交的日期）、最新發佈（不含草稿與預先發佈）、
 *   自動檢查（最新提交的 check run 與 commit status 總結）。任何一項取不到時只有那一項不輸出。
 * - 沒有權杖、或所有請求都失敗時回傳 undefined，所有卡片的狀態列只剩目前階段（projects.ts 的 `stage`）。建置照常完成，建置紀錄印一行 `[status]` 警告。
 * - 紀錄只寫 repo 名稱（皆為公開 repo）與失敗原因，不印權杖或回應內容。
 */
import { featuredProjects } from '../../data'
import type { Project } from '../../data'
import { toStatusDate } from './status'
import type { CheckResult, ProjectStatus, ProjectStatuses, StatusDate } from './status'

const API = 'https://api.github.com'
const TIMEOUT_MS = 15_000

class StatusError extends Error {}

/** 一項資料的取得結果：取到（值可能是「沒有」，例如沒有任何發佈）或失敗及原因。 */
type Outcome<T> = { readonly ok: true; readonly value: T | undefined } | { readonly ok: false; readonly reason: string }

interface Repo {
  readonly owner: string
  readonly name: string
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

/** 從專案的 repo 連結取得擁有者與名稱；不是 GitHub repo 網址時丟出 StatusError。 */
function repoOf(project: Project): Repo {
  const link = project.links.find((item) => item.kind === 'repo')
  if (!link) throw new StatusError('沒有 repo 連結')
  const url = new URL(link.href)
  const [owner = '', name = '', ...rest] = url.pathname.split('/').filter(Boolean)
  if (
    url.hostname !== 'github.com' ||
    rest.length > 0 ||
    !/^[A-Za-z0-9-]{1,39}$/.test(owner) ||
    !/^[A-Za-z0-9._-]{1,100}$/.test(name)
  ) {
    throw new StatusError('repo 連結不是 GitHub repo 的網址')
  }
  return { owner, name }
}

function reasonOf(error: unknown): string {
  if (error instanceof StatusError) return error.message
  if (error instanceof Error && error.name === 'TimeoutError') return '請求逾時'
  return '請求失敗'
}

/** 取得 GitHub REST API 的 JSON。`allowMissing` 時 404 回傳 undefined（例如沒有任何發佈）。 */
async function getJson(token: string, path: string, allowMissing = false): Promise<unknown> {
  const response = await fetch(`${API}${path}`, {
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'User-Agent': 'portfolio-site-build',
      'X-GitHub-Api-Version': '2022-11-28',
    },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  })
  if (!response.ok) {
    // 不讀取的回應內容要取消，否則連線要等到記憶體回收才會釋放。
    await response.body?.cancel().catch(() => undefined)
    if (allowMissing && response.status === 404) return undefined
    throw new StatusError(`HTTP ${response.status}`)
  }
  return response.json()
}

async function settle<T>(task: () => Promise<T | undefined>): Promise<Outcome<T>> {
  try {
    return { ok: true, value: await task() }
  } catch (error) {
    return { ok: false, reason: reasonOf(error) }
  }
}

interface HeadCommit {
  readonly sha: string
  readonly date: StatusDate
}

/** 預設分支最新一筆提交：不指定分支時，提交列表就是預設分支的。 */
async function loadHead(token: string, repo: Repo, today: Date): Promise<HeadCommit> {
  const body = await getJson(token, `/repos/${repo.owner}/${repo.name}/commits?per_page=1`)
  const commit: unknown = Array.isArray(body) ? body[0] : undefined
  const sha = isRecord(commit) ? commit.sha : undefined
  const detail = isRecord(commit) ? commit.commit : undefined
  const committer = isRecord(detail) ? detail.committer : undefined
  const iso = isRecord(committer) ? committer.date : undefined
  const date = typeof iso === 'string' ? toStatusDate(iso, today) : undefined
  if (typeof sha !== 'string' || !/^[0-9a-f]{40}$/.test(sha) || !date) {
    throw new StatusError('提交資料格式不符')
  }
  return { sha, date }
}

/** 最新一筆正式發佈的日期；沒有任何發佈時回傳 undefined。 */
async function loadRelease(token: string, repo: Repo, today: Date): Promise<StatusDate | undefined> {
  const body = await getJson(token, `/repos/${repo.owner}/${repo.name}/releases/latest`, true)
  if (body === undefined) return undefined
  if (!isRecord(body) || body.draft !== false || body.prerelease !== false || typeof body.published_at !== 'string') {
    throw new StatusError('發佈資料格式不符')
  }
  const date = toStatusDate(body.published_at, today)
  if (!date) throw new StatusError('發佈日期格式不符')
  return date
}

/** check run 的結論：視為通過、視為失敗；其他（取消、等待操作、過期等）無法判定。 */
const RUN_PASSED = new Set(['success'])
const RUN_NEUTRAL = new Set(['neutral', 'skipped'])
const RUN_FAILED = new Set(['failure', 'timed_out', 'startup_failure'])

/** 把一組檢查的狀態收斂成一個結果。 */
interface Tally {
  passed: number
  failed: boolean
  unsettled: boolean
}

function tallyRuns(body: unknown, tally: Tally): void {
  const runs = isRecord(body) ? body.check_runs : undefined
  const total = isRecord(body) ? body.total_count : undefined
  if (!Array.isArray(runs) || typeof total !== 'number') throw new StatusError('檢查資料格式不符')
  // 只取第一頁；還有沒取到的檢查時，除非已看到失敗，否則無法判定。
  if (runs.length < total) tally.unsettled = true
  for (const run of runs as unknown[]) {
    if (!isRecord(run)) throw new StatusError('檢查資料格式不符')
    const conclusion = typeof run.conclusion === 'string' ? run.conclusion : ''
    if (run.status !== 'completed') tally.unsettled = true
    else if (RUN_PASSED.has(conclusion)) tally.passed += 1
    else if (RUN_FAILED.has(conclusion)) tally.failed = true
    else if (!RUN_NEUTRAL.has(conclusion)) tally.unsettled = true
  }
}

/** 舊式的 commit status。沒有任何 status 時 GitHub 的總結也是 pending，所以逐筆判斷，不看總結。 */
function tallyStatuses(body: unknown, tally: Tally): void {
  const statuses = isRecord(body) ? body.statuses : undefined
  const total = isRecord(body) ? body.total_count : undefined
  if (!Array.isArray(statuses) || typeof total !== 'number') throw new StatusError('檢查資料格式不符')
  if (statuses.length < total) tally.unsettled = true
  for (const status of statuses as unknown[]) {
    const state = isRecord(status) ? status.state : undefined
    if (state === 'success') tally.passed += 1
    else if (state === 'failure' || state === 'error') tally.failed = true
    else tally.unsettled = true
  }
}

/**
 * 最新提交的檢查總結：有失敗為未通過；全部完成、沒有失敗、至少一項成功為通過；
 * 沒有任何檢查、還在執行或無法判定時回傳 undefined。
 */
async function loadChecks(token: string, repo: Repo, sha: string): Promise<CheckResult | undefined> {
  const base = `/repos/${repo.owner}/${repo.name}/commits/${sha}`
  const [runs, statuses] = await Promise.all([
    getJson(token, `${base}/check-runs?per_page=100`),
    getJson(token, `${base}/status?per_page=100`),
  ])
  const tally: Tally = { passed: 0, failed: false, unsettled: false }
  tallyRuns(runs, tally)
  tallyStatuses(statuses, tally)
  if (tally.failed) return 'failed'
  return tally.unsettled || tally.passed === 0 ? undefined : 'passed'
}

/** 取不到的一項：哪個 repo 的哪一項，以及原因。 */
interface Failure {
  readonly item: string
  readonly reason: string
}

interface ProjectResult {
  readonly status: ProjectStatus | undefined
  readonly failures: readonly Failure[]
  /** 至少一個請求成功。 */
  readonly reached: boolean
}

async function loadProject(token: string, project: Project, today: Date): Promise<ProjectResult> {
  let repo: Repo
  try {
    repo = repoOf(project)
  } catch (error) {
    return { status: undefined, failures: [{ item: project.name, reason: reasonOf(error) }], reached: false }
  }
  const [commit, release] = await Promise.all([
    settle(() => loadHead(token, repo, today)),
    settle(() => loadRelease(token, repo, today)),
  ])
  const head = commit.ok ? commit.value : undefined
  const checks: Outcome<CheckResult> = head
    ? await settle(() => loadChecks(token, repo, head.sha))
    : { ok: false, reason: commit.ok ? '提交資料格式不符' : commit.reason }

  const label = `${repo.owner}/${repo.name}`
  const failures: Failure[] = []
  if (!commit.ok) failures.push({ item: `${label} 最近更新`, reason: commit.reason })
  if (!release.ok) failures.push({ item: `${label} 最新發佈`, reason: release.reason })
  if (!checks.ok) failures.push({ item: `${label} 自動檢查`, reason: checks.reason })

  const status: ProjectStatus = {
    ...(checks.ok && checks.value ? { checks: checks.value } : {}),
    ...(head ? { updated: head.date } : {}),
    ...(release.ok && release.value ? { released: release.value } : {}),
  }
  return {
    status: Object.keys(status).length > 0 ? status : undefined,
    failures,
    reached: commit.ok || release.ok || checks.ok,
  }
}

let pending: Promise<ProjectStatuses | undefined> | undefined

/** 取得主要專案的狀態列資料；同一次建置只查詢一次。沒有權杖或全部失敗時回傳 undefined。 */
export function loadProjectStatuses(): Promise<ProjectStatuses | undefined> {
  pending ??= (async () => {
    const token = process.env.GITHUB_TOKEN?.trim()
    if (!token) {
      console.warn('[status] 沒有設定 GITHUB_TOKEN，專案狀態列只顯示目前階段。')
      return undefined
    }
    const today = new Date()
    const results = await Promise.all(featuredProjects.map((project) => loadProject(token, project, today)))
    if (!results.some((result) => result.reached)) {
      const reasons = [...new Set(results.flatMap((result) => result.failures.map((failure) => failure.reason)))]
      console.warn(`[status] 無法取得專案狀態（${reasons.join('、')}），專案狀態列只顯示目前階段。`)
      return undefined
    }
    const failures = results.flatMap((result) => result.failures)
    if (failures.length > 0) {
      const list = failures.map((failure) => `${failure.item}（${failure.reason}）`).join('、')
      console.warn(`[status] 部分項目取不到，這些項目不輸出：${list}`)
    }
    const statuses: Partial<Record<string, ProjectStatus>> = {}
    featuredProjects.forEach((project, index) => {
      const status = results[index]?.status
      if (status) statuses[project.slug] = status
    })
    return statuses
  })()
  return pending
}
