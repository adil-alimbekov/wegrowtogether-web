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
