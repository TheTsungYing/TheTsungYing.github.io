import type { ProjectSlug } from '../../data'

interface Exhibit {
  open(): void
  close(): void
}
type View = { mount: (box: HTMLElement) => Exhibit }
const loaders: Partial<Record<ProjectSlug, () => Promise<View>>> = {
  annealbridge: () => import('./tour'),
  'ai-cad-workshop': () => import('./workshop'),
  'claude-cache-bar': () => import('./cache'),
  bettabyte: () => import('./aquarium'),
}

/** 只增強原生 details。未載入程式時，摘要、設計取捨與完整資料仍能展開。 */
export function startProjects(root: HTMLElement) {
  const areas = root.querySelector<HTMLDetailsElement>('.focus-areas')!
  const cards = Array.from(root.querySelectorAll<HTMLElement>('article[data-project]'))
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  const disclosure = (el: HTMLElement) =>
    el.querySelector<HTMLDetailsElement>('.project-disclosure')!
  const hashFor = (el: HTMLElement) => '#' + el.id
  for (const card of cards) {
    const group = disclosure(card)
    const title = group.querySelector<HTMLElement>('.scan-title')!
    const body = group.querySelector<HTMLElement>('.project-body')!
    const close = group.querySelector<HTMLButtonElement>('.collapse-card')!
    const box = group.querySelector<HTMLElement>('[data-exhibit]')
    const loader = loaders[card.dataset.project as ProjectSlug]
    let instance: Exhibit | undefined
    let loading = false
    let openingFromLink = false

    async function show() {
      if (!box || !loader || loading) return
      if (!instance) {
        loading = true
        try {
          const module = await loader()
          if (!group.open) return
          box.hidden = false
          instance = module.mount(box)
        } catch (error) {
          box.hidden = true
          console.warn('無法載入專案展示', error)
          return
        } finally {
          loading = false
        }
      }
      instance.open()
    }

    // 預設展開的專案不在載入時下載展示程式，捲動到附近才載入。
    let nearby: IntersectionObserver | undefined
    if (group.open && box && loader) {
      nearby = new IntersectionObserver(
        (entries) => {
          if (!entries.some((entry) => entry.isIntersecting)) return
          nearby?.disconnect()
          nearby = undefined
          if (group.open) void show()
        },
        { rootMargin: '240px 0px' },
      )
      nearby.observe(body)
    }

    close.hidden = false
    close.onclick = () => {
      group.open = false
      title.focus({ preventScroll: true })
      card.scrollIntoView({ block: 'start' })
    }
    // 以 open 屬性預設展開時，瀏覽器也會送出 toggle；狀態沒有改變就不處理，避免載入時捲動或改寫網址。
    let wasOpen = group.open
    group.ontoggle = () => {
      if (group.open === wasOpen) return
      wasOpen = group.open
      nearby?.disconnect()
      nearby = undefined
      if (!group.open) {
        instance?.close()
        if (location.hash === hashFor(card)) history.replaceState(null, '', hashFor(root))
        return
      }
      // 舊版瀏覽器也只展開一個主要專案。
      for (const other of cards) if (other !== card) disclosure(other).open = false
      if (location.hash !== hashFor(card)) history.replaceState(null, '', hashFor(card))
      void show()
      if (!motion.matches)
        body.animate(
          [
            { opacity: 0.25, transform: 'translateY(-6px)' },
            { opacity: 1, transform: 'none' },
          ],
          { duration: 235, easing: 'ease-out' },
        )
      card.scrollIntoView({
        block: 'start',
        behavior: openingFromLink || motion.matches ? 'instant' : 'smooth',
      })
      openingFromLink = false
    }
    const follow = () => {
      if (location.hash !== hashFor(card)) return
      areas.open = false
      if (!group.open) {
        openingFromLink = true
        group.open = true
      } else card.scrollIntoView({ block: 'start' })
    }
    window.addEventListener('hashchange', follow)
    follow()
  }
}
