// Тарифы: Бесплатно / Хорошие родители / Лучшие родители.
// Решение Adil 2026-12-13. Оплата (Finik, QR) подключается позже; до этого —
// 14 дней «Лучших родителей» бесплатно и заявка «Хочу» на странице тарифов.
import { setState, useStore, type State } from './store'

export type Plan = 'free' | 'good' | 'best'
export const RANK: Record<Plan, number> = { free: 0, good: 1, best: 2 }
export const PRICE: Record<Exclude<Plan, 'free'>, { month: number; year: number }> = {
  good: { month: 968, year: 9680 },
  best: { month: 1936, year: 19360 },
}
export const TRIAL_DAYS = 14

/** Что открыто в каком тарифе. SOS, гайды по безопасности гаджетов и библиотека — всегда бесплатно. */
export type Feature =
  | 'situations_all' | 'growth_7plus' | 'ready18' | 'calendar' | 'time' | 'ideas_all'
  | 'habits' | 'clubs' | 'parent_test' | 'second_parent'
  | 'kids_mode' | 'path' | 'caregivers' | 'voice_plan' | 'community'
export const FEATURE_PLAN: Record<Feature, Plan> = {
  situations_all: 'good', growth_7plus: 'good', ready18: 'good', calendar: 'good', time: 'good', ideas_all: 'good',
  habits: 'good', clubs: 'good', parent_test: 'good', second_parent: 'good',
  kids_mode: 'best', path: 'best', caregivers: 'best', voice_plan: 'best', community: 'best',
}

/** 10 бесплатных разборов: самые частые по всем возрастам и все, где речь о здоровье и безопасности. */
export const FREE_SITUATIONS = new Set([
  'fear-of-childbirth', 'baby-has-fever', 'child-fell-and-hit-head', 'toddler-wakes-at-night', 'tantrum-in-store',
  'does-not-listen-first-time', 'ne-hochet-delat-uroki', 'podrostok-grubit',
  'perepiska-s-neznakomym-vzroslym-gruming', 'samopovrezhdenie-ne-hochu-zhit',
])
/** 10 бесплатных идей: по две на каждый этап. */
export const FREE_IDEAS = new Set([
  'pre-walk-talk', 'pre-letter-to-baby', 'baby-peekaboo', 'baby-name-everything', 'kid-guess-feeling',
  'kid-park-treasure', 'school-board-games', 'school-question-jar', 'teen-phone-free-walk', 'teen-late-tea',
])
export const FREE_GROWTH_MAX_AGE = 6 // открыто «с рождения до 7 лет»: годы 0–6

export function activePlan(s: Pick<State, 'plan'>, now = Date.now()): Plan {
  const p = s.plan
  if (!p) return 'free'
  if (p.until && Date.parse(p.until) < now) return 'free'
  return p.tier
}
export function trialLeft(s: Pick<State, 'plan'>, now = Date.now()): number {
  const p = s.plan
  if (!p?.trial || !p.until) return 0
  return Math.max(0, Math.ceil((Date.parse(p.until) - now) / 864e5))
}
export const can = (s: Pick<State, 'plan'>, f: Feature) => RANK[activePlan(s)] >= RANK[FEATURE_PLAN[f]]
export const canSituation = (s: Pick<State, 'plan'>, slug: string) => FREE_SITUATIONS.has(slug) || can(s, 'situations_all')
export const canIdea = (s: Pick<State, 'plan'>, id: string) => FREE_IDEAS.has(id) || can(s, 'ideas_all')
export const canGrowth = (s: Pick<State, 'plan'>, age: number | 'ready') =>
  age === 'ready' ? can(s, 'ready18') : age <= FREE_GROWTH_MAX_AGE || can(s, 'growth_7plus')

export function useCan(f: Feature) { return useStore(s => can(s, f)) }
export function usePlan() { return useStore(s => activePlan(s)) }

/** Пробный период: один раз на этот браузер. */
export function startTrial() {
  setState(s => (s.trialUsed ? {} : { trialUsed: true, plan: { tier: 'best', trial: true, until: new Date(Date.now() + TRIAL_DAYS * 864e5).toISOString() } }))
}
