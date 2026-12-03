import type { Stage } from '../lib/age'
import type { Situation, Topic } from './types'
import { SITUATIONS_YOUNG } from './situations-young'
import { SITUATIONS_OLDER } from './situations-older'

export { MILESTONES, READY_AT_18 } from './milestones'
export { GUIDES, SAFETY_KIT } from './guides'
export type { Situation, Topic, Milestone, Guide, MilestoneArea } from './types'

export const SITUATIONS: Situation[] = [...SITUATIONS_YOUNG, ...SITUATIONS_OLDER]
export const situationBySlug = (slug: string) => SITUATIONS.find(s => s.slug === slug)

export const TOPICS: Record<Topic, { ru: string; kg: string; c: string }> = {
  emotions: { ru: 'Эмоции и поведение', kg: 'Сезимдер жана жүрүм-турум', c: 'var(--coral)' },
  sleep: { ru: 'Сон', kg: 'Уйку', c: 'var(--lilac)' },
  food: { ru: 'Еда', kg: 'Тамак', c: '#F2C46D' },
  screens: { ru: 'Гаджеты', kg: 'Гаджеттер', c: 'var(--sky)' },
  school: { ru: 'Учёба', kg: 'Окуу', c: 'var(--sage)' },
  trust: { ru: 'Доверие и общение', kg: 'Ишеним жана баарлашуу', c: 'var(--coral)' },
  safety: { ru: 'Безопасность', kg: 'Коопсуздук', c: 'var(--sos)' },
  body: { ru: 'Тело и взросление', kg: 'Дене жана бойго жетүү', c: 'var(--lilac)' },
  money: { ru: 'Деньги', kg: 'Акча', c: '#F2C46D' },
  independence: { ru: 'Самостоятельность', kg: 'Өз алдынчалык', c: 'var(--sage)' },
  family: { ru: 'Семья и правила', kg: 'Үй-бүлө жана эрежелер', c: 'var(--sky)' },
  health: { ru: 'Здоровье', kg: 'Ден соолук', c: 'var(--sage)' },
  pregnancy: { ru: 'Ждём малыша', kg: 'Наристе күтүп жатабыз', c: 'var(--lilac)' },
}

export const STAGE_ORDER: Stage[] = ['prenatal', 's0_3', 's3_7', 's7_12', 's12_18']
/** Возраст (лет) для раздела «Растём», который лучше всего представляет этап. */
export const STAGE_AGE: Record<Stage, number> = { prenatal: 0, s0_3: 1, s3_7: 4, s7_12: 9, s12_18: 14, adult: 17 }

const norm = (s: string) => s.toLowerCase().replace(/ё/g, 'е')
/** Поиск по ситуациям: все слова запроса (по первым 4 буквам, чтобы ловить окончания). */
export function searchSituations(q: string, list = SITUATIONS) {
  const words = norm(q).split(/[^a-zа-яөүң0-9]+/i).filter(w => w.length > 1).map(w => w.slice(0, Math.max(3, Math.min(5, w.length - 1))))
  if (!words.length) return list
  const scored = list.map(s => {
    const title = norm(s.title), body = norm([s.short, s.why, ...s.now].join(' '))
    let sc = 0
    for (const w of words) sc += title.includes(w) ? 3 : body.includes(w) ? 1 : -2
    return { s, sc }
  })
  return scored.filter(x => x.sc > 0).sort((a, b) => b.sc - a.sc).map(x => x.s)
}

export function situationsFor(stage: Stage | 'all', topic: Topic | 'all' = 'all') {
  const list = SITUATIONS.filter(s => (stage === 'all' || s.stages.includes(stage)) && (topic === 'all' || s.topic === topic))
  // сначала то, что «родное» для этапа, потом смежное
  return stage === 'all' ? list : list.sort((a, b) => Number(b.stages[0] === stage) - Number(a.stages[0] === stage))
}
