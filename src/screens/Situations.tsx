import { Share } from '../components/Share'
import { useEffect, useMemo, useState } from 'react'
import { SITUATIONS, STAGE_ORDER, TOPICS, isDangerQuery, searchSituations, situationBySlug, situationsFor, type Situation, type Topic } from '../content'
import { ageInMonths, stageOf, type Stage } from '../lib/age'
import { setFeedback, useStore } from '../lib/store'
import { useT } from '../lib/useT'
import { fmt } from '../i18n'
import { IArrow, IBack, ICheck, ISearch, IX } from '../components/icons'
import { locSituation, useKg } from '../content/l10n'
import { NotFound } from './NotFound'
import { useTitle } from '../lib/meta'
import { canSituation } from '../lib/plan'
import { LockCard } from './Plans'
import { scanCrisis } from '../lib/crisis'

export function useFamilyStages(): Stage[] {
  const kids = useStore(s => s.children)
  const preg = useStore(s => !!s.pregnancy)
  return useMemo(() => {
    const st = kids.map(c => stageOf(ageInMonths({ year: c.birthYear, month: c.birthMonth })))
    if (preg) st.unshift('prenatal')
    return [...new Set(st)].filter(s => s !== 'adult')
  }, [kids, preg])
}

export function SituationCard({ s: raw, compact }: { s: Situation; compact?: boolean }) {
  const { t, lang } = useT()
  const s = locSituation(raw, useKg())
  const locked = useStore(x => !canSituation(x, raw.slug))
  return (
    <a className={'sit-card' + (compact ? ' compact' : '') + (locked ? ' locked' : '')} href={'/situations/' + s.slug} style={{ ['--c' as string]: TOPICS[s.topic].c }}>
      <span className="sit-topic">{TOPICS[s.topic][lang]}{locked && <span className="lock-badge" aria-label={t.pl_good}> 🔒</span>}</span>
      <b>{s.title}</b>
      {!compact && <span className="sit-short">{s.short}</span>}
      {!compact && <span className="sit-ages">{s.stages.map(st => t[`stage_${st}`]).join(' · ')}</span>}
    </a>
  )
}

