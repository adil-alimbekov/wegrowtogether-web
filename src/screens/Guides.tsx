import { Share } from '../components/Share'
import { GUIDES } from '../content'
import { setFeedback, useStore } from '../lib/store'
import { useT } from '../lib/useT'
import { fmt } from '../i18n'
import { useTitle } from '../lib/meta'
import { IArrow, IBack, IClock } from '../components/icons'
import { locGuide, locKit, useKg } from '../content/l10n'
import { NotFound } from './NotFound'

const PLATFORM: Record<string, string> = { ios: 'iPhone · iPad', android: 'Android', any: '' }
const PC: Record<string, string> = { ios: 'var(--sky)', android: 'var(--sage)', any: 'var(--coral)' }

export function GuidesList() {
  const { t, lang } = useT()
  useTitle(t.gd_title, t.gd_lead)
  const k = useKg()
  return (
    <main id="main" className="page">
      <div className="wrap">
        <header className="page-h">
          <h1>{t.gd_title}</h1>
          <p className="lead">{t.gd_lead}</p>
          <a className="more-link" href="/watch">{lang === 'kg' ? 'Эмне көрүү керек: ар бир жашка мультфильмдер' : 'Что смотреть: мультфильмы по возрасту'}</a>
        </header>
        <div className="sit-grid">
          {GUIDES.map(raw => locGuide(raw, k)).map(g => (
            <a key={g.slug} className="sit-card guide-card" href={'/guides/' + g.slug} style={{ ['--c' as string]: PC[g.platform ?? 'any'] }}>
              <span className="sit-topic">{PLATFORM[g.platform ?? 'any'] || t.nav_guides}</span>
              <b>{g.title}</b>
              <span className="sit-short">{g.lead}</span>
              <span className="sit-ages"><IClock /> {fmt(t.gd_min, { n: g.minutes })}</span>
            </a>
          ))}
        </div>
        <section style={{ marginTop: 48 }}>
          <h2>{t.gd_kit}</h2>
          <div className="kit">
            {locKit(k).map(k => (
              <div className="kit-item" key={k.title}>
                <div className="row" style={{ justifyContent: 'space-between', alignItems: 'start' }}>
                  <b>{k.title}</b><span className="pill">{k.age}</span>
                </div>
                <p>{k.why}</p>
                {k.note && <p className="tiny">{k.note}</p>}
              </div>
            ))}
          </div>
        </section>
      </div>
    </main>
  )
}

export function GuidePage({ slug }: { slug: string }) {
  const { t } = useT()
  const k = useKg()
  const raw = GUIDES.find(x => x.slug === slug)
  const g = raw && locGuide(raw, k)
  const fb = useStore(s => s.feedback)
  useTitle(g?.title, g?.lead)
  if (!g) return <NotFound />
  const keys = g.sections.flatMap((s, si) => s.steps.map((_, i) => `g:${g.slug}:${si}:${i}`))
  const done = keys.filter(k => fb[k] === 'done').length
  const others = GUIDES.filter(x => x.slug !== g.slug).slice(0, 3).map(o => locGuide(o, k))
  return (
    <main id="main" className="page">
      <article className="wrap article" style={{ ['--c' as string]: PC[g.platform ?? 'any'] }}>
        <a className="crumb" href="/guides"><IBack />{t.gd_back}</a>
        <header className="art-h">
          <div className="row" style={{ gap: 6 }}>
            {g.platform && g.platform !== 'any' && <span className="sit-topic">{PLATFORM[g.platform]}</span>}
            <span className="pill"><IClock /> {fmt(t.gd_min, { n: g.minutes })}</span>
          </div>
          <h1>{g.title}</h1>
          <p className="art-short">{g.lead}</p>
          <div className="meter" style={{ maxWidth: 360 }}><i style={{ width: `${(done / keys.length) * 100}%` }} /></div>
          <p className="small">{fmt(t.gd_progress, { d: done, n: keys.length })}</p>
          <Share title={g.title} text={g.lead} />
        </header>
        <div className="art-body">
          {g.sections.map((s, si) => (
            <section key={s.title}>
              <h2><span className="sec-n">{si + 1}</span>{s.title}</h2>
              <div className="stack" style={{ gap: 6 }}>
                {s.steps.map((st, i) => {
                  const k = `g:${g.slug}:${si}:${i}`
                  return (
                    <label className="tick" key={st}>
                      <input type="checkbox" checked={fb[k] === 'done'} onChange={e => setFeedback(k, e.target.checked ? 'done' : null)} />
                      <span>{st}</span>
                    </label>
                  )
                })}
              </div>
              {s.note && <p className="note" style={{ marginTop: 10 }}>{s.note}</p>}
            </section>
          ))}
          <p className="tiny">{t.sit_sources}: {g.sources.join('; ')}</p>
        </div>
        <section className="related">
          <h2>{t.gd_back}</h2>
          <div className="sit-grid">
            {others.map(o => (
              <a key={o.slug} className="sit-card compact" href={'/guides/' + o.slug} style={{ ['--c' as string]: PC[o.platform ?? 'any'] }}>
                <span className="sit-topic">{PLATFORM[o.platform ?? 'any'] || t.nav_guides}</span><b>{o.title}</b>
              </a>
            ))}
          </div>
          <a className="more-link" href="/guides">{t.gd_back}<IArrow /></a>
        </section>
      </article>
    </main>
  )
}
