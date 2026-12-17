interface SectionPathProps {
  readonly path: string
}

/**
 * 區塊大標題上方的路徑，像終端機提示字元前的工作目錄。放在標題元素內、絕對定位到標題上方既有的留白，
 * 不佔版面，跟著標題一起進場。裝飾用，對輔助技術隱藏；標題的無障礙名稱由標題的 `aria-label` 提供。
 * 標題需要是定位容器（`displayTitle` 已含 `relative`）。
 */
export function SectionPath({ path }: SectionPathProps) {
  return (
    <span
      className="pointer-events-none absolute bottom-full left-0 mb-2 font-mono text-xs leading-none font-normal tracking-normal whitespace-nowrap text-muted"
      aria-hidden="true"
    >
      {path}
    </span>
  )
}
