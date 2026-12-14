import { site } from '../data'
import { bulletList, container, heading2, section } from '../styles/classes'

export function Approach() {
  const { title, statement, responsibilities, workflow } = site.approach
  return (
    <section id="approach" className={section} aria-labelledby="approach-title">
      <div className={container}>
        <h2 id="approach-title" className={`mb-3 ${heading2}`}>
          {title}
        </h2>
        <p className="mb-4 text-lg">{statement}</p>
        {responsibilities.length > 0 && (
          <ul className={bulletList}>
            {responsibilities.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        )}
        {workflow.length > 0 && (
          <ol className="mt-6 list-decimal space-y-2 pl-6">
            {workflow.map((step) => (
              <li key={step.id}>
                <strong>{step.title}</strong>：{step.detail}
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  )
}
