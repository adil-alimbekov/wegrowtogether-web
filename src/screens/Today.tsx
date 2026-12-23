import { TipCards } from '../components/TipCards'
import { MILESTONES, situationsFor } from '../content'
import { ageInMonths, formatAge, pregnancyInfo, stageOf } from '../lib/age'
import { AVA } from '../lib/family'
import { useStore } from '../lib/store'
import { useT } from '../lib/useT'
import { fmt } from '../i18n'
import { useTitle } from '../lib/meta'
import { IArrow, IPlus } from '../components/icons'
import { SituationCard, useFamilyStages } from './Situations'
import { TimeTogether } from '../components/TimeTogether'
import { todayMoods } from './Kids'
import { FamilyPath } from '../components/FamilyPath'
import { can, canIdea } from '../lib/plan'
import { LockCard } from './Plans'
import { canGrowth } from '../lib/plan'
import { occurrences } from '../lib/dates'
import { KIND_C } from './Calendar'
import { IdeaCard, ideaOfDay } from './Ideas'
import { locMilestone, useKg } from '../content/l10n'
import { useState } from 'react'
import { PlanToday } from './MyPlan'
import { PlanEndingNote } from './Plans'

export function Today() {
  const { t, lang } = useT()
  const s = useStore(x => x)
  useTitle(t.nav_today)
  const stages = useFamilyStages()
  const [shift, setShift] = useState(0)
  const k = useKg()
  const plan = useStore(x => x.plan)
  const idea = ideaOfDay(stages, shift, id => canIdea({ plan }, id))
  const canTime = useStore(x => can(x, 'time')), canCal = useStore(x => can(x, 'calendar')), canPath = useStore(x => can(x, 'path')), canKids = useStore(x => can(x, 'kids_mode')), canVoice = useStore(x => can(x, 'voice_plan'))
  const soon = occurrences(s.events, new Date(), 8).filter((x, i, a) => a.findIndex(y => y.e.id === x.e.id) === i).slice(0, 4)
  const p = s.pregnancy && pregnancyInfo({ year: s.pregnancy.dueYear, month: s.pregnancy.dueMonth })
  const kids = s.children.map((c, i) => {
    const m = ageInMonths({ year: c.birthYear, month: c.birthMonth })
    return { c, i, m, y: Math.min(17, Math.floor(m / 12)) }
  })
  const asked = stages.flatMap(st => situationsFor(st)).filter((x, i, a) => a.findIndex(y => y.slug === x.slug) === i)
    .sort((a, b) => (s.feedback['sit:' + a.slug] ? 1 : 0) - (s.feedback['sit:' + b.slug] ? 1 : 0)).slice(0, 4)
  const moods = canKids ? todayMoods() : []
  return (
    <main id="main" className="page">
      <div className="wrap">
        <PlanEndingNote />
        <header className="page-h">
          <h1>{fmt(t.td_hi, { name: s.user?.name ?? '' })}</h1>
          <p className="lead">{t.td_lead}</p>
        </header>

        <div className="kids-row">
          {kids.map(({ c, i, m }) => (
            <a key={c.id} className="kid-chip" href={'/growth/' + Math.min(17, Math.floor(m / 12))}>
              <span className="ava" style={{ background: AVA[i % AVA.length] }}>{c.name.slice(0, 1).toUpperCase()}</span>
              <span><b>{c.name}</b><span className="small">{formatAge(m, lang)} · {t[`stage_${stageOf(m)}`]}</span></span>
            </a>
          ))}
          {s.pregnancy && p && (
            <a className="kid-chip" href="/situations?age=prenatal">
              <span className="ava" style={{ background: 'var(--lilac)' }}>♡</span>
              <span><b>{t.stage_prenatal}</b><span className="small">{fmt(t.home_week, { w: p.approxWeek, t: p.trimester })}</span></span>
            </a>
          )}
          {!kids.length && <a className="kid-chip add" href="/child-new"><IPlus /><span>{t.td_add_child}</span></a>}
        </div>

        {moods.length > 0 && <a className="mood-strip" href="/kids">
          <b>{t.kids_moods}</b>
          {moods.slice(-4).map(m => <span key={m.at}>{m.e} {s.children.find(c => c.id === m.kid)?.name ?? ''} {m.name[lang].toLowerCase()} · {new Date(m.at).toLocaleTimeString(lang === 'kg' ? 'ky-KG' : 'ru-RU', { hour: '2-digit', minute: '2-digit' })}</span>)}
        </a>}

        {(canTime || canCal) && <div className="today-top">
          {canTime && <TimeTogether />}
          {canCal && <section className="panel stack" style={{ gap: 10, alignContent: 'start' }}>
            <div className="row" style={{ justifyContent: 'space-between' }}><h2 style={{ fontSize: 22 }}>{t.nav_calendar}</h2><a className="more-link" href="/calendar">{t.cal_add}<IArrow /></a></div>
            {soon.length ? soon.map(({ day, e }) => (
              <a key={e.id + day} className="ev-row" href="/calendar" style={{ ['--c' as string]: KIND_C[e.kind] }}>
                <span className="ev-time">{new Date(day + 'T12:00').toLocaleDateString(lang === 'kg' ? 'ky-KG' : 'ru-RU', { weekday: 'short', day: 'numeric', month: 'short' })}{e.time ? ' · ' + e.time : ''}</span><b>{e.title}</b>
              </a>
            )) : <p className="small">{t.cal_empty}</p>}
          </section>}
        </div>}

        {canVoice && <PlanToday />}

        {canPath && <FamilyPath />}

        {idea && <section className="today-sec">
          <div className="row" style={{ justifyContent: 'space-between' }}><h2>{t.id_today}</h2><a className="more-link" href="/ideas">{t.id_all}<IArrow /></a></div>
          <div className="idea-today"><IdeaCard a={idea} /><button className="btn btn-soft btn-sm" onClick={() => setShift(x => x + 1)}>{t.id_other}</button></div>
        </section>}

        <section className="today-sec">
          <h2>{t.td_for_you}</h2>
          <TipCards more />
        </section>

        {kids.length > 0 && <section className="today-sec">
          <h2>{t.td_growth}</h2>
          <div className="sit-grid">
            {kids.map(({ c, y }) => {
              const raw = MILESTONES.find(x => x.age === y)
              if (!raw) return null
              const ms = locMilestone(raw, k)
              return (
                <a key={c.id} className="sit-card grow-card" href={'/growth/' + y}>
                  <span className="sit-topic">{c.name} · {formatAge(y * 12, lang)}</span>
                  <b>{ms.title}</b>
                  <span className="sit-short">{ms.lead}</span>
                  {canGrowth(s, y) ? <ul>{ms.skills.slice(0, 3).map(sk => <li key={sk.text}>{sk.text}</li>)}</ul>
                    : <span className="small">🔒 {fmt(t.pl_lock_t, { p: t.pl_good })}</span>}
                </a>
              )
            })}
          </div>
        </section>}

        {!canTime && !canCal && <section className="today-sec"><LockCard need="good" inline note={t.pl_lock_today} /></section>}

        {asked.length > 0 && <section className="today-sec">
          <h2>{t.td_asked}</h2>
          <div className="sit-grid">{asked.map(x => <SituationCard key={x.slug} s={x} />)}</div>
          <a className="more-link" href={'/situations' + (stages.length === 1 ? '?age=' + stages[0] : '')}>{t.td_more}<IArrow /></a>
        </section>}
      </div>
    </main>
  )
}
