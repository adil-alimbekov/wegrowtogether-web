import { describe, expect, it } from 'vitest'
import { activePlan, can, canGrowth, canIdea, canSituation, FREE_IDEAS, FREE_SITUATIONS, trialLeft } from './plan'
import { SITUATIONS } from '../content'
import { ACTIVITIES } from '../content/activities'

const now = Date.parse('2026-12-13T12:00:00Z')
describe('тарифы', () => {
  it('бесплатные списки существуют и их ровно по 10', () => {
    expect(FREE_SITUATIONS.size).toBe(10)
    expect(FREE_IDEAS.size).toBe(10)
    for (const s of FREE_SITUATIONS) expect(SITUATIONS.some(x => x.slug === s), s).toBe(true)
    for (const a of FREE_IDEAS) expect(ACTIVITIES.some(x => x.id === a), a).toBe(true)
  })
  it('бесплатно: 10 разборов, рост до 7 лет, без календаря', () => {
    const s = {}
    expect(canSituation(s, 'samopovrezhdenie-ne-hochu-zhit')).toBe(true)
    expect(canSituation(s, 'child-lies')).toBe(false)
    expect(canGrowth(s, 6)).toBe(true)
    expect(canGrowth(s, 7)).toBe(false)
    expect(canGrowth(s, 'ready')).toBe(false)
    expect(can(s, 'calendar')).toBe(false)
    expect(canIdea(s, 'teen-late-tea')).toBe(true)
  })
  it('хорошие открывают календарь, но не детский режим; лучшие — всё', () => {
    const good = { plan: { tier: 'good' as const } }, best = { plan: { tier: 'best' as const } }
    expect(can(good, 'calendar') && canSituation(good, 'child-lies') && canGrowth(good, 17)).toBe(true)
    expect(can(good, 'kids_mode')).toBe(false)
    expect(can(best, 'kids_mode') && can(best, 'caregivers') && can(best, 'calendar')).toBe(true)
  })
  it('пробный период заканчивается сам', () => {
    const trial = { plan: { tier: 'best' as const, trial: true, until: '2026-12-20T12:00:00Z' } }
    expect(activePlan(trial, now)).toBe('best')
    expect(trialLeft(trial, now)).toBe(7)
    expect(activePlan(trial, Date.parse('2026-12-21T00:00:00Z'))).toBe('free')
  })
})
