// Отзыв тестера и подсказка «поставить на телефон».
import { useEffect, useState, type FormEvent } from 'react'
import { sendBetaFeedback, type BetaFeedback } from '../lib/backend'
import { useT } from '../lib/useT'
import { useTitle } from '../lib/meta'
import { IPhone } from '../components/icons'

const KINDS: BetaFeedback['kind'][] = ['bug', 'content', 'idea', 'like']

export function Feedback() {
  const { t, lang } = useT()
  useTitle(t.fb_title, t.fb_lead)
  const params = new URLSearchParams(location.search)
  const from = params.get('from')?.slice(0, 200) || ''
  const [kind, setKind] = useState<BetaFeedback['kind']>(KINDS.find(k => k === params.get('kind')) ?? 'bug')
  const [message, setMessage] = useState(params.get('msg')?.slice(0, 300) ?? '')
  const [contact, setContact] = useState('')
  const [st, setSt] = useState<'idle' | 'sending' | 'ok' | 'err'>('idle')
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (message.trim().length < 3 || st === 'sending') return
    setSt('sending')
    const ok = await sendBetaFeedback({ kind, message: message.trim(), page: from || undefined, contact: contact.trim() || undefined, lang })
    setSt(ok ? 'ok' : 'err')
    if (ok) setMessage('')
  }
  return (
    <main id="main" className="page">
      <div className="wrap narrow stack" style={{ gap: 18 }}>
        <header className="page-h"><h1>{t.fb_title}</h1><p className="lead">{t.fb_lead}</p></header>
        {st === 'ok' ? (
          <div className="panel stack" style={{ gap: 12 }} role="status">
            <p style={{ fontWeight: 700, fontSize: 18 }}>{t.fb_ok}</p>
            <button className="btn btn-ghost" style={{ justifySelf: 'start' }} onClick={() => setSt('idle')}>{t.fb_more}</button>
          </div>
        ) : (
          <form className="panel stack" style={{ gap: 16 }} onSubmit={submit}>
            <div className="chips" role="radiogroup" aria-label={t.fb_title}>
              {KINDS.map(k => <button type="button" role="radio" aria-checked={kind === k} key={k} className="chip" onClick={() => setKind(k)}>{t.fb_kinds[k]}</button>)}
            </div>
            <label className="field"><span>{t.fb_msg}</span>
              <textarea className="textarea" required minLength={3} maxLength={2000} value={message} onChange={e => setMessage(e.target.value)} placeholder={t.fb_msg_ph} />
            </label>
            <label className="field"><span>{t.fb_contact}</span>
              <input className="input" maxLength={200} value={contact} onChange={e => setContact(e.target.value)} placeholder={t.fb_contact_ph} autoComplete="email" />
            </label>
            {from && <p className="small">{t.fb_page}: {from}</p>}
            <p className="tiny">{t.fb_note}</p>
            {st === 'err' && <p className="note" role="alert">{t.fb_err}</p>}
            <button className="btn btn-primary" style={{ justifySelf: 'start' }} disabled={st === 'sending' || message.trim().length < 3}>{st === 'sending' ? t.fb_sending : t.fb_send}</button>
          </form>
        )}
      </div>
    </main>
  )
}

type BIP = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> }
let deferred: BIP | null = null
if (typeof window !== 'undefined') window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e as BIP })

/** Карточка «Поставить на телефон»: кнопка на Android/Chrome, инструкция на iPhone. */
export function InstallCard() {
  const { t } = useT()
  const [, force] = useState(0)
  useEffect(() => {
    const h = () => force(n => n + 1)
    window.addEventListener('beforeinstallprompt', h); window.addEventListener('appinstalled', h)
    return () => { window.removeEventListener('beforeinstallprompt', h); window.removeEventListener('appinstalled', h) }
  }, [])
  const standalone = window.matchMedia?.('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent)
  if (standalone || (!deferred && !ios)) return null
  const install = async () => { if (!deferred) return; await deferred.prompt(); await deferred.userChoice; deferred = null; force(n => n + 1) }
  return (
    <div className="more-item install">
      <span className="b-ic"><IPhone /></span>
      <span><b>{t.pwa_t}</b>{ios && !deferred && <span className="small">{t.pwa_ios}</span>}</span>
      {deferred ? <button className="btn btn-primary btn-sm" onClick={install}>{t.pwa_btn}</button> : <span />}
    </div>
  )
}
