import { Share } from '../components/Share'
import { MILESTONES, type MilestoneArea } from '../content'
import { ageInMonths, formatAge } from '../lib/age'
import { setFeedback, useStore } from '../lib/store'
import { useT } from '../lib/useT'
import { fmt } from '../i18n'
import { go } from '../lib/router'
import { useTitle } from '../lib/meta'
import { locMilestone, locReady, useKg } from '../content/l10n'
import { NotFound } from './NotFound'
import { canGrowth, FREE_GROWTH_MAX_AGE } from '../lib/plan'
import { LockCard } from './Plans'

const AREA_C: Record<MilestoneArea, string> = {
  body: 'var(--coral)', speech: 'var(--sky)', emotions: 'var(--lilac)', social: 'var(--sage)', selfcare: '#F2C46D',
  thinking: 'var(--sky)', money: '#F2C46D', safety: 'var(--sos)', digital: 'var(--lilac)',
}

/** Полных лет первого ребёнка — возраст по умолчанию в разделе. */
export function useDefaultAge() {
  const kids = useStore(s => s.children)
  const ages = kids.map(c => Math.floor(ageInMonths({ year: c.birthYear, month: c.birthMonth }) / 12)).filter(a => a >= 0 && a <= 17)
  return ages.length ? ages[0] : 3
}

export function yearLabel(age: number, lang: 'ru' | 'kg', t: { gr_year0: string }) {
  return age === 0 ? t.gr_year0 : formatAge(age * 12, lang)
}

function YearPicker({ current }: { current: number | 'ready' }) {
  const { t, lang } = useT()
  const kids = useStore(s => s.children)
  const mine = new Set(kids.map(c => Math.floor(ageInMonths({ year: c.birthYear, month: c.birthMonth }) / 12)))
  const paid = useStore(s => canGrowth(s, 7))
  return (
    <nav className={'years' + (paid ? '' : ' has-locked')} aria-label={t.gr_title}>
      {MILESTONES.map(m => (
        <a key={m.age} href={'/growth/' + m.age} aria-current={current === m.age ? 'page' : undefined} className={[mine.has(m.age) && 'mine', !paid && m.age > FREE_GROWTH_MAX_AGE && 'locked'].filter(Boolean).join(' ') || undefined}
          title={yearLabel(m.age, lang, t)}>
          {m.age === 0 ? '0' : m.age}
        </a>
      ))}
      <a href="/growth/18" aria-current={current === 'ready' ? 'page' : undefined} className={'ready' + (paid ? '' : ' locked')}>{t.gr_ready}</a>
    </nav>
  )
}

export function Growth({ param }: { param?: string }) {
  const def = useDefaultAge()
  if (!param) { queueMicrotask(() => go('growth/' + def, { replace: true })); return null }
  if (param === '18') return <Ready />
  const age = Number(param)
  const m = MILESTONES.find(x => x.age === age)
  if (!m) return <NotFound />
  return <Year m={m} />
}

function Year({ m: raw }: { m: (typeof MILESTONES)[number] }) {
  const { t, lang } = useT()
  const m = locMilestone(raw, useKg())
  const kids = useStore(s => s.children)
  const label = yearLabel(m.age, lang, t)
  useTitle(`${t.gr_title}: ${label}`, m.lead)
  const open = useStore(s => canGrowth(s, m.age))
  const names = kids.filter(c => Math.floor(ageInMonths({ year: c.birthYear, month: c.birthMonth }) / 12) === m.age).map(c => c.name)
  return (
    <main id="main" className="page">
      <div className="wrap">
        <header className="page-h">
          <h1>{t.gr_title}</h1>
          <p className="lead">{t.gr_lead}</p>
        </header>
        <YearPicker current={m.age} />
        <section className="year swap" key={m.age}>
          <div className="year-h">
            <span className="year-n">{label}</span>
            <h2>{m.title}</h2>
            <p className="lead">{m.lead}</p>
            {names.length > 0 && <p className="agebadge">{fmt(t.gr_now, { names: names.join(', ') })}</p>}
            <Share title={m.title} text={m.lead} />
          </div>
          {!open ? <LockCard need="good" inline note={t.pl_lock_year} /> : <div className="year-grid">
            <div>
              <h3>{t.gr_skills}</h3>
              <ul className="skills">
                {m.skills.map(s => (
                  <li key={s.text} style={{ ['--c' as string]: AREA_C[s.area] }}>
                    <span className="area">{t[`area_${s.area}`]}</span>{s.text}
                  </li>
                ))}
              </ul>
            </div>
            <div className="stack" style={{ alignContent: 'start' }}>
              <div className="panel">
                <h3>{t.gr_help}</h3>
                <ul className="vlist" style={{ marginTop: 10 }}>{m.parent.map(p => <li key={p}>{p}</li>)}</ul>
              </div>
              {m.watch && <div className="spec"><h3>{t.gr_watch}</h3><p>{m.watch}</p></div>}
            </div>
          </div>}
        </section>
        <div className="row" style={{ justifyContent: 'space-between', marginTop: 20 }}>
          {m.age > 0 ? <a className="btn btn-soft btn-sm" href={'/growth/' + (m.age - 1)}>← {yearLabel(m.age - 1, lang, t)}</a> : <span />}
          <a className="btn btn-soft btn-sm" href={'/growth/' + (m.age + 1)}>{m.age < 17 ? yearLabel(m.age + 1, lang, t) : t.gr_ready} →</a>
        </div>
      </div>
    </main>
  )
}

function Ready() {
  const { t } = useT()
  const fb = useStore(s => s.feedback)
  const READY = locReady(useKg())
  useTitle(t.gr_ready_t, t.gr_ready_lead)
  const open = useStore(s => canGrowth(s, 'ready'))
  const total = READY.reduce((n, a) => n + a.items.length, 0)
  const done = READY.reduce((n, a, ai) => n + a.items.filter((_, i) => fb[`r18:${ai}:${i}`] === 'done').length, 0)
  return (
    <main id="main" className="page">
      <div className="wrap">
        <header className="page-h">
          <h1>{t.gr_title}</h1>
          <p className="lead">{t.gr_lead}</p>
        </header>
        <YearPicker current="ready" />
        <section className="year">
          <div className="year-h">
            <span className="year-n">18</span>
            <h2>{t.gr_ready_t}</h2>
            <p className="lead">{t.gr_ready_lead}</p>
            {open && <><div className="meter" style={{ maxWidth: 360, marginTop: 6 }}><i style={{ width: `${(done / total) * 100}%` }} /></div>
            <p className="small">{fmt(t.gr_done, { d: done, n: total })}</p></>}
          </div>
          {!open ? <LockCard need="good" inline note={t.pl_lock_year} /> : <div className="ready-grid">
            {READY.map((a, ai) => (
              <div className="panel" key={a.area}>
                <h3>{a.area}</h3>
                <div className="stack" style={{ gap: 6, marginTop: 10 }}>
                  {a.items.map((it, i) => {
                    const k = `r18:${ai}:${i}`
                    return (
                      <label className="tick" key={it}>
                        <input type="checkbox" checked={fb[k] === 'done'} onChange={e => setFeedback(k, e.target.checked ? 'done' : null)} />
                        <span>{it}</span>
                      </label>
                    )
                  })}
                </div>
              </div>
            ))}
          </div>}
        </section>
      </div>
    </main>
  )
}
