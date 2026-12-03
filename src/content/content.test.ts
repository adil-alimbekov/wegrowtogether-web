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
