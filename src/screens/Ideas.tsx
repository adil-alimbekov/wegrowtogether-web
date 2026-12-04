import { useState } from 'react'
import { ACTIVITIES } from '../content/activities'
import type { Activity } from '../content/types'
import { STAGE_ORDER } from '../content'
import type { Stage } from '../lib/age'
import { useT } from '../lib/useT'
import { fmt } from '../i18n'
import { useTitle } from '../lib/meta'
import { IClock } from '../components/icons'
import { useFamilyStages } from './Situations'

const PLACE_C = { home: 'var(--coral)', outside: 'var(--sage)', anywhere: 'var(--sky)' } as const

export function IdeaCard({ a }: { a: Activity }) {
  const { t, lang } = useT()
  return (
    <article className="sit-card idea" style={{ ['--c' as string]: PLACE_C[a.place] }}>
      <div className="row" style={{ gap: 6 }}>
        <span className="sit-topic">{t[`id_${a.place}`]}</span>
        <span className="pill"><IClock /> {a.minutes} {lang === 'kg' ? 'мүн' : 'мин'}</span>
      </div>
      <b>{a[lang].title}</b>
      <span className="sit-short">{a[lang].how}</span>
    </article>
  )
}

/** Идея дня для этапов семьи: меняется раз в день. */
export function ideaOfDay(stages: Stage[], shift = 0) {
  const list = ACTIVITIES.filter(a => !stages.length || a.stages.some(s => stages.includes(s)))
  const day = Math.floor(Date.now() / 864e5)
  return list[(day + shift) % list.length]
}

export function Ideas() {
  const { t } = useT()
  useTitle(t.id_title, t.id_lead)
  const family = useFamilyStages()
  const [stage, setStage] = useState<Stage | 'all'>(family.length === 1 ? family[0] : 'all')
  const [max, setMax] = useState(0)
  const list = ACTIVITIES.filter(a => (stage === 'all' || a.stages.includes(stage)) && (!max || a.minutes <= max))
  return (
    <main id="main" className="page">
      <div className="wrap">
        <header className="page-h">
          <h1>{t.id_title}</h1>
          <p className="lead">{t.id_lead}</p>
        </header>
        <div className="filters">
          <div className="chips scroll" role="group" aria-label={t.ages_title}>
            <button className="chip" aria-pressed={stage === 'all'} onClick={() => setStage('all')}>{t.sit_all}</button>
            {STAGE_ORDER.map(st => <button key={st} className="chip" aria-pressed={stage === st} onClick={() => setStage(st)}>{t[`stage_${st}`]}{family.includes(st) && <i className="dot-mine" aria-hidden="true" />}</button>)}
          </div>
          <div className="chips scroll" role="group" aria-label={t.id_any_time}>
            {[0, 10, 15, 30, 60].map(m => <button key={m} className="chip chip-sm" aria-pressed={max === m} onClick={() => setMax(m)}>{m ? fmt(t.id_min, { n: m }) : t.id_any_time}</button>)}
          </div>
        </div>
        <p className="small" aria-live="polite" style={{ margin: '4px 0 14px' }}>{fmt(t.sit_found, { n: list.length })}</p>
        {list.length ? <div className="sit-grid">{list.map(a => <IdeaCard key={a.id} a={a} />)}</div> : <div className="empty"><p>{t.id_none}</p></div>}
      </div>
    </main>
  )
}
