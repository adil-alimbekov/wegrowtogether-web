// «Семья вместе»: взрослые семьи, приглашение по ссылке, страница /join/код.
import { useEffect, useState } from 'react'
import { LIVE, acceptInvite, createInvite, familyMembers, leaveFamily, pendingJoin, peekInvite, type Member } from '../lib/backend'
import { useStore } from '../lib/store'
import { go } from '../lib/router'
import { useT } from '../lib/useT'
import { fmt } from '../i18n'
import { useTitle } from '../lib/meta'
import { IFamily, IPlus, IX } from '../components/icons'
import { AVA } from '../lib/family'
import { can } from '../lib/plan'
import { LockCard } from './Plans'

export function FamilyAdults() {
  const { t } = useT()
  const user = useStore(s => s.user)
  const [list, setList] = useState<Member[] | null | undefined>(undefined)
  const [sheet, setSheet] = useState<'who' | 'link' | 'leave' | null>(null)
  const [link, setLink] = useState('')
  const [copied, setCopied] = useState(false)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const canParent = useStore(s => can(s, 'second_parent')), canCare = useStore(s => can(s, 'caregivers'))
  useEffect(() => { if (LIVE && user) familyMembers().then(setList) }, [user])

  if (!LIVE) return (
    <section className="full panel stack" style={{ gap: 8 }}>
      <h2 style={{ fontSize: 22 }}>{t.fm_title}</h2><p className="muted">{t.fm_demo}</p>
    </section>
  )

  if (list === null) return null // сервер ещё без «Семьи вместе»

  const invite = async (role: Member['role']) => {
    setBusy(true); setErr('')
    try { setLink(location.origin + '/join/' + await createInvite(role)); setSheet('link') } catch { setErr(t.fm_err) }
    setBusy(false)
  }
  const share = async () => {
    const data = { title: 'WeGrowTogether', text: t.fm_share_text, url: link }
    if (navigator.share) { try { await navigator.share(data) } catch { /* отменили */ } } else copy()
  }
  const copy = async () => { try { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 2000) } catch { /* нет доступа */ } }
  const leave = async () => {
    setBusy(true); setErr('')
    try { await leaveFamily(); setSheet(null); go('today') } catch (e) { setErr((e as Error).message === 'last_member' ? t.fm_leave_last : t.fm_err) }
    setBusy(false)
  }
  const others = list?.filter(m => !m.isMe).length ?? 0

  return (
    <section className="full stack" style={{ gap: 12 }}>
      <div className="section-h"><h2>{t.fm_title}</h2>
        <button className="btn btn-soft btn-sm" onClick={() => { setErr(''); setSheet('who') }}><IPlus />{t.fm_invite}</button></div>
      <p className="muted" style={{ marginTop: -4 }}>{t.fm_lead}</p>
      <div className="adults">
        {(list ?? []).map((m, i) => (
          <div className="kid" key={m.userId}>
            <span className="ava" style={{ background: AVA[(i + 2) % AVA.length] }}>{(m.name || '?').slice(0, 1).toUpperCase()}</span>
            <span><b>{m.name || t.fm_noname}{m.isMe && <span className="muted"> · {t.fm_me}</span>}</b>
              <span className="small">{m.role === 'parent' ? t.fm_parent : t.fm_caregiver}</span></span>
            <span />
          </div>
        ))}
      </div>
      {others > 0 && <button className="link" style={{ justifySelf: 'start', paddingLeft: 0 }} onClick={() => { setErr(''); setSheet('leave') }}>{t.fm_leave}</button>}

      {sheet && (
        <div className="overlay" onClick={() => setSheet(null)}>
          <div className="sheet" role="dialog" aria-modal="true" aria-labelledby="fm-h" onClick={e => e.stopPropagation()}>
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <h2 id="fm-h" style={{ fontSize: 22 }}>{sheet === 'who' ? t.fm_who : sheet === 'link' ? t.fm_link : t.fm_leave}</h2>
              <button className="icon-btn" aria-label={t.cancel} onClick={() => setSheet(null)}><IX /></button>
            </div>
            {sheet === 'who' && <div className="stack" style={{ gap: 10 }}>
              {canParent ? <button className="more-item" disabled={busy} onClick={() => invite('parent')}><span className="b-ic"><IFamily /></span><b>{t.fm_parent}</b><span /></button>
                : <LockCard need="good" inline note={t.fm_parent} />}
              {canCare ? <button className="more-item" disabled={busy} onClick={() => invite('caregiver')}><span className="b-ic"><IFamily /></span><b>{t.fm_caregiver}</b><span /></button>
                : <LockCard need="best" inline note={t.fm_caregiver} />}
            </div>}
            {sheet === 'link' && <div className="stack" style={{ gap: 12 }}>
              <input className="input" readOnly value={link} onFocus={e => e.target.select()} aria-label={t.fm_link} />
              <p className="tiny">{t.fm_link_note}</p>
              <div className="row" style={{ gap: 8 }}>
                <button className="btn btn-primary" onClick={share}>{t.fm_share}</button>
                <button className="btn btn-ghost" onClick={copy}>{copied ? t.fm_copied : t.fm_copy}</button>
              </div>
              <div className="row" style={{ gap: 14 }}>
                <a className="link" style={{ paddingLeft: 0 }} target="_blank" rel="noopener noreferrer" href={'https://wa.me/?text=' + encodeURIComponent(t.fm_share_text + ' ' + link)}>WhatsApp</a>
                <a className="link" target="_blank" rel="noopener noreferrer" href={'https://t.me/share/url?url=' + encodeURIComponent(link) + '&text=' + encodeURIComponent(t.fm_share_text)}>Telegram</a>
              </div>
            </div>}
            {sheet === 'leave' && <div className="stack" style={{ gap: 12 }}>
              <p>{t.fm_leave_confirm}</p>
              <button className="btn btn-block" style={{ background: 'var(--sos)', color: '#fff' }} disabled={busy} onClick={leave}>{t.fm_leave}</button>
            </div>}
            {err && <p className="note" role="alert">{err}</p>}
          </div>
        </div>
      )}
    </section>
  )
}

