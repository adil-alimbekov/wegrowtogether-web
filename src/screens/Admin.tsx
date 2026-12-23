// Панель владельца: сводка, отзывы и заявки, оплаты, тарифы. Только для app_admins (проверяет база).
import { useEffect, useState, type FormEvent } from 'react'
import {
  adminFeedback, adminGrant, adminIs, adminPayments, adminRevoke, adminStats, adminSubs, LIVE,
  type AdminFeedback, type AdminPayment, type AdminStats, type AdminSub,
} from '../lib/backend'
import { useTitle } from '../lib/meta'
import { useStore } from '../lib/store'

const d = (iso: string | null) => (iso ? new Date(iso).toLocaleString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—')
const TIER: Record<string, string> = { good: 'Хорошие', best: 'Лучшие' }
const KIND: Record<string, string> = { bug: 'Ошибка', idea: 'Идея', like: 'Нравится', content: 'Текст' }
const STATUS: Record<string, string> = { pending: 'не оплачен', paid: 'оплачен', short: 'недоплата' }

export function Admin() {
  useTitle('Панель владельца')
  const signedIn = useStore(s => !!s.user)
  const [ok, setOk] = useState<boolean | null>(null)
  const [tab, setTab] = useState<'fb' | 'pay' | 'subs'>('fb')
  const [stats, setStats] = useState<AdminStats | null>(null)
  const [fb, setFb] = useState<AdminFeedback[]>([])
  const [pays, setPays] = useState<AdminPayment[]>([])
  const [subs, setSubs] = useState<AdminSub[]>([])
  const [err, setErr] = useState('')
  const load = async () => {
    try {
      const [s, f, p, u] = await Promise.all([adminStats(), adminFeedback(), adminPayments(), adminSubs()])
      setStats(s); setFb(f); setPays(p); setSubs(u); setErr('')
    } catch (e) { setErr((e as Error).message || 'Не удалось загрузить') }
  }
  useEffect(() => { if (signedIn) adminIs().then(v => { setOk(v); if (v) load() }); else setOk(false) }, [signedIn])

  if (!LIVE || ok === false) return <main id="main" className="page"><div className="wrap narrow"><h1>Панель владельца</h1><p className="lead">{signedIn ? 'Эта страница доступна только владельцу сайта.' : 'Войдите, чтобы открыть панель.'}</p></div></main>
  if (ok === null) return <main id="main" className="page" aria-busy="true" />

  const tiles: [string, number | string][] = stats ? [
    ['Пользователей', stats.users], ['Новых за 7 дней', stats.users_7d], ['Прошли знакомство', stats.onboarded], ['Семей', stats.families],
    ['Детей', stats.children], ['Ждут малыша', stats.pregnancies], ['«Хорошие»', stats.plans_good], ['«Лучшие»', stats.plans_best],
    ['Оплачено за 30 дней, сом', stats.paid_30d.toLocaleString('ru-RU')], ['Отзывов (за 7 дней)', `${stats.feedback} (${stats.feedback_7d})`], ['Ждут модерации', stats.community_pending],
  ] : []
  const wants = fb.filter(f => f.message.startsWith('Заявка на тариф'))
  return (
    <main id="main" className="page">
      <div className="wrap">
        <header className="page-h" style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "end", gap: 12 }}>
          <div><h1>Панель владельца</h1><p className="lead">Только для вас. Данные обновляются по кнопке.</p></div>
          <button className="btn btn-soft btn-sm" onClick={load}>Обновить</button>
        </header>
        {err && <p className="err" role="alert">{err}</p>}
        <div className="adm-tiles">{tiles.map(([k, v]) => <div className="panel adm-tile" key={k}><b>{v}</b><span className="small">{k}</span></div>)}</div>

        <Grant onDone={load} />

        <div className="seg" role="tablist" style={{ margin: '24px 0 12px' }}>
          <button role="tab" aria-selected={tab === 'fb'} aria-pressed={tab === 'fb'} onClick={() => setTab('fb')}>Отзывы и заявки ({fb.length})</button>
          <button role="tab" aria-selected={tab === 'pay'} aria-pressed={tab === 'pay'} onClick={() => setTab('pay')}>Оплаты ({pays.length})</button>
          <button role="tab" aria-selected={tab === 'subs'} aria-pressed={tab === 'subs'} onClick={() => setTab('subs')}>Тарифы ({subs.length})</button>
        </div>

        {tab === 'fb' && <div className="stack" style={{ gap: 8 }}>
          {wants.length > 0 && <p className="small">Заявок «Хочу тариф»: {wants.length}</p>}
          {fb.length === 0 && <p className="empty">Отзывов пока нет.</p>}
          {fb.map((f, i) => (
            <article className="panel adm-row" key={i}>
              <div className="row small" style={{ gap: 8 }}><span className="pill">{KIND[f.kind] ?? f.kind}</span><span>{d(f.created_at)}</span>{f.page && <span>{f.page}</span>}{f.lang && <span>{f.lang.toUpperCase()}</span>}</div>
              <p style={{ margin: '6px 0 0', whiteSpace: 'pre-wrap' }}>{f.message}</p>
              {(f.contact || f.email) && <p className="small" style={{ margin: '4px 0 0' }}>{[f.contact, f.email].filter(Boolean).join(' · ')}</p>}
            </article>
          ))}
        </div>}

        {tab === 'pay' && <div className="adm-table" role="table">
          {pays.length === 0 && <p className="empty">Оплат пока нет.</p>}
          {pays.map((p, i) => (
            <div className="panel adm-row row" role="row" key={i} style={{ justifyContent: 'space-between' }}>
              <span>{d(p.created_at)}</span><span>{TIER[p.tier]} · {p.period === 'year' ? 'год' : 'месяц'}</span><b>{p.amount.toLocaleString('ru-RU')} сом</b>
              <span className={'pill' + (p.status === 'paid' ? ' s' : '')}>{STATUS[p.status] ?? p.status}</span><span className="small">{p.email ?? '—'}</span>
            </div>
          ))}
        </div>}

        {tab === 'subs' && <div className="stack" style={{ gap: 8 }}>
          {subs.length === 0 && <p className="empty">Действующих тарифов нет.</p>}
          {subs.map((s, i) => (
            <div className="panel adm-row row" key={i} style={{ justifyContent: 'space-between' }}>
              <b>{TIER[s.tier]}</b><span>{s.until ? `до ${d(s.until)}` : 'бессрочно'}</span>
              <span className="pill">{s.source === 'finik' ? 'Finik' : 'вручную'}</span><span className="small">{s.emails ?? '—'}{s.note ? ` · ${s.note}` : ''}</span>
            </div>
          ))}
        </div>}
      </div>
    </main>
  )
}

