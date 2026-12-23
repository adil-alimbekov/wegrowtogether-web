// Сообщество: вопросы и ответы под псевдонимом, всё проходит премодерацию.
// С сервером — через функции community_* (supabase/migrations/20261214000000_community.sql).
// Без сервера (локальная сборка) — в localStorage, а вы сами себе модератор, чтобы проверить сценарий.
import { sb } from './backend'
import type { Stage } from './age'

export type CStage = Exclude<Stage, 'adult'> | 'all'
/** Города Кыргызстана для местных обсуждений (null — весь Кыргызстан). */
export const CITIES = {
  bishkek: { ru: 'Бишкек', kg: 'Бишкек' }, osh: { ru: 'Ош', kg: 'Ош' }, 'jalal-abad': { ru: 'Джалал-Абад', kg: 'Жалал-Абад' },
  karakol: { ru: 'Каракол', kg: 'Каракол' }, tokmok: { ru: 'Токмок', kg: 'Токмок' }, naryn: { ru: 'Нарын', kg: 'Нарын' },
  talas: { ru: 'Талас', kg: 'Талас' }, batken: { ru: 'Баткен', kg: 'Баткен' }, 'kara-balta': { ru: 'Кара-Балта', kg: 'Кара-Балта' },
  'cholpon-ata': { ru: 'Чолпон-Ата', kg: 'Чолпон-Ата' }, uzgen: { ru: 'Узген', kg: 'Өзгөн' }, kant: { ru: 'Кант', kg: 'Кант' },
} as const
export type City = keyof typeof CITIES
export const isCity = (c: unknown): c is City => typeof c === 'string' && c in CITIES
export const myCity = { get: (): City | null => { const c = localStorage.getItem('wgt.city'); return isCity(c) ? c : null }, set: (c: City | null) => (c ? localStorage.setItem('wgt.city', c) : localStorage.removeItem('wgt.city')) }
export type CStatus = 'pending' | 'approved' | 'rejected'
export type ReportReason = 'rude' | 'unsafe' | 'ads' | 'personal' | 'other'
export interface CPost {
  id: string; replyTo: string | null; nick: string; stage: CStage; topic: string; body: string
  status: CStatus; createdAt: string; city?: City | null; replies?: number; mine?: boolean; flags?: string[]; reports?: number; rootBody?: string | null
}
/** null — сообщество на сервере ещё не включено (нет таблиц). */
export type Result<T> = { ok: true; data: T } | { ok: false; error: 'off' | 'auth' | 'rate_limited' | 'thread_closed' | 'error' }

/** Телефон, почта, ссылка, @ник — в открытом сообществе их быть не должно. */
export const hasPII = (s: string) => /(\+?\d[\d\s()-]{7,}\d)|[\w.+-]+@[\w-]+\.\w+|https?:\/\/|www\.|(?:^|\s)@\w{3,}|t\.me\//i.test(s)

const LS = 'wgt.community'
type Row = CPost & { reportsBy?: string[] }
const demo = {
  all(): Row[] { try { return JSON.parse(localStorage.getItem(LS) || '[]') } catch { return [] } },
  save(r: Row[]) { localStorage.setItem(LS, JSON.stringify(r)) },
}
const id = () => (crypto.randomUUID?.() ?? String(Date.now()) + Math.random().toString(16).slice(2))

function fail<T>(e: { message?: string; code?: string } | null): Result<T> {
  const m = e?.message ?? ''
  if (e?.code === 'PGRST202' || e?.code === '42883' || /Could not find the function/i.test(m)) return { ok: false, error: 'off' }
  if (/not authenticated|JWT/i.test(m)) return { ok: false, error: 'auth' }
  if (/rate_limited/.test(m)) return { ok: false, error: 'rate_limited' }
  if (/thread_closed/.test(m)) return { ok: false, error: 'thread_closed' }
  return { ok: false, error: 'error' }
}
type DbRow = { id: string; reply_to?: string | null; nick: string; stage: CStage; topic: string; body: string; status: CStatus; created_at: string; replies?: number; mine?: boolean; flags?: string[]; reports?: number; root_body?: string | null; city?: string | null }
const map = (r: DbRow): CPost => ({ id: r.id, replyTo: r.reply_to ?? null, nick: r.nick, stage: r.stage, topic: r.topic, body: r.body, status: r.status, createdAt: r.created_at, replies: Number(r.replies ?? 0), mine: r.mine, flags: r.flags, reports: Number(r.reports ?? 0), rootBody: r.root_body, city: isCity(r.city) ? r.city : null })

