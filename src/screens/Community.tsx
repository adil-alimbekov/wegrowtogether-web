import { useCallback, useEffect, useState } from 'react'
import { TOPICS, type Topic } from '../content'
import { CrisisScreen } from '../components/Crisis'
import { IArrow, IBack } from '../components/icons'
import { fmt, type T } from '../i18n'
import * as cm from '../lib/community'
import { hasPII } from '../lib/community'
import { scanCrisis, type CrisisFlag } from '../lib/crisis'
import { LIVE, rememberReturn } from '../lib/backend'
import { useTitle } from '../lib/meta'
import { useStore } from '../lib/store'
import { useT } from '../lib/useT'
import { useFamilyStages } from './Situations'

const STAGES: cm.CStage[] = ['prenatal', 's0_3', 's3_7', 's7_12', 's12_18', 'all']
const TOPIC_KEYS = Object.keys(TOPICS) as Topic[]
const REASONS: cm.ReportReason[] = ['rude', 'unsafe', 'ads', 'personal', 'other']

const stageLabel = (t: T, s: cm.CStage) => s === 'all' ? t.cm_any : t[`stage_${s}`]

function useWhen() {
  const { lang } = useT()
  return (iso: string) => new Date(iso).toLocaleString(lang === 'kg' ? 'ky-KG' : 'ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
}

function useAccess(): 'ok' | 'login' {
  const user = useStore(s => s.user)
  const live = useStore(s => s.live)
  return !LIVE || (user && live) ? 'ok' : 'login'
}

function Shell({ children, title, lead }: { children: React.ReactNode; title: string; lead?: string }) {
  return (
    <main id="main" className="page">
      <div className="wrap narrow">
        <header className="page-h"><h1>{title}</h1>{lead && <p className="lead">{lead}</p>}</header>
        {children}
      </div>
    </main>
  )
}

export function Community() {
  const { t, lang } = useT()
  useTitle(t.cm_title)
  const access = useAccess()
  const fam = useFamilyStages()
  const [stage, setStage] = useState<cm.CStage | null>(() => (fam[0] && fam[0] !== 'adult' ? fam[0] : null) as cm.CStage | null)
  const [res, setRes] = useState<cm.Result<cm.CPost[]> | null>(null)
  const [asking, setAsking] = useState(false)
  const [mod, setMod] = useState(false)
  const [city, setCityState] = useState<cm.City | null>(() => cm.myCity.get())
  const setCity = (c: cm.City | null) => { setCityState(c); cm.myCity.set(c) }
  const load = useCallback(() => { cm.feed(stage, city).then(setRes) }, [stage, city])
  useEffect(() => { if (access === 'ok') load() }, [load, access])
  useEffect(() => { if (access === 'ok') cm.isModerator().then(setMod) }, [access])
  const when = useWhen()

  if (access === 'login') return <Shell title={t.cm_title} lead={t.cm_lead}><div className="panel stack"><p>{t.cm_login}</p><a className="btn btn-primary" href="/login" onClick={() => rememberReturn()}>{t.nav_login}</a></div></Shell>
  if (res && !res.ok && res.error === 'off') return <Shell title={t.cm_title} lead={t.cm_lead}><p className="note">{t.cm_off}</p><Rules /></Shell>

  return (
    <Shell title={t.cm_title} lead={t.cm_lead}>
      <div className="row" style={{ gap: 10, marginBottom: 14 }}>
        <button className="btn btn-primary" onClick={() => setAsking(v => !v)} aria-expanded={asking}>{t.cm_ask}</button>
        {mod && <a className="btn btn-soft" href="/moderate">{t.cm_mod}</a>}
      </div>
      {asking && <Composer onSent={() => { setAsking(false); load() }} defStage={stage ?? 'all'} defCity={city} />}
      <Rules />
      <label className="field cm-city" style={{ marginTop: 14, maxWidth: 320 }}><span>{lang === 'kg' ? 'Шаар' : 'Город'}</span>
        <select className="input select" value={city ?? ''} onChange={e => setCity(cm.isCity(e.target.value) ? e.target.value : null)}>
          <option value="">{lang === 'kg' ? 'Бүт Кыргызстан' : 'Весь Кыргызстан'}</option>
          {(Object.keys(cm.CITIES) as cm.City[]).map(c => <option key={c} value={c}>{cm.CITIES[c][lang]}</option>)}
        </select></label>
      <div className="chips scroll" role="group" aria-label={t.cm_stage} style={{ margin: '14px 0' }}>
        <button className="chip chip-sm" aria-pressed={stage === null} onClick={() => setStage(null)}>{t.cm_any}</button>
        {STAGES.slice(0, 5).map(s => <button key={s} className="chip chip-sm" aria-pressed={stage === s} onClick={() => setStage(s)}>{stageLabel(t, s)}</button>)}
      </div>
      {!res ? <p className="small" aria-busy="true">…</p> : !res.ok ? <p className="note warm">{t.cm_err}</p> : !res.data.length ? <p className="note">{t.cm_empty}</p> : (
        <div className="stack" style={{ gap: 10 }}>
          {res.data.map(p => (
            <a key={p.id} className="cm-card" href={'/community/' + p.id}>
              <div className="cm-meta"><b>{p.nick}</b>{p.city && <span>{cm.CITIES[p.city][lang]}</span>}<span>{stageLabel(t, p.stage)}</span><span>{TOPICS[p.topic as Topic]?.[lang] ?? ''}</span><span>{when(p.createdAt)}</span>{p.status !== 'approved' && <span className="pill">{p.status === 'pending' ? t.cm_pending : t.cm_rejected}</span>}</div>
              <p>{p.body.length > 260 ? p.body.slice(0, 260) + '…' : p.body}</p>
              <span className="more-link">{p.replies ? fmt(t.cm_replies, { n: p.replies }) : t.cm_reply}<IArrow /></span>
            </a>
          ))}
        </div>
      )}
    </Shell>
  )
}

function Rules() {
  const { t } = useT()
  return (
    <details className="panel cm-rules">
      <summary>{t.cm_rules_t}</summary>
      <ul>{t.cm_rules.map((r, i) => <li key={i}>{i === t.cm_rules.length - 1 ? <a href="/sos">{r}</a> : r}</li>)}</ul>
    </details>
  )
}

function Composer({ onSent, defStage, defCity, replyTo, stage: fixedStage, topic: fixedTopic }: { onSent: () => void; defStage?: cm.CStage; defCity?: cm.City | null; replyTo?: string; stage?: cm.CStage; topic?: string }) {
  const { t, lang } = useT()
  const [nick, setNick] = useState(() => localStorage.getItem('wgt.nick') || '')
  const [stage, setStage] = useState<cm.CStage>(fixedStage ?? defStage ?? 'all')
  const [topic, setTopic] = useState(fixedTopic ?? 'emotions')
  const [city, setCity] = useState<cm.City | null>(defCity ?? null)
  const [body, setBody] = useState('')
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const [crisis, setCrisis] = useState<CrisisFlag | null>(null)
  const pii = hasPII(body) || hasPII(nick)
  const ok = nick.trim().length >= 2 && body.trim().length >= 10 && !pii && !busy

  async function send() {
    setBusy(true); setMsg('')
    const flags = scanCrisis(body)
    const r = await cm.post({ nick, stage, topic, body, replyTo, city, flags: flags.map(f => f.type) })
    setBusy(false)
    if (!r.ok) return setMsg(r.error === 'rate_limited' ? t.cm_rate : r.error === 'thread_closed' ? t.cm_closed : t.cm_err)
    localStorage.setItem('wgt.nick', nick.trim())
    setBody(''); setMsg(t.cm_sent)
    const high = flags.find(f => f.severity === 'high')
    if (high) setCrisis(high)
    else onSent()
  }
  if (crisis) return <CrisisScreen flag={crisis} onContinue={() => { setCrisis(null); onSent() }} />
  return (
    <form className="panel stack cm-form" style={{ gap: 12 }} onSubmit={e => { e.preventDefault(); if (ok) send() }}>
      <label className="field"><span>{t.cm_nick}</span><input className="input" value={nick} onChange={e => setNick(e.target.value)} maxLength={30} autoComplete="off" aria-describedby="nick-h" /><span id="nick-h" className="small">{t.cm_nick_hint}</span></label>
      {!replyTo && <div className="row" style={{ gap: 12, alignItems: 'end' }}>
        <label className="field" style={{ flex: 1, minWidth: 140 }}><span>{t.cm_stage}</span>
          <select className="input select" value={stage} onChange={e => setStage(e.target.value as cm.CStage)}>{STAGES.map(s => <option key={s} value={s}>{stageLabel(t, s)}</option>)}</select></label>
        <label className="field" style={{ flex: 1, minWidth: 140 }}><span>{t.cm_topic}</span>
          <select className="input select" value={topic} onChange={e => setTopic(e.target.value)}>{TOPIC_KEYS.map(k => <option key={k} value={k}>{TOPICS[k][lang]}</option>)}</select></label>
        <label className="field" style={{ flex: 1, minWidth: 140 }}><span>{lang === 'kg' ? 'Шаар' : 'Город'}</span>
          <select className="input select" value={city ?? ''} onChange={e => setCity(cm.isCity(e.target.value) ? e.target.value : null)}>
            <option value="">{lang === 'kg' ? 'Бүт Кыргызстан' : 'Весь Кыргызстан'}</option>
            {(Object.keys(cm.CITIES) as cm.City[]).map(c => <option key={c} value={c}>{cm.CITIES[c][lang]}</option>)}
          </select></label>
      </div>}
      <label className="field"><span>{replyTo ? t.cm_reply : t.cm_body}</span><textarea className="textarea" value={body} onChange={e => setBody(e.target.value)} maxLength={2000} placeholder={replyTo ? t.cm_reply_ph : t.cm_body_ph} /></label>
      {pii && <p className="note warm" role="alert">{t.cm_pii}</p>}
      {msg && <p className={'note' + (msg === t.cm_sent ? '' : ' warm')} role="status">{msg}</p>}
      <button className="btn btn-primary btn-block" disabled={!ok}>{t.cm_send}</button>
    </form>
  )
}

function ReportBtn({ id }: { id: string }) {
  const { t } = useT()
  const [done, setDone] = useState(false)
  if (done) return <span className="small">{t.cm_reported}</span>
  return (
    <details className="cm-report">
      <summary>{t.cm_report}</summary>
      <div className="chips">{REASONS.map(r => <button key={r} className="chip chip-sm" onClick={() => cm.report(id, r).then(() => setDone(true))}>{t[`cm_r_${r}`]}</button>)}</div>
    </details>
  )
}

export function CommunityThread({ id }: { id: string }) {
  const { t, lang } = useT()
  const access = useAccess()
  const [res, setRes] = useState<cm.Result<cm.CPost[]> | null>(null)
  const load = useCallback(() => { cm.thread(id).then(setRes) }, [id])
  useEffect(() => { if (access === 'ok') load() }, [load, access])
  const root = res?.ok ? res.data.find(p => !p.replyTo) : undefined
  useTitle(root ? root.body.slice(0, 60) : t.cm_title)
  const when = useWhen()
  if (access === 'login') return <Shell title={t.cm_title}><div className="panel stack"><p>{t.cm_login}</p><a className="btn btn-primary" href="/login" onClick={() => rememberReturn()}>{t.nav_login}</a></div></Shell>
  const replies = res?.ok ? res.data.filter(p => p.replyTo) : []
  const Item = ({ p }: { p: cm.CPost }) => (
    <article className={'cm-card' + (p.replyTo ? ' reply' : '')}>
      <div className="cm-meta"><b>{p.nick}</b>{!p.replyTo && <span>{stageLabel(t, p.stage)}</span>}{!p.replyTo && <span>{TOPICS[p.topic as Topic]?.[lang] ?? ''}</span>}<span>{when(p.createdAt)}</span>{p.status !== 'approved' && <span className="pill">{p.status === 'pending' ? t.cm_pending : t.cm_rejected}</span>}</div>
      <p style={{ whiteSpace: 'pre-line' }}>{p.body}</p>
      <div className="row" style={{ gap: 14 }}>
        {p.mine ? <button className="link" onClick={() => cm.remove(p.id).then(() => p.replyTo ? load() : history.back())}>{t.cm_delete}</button> : p.status === 'approved' && <ReportBtn id={p.id} />}
      </div>
    </article>
  )
  return (
    <main id="main" className="page">
      <div className="wrap narrow">
        <a className="crumb" href="/community"><IBack /> {t.cm_back}</a>
        {!res ? <p className="small">…</p> : !res.ok || !root ? <p className="note warm">{res.ok ? t.cm_empty : res.error === 'off' ? t.cm_off : t.cm_err}</p> : <>
          <h1 className="sr">{t.cm_title}</h1>
          <Item p={root} />
          <h2 style={{ fontSize: 20, margin: '22px 0 10px' }}>{fmt(t.cm_replies, { n: replies.filter(r => r.status === 'approved').length })}</h2>
          {replies.length ? <div className="stack" style={{ gap: 10 }}>{replies.map(p => <Item key={p.id} p={p} />)}</div> : <p className="small">{t.cm_no_replies}</p>}
          {root.status === 'approved' && <div style={{ marginTop: 18 }}><Composer replyTo={root.id} stage={root.stage} topic={root.topic} onSent={load} /></div>}
        </>}
      </div>
    </main>
  )
}

export function Moderate() {
  const { t, lang } = useT()
  useTitle(t.cm_mod)
  const access = useAccess()
  const [mod, setMod] = useState<boolean | null>(null)
  const [res, setRes] = useState<cm.Result<cm.CPost[]> | null>(null)
  const load = useCallback(() => { cm.queue().then(setRes) }, [])
  useEffect(() => { if (access === 'ok') cm.isModerator().then(m => { setMod(m); if (m) load() }) }, [access, load])
  const when = useWhen()
  if (access === 'login' || mod === false) return <Shell title={t.cm_mod}><p className="note">{t.cm_mod_no}</p></Shell>
  const act = (id: string, s: 'approved' | 'rejected') => cm.moderate(id, s).then(load)
  return (
    <Shell title={t.cm_mod} lead={t.cm_mod_lead}>
      {!res ? <p className="small">…</p> : !res.ok ? <p className="note warm">{res.error === 'off' ? t.cm_off : t.cm_err}</p> : !res.data.length ? <p className="note">{t.cm_mod_empty}</p> :
        <div className="stack" style={{ gap: 10 }}>
          {res.data.map(p => (
            <article key={p.id} className={'cm-card' + (p.flags?.length ? ' flagged' : '')}>
              <div className="cm-meta"><b>{p.nick}</b><span>{stageLabel(t, p.stage)}</span><span>{TOPICS[p.topic as Topic]?.[lang] ?? ''}</span><span>{when(p.createdAt)}</span>{(p.reports ?? 0) > 0 && <span className="pill">{fmt(t.cm_reports_n, { n: p.reports ?? 0 })}</span>}</div>
              {p.rootBody && <p className="small">{fmt(t.cm_reply_to, { q: p.rootBody.slice(0, 120) })}</p>}
              {p.flags?.length ? <p className="note warm">{t.cm_flag}</p> : null}
              {hasPII(p.body) && <p className="note warm">{t.cm_pii}</p>}
              <p style={{ whiteSpace: 'pre-line' }}>{p.body}</p>
              <div className="row" style={{ gap: 10 }}>
                <button className="btn btn-primary btn-sm" onClick={() => act(p.id, 'approved')}>{t.cm_approve}</button>
                <button className="btn btn-soft btn-sm" onClick={() => act(p.id, 'rejected')}>{t.cm_reject}</button>
              </div>
            </article>
          ))}
        </div>}
    </Shell>
  )
}
