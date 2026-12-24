import type { Stage } from '../lib/age'
import type { Situation, Topic } from './types'
import { SITUATIONS_YOUNG } from './situations-young'
import { SITUATIONS_OLDER } from './situations-older'
import { SEARCH_TAGS } from './search-tags'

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
const split = (s: string) => norm(s).split(/[^a-zа-яөүң0-9]+/i).filter(Boolean)
/** Слова, которые есть почти в каждом запросе и ничего не уточняют. */
const STOP = new Set('в во на и с со по у к ко от до за о об а но ли же мой моя мои мне меня мы наш наша что как если делать сделать очень все это чтобы ребенок ребенка ребенку ребенком дети детей детям сын сына сыну дочь дочка дочки дочке малыш малыша бала балам баланы'.split(' '))
const stem = (w: string) => w.length <= 4 ? w : w.length <= 6 ? w.slice(0, -1) : w.slice(0, Math.max(5, Math.min(8, w.length - 2)))
/** Запросы об опасности всегда ведут к нужному разбору первым. */
const DANGER: [RegExp, string][] = [
  [/реж|порез|суицид|самоуб|селфхарм|вены|жить не хоч|не хоч\S* жить|умереть|өзүн кес|жашагы/, 'samopovrezhdenie-ne-hochu-zhit'],
  [/груминг|интим|нюдс|шантаж|педоф|домога|просит фот|незнаком\S* пиш/, 'perepiska-s-neznakomym-vzroslym-gruming'],
]

/** Запрос похож на опасную ситуацию: показываем ссылку на SOS над результатами. */
export const isDangerQuery = (q: string) => DANGER.some(([re]) => re.test(norm(q)))

/** Поиск по ситуациям: по началу слов, с синонимами из SEARCH_TAGS; «не» склеивается со следующим словом. */
export function searchSituations(q: string, list = SITUATIONS) {
  const raw = split(q)
  const exact = raw.filter(w => w.length > 3 && !STOP.has(w))
  const terms: string[] = []
  for (let i = 0; i < raw.length; i++) {
    if (raw[i] === 'не' && raw[i + 1]) { terms.push('не ' + stem(raw[++i])); continue }
    if (raw[i].length > 1 && !STOP.has(raw[i])) terms.push(stem(raw[i]))
  }
  if (!terms.length) return list
  const qn = norm(q)
  const pinned = DANGER.filter(([re]) => re.test(qn)).map(([, slug]) => slug)
  const has = (words: string[], text: string, t: string) => t.includes(' ') ? (' ' + text + ' ').includes(' ' + t) : words.some(w => w.startsWith(t))
  const scored = list.map(s => {
    const ru = situationBySlug(s.slug)
    const titleT = norm([s.title, ru?.title ?? ''].join(' ')), tagT = norm(SEARCH_TAGS[s.slug] ?? '')
    const bodyT = norm([s.short, s.why, ...s.now].join(' '))
    const tw = split(titleT), gw = split(tagT), bw = split(bodyT)
    let sc = 0, hits = 0
    for (const t of terms) {
      const w = has(tw, titleT, t) ? 3 : has(gw, tagT, t) ? 3 : has(bw, bodyT, t) ? 1 : -2
      sc += w; if (w > 0) hits++
    }
    for (const w of exact) if (tw.includes(w) || gw.includes(w)) sc += 1
    if (pinned.includes(s.slug)) sc += 100
    return { s, sc, hits }
  })
  return scored.filter(x => x.sc >= 100 || (x.sc > 0 && x.hits * 2 >= terms.length)).sort((a, b) => b.sc - a.sc).map(x => x.s)
}

export function situationsFor(stage: Stage | 'all', topic: Topic | 'all' = 'all') {
  const list = SITUATIONS.filter(s => (stage === 'all' || s.stages.includes(stage)) && (topic === 'all' || s.topic === topic))
  // сначала то, что «родное» для этапа, потом смежное
  return stage === 'all' ? list : list.sort((a, b) => Number(b.stages[0] === stage) - Number(a.stages[0] === stage))
}
