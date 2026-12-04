// Схемы редакционного контента. Тексты — черновик редакции на русском;
// перед публичным запуском их вычитывают эксперты (педиатр, детский психолог).
import type { Stage } from '../lib/age'

export type Topic =
  | 'emotions'    // эмоции и поведение
  | 'sleep'
  | 'food'
  | 'screens'     // гаджеты и экраны
  | 'school'      // учёба и уроки
  | 'trust'       // доверие и общение
  | 'safety'      // безопасность, в т.ч. в сети
  | 'body'        // тело, половое воспитание по возрасту
  | 'money'       // финансовая грамотность
  | 'independence'
  | 'family'      // братья-сёстры, бабушки, развод, правила
  | 'health'
  | 'pregnancy'

/** «Что делать, если…» — разбор одной ситуации. */
export interface Situation {
  slug: string            // латиница-через-дефис, уникальный
  stages: Stage[]         // для каких этапов актуально
  topic: Topic
  title: string           // как родитель сформулировал бы: «Ребёнок закатывает истерику в магазине»
  short: string           // одна фраза-ответ, до 140 символов
  why: string             // почему так происходит, 2–4 предложения, без обвинений
  now: string[]           // что сделать прямо сейчас, 3–6 конкретных шагов
  say: string[]           // готовые фразы, 2–4 штуки, в кавычках-«ёлочках» не нужно
  avoid: string[]         // чего не делать, 2–5 пунктов, с коротким «потому что»
  later: string[]         // что сделать потом, чтобы повторялось реже, 2–4 пункта
  specialist?: string     // когда идти к врачу/психологу/логопеду — конкретные признаки
  sources: string[]       // на что опирается: «AAP, HealthyChildren.org», «ВОЗ, 2019» и т.п.
}

/** Чему ребёнок обычно учится к возрасту — ориентир, не норматив. */
export interface Milestone {
  age: number             // лет: 0 (первый год), 1, 2 … 17
  title: string           // короткий заголовок года: «Год открытий»
  lead: string            // 1–2 предложения, что главное в этом возрасте
  skills: { area: MilestoneArea; text: string }[] // 5–8 навыков
  parent: string[]        // как родителю помочь, 3–4 пункта
  watch?: string          // когда стоит показаться специалисту
}
export type MilestoneArea = 'body' | 'speech' | 'emotions' | 'social' | 'selfcare' | 'thinking' | 'money' | 'safety' | 'digital'

/** Пошаговый гайд (детский режим на устройстве и т.п.). */
export interface Guide {
  slug: string
  title: string
  lead: string
  platform?: 'ios' | 'android' | 'any'
  minutes: number         // сколько времени займёт настройка
  sections: { title: string; steps: string[]; note?: string }[]
  sources: string[]
}

/** Кыргызский перевод ситуации (черновик, вычитывает носитель языка). */
export type SituationKg = Pick<Situation, 'title' | 'short' | 'why' | 'now' | 'say' | 'avoid' | 'later' | 'specialist'>
/** Перевод вехи года: skills в том же порядке, что в русском. */
export type MilestoneKg = { title: string; lead: string; skills: string[]; parent: string[]; watch?: string }
export type GuideKg = { title: string; lead: string; sections: { title: string; steps: string[]; note?: string }[] }

/** Идея, чем заняться с ребёнком. */
export interface Activity {
  id: string
  stages: Stage[]
  minutes: number          // 5, 10, 15, 30, 60
  place: 'home' | 'outside' | 'anywhere'
  ru: { title: string; how: string }  // how: 1–3 предложения, что делать и что это развивает
  kg: { title: string; how: string }
}

type Loc = { ru: string; kg: string }

/** Книга или материал эксперта. Только реально существующие издания. */
export interface Book {
  id: string
  title: string            // название как издано на русском (или оригинал, если перевода нет)
  author: string
  year?: number
  stages: Stage[]
  topic: Topic
  why: Loc                 // 1–2 предложения: чем полезна родителю
  kind: 'book' | 'site' | 'video'
  url?: string             // официальная страница (для site/video)
}

/** Кружок или секция: для какого характера и интересов подходит. */
export interface Club {
  id: string
  name: Loc
  minAge: number
  traits: ClubTrait[]      // какие черты/интересы ребёнка подходят
  why: Loc                 // что развивает, 1–2 предложения
  ask: Loc                 // как спросить мнение ребёнка, одна фраза
}
export type ClubTrait = 'active' | 'calm' | 'creative' | 'social' | 'shy' | 'logic' | 'music' | 'nature' | 'team' | 'solo' | 'competitive' | 'hands'

/** Семейная привычка или правило. */
export interface Habit {
  id: string
  stages: Stage[]
  kind: 'habit' | 'rule' | 'ritual'
  title: Loc
  how: Loc                 // как ввести, 1–2 предложения
}

/** Вопрос теста «под вас» (детство и опыт родителя). Без LLM, баллы по шкалам. */
export interface ParentQ {
  id: string
  text: Loc
  scale: 'warmth' | 'control' | 'stress' | 'repair' | 'support'
  reverse?: boolean        // если согласие означает меньше по шкале
}