export async function feed(stage: CStage | null, city: City | null = null): Promise<Result<CPost[]>> {
  if (!sb) {
    const all = demo.all()
    const roots = all.filter(p => !p.replyTo && (p.status === 'approved' || p.mine) && (!stage || p.stage === stage || p.stage === 'all') && (!city || p.city === city))
    return { ok: true, data: roots.map(p => ({ ...p, replies: all.filter(r => r.replyTo === p.id && r.status === 'approved').length })).sort((a, b) => b.createdAt.localeCompare(a.createdAt)) }
  }
  const v2 = await sb.rpc('community_feed_v2', { p_stage: stage, p_city: city, p_limit: 60 })
  if (!v2.error) return { ok: true, data: (v2.data as DbRow[]).map(map) }
  const f = fail<CPost[]>(v2.error)
  if (!f.ok && f.error !== 'off') return f
  // городов на сервере ещё нет — старая лента без фильтра по городу
  const { data, error } = await sb.rpc('community_feed', { p_stage: stage, p_limit: 60 })
  return error ? fail(error) : { ok: true, data: (data as DbRow[]).map(map) }
}

export async function thread(postId: string): Promise<Result<CPost[]>> {
  if (!sb) return { ok: true, data: demo.all().filter(p => (p.id === postId || p.replyTo === postId)).sort((a, b) => Number(!!a.replyTo) - Number(!!b.replyTo) || a.createdAt.localeCompare(b.createdAt)) }
  const { data, error } = await sb.rpc('community_thread', { p_id: postId })
  return error ? fail(error) : { ok: true, data: (data as DbRow[]).map(map) }
}

export async function post(p: { nick: string; stage: CStage; topic: string; body: string; replyTo?: string | null; flags?: string[]; city?: City | null }): Promise<Result<string>> {
  if (!sb) {
    const all = demo.all()
    if (all.filter(x => x.mine && Date.now() - Date.parse(x.createdAt) < 3600e3).length >= 5) return { ok: false, error: 'rate_limited' }
    if (p.replyTo && all.find(x => x.id === p.replyTo)?.status !== 'approved') return { ok: false, error: 'thread_closed' }
    const row: Row = { id: id(), replyTo: p.replyTo ?? null, nick: p.nick.trim(), stage: p.stage, topic: p.topic, body: p.body.trim(), status: 'pending', createdAt: new Date().toISOString(), mine: true, flags: p.flags ?? [], city: p.replyTo ? all.find(x => x.id === p.replyTo)?.city ?? null : p.city ?? null }
    demo.save([...all, row]); return { ok: true, data: row.id }
  }
  const args = { p_nick: p.nick, p_stage: p.stage, p_topic: p.topic, p_body: p.body, p_reply_to: p.replyTo ?? null, p_flags: p.flags ?? [] }
  const v2 = await sb.rpc('community_post_v2', { ...args, p_city: p.city ?? null })
  if (!v2.error) return { ok: true, data: v2.data as string }
  const f = fail<string>(v2.error)
  if (!f.ok && f.error !== 'off') return f
  const { data, error } = await sb.rpc('community_post', args)
  return error ? fail(error) : { ok: true, data: data as string }
}

export async function report(postId: string, reason: ReportReason): Promise<boolean> {
  if (!sb) { demo.save(demo.all().map(p => p.id === postId ? { ...p, reports: (p.reports ?? 0) + 1 } : p)); return true }
  const { error } = await sb.rpc('community_report', { p_id: postId, p_reason: reason })
  return !error
}

export async function remove(postId: string): Promise<boolean> {
  if (!sb) { demo.save(demo.all().filter(p => p.id !== postId && p.replyTo !== postId)); return true }
  const { error } = await sb.rpc('community_delete', { p_id: postId })
  return !error
}

export async function isModerator(): Promise<boolean> {
  if (!sb) return true
  const { data, error } = await sb.rpc('community_is_moderator')
  return !error && data === true
}

export async function queue(): Promise<Result<CPost[]>> {
  if (!sb) {
    const all = demo.all()
    return { ok: true, data: all.filter(p => p.status === 'pending' || (p.status === 'approved' && (p.reports ?? 0) > 0)).map(p => ({ ...p, rootBody: p.replyTo ? all.find(r => r.id === p.replyTo)?.body ?? null : null })) }
  }
  const { data, error } = await sb.rpc('community_queue')
  return error ? fail(error) : { ok: true, data: (data as DbRow[]).map(map) }
}

export async function moderate(postId: string, status: 'approved' | 'rejected'): Promise<boolean> {
  if (!sb) { demo.save(demo.all().map(p => p.id === postId ? { ...p, status, reports: status === 'approved' ? 0 : p.reports } : p)); return true }
  const { error } = await sb.rpc('community_moderate', { p_id: postId, p_status: status })
  return !error
}
