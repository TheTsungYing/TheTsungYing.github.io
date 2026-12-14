import { site } from '../data'
import { container, link } from '../styles/classes'

const navItems = [
  { href: '#projects', label: '主要專案' },
  { href: '#approach', label: site.approach.title },
  { href: '#capabilities', label: '我負責的工作' },
  { href: '#more', label: '其他專案' },
] as const

export function SiteHeader() {
  return (
    <header className="border-b border-line">
      <a
        className={`${link} absolute top-2 left-2 z-10 -translate-y-[200%] border border-line bg-surface px-3 py-2 focus:translate-y-0`}
        href="#main"
      >
        跳到主要內容
      </a>
      <div className={`${container} flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-4`}>
        <p className="font-bold">{site.name}</p>
        <nav aria-label="頁內導覽">
          <ul className="flex flex-wrap gap-x-4 gap-y-2">
            {navItems.map((item) => (
              <li key={item.href}>
                <a href={item.href} className={link}>
                  {item.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </header>
  )
}
