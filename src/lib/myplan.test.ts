import { describe, expect, it } from 'vitest'
import { buildPlan, detectTopics, planDay } from './myplan'
import { situationBySlug } from '../content'

describe('личный план', () => {
  it('находит темы', () => {
    expect(detectTopics('Сыну 4 года, истерики и плохо засыпает')).toEqual(expect.arrayContaining(['sleep', 'emotions']))
    expect(detectTopics('Дочке 14, весь вечер в телефоне и грубит')).toEqual(expect.arrayContaining(['screens', 'trust']))
  })
  it('собирает 7 шагов с существующими ссылками', () => {
    const cases: [string, Parameters<typeof buildPlan>[1]][] = [
      ['Дочке 3 года, истерики в магазине и плохо спит', ['s3_7']],
      ['Сыну 9, уроки каждый вечер со скандалом', ['s7_12']],
      ['Дочке 14, весь вечер в телефоне и грубит', ['s12_18']],
      ['Боюсь родов, первая беременность', ['prenatal']],
    ]
    for (const [text, st] of cases) {
      const { plan } = buildPlan(text, st, new Date('2026-12-14T10:00'))
      expect(plan, text).not.toBeNull()
      expect(plan!.steps).toHaveLength(7)
      for (const s of plan!.sits) expect(situationBySlug(s)!.stages.some(x => st.includes(x))).toBe(true)
    }
  })
  it('уроки ведут к разбору про уроки', () => {
    const { plan } = buildPlan('Сыну 9, уроки каждый вечер со скандалом', ['s7_12'])
    expect(situationBySlug(plan!.sits[0])!.topic).toBe('school')
  })
  it('пустой рассказ не даёт плана, кризис замечаем', () => {
    expect(buildPlan('всё хорошо', ['s3_7']).plan).toBeNull()
    expect(buildPlan('ребёнок говорит что не хочет жить', ['s12_18']).crisis.length).toBeGreaterThan(0)
  })
  it('день плана', () => {
    const p = { created: '2026-12-14', topics: [], sits: [], steps: [] }
    expect(planDay(p, new Date('2026-12-14T23:00'))).toBe(0)
    expect(planDay(p, new Date('2026-12-16T08:00'))).toBe(2)
    expect(planDay(p, new Date('2027-01-01T08:00'))).toBe(7)
  })
})
