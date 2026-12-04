import { describe, expect, it } from 'vitest'
import { GUIDES, MILESTONES, READY_AT_18, SITUATIONS, searchSituations } from '.'

describe('контент', () => {
  it('у ситуаций уникальные адреса и заполнены все разделы', () => {
    const slugs = SITUATIONS.map(s => s.slug)
    expect(new Set(slugs).size).toBe(slugs.length)
    for (const s of SITUATIONS) {
      expect(s.slug).toMatch(/^[a-z0-9-]+$/)
      expect(s.stages.length).toBeGreaterThan(0)
      expect(s.now.length).toBeGreaterThanOrEqual(3)
      expect(s.avoid.length).toBeGreaterThanOrEqual(2)
      expect(s.short.length).toBeLessThanOrEqual(140)
    }
  })
  it('вехи есть на каждый год 0–17', () => {
    expect(MILESTONES.map(m => m.age)).toEqual(Array.from({ length: 18 }, (_, i) => i))
    expect(READY_AT_18.length).toBeGreaterThanOrEqual(6)
  })
  it('у гайдов уникальные адреса', () => {
    expect(new Set(GUIDES.map(g => g.slug)).size).toBe(GUIDES.length)
  })
  it('поиск понимает разные окончания', () => {
    expect(searchSituations('истерики').some(s => s.slug === 'tantrum-in-store')).toBe(true)
    expect(searchSituations('уроки').length).toBeGreaterThan(0)
    expect(searchSituations('врёт').some(s => s.slug === 'child-lies')).toBe(true)
  })
})

import { SITUATIONS_KG, MILESTONES_KG, GUIDES_KG, READY_AT_18_KG, SAFETY_KIT_KG } from './kg'
import { SAFETY_KIT } from '.'
import { ACTIVITIES } from './activities'
describe('кыргызский перевод', () => {
  it('есть для каждой ситуации, массивы той же длины', () => {
    for (const s of SITUATIONS) {
      const k = SITUATIONS_KG[s.slug]
      expect(k, s.slug).toBeTruthy()
      for (const f of ['now', 'say', 'avoid', 'later'] as const) expect(k[f].length, s.slug + f).toBe(s[f].length)
    }
  })
  it('вехи, чек-лист 18, гайды и список безопасности совпадают по структуре', () => {
    for (const m of MILESTONES) expect(MILESTONES_KG[m.age].skills.length).toBe(m.skills.length)
    READY_AT_18.forEach((a, i) => expect(READY_AT_18_KG[i].items.length).toBe(a.items.length))
    for (const g of GUIDES) g.sections.forEach((s, i) => expect(GUIDES_KG[g.slug].sections[i].steps.length).toBe(s.steps.length))
    expect(SAFETY_KIT_KG.length).toBe(SAFETY_KIT.length)
  })
  it('идеи занятий с уникальными id и переводом', () => {
    expect(new Set(ACTIVITIES.map(a => a.id)).size).toBe(ACTIVITIES.length)
    for (const a of ACTIVITIES) expect(a.kg.title.length).toBeGreaterThan(2)
  })
})
