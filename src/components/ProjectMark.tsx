import type { ProjectSlug } from '../data'
import type { ReactNode, SVGProps } from 'react'

/** 線寬不隨圖示縮放，與全站細線圖形一致。 */
function Line(props: SVGProps<SVGPathElement>) {
  return <path vectorEffect="non-scaling-stroke" {...props} />
}

/** 線條穿過的節點以底色填滿，維持平面的單色外觀。 */
function Node({ cx, cy, solid = false }: { cx: number; cy: number; solid?: boolean }) {
  return (
    <circle
      cx={cx}
      cy={cy}
      r="3.5"
      vectorEffect="non-scaling-stroke"
      style={{ fill: solid ? 'currentColor' : 'var(--color-canvas)' }}
    />
  )
}

const marks: Partial<Record<ProjectSlug, ReactNode>> = {
  annealbridge: (
    <>
      <Line
        d="M7 32 20 12 44 12 57 32 44 52H20L7 32ZM20 12l24 40M44 12 20 52M7 32h50M20 12v40M44 12v40"
        strokeDasharray="2 4"
        strokeOpacity=".55"
      />
      <Line d="M7 32 20 12h24L32 32l12 20 13-20" />
      <Node cx={7} cy={32} />
      <Node cx={20} cy={12} />
      <Node cx={44} cy={12} />
      <Node cx={57} cy={32} />
      <Node cx={20} cy={52} />
      <Node cx={44} cy={52} />
      <Node cx={32} cy={32} solid />
    </>
  ),
  'ai-cad-workshop': (
    <>
      <Line d="M8 20 32 7l24 13v24L32 57 8 44zM8 20l24 13 24-13M32 33v24" />
      <Line d="M20 26l24-13M20 26v12l12 7 24-13" />
      <Line d="m8 44 24-13V7m0 24 24 13" strokeDasharray="2 4" strokeOpacity=".55" />
    </>
  ),
  'claude-cache-bar': (
    <>
      <Line d="M11 11h42a6 6 0 0 1 6 6v30a6 6 0 0 1-6 6H11a6 6 0 0 1-6-6V17a6 6 0 0 1 6-6Z" />
      <Line d="M5 22h54m-47-5.5h1m5 0h1m5 0h1M13 30l5 5-5 5m10 0h7" />
      <Line d="M36 46V34m6 12V37m6 9V31m6 15v-8" />
    </>
  ),
  bettabyte: (
    <>
      <Line d="M6 31c5-9 15-14 26-10 6 2 8 6 12 7 4-8 8-13 15-14-1 6-1 11 1 16 2 7 0 13-3 17-6-1-10-5-15-10-6 4-12 6-19 4C15 40 10 36 6 31Z" />
      <Line d="M17 22C23 12 35 9 45 15L37 23M19 40q8 12 22 11l-5-11M17 24q10 5 4 15M42 37q-2-6 2-9m2 3 11-9m-12 11 13-1m-13 3 11 7M23 31l9-2-7 6" />
      <circle cx="14" cy="30" r="1.4" style={{ fill: 'currentColor' }} stroke="none" />
    </>
  ),
}

/** 專案的單色細線記號，以 `currentColor` 上色。 */
export function ProjectMark({ slug }: { readonly slug: string }) {
  return (
    <svg
      className="project-mark"
      aria-hidden="true"
      viewBox="0 0 64 64"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {marks[slug as ProjectSlug] ?? <Line d="M14 12H50V52H14ZM22 23H42M22 32H42M22 41H36" />}
    </svg>
  )
}
