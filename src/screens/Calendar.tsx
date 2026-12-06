import { useMemo, useState } from 'react'
import { formatAge } from '../lib/age'
import { addDays, fromIso, iso, occurrences, occursOn, toIcs, todayIso } from '../lib/dates'
import { removeEvent, uid, upsertEvent, useStore, type EventKind, type FamilyEvent } from '../lib/store'
import { useT } from '../lib/useT'
import { fmt } from '../i18n'
import { useTitle } from '../lib/meta'
import { IBack, INext, IPlus, IX } from '../components/icons'

const KINDS: EventKind[] = ['birthday', 'activity', 'doctor', 'school', 'family', 'other']
export const KIND_C: Record<EventKind, string> = { birthday: 'var(--coral)', activity: 'var(--sage)', doctor: 'var(--sky)', school: '#F2C46D', family: 'var(--lilac)', other: 'var(--mute)' }

export function Calendar() {
  const { t, lang } = useT()
  useTitle(t.cal_title)
  const events = useStore(s => s.events)
  const kids = useStore(s => s.children)
  const [month, setMonth] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1) })
  const [sel, setSel] = useState(todayIso())
  const [edit, setEdit] = useState<FamilyEvent | null>(() => {
    // /calendar?new=Название&child=id — открыть новое событие (например, пробное занятие из подбора кружков)
    const q = new URLSearchParams(location.search), title = q.get('new')
    if (!title) return null
    history.replaceState(null, '', '/calendar')
    return { id: uid(), title: title.slice(0, 80), day: iso(addDays(new Date(), 1)), kind: 'activity', repeat: 'none', childId: q.get('child') ?? undefined }
  })
  const today = todayIso()

  // сетка месяца с понедельника
  const cells = useMemo(() => {
    const start = addDays(month, -((month.getDay() + 6) % 7))
    return Array.from({ length: 42 }, (_, i) => addDays(start, i))
  }, [month])
  const upcoming = occurrences(events, new Date(), 30).filter((x, i, a) => a.findIndex(y => y.e.id === x.e.id) === i) // повторы — только ближайший раз
  const dayList = events.filter(e => occursOn(e, sel)).sort((a, b) => (a.time ?? '').localeCompare(b.time ?? ''))
  const kidName = (id?: string) => kids.find(k => k.id === id)?.name

  // подсказка: в этом или следующем месяце у ребёнка день рождения, а точного дня нет
  const now = new Date()
  const bdayHints = kids.filter(k => !events.some(e => e.kind === 'birthday' && e.childId === k.id)).filter(k => {
    const m = k.birthMonth - 1
    return m === now.getMonth() || m === (now.getMonth() + 1) % 12
  })

  const newEvent = (p: Partial<FamilyEvent> = {}) => setEdit({ id: uid(), title: '', day: sel, kind: 'activity', repeat: 'none', ...p })
  const download = () => {
    const blob = new Blob([toIcs(events)], { type: 'text/calendar' })
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'wegrowtogether.ics'; a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }
  const fmtDay = (d: string) => fromIso(d).toLocaleDateString(lang === 'kg' ? 'ky-KG' : 'ru-RU', { weekday: 'short', day: 'numeric', month: 'long' })

  return (
    <main id="main" className="page">
      <div className="wrap">
        <header className="page-h">
          <h1>{t.cal_title}</h1>
          <p className="lead">{t.cal_lead}</p>
        </header>

        {bdayHints.map(k => {
          const year = now.getFullYear() + (k.birthMonth - 1 < now.getMonth() ? 1 : 0)
          const age = year - k.birthYear
          return (
            <div className="note warm bday-hint" key={k.id}>
              <span>{fmt(t.cal_bday_hint, { month: t.months[k.birthMonth - 1].toLowerCase(), name: k.name, age: formatAge(age * 12, lang) })}</span>
              <button className="btn btn-ghost btn-sm" onClick={() => newEvent({ kind: 'birthday', childId: k.id, title: `${t.cal_k_birthday}: ${k.name}`, repeat: 'yearly', day: `${year}-${String(k.birthMonth).padStart(2, '0')}-01` })}>{t.cal_bday_add}</button>
            </div>
          )
        })}

        <div className="cal-layout">
          <section className="cal panel">
            <div className="cal-h">
              <button className="icon-btn" onClick={() => setMonth(m => new Date(m.getFullYear(), m.getMonth() - 1, 1))} aria-label={t.cal_prev}><IBack /></button>
              <b>{t.months[month.getMonth()]} {month.getFullYear()}</b>
              <button className="icon-btn" onClick={() => setMonth(m => new Date(m.getFullYear(), m.getMonth() + 1, 1))} aria-label={t.cal_next}><INext /></button>
            </div>
            <div className="cal-grid" role="group">
              {t.cal_wd.map(w => <span key={w} className="wd">{w}</span>)}
              {cells.map(d => {
                const ds = iso(d)
                const evs = events.filter(e => occursOn(e, ds))
                return (
                  <button key={ds} className="cal-day" aria-pressed={ds === sel} data-other={d.getMonth() !== month.getMonth() || undefined} data-today={ds === today || undefined}
                    onClick={() => setSel(ds)} aria-label={fmtDay(ds) + (evs.length ? ` · ${evs.length}` : '')}>
                    <span>{d.getDate()}</span>
                    <i className="dots">{evs.slice(0, 3).map(e => <i key={e.id} style={{ background: KIND_C[e.kind] }} />)}</i>
                  </button>
                )
              })}
            </div>
            <div className="cal-sel">
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <b>{fmtDay(sel)}</b>
                <button className="btn btn-primary btn-sm" onClick={() => newEvent()}><IPlus />{t.cal_add}</button>
              </div>
              {dayList.length ? dayList.map(e => <EventRow key={e.id} e={e} kid={kidName(e.childId)} onClick={() => setEdit(e)} />) : <p className="small">{t.cal_empty_day}</p>}
            </div>
          </section>

          <section className="stack" style={{ alignContent: 'start' }}>
            <h2 style={{ fontSize: 22 }}>{t.cal_upcoming}</h2>
            {upcoming.length ? (
              <div className="stack" style={{ gap: 8 }}>
                {upcoming.slice(0, 12).map(({ day, e }) => <EventRow key={e.id + day} e={e} kid={kidName(e.childId)} day={fmtDay(day)} onClick={() => setEdit(e)} />)}
              </div>
            ) : <div className="empty"><p>{t.cal_empty}</p><button className="btn btn-soft btn-sm" onClick={() => newEvent()}><IPlus />{t.cal_add}</button></div>}
            {events.length > 0 && <div className="stack" style={{ gap: 6, marginTop: 8 }}>
              <button className="btn btn-ghost" onClick={download}>{t.cal_export}</button>
              <p className="tiny">{t.cal_export_hint}</p>
            </div>}
          </section>
        </div>
      </div>
      {edit && <EventSheet ev={edit} onClose={() => setEdit(null)} />}
    </main>
  )
}