export function SituationsList() {
  const { t, lang } = useT()
  useTitle(t.sit_title)
  const params = new URLSearchParams(location.search)
  const family = useFamilyStages()
  const [q, setQ] = useState(params.get('q') ?? '')
  const [stage, setStage] = useState<Stage | 'all'>((params.get('age') as Stage) || (family.length === 1 ? family[0] : 'all'))
  const [topic, setTopic] = useState<Topic | 'all'>('all')
  useEffect(() => {
    const u = new URLSearchParams()
    if (q) u.set('q', q)
    if (stage !== 'all') u.set('age', stage)
    history.replaceState(null, '', '/situations' + (u.size ? '?' + u : ''))
  }, [q, stage])
  const k = useKg()
  const base = situationsFor(stage).map(s => locSituation(s, k))
  const topics = [...new Set(base.map(s => s.topic))]
  const found = searchSituations(q, base.filter(s => topic === 'all' || s.topic === topic))
  // В выбранном возрасте ничего нет — ищем во всех, чтобы не показывать пустой экран.
  const wider = q && !found.length && (stage !== 'all' || topic !== 'all') ? searchSituations(q, SITUATIONS.map(s => locSituation(s, k))) : []
  const list = found.length ? found : wider
  const danger = q.length > 3 && (isDangerQuery(q) || scanCrisis(q).some(f => f.severity === 'high'))
  return (
    <main id="main" className="page">
      <div className="wrap">
        <header className="page-h">
          <h1>{t.sit_title}</h1>
          <p className="lead">{t.sit_lead}</p>
        </header>
        <div className="searchbar">
          <ISearch />
          <input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder={t.sit_search_ph} aria-label={t.sit_search_ph} enterKeyHint="search" />
          {q && <button className="icon-btn" onClick={() => setQ('')} aria-label={t.sit_reset}><IX /></button>}
        </div>
        <div className="filters">
          <div className="chips scroll" role="group" aria-label={t.ages_title}>
            <button className="chip" aria-pressed={stage === 'all'} onClick={() => { setStage('all'); setTopic('all') }}>{t.sit_all}</button>
            {STAGE_ORDER.map(st => <button key={st} className="chip" aria-pressed={stage === st} onClick={() => { setStage(st); setTopic('all') }}>{t[`stage_${st}`]}{family.includes(st) && <i className="dot-mine" aria-hidden="true" />}</button>)}
          </div>
          <div className="chips scroll" role="group" aria-label={t.sit_all_topics}>
            <button className="chip chip-sm" aria-pressed={topic === 'all'} onClick={() => setTopic('all')}>{t.sit_all_topics}</button>
            {topics.map(tp => <button key={tp} className="chip chip-sm" aria-pressed={topic === tp} onClick={() => setTopic(tp)}>{TOPICS[tp][lang]}</button>)}
          </div>
        </div>
        {danger && <a className="sit-danger" href="/sos"><b>{t.sit_danger}</b><span>{t.sit_danger_go} <IArrow /></span></a>}
        <p className="small" aria-live="polite" style={{ margin: '4px 0 14px' }}>{wider.length ? t.sit_wider : list.length ? fmt(t.sit_found, { n: list.length }) : ''}</p>
        {list.length ? (
          <div className="sit-grid">{list.map(s => <SituationCard key={s.slug} s={s} />)}</div>
        ) : (
          <div className="empty stack" style={{ gap: 12 }}>
            <p>{t.sit_none}</p>
            <div className="row" style={{ gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
              <a className="btn btn-primary btn-sm" href={'/feedback?kind=content&from=/situations&msg=' + encodeURIComponent(t.sit_suggest_msg + ' ' + q)}>{t.sit_suggest}</a>
              <button className="btn btn-soft btn-sm" onClick={() => { setQ(''); setStage('all'); setTopic('all') }}>{t.sit_reset}</button>
            </div>
          </div>
        )}
      </div>
    </main>
  )
}

export function SituationPage({ slug }: { slug: string }) {
  const { t, lang } = useT()
  const k = useKg()
  const raw = situationBySlug(slug)
  const s = raw && locSituation(raw, k)
  const fb = useStore(x => x.feedback['sit:' + slug])
  const open = useStore(x => canSituation(x, slug))
  useTitle(s?.title, s?.short)
  if (!s) return <NotFound />
  const related = SITUATIONS.filter(x => x.slug !== s.slug && (x.topic === s.topic || x.stages.some(st => s.stages.includes(st))))
    .sort((a, b) => Number(b.topic === s.topic) - Number(a.topic === s.topic)).slice(0, 3)
  return (
    <main id="main" className="page">
      <article className="wrap article" style={{ ['--c' as string]: TOPICS[s.topic].c }}>
        <a className="crumb" href="/situations"><IBack />{t.sit_back}</a>
        <header className="art-h">
          <div className="row" style={{ gap: 6 }}>
            <span className="sit-topic">{TOPICS[s.topic][lang]}</span>
            {s.stages.map(st => <span key={st} className="pill">{t[`stage_${st}`]}</span>)}
          </div>
          <h1>{s.title}</h1>
          <p className="art-short">{s.short}</p>
          <Share title={s.title} text={s.short} />
        </header>

        <div className="art-body">
          <section>
            <h2>{t.sit_why}</h2>
            <p>{s.why}</p>
          </section>
          {!open ? <LockCard need="good" inline note={t.pl_lock_sit} /> : <>
          <section className="art-now">
            <h2>{t.sit_now}</h2>
            <ol className="steps-list">{s.now.map(x => <li key={x}>{x}</li>)}</ol>
          </section>
          {s.say.length > 0 && <section>
            <h2>{t.sit_say}</h2>
            <div className="says">{s.say.map(x => <blockquote key={x}>{x}</blockquote>)}</div>
          </section>}
          <section>
            <h2>{t.sit_avoid}</h2>
            <ul className="xlist">{s.avoid.map(x => <li key={x}><IX />{x}</li>)}</ul>
          </section>
          <section>
            <h2>{t.sit_later}</h2>
            <ul className="vlist">{s.later.map(x => <li key={x}><ICheck />{x}</li>)}</ul>
          </section>
          {s.specialist && <section className="spec">
            <h2>{t.sit_spec}</h2>
            <p>{s.specialist}</p>
          </section>}

          <div className="helped" role="group" aria-label={t.sit_helped}>
            {fb ? <p>{t.sit_thanks}</p> : <>
              <b>{t.sit_helped}</b>
              <div className="row">
                <button className="btn btn-soft btn-sm" onClick={() => setFeedback('sit:' + s.slug, 'useful')}>{t.sit_yes}</button>
                <button className="btn btn-soft btn-sm" onClick={() => setFeedback('sit:' + s.slug, 'hide')}>{t.sit_no}</button>
              </div>
            </>}
          </div>

          </>}
          <p className="tiny">{t.sit_sources}: {s.sources.join('; ')}.</p>
          <p className="tiny">{t.footer_disclaimer}</p>
        </div>

        {related.length > 0 && <section className="related">
          <h2>{t.sit_related}</h2>
          <div className="sit-grid">{related.map(r => <SituationCard key={r.slug} s={r} />)}</div>
          <a className="more-link" href="/situations">{t.sit_back}<IArrow /></a>
        </section>}
      </article>
    </main>
  )
}