function Grant({ onDone }: { onDone: () => void }) {
  const [email, setEmail] = useState('')
  const [tier, setTier] = useState<'good' | 'best'>('best')
  const [days, setDays] = useState('30')
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const valid = /^\S+@\S+\.\S+$/.test(email.trim())
  const run = async (e: FormEvent, revoke = false) => {
    e.preventDefault(); if (!valid) return
    setBusy(true); setMsg('')
    try {
      if (revoke) setMsg(`Закрыто ручных тарифов: ${await adminRevoke(email.trim())}`)
      else setMsg(await adminGrant(email.trim(), tier, days === '' ? null : +days))
      onDone()
    } catch (x) { setMsg('Ошибка: ' + ((x as Error).message || 'не получилось')) } finally { setBusy(false) }
  }
  return (
    <form className="panel stack" style={{ marginTop: 20, gap: 10 }} onSubmit={run}>
      <h2 style={{ fontSize: 20 }}>Выдать тариф по почте</h2>
      <p className="small" style={{ margin: 0 }}>Человек должен хотя бы раз войти на сайт. Тариф получит вся его семья.</p>
      <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
        <input className="input" style={{ flex: '1 1 220px' }} type="email" placeholder="почта" value={email} onChange={e => setEmail(e.target.value)} aria-label="Почта" />
        <select className="input" style={{ flex: '0 1 160px' }} value={tier} onChange={e => setTier(e.target.value as 'good' | 'best')} aria-label="Тариф">
          <option value="good">Хорошие</option><option value="best">Лучшие</option>
        </select>
        <select className="input" style={{ flex: '0 1 160px' }} value={days} onChange={e => setDays(e.target.value)} aria-label="Срок">
          <option value="7">7 дней</option><option value="30">30 дней</option><option value="90">90 дней</option><option value="365">1 год</option><option value="">бессрочно</option>
        </select>
      </div>
      <div className="row" style={{ gap: 8 }}>
        <button className="btn btn-primary btn-sm" disabled={!valid || busy}>Выдать</button>
        <button type="button" className="btn btn-ghost btn-sm" disabled={!valid || busy} onClick={e => run(e, true)}>Закрыть ручной доступ</button>
      </div>
      {msg && <p className="note" role="status" style={{ margin: 0 }}>{msg}</p>}
    </form>
  )
}
