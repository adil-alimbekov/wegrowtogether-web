import { useEffect, useRef, useState } from 'react'
import { situationBySlug, TOPICS } from '../content'
import { ACTIVITIES } from '../content/activities'
import { HABITS } from '../content/habits'
import { locSituation, useKg } from '../content/l10n'
import { CrisisScreen } from '../components/Crisis'
import { IArrow, IMic } from '../components/icons'
import { fmt } from '../i18n'
import { buildPlan, planDay, type MyPlan, type PlanStep } from '../lib/myplan'
import { useTitle } from '../lib/meta'
import { speechSupported, startDictation } from '../lib/speech'
import { giveConsent, hasConsent, setState, useStore } from '../lib/store'
import { useT } from '../lib/useT'
import type { CrisisFlag } from '../lib/crisis'
import { useFamilyStages } from './Situations'

/** Текст и ссылка шага плана на нужном языке. */
export function useStepView() {
  const { t, lang } = useT()
  const k = useKg()
  return (st: PlanStep): { label: string; text: string; href?: string } => {
    const [slug, idx] = st.ref.split(':')
    const raw = situationBySlug(slug)
    const sit = raw && locSituation(raw, k)
    const label = t[`mp_k_${st.kind}`] as string
    if (st.kind === 'idea') { const a = ACTIVITIES.find(x => x.id === st.ref); return { label, text: a ? a[lang].title + '. ' + a[lang].how : '', href: '/ideas' } }
    if (st.kind === 'habit') { const h = HABITS.find(x => x.id === st.ref); return { label, text: h ? h.title[lang] + '. ' + h.how[lang] : '', href: '/habits' } }
    if (!sit) return { label, text: '' }
    const href = '/situations/' + sit.slug
    if (st.kind === 'read') return { label, text: sit.title, href }
    if (st.kind === 'do') return { label, text: sit.now[Number(idx) || 0] ?? sit.now[0], href }
    if (st.kind === 'say') return { label, text: '«' + (sit.say[Number(idx) || 0] ?? sit.say[0]) + '»', href }
    return { label, text: t.mp_look, href }
  }
}

function toggle(i: number) {
  setState(s => s.myPlan ? { myPlan: { ...s.myPlan, steps: s.myPlan.steps.map((x, j) => j === i ? { ...x, done: !x.done } : x) } } : {})
}

export function MyPlanPage() {
  const { t, lang } = useT()
  useTitle(t.mp_title)
  const plan = useStore(s => s.myPlan)
  const [edit, setEdit] = useState(!plan)
  return edit || !plan ? <PlanInput onDone={() => setEdit(false)} hasPlan={!!plan} /> : <PlanView plan={plan} onNew={() => setEdit(true)} lang={lang} />
}

function PlanView({ plan, onNew, lang }: { plan: MyPlan; onNew: () => void; lang: 'ru' | 'kg' }) {
  const { t } = useT()
  const view = useStepView()
  const today = planDay(plan)
  const done = plan.steps.filter(x => x.done).length
  const start = new Date(plan.created + 'T12:00')
  return (
    <main id="main" className="page">
      <div className="wrap narrow">
        <header className="page-h">
          <h1>{t.mp_title}</h1>
          <p className="lead">{fmt(t.mp_about, { t: plan.topics.map(x => TOPICS[x][lang].toLowerCase()).join(', ') || '…' })}</p>
          <div className="meter" style={{ maxWidth: 360, marginTop: 10 }}><i style={{ width: `${(done / 7) * 100}%` }} /></div>
          <p className="small">{fmt(t.mp_progress, { d: done })}</p>
        </header>
        {today >= 7 && <p className="note warm">{t.mp_done_all}</p>}
        <ol className="mp-days">
          {plan.steps.map((st, i) => {
            const v = view(st)
            const d = new Date(start); d.setDate(d.getDate() + i)
            return (
              <li key={i} className={'mp-day' + (i === today ? ' now' : '') + (st.done ? ' done' : '')}>
                <div className="mp-when"><b>{fmt(t.mp_day, { n: i + 1 })}</b><span>{i === today ? t.mp_today : d.toLocaleDateString(lang === 'kg' ? 'ky-KG' : 'ru-RU', { weekday: 'short', day: 'numeric' })}</span></div>
                <div className="mp-body">
                  <span className="sit-topic">{v.label}</span>
                  <p>{v.text}</p>
                  <div className="row" style={{ justifyContent: 'space-between' }}>
                    <label className="tick" style={{ padding: '4px 0' }}><input type="checkbox" checked={!!st.done} onChange={() => toggle(i)} /><span>{t.mp_mark}</span></label>
                    {v.href && <a className="more-link" href={v.href}>{t.mp_open_step}<IArrow /></a>}
                  </div>
                </div>
              </li>
            )
          })}
        </ol>
        <button className="btn btn-soft btn-block" onClick={onNew}>{t.mp_new}</button>
      </div>
    </main>
  )
}

