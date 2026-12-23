// Оферта, «Оплата и возврат», контакты (тексты — src/content/legal.ts).
import { LEGAL, type LegalKey } from '../content/legal'
import { useTitle } from '../lib/meta'
import { useT } from '../lib/useT'

export function Legal({ doc }: { doc: LegalKey }) {
  const { lang } = useT()
  const d = LEGAL[lang][doc]
  useTitle(d.title, d.lead)
  return (
    <main id="main" className="flow">
      <div className="wrap narrow stack">
        <h1>{d.title}</h1>
        <p className="lead">{d.lead}</p>
        <p className="note warm">{d.draft}</p>
        {d.sections.map(s => (
          <section key={s.h} className="stack" style={{ gap: 8 }}>
            <h2 style={{ fontSize: 20 }}>{s.h}</h2>
            {s.p.map(p => <p key={p} style={{ margin: 0 }}>{p}</p>)}
          </section>
        ))}
        {doc === 'contacts' && <a className="btn btn-primary" href="/feedback?from=/contacts" style={{ justifySelf: 'start' }}>{lang === 'kg' ? 'Пикир жазуу' : 'Написать нам'}</a>}
      </div>
    </main>
  )
}
