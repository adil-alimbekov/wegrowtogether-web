import { describe, expect, it } from 'vitest'
import { GUIDES, MILESTONES, READY_AT_18, SITUATIONS, searchSituations, situationBySlug } from '.'
import { PARENT_QS, SCALE_INFO } from './parent-test'
import { CLUBS } from './clubs'
import { HABITS } from './habits'
import { LIBRARY } from './library'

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

describe('этап 3: тест «под вас», кружки, привычки, библиотека', () => {
  it('по 3 вопроса на шкалу, ссылки на ситуации существуют', () => {
    for (const s of Object.keys(SCALE_INFO) as (keyof typeof SCALE_INFO)[]) {
      expect(PARENT_QS.filter(q => q.scale === s)).toHaveLength(3)
      for (const slug of SCALE_INFO[s].situations) expect(situationBySlug(slug), slug).toBeTruthy()
      expect(SCALE_INFO[s].tips.ru.length).toBe(SCALE_INFO[s].tips.kg.length)
    }
    expect(new Set(PARENT_QS.map(q => q.id)).size).toBe(PARENT_QS.length)
  })
  it('у кружков, привычек и книг есть оба языка и уникальные id', () => {
    for (const list of [CLUBS, HABITS, LIBRARY] as { id: string }[][]) expect(new Set(list.map(x => x.id)).size).toBe(list.length)
    for (const c of CLUBS) { expect(c.name.kg && c.why.kg && c.ask.kg).toBeTruthy(); expect(c.traits.length).toBeGreaterThan(0) }
    for (const h of HABITS) expect(h.title.kg && h.how.kg && h.stages.length).toBeTruthy()
    for (const b of LIBRARY) { expect(b.why.ru && b.why.kg).toBeTruthy(); if (b.kind !== 'book') expect(b.url).toMatch(/^https:\/\//) }
  })
})

describe('путь семьи', () => {
  it('уровни растут по порогам и не выходят за край', async () => {
    const { pathLevel } = await import('../components/FamilyPath')
    expect(pathLevel(0).lv).toBe(0)
    expect(pathLevel(5).lv).toBe(1)
    expect(pathLevel(14).lv).toBe(1)
    expect(pathLevel(500)).toMatchObject({ lv: 5, next: undefined, progress: 1 })
    expect(pathLevel(10).progress).toBeCloseTo(0.5)
  })
})

describe('поиск словами родителей', () => {
  const top = (q: string) => searchSituations(q)[0]?.slug
  it('находит частые запросы по синонимам', () => {
    expect(top('кричу на ребёнка')).toBe('parent-yells-and-breaks-down')
    expect(top('срываюсь')).toBe('parent-yells-and-breaks-down')
    expect(top('развод')).toBe('parents-divorce')
    expect(top('умерла бабушка')).toBe('death-of-loved-one')
    expect(top('горшок')).toBe('potty-training')
    expect(top('бьёт брата')).toBe('siblings-fight')
    expect(top('буллинг')).toBe('v-klasse-obizhayut-travlya')
    expect(top('не ест')).toBe('toddler-refuses-food')
    expect(top('влюбился')).toBe('pervaya-vlyublyonnost-otnosheniya')
  })
  it('опасные запросы ведут к нужному разбору первым', () => {
    expect(top('режет руки')).toBe('samopovrezhdenie-ne-hochu-zhit')
    expect(top('дочь говорит что не хочет жить')).toBe('samopovrezhdenie-ne-hochu-zhit')
    expect(top('незнакомый просит фото')).toBe('perepiska-s-neznakomym-vzroslym-gruming')
  })
  it('не путает «температура» и «темперамент», «развод» и «развитие»', () => {
    expect(searchSituations('температура').map(s => s.slug)).not.toContain('siblings-fight')
    expect(searchSituations('развод').length).toBeLessThanOrEqual(3)
  })
})