function PlanInput({ onDone, hasPlan }: { onDone: () => void; hasPlan: boolean }) {
  const { t, lang } = useT()
  const s = useStore(x => x)
  const stages = useFamilyStages()
  const [text, setText] = useState('')
  const [rec, setRec] = useState(false)
  const [interim, setInterim] = useState('')
  const [askD, setAskD] = useState(false)
  const [msg, setMsg] = useState('')
  const [crisis, setCrisis] = useState<{ f: CrisisFlag; plan: MyPlan | null } | null>(null)
  const stopRef = useRef<() => void>(() => {})
  const baseRef = useRef('')
  useEffect(() => () => stopRef.current(), [])
  const canMic = speechSupported()

  function begin() {
    setRec(true); setMsg('')
    baseRef.current = text ? text.trim() + ' ' : ''
    stopRef.current = startDictation(lang, (fin, inter) => { setText(baseRef.current + fin); setInterim(inter) }, err => {
      setRec(false); setInterim('')
      if (err && err !== 'no-speech' && err !== 'aborted') setMsg(t.story_mic_unavailable)
    })
  }
  function onMic() {
    if (rec) { stopRef.current(); setRec(false); return }
    if (!hasConsent(s, 'D')) return setAskD(true)
    begin()
  }
  function save(p: MyPlan) { setState({ myPlan: p }); onDone() }
  function make() {
    if (rec) { stopRef.current(); setRec(false) }
    const { plan, crisis: flags } = buildPlan(text, stages)
    const high = flags.find(f => f.severity === 'high')
    if (high) return setCrisis({ f: high, plan })
    if (!plan) return setMsg(t.mp_none)
    save(plan)
  }

  if (crisis) return <CrisisScreen flag={crisis.f} onContinue={() => { const p = crisis.plan; setCrisis(null); if (p) save(p) }} />

  return (
    <main id="main" className="page">
      <div className="wrap narrow">
        <header className="page-h">
          <h1>{t.mp_title}</h1>
          <p className="lead">{t.mp_lead}</p>
        </header>
        <div className="panel stack" style={{ gap: 12 }}>
          {canMic && <div className="mic-wrap" style={{ padding: '6px 0' }}>
            <button className={'mic' + (rec ? ' rec' : '')} onClick={onMic} aria-label={rec ? t.story_stop : t.story_mic} aria-pressed={rec}><IMic /></button>
            <b style={{ fontFamily: 'var(--head)', fontSize: 18 }}>{rec ? t.story_rec : t.story_mic}</b>
          </div>}
          <label className="field"><span className="sr">{t.story_text}</span>
            <textarea className="textarea" value={text + (interim ? ' ' + interim : '')} onChange={e => setText(e.target.value)} placeholder={t.mp_ph} maxLength={3000} readOnly={rec} />
          </label>
          <div className="chips chips-wrap" role="group" aria-label={t.story_example}>
            {t.mp_examples.map(x => <button key={x} className="chip chip-sm" onClick={() => setText(x)}>{x}</button>)}
          </div>
          {msg && <p className="note warm" role="status">{msg}</p>}
          <p className="small">{t.mp_private}{hasPlan ? ' ' + t.mp_replace : ''}</p>
          <button className="btn btn-primary btn-block" disabled={text.trim().length < 8} onClick={make}>{t.mp_make}</button>
          {hasPlan && <button className="btn btn-soft btn-block" onClick={onDone}>{t.mp_open}</button>}
        </div>
      </div>
      {askD && (
        <div className="overlay" onClick={() => setAskD(false)}>
          <div className="sheet" role="dialog" aria-modal="true" aria-labelledby="d-h" onClick={e => e.stopPropagation()}>
            <h2 id="d-h" style={{ fontSize: 24 }}>{t.cons_D_title}</h2>
            <p>{t.cons_D}</p>
            <button className="btn btn-primary btn-block" onClick={() => { giveConsent('D'); setAskD(false); begin() }}>{t.cons_D_allow}</button>
            <button className="btn btn-soft btn-block" onClick={() => setAskD(false)}>{t.cons_D_text}</button>
          </div>
        </div>
      )}
    </main>
  )
}

/** Карточка на «Сегодня»: шаг плана или приглашение составить план. */
export function PlanToday() {
  const { t } = useT()
  const plan = useStore(s => s.myPlan)
  const view = useStepView()
  if (!plan || planDay(plan) >= 7) return (
    <a className="panel mp-cta" href="/my-plan">
      <span className="sit-topic">{t.mp_title}</span>
      <b>{plan ? t.mp_done_all : t.mp_start_d}</b>
      <span className="more-link">{plan ? t.mp_new : t.mp_make}<IArrow /></span>
    </a>
  )
  const i = planDay(plan), st = plan.steps[i], v = view(st)
  return (
    <section className="panel mp-cta">
      <div className="row" style={{ justifyContent: 'space-between' }}><span className="sit-topic">{t.mp_today_t} · {fmt(t.mp_day, { n: i + 1 })}</span><a className="more-link" href="/my-plan">{t.mp_open}<IArrow /></a></div>
      <b>{v.label}</b>
      <p style={{ margin: 0 }}>{v.text}</p>
      <label className="tick" style={{ padding: '4px 0' }}><input type="checkbox" checked={!!st.done} onChange={() => toggle(i)} /><span>{t.mp_mark}</span></label>
    </section>
  )
}
