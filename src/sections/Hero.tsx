import { ProfileLinks } from '../components/ProfileLinks'
import { site } from '../data'
import { container, section } from '../styles/classes'

export function Hero() {
  return (
    <section className={section} aria-labelledby="hero-title">
      <div className={container}>
        <h1 id="hero-title" className="mb-3 text-3xl font-bold leading-tight">
          {site.name}
        </h1>
        <p className="mb-2 text-lg text-muted">{site.role}</p>
        <p className="mb-4 text-lg">{site.tagline}</p>
        {site.intro.map((paragraph) => (
          <p key={paragraph} className="mb-4 max-w-160">
            {paragraph}
          </p>
        ))}
        <ProfileLinks label="個人頁面" className="mb-4" />
      </div>
    </section>
  )
}
