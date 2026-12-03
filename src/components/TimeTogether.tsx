import { useState } from 'react'
import { addDays, iso, todayIso } from '../lib/dates'
import { logTime, useStore } from '../lib/store'
import { useT } from '../lib/useT'
import { fmt } from '../i18n'

const QUICK = [15, 30, 60, 90, 120]

export function fmtMin(m: number, lang: 'ru' | 'kg') {
  const h = Math.floor(m / 60), r = m % 60
  if (lang === 'kg') return h ? `${h} саат${r ? ` ${r} мүн` : ''}` : `${r} мүн`
  return h ? `${h} ч${r ? ` ${r} мин` : ''}` : `${r} мин`
}

/** «Время вместе»: отметка за сегодня и неделя столбиками. Без оценок и чувства вины. */
export function TimeTogether() {
  const { t, lang } = useT()
  const log = useStore(s => s.timeLog)
  const goal = useStore(s => s.profile.weekdayMin) || 60
  const day = todayIso()
  const cur = log[day]
  const [saved, setSaved] = useState(false)
  const set = (minutes: number, what = cur?.what ?? []) => { logTime(day, { minutes, what }); setSaved(true) }
  const toggle = (w: string) => { const what = cur?.what.includes(w) ? cur.what.filter(x => x !== w) : [...(cur?.what ?? []), w]; logTime(day, { minutes: cur?.minutes ?? 0, what }) }

  const week = Array.from({ length: 7 }, (_, i) => iso(addDays(new Date(), i - 6)))
  const prev = Array.from({ length: 7 }, (_, i) => iso(addDays(new Date(), i - 13)))
  const sum = (days: string[]) => days.reduce((n, d) => n + (log[d]?.minutes ?? 0), 0)
  const total = sum(week), before = sum(prev)
  const max = Math.max(goal * 1.5, ...week.map(d => log[d]?.minutes ?? 0))
  const wd = (d: string) => t.cal_wd[(new Date(d + 'T12:00').getDay() + 6) % 7]

  return (
    <section className="panel time-card">
      <div className="stack" style={{ gap: 6 }}>
        <h2>{t.tm_title}</h2>
        <p className="muted">{t.tm_lead}</p>
      </div>
      <div className="chips" role="group" aria-label={t.tm_title}>
        {QUICK.map(m => <button key={m} className="chip" aria-pressed={cur?.minutes === m} onClick={() => set(m)}>{m === 120 ? '2 ' + (lang === 'kg' ? 'саат+' : 'ч+') : fmtMin(m, lang)}</button>)}
      </div>
      {cur && <>
        <p className="small" style={{ fontWeight: 600 }}>{t.tm_what}</p>
        <div className="chips">{t.tm_w.map(w => <button key={w} className="chip chip-sm" aria-pressed={cur.what.includes(w)} onClick={() => toggle(w)}>{w}</button>)}</div>
        {saved && <p className="note" role="status">{t.tm_saved}</p>}
      </>}
      <div className="week" aria-hidden="true">
        <i className="goal" style={{ bottom: `${(goal / max) * 100}%` }} />
        {week.map(d => (
          <div key={d} className="bar" data-today={d === day || undefined}>
            <span style={{ height: `${((log[d]?.minutes ?? 0) / max) * 100}%` }} />
            <small>{wd(d)}</small>
          </div>
        ))}
      </div>
      <p className="small">
        {fmt(t.tm_week, { t: fmtMin(total, lang) })} · {fmt(t.tm_goal, { t: fmtMin(goal, lang) })}
        {before > 0 && total > before && <><br />{fmt(t.tm_more_than, { p: Math.round(((total - before) / before) * 100) })}</>}
        {before > 0 && total < before && <><br />{fmt(t.tm_less_than, { t: fmtMin(before, lang) })}</>}
      </p>
    </section>
  )
}