function EventRow({ e, kid, day, onClick }: { e: FamilyEvent; kid?: string; day?: string; onClick: () => void }) {
  const { t } = useT()
  return (
    <button className="ev-row" onClick={onClick} style={{ ['--c' as string]: KIND_C[e.kind] }}>
      <span className="ev-time">{day ?? ''}{day && e.time ? ' · ' : ''}{e.time ?? (day ? '' : t[`cal_k_${e.kind}`])}{e.repeat !== 'none' ? ` · ${e.repeat === 'weekly' ? t.cal_rep_weekly : t.cal_rep_yearly}`.toLowerCase() : ''}</span>
      <b>{e.title}</b>
      {kid && <span className="small">{kid}</span>}
    </button>
  )
}

function EventSheet({ ev, onClose }: { ev: FamilyEvent; onClose: () => void }) {
  const { t } = useT()
  const kids = useStore(s => s.children)
  const exists = useStore(s => s.events.some(e => e.id === ev.id))
  const [e, setE] = useState(ev)
  const [agree, setAgree] = useState(exists && ev.kind === 'birthday')
  const [err, setErr] = useState('')
  const set = (p: Partial<FamilyEvent>) => setE(x => ({ ...x, ...p }))
  const save = () => {
    if (!e.title.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(e.day)) { setErr(t.cal_err); return }
    if (e.kind === 'birthday' && e.childId && !agree) { setErr(t.cal_bday_consent); return }
    upsertEvent({ ...e, title: e.title.trim(), time: e.time || undefined, note: e.note?.trim() || undefined })
    onClose()
  }
  return (
    <div className="overlay" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-labelledby="evh" onClick={x => x.stopPropagation()}>
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <h2 id="evh" style={{ fontSize: 22 }}>{exists ? t.cal_edit : t.cal_add}</h2>
          <button className="icon-btn" onClick={onClose} aria-label={t.cancel}><IX /></button>
        </div>
        <label className="field"><span>{t.cal_ev_title}</span>
          <input className="input" value={e.title} onChange={x => set({ title: x.target.value })} placeholder={t.cal_ev_title_ph} maxLength={80} autoFocus />
        </label>
        <div className="field"><span>{t.cal_kind}</span>
          <div className="chips">{KINDS.map(k => <button key={k} type="button" className="chip chip-sm" aria-pressed={e.kind === k} onClick={() => set({ kind: k, repeat: k === 'birthday' ? 'yearly' : e.repeat })}>{t[`cal_k_${k}`]}</button>)}</div>
        </div>
        {kids.length > 0 && <label className="field"><span>{t.cal_child}</span>
          <select className="select input" value={e.childId ?? ''} onChange={x => set({ childId: x.target.value || undefined })}>
            <option value="">{t.cal_child_all}</option>
            {kids.map(k => <option key={k.id} value={k.id}>{k.name}</option>)}
          </select>
        </label>}
        <div className="two">
          <label className="field"><span>{t.cal_day}</span><input className="input" type="date" value={e.day} onChange={x => set({ day: x.target.value })} /></label>
          <label className="field"><span>{t.cal_time} <span className="tiny">({t.cal_time_opt})</span></span><input className="input" type="time" value={e.time ?? ''} onChange={x => set({ time: x.target.value })} /></label>
        </div>
        <label className="field"><span>{t.cal_repeat}</span>
          <select className="select input" value={e.repeat} onChange={x => set({ repeat: x.target.value as FamilyEvent['repeat'] })}>
            <option value="none">{t.cal_rep_none}</option><option value="weekly">{t.cal_rep_weekly}</option><option value="yearly">{t.cal_rep_yearly}</option>
          </select>
        </label>
        <label className="field"><span>{t.cal_note}</span><input className="input" value={e.note ?? ''} onChange={x => set({ note: x.target.value })} maxLength={300} /></label>
        {e.kind === 'birthday' && e.childId && (
          <label className="check"><input type="checkbox" checked={agree} onChange={x => setAgree(x.target.checked)} /><span className="t">{t.cal_bday_consent}</span></label>
        )}
        {err && <p className="err" role="alert">{err}</p>}
        <button className="btn btn-primary btn-block" onClick={save}>{t.cal_save}</button>
        {exists && <button className="link" style={{ color: 'var(--sos)', justifySelf: 'center' }} onClick={() => { removeEvent(e.id); onClose() }}>{t.cal_delete}</button>}
      </div>
    </div>
  )
}
