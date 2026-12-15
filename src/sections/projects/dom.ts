export const motion = matchMedia('(prefers-reduced-motion: reduce)')

/** 查找同一個展示內的必要元素，避免跨卡片共用狀態。 */
export function element<T extends Element = HTMLElement>(root: Element, selector: string): T {
  const item = root.querySelector<T>(selector)
  if (!item) throw new Error(`缺少展示元素 ${selector}`)
  return item
}

export function buttonsIn(root: Element, selector: string) {
  return Array.from(root.querySelectorAll<HTMLButtonElement>(selector))
}

export function pressed(buttons: HTMLButtonElement[], index: number) {
  buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(index === i)))
}
export function clamp(t: number) {
  return Math.min(1, Math.max(0, t))
}
