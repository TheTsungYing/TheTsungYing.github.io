import type { ReactElement } from 'react'

const icons: Record<string, ReactElement> = {
  'agent-tooling': (
    <>
      <rect x="7" y="7" width="14" height="14" rx="4" />
      <path d="M11 7V3m6 4V3m-6 22v-4m6 4v-4M3 11h4m-4 6h4m14-6h4m-4 6h4m-9-10-2 3 2 3m4-6 2 3-2 3" />
    </>
  ),
  'verification-gates': <path d="M14 2 24 6v8c0 5-5 9-10 12C9 23 4 19 4 14V6Z M9.7 13.7l3 3 6-6" />,
  'cost-measurement': (
    <>
      <ellipse cx="13" cy="7" rx="9" ry="4" />
      <path d="M4 7v12c0 2.5 4 4 9 4m9-16v5M4 13q2 4 10 4m7-2v10m3-9h-4a2 2 0 0 0 0 4h2a2 2 0 0 1 0 4h-4" />
    </>
  ),
  'spec-driven-development': (
    <path d="M16 3h-10q-2 0-2 2v18q0 2 2 2h13a2 2 0 0 0 2-2v-3M9 9h6m-6 5h3m-3 5h2m4-4 8-8q1-1 2 0l1 1q1 1 0 2l-8 8-4 1Z" />
  ),
  release: <path d="M14 2 25 8v12l-11 6L3 20V8ZM3 8l11 6 11-6M14 26V14M8 5l11 6v5" />,
}

/** 工作類型的單色細線圖示，以 `currentColor` 上色；線寬由 capabilities.css 固定為 1.5px。 */
export function CapabilityIcon({ id }: { readonly id: string }) {
  return (
    <svg
      className="cap-icon"
      viewBox="0 0 28 28"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {icons[id] ?? <circle cx="14" cy="14" r="9" />}
    </svg>
  )
}