export function Join({ code }: { code: string }) {
  const { t } = useT()
  useTitle(t.jn_title)
  const user = useStore(s => s.user)
  const [info, setInfo] = useState<Awaited<ReturnType<typeof peekInvite>> | undefined>(undefined)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => { peekInvite(code).then(setInfo) }, [code])
  const msg: Record<string, string> = { invite_invalid: t.jn_invalid, invite_used: t.jn_used, own_family_has_data: t.jn_own }
  const join = async () => {
    if (!user) { pendingJoin.set(code); go('register'); return }
    setBusy(true); setErr('')
    try { await acceptInvite(code); go('today') } catch (e) { setErr(msg[(e as Error).message] ?? t.fm_err) }
    setBusy(false)
  }
  const invalid = info === null || (info && !info.valid)
  return (
    <main id="main" className="page">
      <div className="wrap narrow stack" style={{ gap: 18 }}>
        <span className="b-ic big-ic" aria-hidden="true"><IFamily /></span>
        <h1>{info?.inviter ? fmt(t.jn_from, { n: info.inviter }) : t.jn_from_anon}</h1>
        {!LIVE ? <p className="note">{t.fm_demo}</p> : invalid ? <p className="note" role="alert">{t.jn_invalid}</p> : <>
          <p className="lead">{t.jn_lead}</p>
          {info && <p className="pill" style={{ justifySelf: 'start' }}>{fmt(t.jn_as, { r: info.role === 'parent' ? t.fm_parent : t.fm_caregiver })}</p>}
          {err && <p className="note" role="alert">{err}</p>}
          <button className="btn btn-primary" style={{ justifySelf: 'start' }} disabled={busy || info === undefined} onClick={join}>{user ? t.jn_go : t.jn_login}</button>
        </>}
      </div>
    </main>
  )
}
