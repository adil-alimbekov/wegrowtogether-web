// Подстановка кыргызского перевода поверх русского контента.
import { useEffect, useSyncExternalStore } from 'react'
import { useStore } from '../lib/store'
import type { Guide, Milestone, Situation } from './types'
import { READY_AT_18, SAFETY_KIT } from '.'

type KgModule = typeof import('./kg')
let kg: KgModule | null = null
let loading: Promise<void> | null = null
const subs = new Set<() => void>()
export function loadKg() {
  loading ??= import('./kg').then(m => { kg = m; subs.forEach(f => f()) })
  return loading
}

/** Перевод, если выбран KG и он уже загружен; иначе null (показываем русский). */
export function useKg(): KgModule | null {
  const lang = useStore(s => s.lang)
  const mod = useSyncExternalStore(cb => { subs.add(cb); return () => { subs.delete(cb) } }, () => kg)
  useEffect(() => { if (lang === 'kg') void loadKg() }, [lang])
  return lang === 'kg' ? mod : null
}

export const locSituation = (s: Situation, k: KgModule | null): Situation => {
  const t = k?.SITUATIONS_KG[s.slug]
  return t ? { ...s, ...t } : s
}
export const locMilestone = (m: Milestone, k: KgModule | null): Milestone => {
  const t = k?.MILESTONES_KG[m.age]
  if (!t) return m
  return { ...m, title: t.title, lead: t.lead, parent: t.parent, watch: t.watch ?? m.watch, skills: m.skills.map((s, i) => ({ ...s, text: t.skills[i] ?? s.text })) }
}
export const locGuide = (g: Guide, k: KgModule | null): Guide => {
  const t = k?.GUIDES_KG[g.slug]
  return t ? { ...g, title: t.title, lead: t.lead, sections: t.sections } : g
}
export const locReady = (k: KgModule | null) => k?.READY_AT_18_KG ?? READY_AT_18
export const locKit = (k: KgModule | null) => k?.SAFETY_KIT_KG ?? SAFETY_KIT
