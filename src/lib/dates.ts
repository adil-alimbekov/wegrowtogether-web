// Даты в календаре — локальные дни YYYY-MM-DD, без часовых поясов.
import type { FamilyEvent } from './store'

export const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const fromIso = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d) }
export const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
export const todayIso = () => iso(new Date())

/** Попадает ли событие на этот день (с учётом повторов). */
export function occursOn(e: FamilyEvent, day: string) {
  if (day < e.day) return false
  if (e.repeat === 'none') return e.day === day
  if (e.repeat === 'yearly') return e.day.slice(5) === day.slice(5)
  const diff = Math.round((fromIso(day).getTime() - fromIso(e.day).getTime()) / 864e5)
  return diff % 7 === 0
}

/** Все вхождения событий в диапазоне дней [from, from+days). */
export function occurrences(events: FamilyEvent[], from: Date, days: number) {
  const out: { day: string; e: FamilyEvent }[] = []
  for (let i = 0; i < days; i++) {
    const d = iso(addDays(from, i))
    for (const e of events) if (occursOn(e, d)) out.push({ day: d, e })
  }
  return out.sort((a, b) => (a.day + (a.e.time ?? '')).localeCompare(b.day + (b.e.time ?? '')))
}

/** Файл .ics для календаря телефона. */
export function toIcs(events: FamilyEvent[]) {
  const esc = (s: string) => s.replace(/[\;,]/g, m => '\\' + m).replace(/\n/g, '\\n')
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//WeGrowTogether//RU', 'CALSCALE:GREGORIAN']
  for (const e of events) {
    const d = e.day.replace(/-/g, '')
    lines.push('BEGIN:VEVENT', `UID:${e.id}@wegrowtogether`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`)
    if (e.time) {
      const t = e.time.replace(':', '') + '00'
      lines.push(`DTSTART:${d}T${t}`, 'DURATION:PT1H')
    } else {
      const next = iso(addDays(fromIso(e.day), 1)).replace(/-/g, '')
      lines.push(`DTSTART;VALUE=DATE:${d}`, `DTEND;VALUE=DATE:${next}`)
    }
    if (e.repeat === 'weekly') lines.push('RRULE:FREQ=WEEKLY')
    if (e.repeat === 'yearly') lines.push('RRULE:FREQ=YEARLY')
    lines.push(`SUMMARY:${esc(e.title)}`)
    if (e.note) lines.push(`DESCRIPTION:${esc(e.note)}`)
    lines.push('BEGIN:VALARM', 'TRIGGER:-P1D', 'ACTION:DISPLAY', `DESCRIPTION:${esc(e.title)}`, 'END:VALARM', 'END:VEVENT')
  }
  lines.push('END:VCALENDAR')
  return lines.join('\r\n')
}
