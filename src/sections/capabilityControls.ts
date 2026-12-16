// 兩組選擇器都用建置時寫入的 aria-describedby 找關聯，避免另送一份資料。
function connect(root: HTMLElement) {
  const choices = Array.from(root.querySelectorAll<HTMLButtonElement>('button'))
  const notes = root.querySelectorAll<HTMLElement>('[data-note]')
  const wires = root.querySelectorAll<SVGGElement>('[data-from]')
  let pinned = choices.find((button) => button.hasAttribute('data-initial')) ?? choices[0]
  if (!pinned) return

  let current: HTMLButtonElement | undefined
  function show(button: HTMLButtonElement) {
    if (button === current) return
    current = button
    const linked = button.getAttribute('aria-describedby')?.split(' ') ?? []
    if (button.dataset.slug) root.dataset.slug = button.dataset.slug
    else delete root.dataset.slug
    for (const choice of choices) {
      choice.toggleAttribute('data-lit', choice === button || linked.includes(choice.id))
      choice.toggleAttribute('data-current', choice === button)
    }
    for (const note of notes) note.toggleAttribute('data-visible', note.dataset.note === button.id)
    for (const wire of wires) {
      wire.toggleAttribute(
        'data-lit',
        wire.dataset.from === button.id || wire.dataset.to === button.id,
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
    button.addEventListener('click', () => {
      // 同一項再按一次，讓光線沿原方向重播。
      if (current === button) {
        for (const pulse of root.querySelectorAll('[data-lit] .cap-pulse')) {
          for (const animation of pulse.getAnimations()) {
            animation.currentTime = 0
            animation.play()
          }
        }
      }
      pin(button)
    })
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
  if (!wires.length) return
  // 首次捲到圖表才播放，避免訪客讀到這裡之前就結束。
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return
        root.toggleAttribute('data-awake', true)
        observer.disconnect()
      },
      { threshold: 0.2 },
    )
    observer.observe(root)
  } else root.toggleAttribute('data-awake', true)
}

export function startCapabilities(section: HTMLElement) {
  for (const root of section.querySelectorAll<HTMLElement>('[data-explorer]')) connect(root)
}
