// 兩組選擇器都用建置時寫入的 data-links 找關聯，避免另送一份資料。
// 全部連線由 HTML 直接顯示；這裡只負責加強選取項目的連線、相連項目與說明。
function connect(root: HTMLElement) {
  const choices = Array.from(root.querySelectorAll<HTMLButtonElement>('button[data-links]'))
  const notes = root.querySelectorAll<HTMLElement>('[data-note]')
  const traces = root.querySelectorAll<SVGPathElement>('[data-from]')
  let pinned = choices.find((button) => button.hasAttribute('data-initial')) ?? choices[0]
  if (!pinned) return

  let current: HTMLButtonElement | undefined
  function show(button: HTMLButtonElement) {
    if (button === current) return
    current = button
    const linked = button.dataset.links?.split(' ') ?? []
    for (const choice of choices) {
      choice.toggleAttribute('data-lit', choice === button || linked.includes(choice.id))
      choice.toggleAttribute('data-current', choice === button)
    }
    for (const note of notes) note.toggleAttribute('data-visible', note.dataset.note === button.id)
    for (const trace of traces) {
      trace.toggleAttribute(
        'data-lit',
        trace.dataset.from === button.id || trace.dataset.to === button.id,
      )
    }
  }

  function pin(button: HTMLButtonElement) {
    pinned = button
    for (const choice of choices) choice.setAttribute('aria-pressed', String(choice === pinned))
    show(button)
  }

  for (const button of choices) {
    button.addEventListener('pointerenter', (event) => {
      if (event.pointerType === 'mouse') show(button)
    })
    button.addEventListener('focus', () => {
      if (button.matches(':focus-visible')) show(button)
    })
    button.addEventListener('click', () => pin(button))
  }
  root.addEventListener('pointerleave', (event) => {
    if (event.pointerType === 'mouse') show(pinned)
  })
  root.addEventListener('focusout', (event) => {
    if (!(event.relatedTarget instanceof Node) || !root.contains(event.relatedTarget)) show(pinned)
  })
  root.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') show(pinned)
  })

  pin(pinned)
  root.toggleAttribute('data-ready', true)
}

export function startCapabilities(section: HTMLElement) {
  for (const root of section.querySelectorAll<HTMLElement>('[data-explorer]')) connect(root)
}
