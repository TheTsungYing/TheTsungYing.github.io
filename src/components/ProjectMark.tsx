import type { ProjectSlug } from '../data'
import type { ReactNode } from 'react'

const marks: Partial<Record<ProjectSlug, ReactNode>> = {
  annealbridge: (
    <>
      <g strokeOpacity=".65">
        <path
          d="M7 32 20 12 44 12 57 32 44 52H20L7 32ZM20 12l24 40M44 12 20 52M7 32h50M20 12v40M44 12v40"
          strokeDasharray="2 3"
        />
      </g>
      <path d="M7 32 20 12h24L32 32l12 20 13-20" />
      <g fill="#161819">
        <circle cx="7" cy="32" r="3" />
        <circle cx="20" cy="12" r="3" />
        <circle cx="44" cy="12" r="3" />
        <circle cx="57" cy="32" r="3" />
        <circle cx="20" cy="52" r="3" />
        <circle cx="44" cy="52" r="3" />
      </g>
      <circle cx="32" cy="32" r="4" fill="currentColor" />
    </>
  ),
  'ai-cad-workshop': (
    <>
      <path d="M8 20 32 7l24 13v24L32 57 8 44zM8 20l24 13 24-13M32 33v24M20 26l24-13M20 26v12l12 7 24-13" />
      <path fill="currentColor" fillOpacity=".12" d="M20 26l24-13 12 7v12L32 45 20 38z" />
      <path strokeDasharray="2 3" strokeOpacity=".65" d="m8 44 24-13V7m0 24 24 13" />
    </>
  ),
  'claude-cache-bar': (
    <>
      <rect x="5" y="11" width="54" height="42" rx="6" />
      <path d="M5 22h54m-47-5.5h1m5 0h1m5 0h1M13 30l5 5-5 5m10 0h7" />
      <path d="M35 33v13m5-10v10m5-15v15m5-8v8" strokeWidth="2.8" />
    </>
  ),
  bettabyte: (
    <>
      <path
        fill="currentColor"
        fillOpacity=".06"
        d="M6 31c5-9 15-14 26-10 6 2 8 6 12 7 4-8 8-13 15-14-1 6-1 11 1 16 2 7 0 13-3 17-6-1-10-5-15-10-6 4-12 6-19 4C15 40 10 36 6 31Z"
      />
      <path d="M17 22C23 12 35 9 45 15L37 23M19 40q8 12 22 11l-5-11M17 24q10 5 4 15M42 37q-2-6 2-9m2 3 11-9m-12 11 13-1m-13 3 11 7M23 31l9-2-7 6" />
      <circle cx="14" cy="30" r="1.25" fill="currentColor" />
    </>
  ),
}

export function ProjectMark({ slug }: { readonly slug: string }) {
  return (
    <svg
      className="project-mark"
      aria-hidden="true"
      viewBox="0 0 64 64"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {marks[slug as ProjectSlug] ?? <path d="M14 12H50V52H14ZM22 23H42M22 32H42M22 41H36" />}
    </svg>
  )
}
