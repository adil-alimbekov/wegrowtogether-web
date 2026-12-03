import { describe, expect, it } from 'vitest'
import { occursOn, occurrences, toIcs } from './dates'
import type { FamilyEvent } from './store'
const ev = (p: Partial<FamilyEvent>): FamilyEvent => ({ id: 'x', title: 'Бассейн', day: '2026-12-01', kind: 'activity', repeat: 'none', ...p })
describe('календарь', () => {
  it('разовое событие только в свой день', () => {
    expect(occursOn(ev({}), '2026-12-01')).toBe(true)
    expect(occursOn(ev({}), '2026-12-08')).toBe(false)
  })
  it('еженедельное повторяется через 7 дней и не раньше начала', () => {
    expect(occursOn(ev({ repeat: 'weekly' }), '2026-12-15')).toBe(true)
    expect(occursOn(ev({ repeat: 'weekly' }), '2026-11-24')).toBe(false)
    expect(occursOn(ev({ repeat: 'weekly' }), '2026-12-16')).toBe(false)
  })
  it('ежегодное — в тот же день каждый год', () => {
    expect(occursOn(ev({ repeat: 'yearly', day: '2021-03-14' }), '2027-03-14')).toBe(true)
  })
  it('вхождения отсортированы по дню и времени', () => {
    const list = occurrences([ev({ id: 'a', time: '18:00', repeat: 'weekly' }), ev({ id: 'b', time: '09:00', day: '2026-12-08' })], new Date(2026, 11, 1), 14)
    expect(list.map(x => x.e.id + x.day)).toEqual(['a2026-12-01', 'b2026-12-08', 'a2026-12-08'])
  })
  it('ics содержит повтор и экранирует запятые', () => {
    const s = toIcs([ev({ title: 'Бассейн, Эрмек', repeat: 'weekly' })])
    expect(s).toContain('RRULE:FREQ=WEEKLY')
    expect(s).toContain('SUMMARY:Бассейн\\, Эрмек')
  })
})
