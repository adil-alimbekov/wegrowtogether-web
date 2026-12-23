// Связь с сервером (Supabase). Если переменные окружения не заданы, сайт работает
// в демо-режиме: всё хранится только в браузере, как раньше.
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { getState, giveConsent, hasConsent, onChange, resetAll, setState, type Child, type Consent, type State } from './store'
import { go } from './router'
import type { ParseResult } from './parser'
import type { CrisisFlag } from './crisis'

const URL_ = import.meta.env.VITE_SUPABASE_URL as string | undefined
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
export const sb: SupabaseClient | null = URL_ && KEY ? createClient(URL_, KEY, { auth: { persistSession: true, autoRefreshToken: true } }) : null
export const LIVE = !!sb
export const PHONE_AUTH = import.meta.env.VITE_PHONE_AUTH === '1'
const API = (import.meta.env.VITE_API_BASE as string | undefined) ?? ''

let familyId: string | null = null
let syncing = false // не отправлять обратно то, что только что загрузили

export type Contact = { method: 'email' | 'phone'; value: string }

/** Почему не получилось войти — чтобы показать человеку понятную причину, а не общую фразу. */
export type AuthFail = { kind: 'rate' | 'wait' | 'bad_code' | 'bad_contact' | 'offline' | 'server' | 'other'; seconds?: number }
export function authFail(e: unknown): AuthFail {
  const x = e as { status?: number; code?: string; message?: string; name?: string }
  const m = (x?.message ?? '').toLowerCase(), code = x?.code ?? ''
  const wait = m.match(/after (\d+) seconds?/)
  if (wait || code === 'over_request_rate_limit') return { kind: 'wait', seconds: wait ? Number(wait[1]) : 60 }
  if (code.startsWith('over_') || x?.status === 429 || m.includes('rate limit')) return { kind: 'rate' }
  if (code === 'otp_expired' || code === 'otp_disabled' || m.includes('token has expired') || m.includes('invalid')) return x?.status === 400 && m.includes('email') ? { kind: 'bad_contact' } : { kind: 'bad_code' }
  if (code === 'email_address_invalid' || code === 'validation_failed' || m.includes('unable to validate email')) return { kind: 'bad_contact' }
  if ((x?.status ?? 0) >= 500) return { kind: 'server' }
  if (x?.name === 'AuthRetryableFetchError' || x?.status === 0 || m.includes('failed to fetch') || m.includes('network')) return { kind: 'offline' }
  return { kind: 'other' }
}
const normPhone = (p: string) => '+' + p.replace(/\D/g, '')

export async function sendCode(c: Contact) {
  if (!sb) return
  const { error } = c.method === 'email'
    ? await sb.auth.signInWithOtp({ email: c.value.trim(), options: { shouldCreateUser: true, emailRedirectTo: location.origin + '/' } })
    : await sb.auth.signInWithOtp({ phone: normPhone(c.value), options: { shouldCreateUser: true } })
  if (error) throw error
}

export async function verifyCode(c: Contact, code: string) {
  if (!sb) return
  const { error } = c.method === 'email'
    ? await sb.auth.verifyOtp({ email: c.value.trim(), token: code, type: 'email' })
    : await sb.auth.verifyOtp({ phone: normPhone(c.value), token: code, type: 'sms' })
  if (error) throw error
  await afterSignIn()
}

// Данные регистрации (имя, согласия) ждут в браузере, пока человек не войдёт:
// по коду из письма или по ссылке, открытой в новой вкладке того же браузера.
const PENDING = 'wg_pending_reg'
type Pending = { name: string; consents: ('B' | 'C' | 'E')[] }
export function savePending(p: Pending | null) {
  if (p) localStorage.setItem(PENDING, JSON.stringify(p)); else localStorage.removeItem(PENDING)
}
function takePending(): Pending | null {
  const r = localStorage.getItem(PENDING); localStorage.removeItem(PENDING)
  try { return r ? JSON.parse(r) : null } catch { return null }
}

// Куда вернуть человека после входа (переживает переход по ссылке из письма в новой вкладке).
const RET = 'wgt.return'
export function rememberReturn(path = location.pathname + location.search) {
  if (!path.startsWith('/') || path.startsWith('//') || /^\/(login|register|status)?$/.test(path)) return
  localStorage.setItem(RET, JSON.stringify({ path, at: Date.now() }))
}
export function takeReturn(now = Date.now()): string | null {
  const r = localStorage.getItem(RET); localStorage.removeItem(RET)
  try { const v = r ? JSON.parse(r) as { path: string; at: number } : null; return v && now - v.at < 3600_000 && v.path.startsWith('/') && !v.path.startsWith('//') ? v.path : null } catch { return null }
}
/** Отправить на вход и потом вернуть сюда. */
export function loginThen(path?: string) { rememberReturn(path); go('login') }

let afterP: Promise<void> | null = null
/** После входа: загрузить семью, применить данные регистрации, уйти со страницы входа. */
export function afterSignIn() {
  afterP ??= (async () => {
    await pullAll()
    // Обе вкладки (с формой и со ссылкой из письма) видят вход, но данные регистрации
    // должна применить только одна; вторая потом перечитывает сервер.
    const apply = async () => {
      const p = takePending()
      if (p) {
        if (p.name) setState(s => (s.user ? { user: { ...s.user, name: p.name } } : {}))
        for (const t of p.consents) if (!hasConsent(getState(), t)) giveConsent(t)
        await queue
      }
      return p
    }
    const p = navigator.locks ? await navigator.locks.request('wg_pending', apply) : await apply()
    if (!p && !hasConsent(getState(), 'B')) await pullAll()
    const h = location.hash
    if (h.includes('=')) history.replaceState(null, '', location.pathname + location.search)
    const join = pendingJoin.get()
    if (join) {
      try { await acceptInvite(join); go('today', { replace: true }) } catch { go('join/' + join, { replace: true }) }
      return
    }
    const path = location.pathname.replace(/^\/+|\/+$/g, '')
    if (['', 'login', 'register'].includes(path) || h.includes('=')) {
      const ret = getState().onboarded ? takeReturn() : null
      go(ret ?? (getState().onboarded ? 'today' : 'status'), { replace: true })
    }
  })().finally(() => { setTimeout(() => { afterP = null }, 2000) })
  return afterP
}

/** Загружает всё про семью с сервера в локальное состояние. */
export async function pullAll() {
  if (!sb) return
  const { data: u } = await sb.auth.getUser()
  if (!u.user) return
  const { data: fid, error } = await sb.rpc('ensure_family')
  if (error) throw error
  familyId = fid as string
  const [p, ch, pg, cs, fb, ev, tl, pl] = await Promise.all([
    sb.from('profiles').select('*').eq('user_id', u.user.id).single(),
    sb.from('children').select('*').eq('family_id', familyId).order('created_at'),
    sb.from('pregnancies').select('*').eq('family_id', familyId).maybeSingle(),
    sb.from('consents').select('*').order('given_at'),
    sb.from('tip_feedback').select('tip_id,kind'),
    sb.from('family_events').select('*').eq('family_id', familyId).order('day'),
    sb.from('time_log').select('day,minutes,what').eq('user_id', u.user.id),
    sb.rpc('my_plan'),
  ])
  const prof = p.data
  syncing = true
  setState(s => ({
    live: true,
    user: { name: prof?.display_name ?? s.user?.name ?? '', contact: u.user!.email ?? u.user!.phone ?? '', method: u.user!.email ? 'email' : 'phone', createdAt: u.user!.created_at },
    lang: prof?.lang ?? s.lang,
    status: prof?.status ?? undefined,
    onboarded: !!prof?.onboarded,
    children: (ch.data ?? []).map(c => ({ id: c.id, name: c.display_name, birthYear: c.birth_year, birthMonth: c.birth_month, sex: c.sex ?? undefined, traits: c.traits ?? undefined })),
    pregnancy: pg.data ? { dueYear: pg.data.due_year, dueMonth: pg.data.due_month, firstChild: pg.data.first_child ?? undefined } : undefined,
    consents: mergeConsents((cs.data ?? []).map(c => ({ type: c.type, version: c.version, lang: c.lang, at: c.given_at, withdrawnAt: c.withdrawn_at ?? undefined })), s.consents),
    profile: {
      concerns: prof?.concerns ?? [], caregivers: prof?.caregivers ?? [], goals: prof?.goals ?? [], missing: prof?.missing ?? [],
      weekdayMin: prof?.weekday_min ?? undefined, weekendMin: prof?.weekend_min ?? undefined, screenMin: prof?.screen_min ?? undefined,
      snoozedUntil: prof?.snoozed_until ?? undefined,
    },
    feedback: Object.fromEntries((fb.data ?? []).map(f => [f.tip_id, f.kind])),
    // если таблиц календаря ещё нет на сервере, оставляем то, что есть в браузере
    events: ev.error ? s.events : (ev.data ?? []).map(e => ({ id: e.id, title: e.title, day: e.day, time: e.at_time ?? undefined, kind: e.kind, repeat: e.repeat, childId: e.child_id ?? undefined, note: e.note ?? undefined })),
    timeLog: tl.error ? s.timeLog : Object.fromEntries((tl.data ?? []).map(x => [x.day, { minutes: x.minutes, what: x.what ?? [] }])),
    // тариф решает только сервер; если таблицы тарифов ещё нет — всё бесплатно
    plan: planFromServer(pl.error ? null : pl.data),
  }))
  syncing = false
}

export function planFromServer(rows: unknown): State['plan'] {
  const r = (Array.isArray(rows) ? rows[0] : rows) as { tier?: string; until?: string | null } | null | undefined
  if (!r || (r.tier !== 'good' && r.tier !== 'best')) return undefined
  return { tier: r.tier, until: r.until ?? undefined }
}

// Согласие A (cookies) живёт в браузере до входа, остальные — на сервере.
function mergeConsents(server: Consent[], local: Consent[]) {
  const out = [...server]
  for (const c of local) if (c.type === 'A' && !out.some(x => x.type === 'A')) out.push(c)
  return out
}

/** Согласия, данные до входа (галочки на экране регистрации), записываются на сервер после входа. */
export async function pushConsents(list: Consent[]) {
  if (!sb) return
  const { data: u } = await sb.auth.getUser()
  if (!u.user || !list.length) return
  const { error } = await sb.from('consents').insert(list.map(c => ({ user_id: u.user!.id, type: c.type, version: c.version, lang: c.lang })))
  if (error) throw error
}

export async function deleteAccount() {
  if (sb) {
    const { error } = await sb.rpc('delete_my_account')
    if (error) throw error
    await sb.auth.signOut()
  }
  familyId = null
  resetAll()
}

export async function signOut() {
  if (sb) await sb.auth.signOut()
  familyId = null
  resetAll()
}

export async function logCrisis(flags: CrisisFlag[]) {
  if (!sb || !flags.length) return
  const { data: u } = await sb.auth.getUser()
  if (!u.user) return
  // Только тип и время, без цитаты (спецификация, раздел 6).
  await sb.from('crisis_events').insert(flags.map(f => ({ user_id: u.user!.id, flag: f.type, severity: f.severity })))
}

/** Разбор рассказа на сервере (Claude). Возвращает null, если сервер недоступен — тогда работает локальный разбор. */
export async function parseRemote(text: string, mode: State['status']): Promise<ParseResult | null> {
  if (!sb) return null
  const { data } = await sb.auth.getSession()
  const token = data.session?.access_token
  if (!token) return null
  const ctrl = new AbortController(); const timer = setTimeout(() => ctrl.abort(), 12_000)
  try {
    const r = await fetch(`${API}/api/parse`, { method: 'POST', signal: ctrl.signal, headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` }, body: JSON.stringify({ text, mode }) })
    if (!r.ok) return null
    const j = await r.json()
    return j.result as ParseResult
  } catch { return null } finally { clearTimeout(timer) }
}

// ——— синхронизация изменений ———
const childRow = (c: Child) => ({ id: c.id, family_id: familyId, display_name: c.name, birth_year: c.birthYear, birth_month: c.birthMonth, sex: c.sex ?? null, traits: c.traits ?? null })
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
export const syncErrors = { last: '' }

async function push(prev: State, next: State) {
  if (!sb || !next.live || !familyId) return
  const uid = (await sb.auth.getUser()).data.user?.id
  if (!uid) return
  const ops: PromiseLike<{ error: unknown }>[] = []
  if (prev.user?.name !== next.user?.name || prev.lang !== next.lang || prev.status !== next.status || prev.onboarded !== next.onboarded || !same(prev.profile, next.profile)) {
    const p = next.profile
    ops.push(sb.from('profiles').update({
      display_name: next.user?.name ?? null, lang: next.lang, status: next.status ?? null, onboarded: next.onboarded,
      concerns: p.concerns, caregivers: p.caregivers, goals: p.goals, missing: p.missing,
      weekday_min: p.weekdayMin ?? null, weekend_min: p.weekendMin ?? null, screen_min: p.screenMin ?? null, snoozed_until: p.snoozedUntil ?? null,
    }).eq('user_id', uid))
  }
  if (!same(prev.children, next.children)) {
    const changed = next.children.filter(c => !same(c, prev.children.find(x => x.id === c.id)))
    const removed = prev.children.filter(c => !next.children.some(x => x.id === c.id)).map(c => c.id)
    if (changed.length) ops.push(sb.from('children').upsert(changed.map(childRow)))
    if (removed.length) ops.push(sb.from('children').delete().in('id', removed))
  }
  if (!same(prev.pregnancy, next.pregnancy)) {
    ops.push(next.pregnancy
      ? sb.from('pregnancies').upsert({ family_id: familyId, due_year: next.pregnancy.dueYear, due_month: next.pregnancy.dueMonth, first_child: next.pregnancy.firstChild ?? null })
      : sb.from('pregnancies').delete().eq('family_id', familyId))
  }
  if (!same(prev.consents, next.consents)) {
    for (const c of next.consents) {
      if (c.type === 'A') continue
      const old = prev.consents.find(x => x.type === c.type && x.at === c.at)
      if (!old) ops.push(sb.from('consents').insert({ user_id: uid, type: c.type, version: c.version, lang: c.lang }))
      else if (c.withdrawnAt && !old.withdrawnAt) ops.push(sb.from('consents').update({ withdrawn_at: c.withdrawnAt }).eq('user_id', uid).eq('type', c.type).is('withdrawn_at', null))
    }
  }
  if (!same(prev.feedback, next.feedback)) {
    for (const [id, kind] of Object.entries(next.feedback)) if (prev.feedback[id] !== kind) ops.push(sb.from('tip_feedback').upsert({ user_id: uid, tip_id: id, kind }))
    const gone = Object.keys(prev.feedback).filter(id => !(id in next.feedback))
    if (gone.length) ops.push(sb.from('tip_feedback').delete().eq('user_id', uid).in('tip_id', gone))
  }
  if (!same(prev.events, next.events)) {
    const changed = next.events.filter(e => !same(e, prev.events.find(x => x.id === e.id)))
    const removed = prev.events.filter(e => !next.events.some(x => x.id === e.id)).map(e => e.id)
    if (changed.length) ops.push(sb.from('family_events').upsert(changed.map(e => ({ id: e.id, family_id: familyId, child_id: e.childId ?? null, title: e.title, day: e.day, at_time: e.time ?? null, kind: e.kind, repeat: e.repeat, note: e.note ?? null }))))
    if (removed.length) ops.push(sb.from('family_events').delete().in('id', removed))
  }
  if (!same(prev.timeLog, next.timeLog)) {
    for (const [day, e] of Object.entries(next.timeLog)) if (!same(e, prev.timeLog[day])) ops.push(sb.from('time_log').upsert({ user_id: uid, day, minutes: e.minutes, what: e.what }))
    const gone = Object.keys(prev.timeLog).filter(d => !(d in next.timeLog))
    if (gone.length) ops.push(sb.from('time_log').delete().eq('user_id', uid).in('day', gone))
  }
  const res = await Promise.all(ops)
  const err = res.find(r => r.error)?.error as { message?: string } | undefined
  if (err) { syncErrors.last = err.message ?? 'sync error'; console.error('sync', err) }
}

let queue = Promise.resolve()
export function startSync() {
  if (!sb) return
  onChange((prev, next) => {
    if (syncing) return // это данные, только что пришедшие с сервера
    queue = queue.then(() => push(prev, next)).catch(e => console.error(e))
  })
  // Ссылка из письма устарела или уже использована
  if (/error_code=/.test(location.hash)) history.replaceState(null, '', '/login?expired')
  sb.auth.onAuthStateChange((ev, session) => {
    if (ev === 'SIGNED_IN' && session && !getState().live) setTimeout(() => afterSignIn().catch(e => console.error(e)), 0)
  })
  sb.auth.getSession().then(({ data }) => { if (data.session) afterSignIn().catch(e => console.error(e)) })
}
export const waitSync = () => queue
export { getState }

export type BetaFeedback = { kind: 'bug' | 'idea' | 'like' | 'content'; message: string; page?: string; contact?: string; lang: 'ru' | 'kg' }
/** Отзыв тестера. Без сервера (демо) — копится в браузере, чтобы не потерять. */
export async function sendBetaFeedback(f: BetaFeedback): Promise<boolean> {
  const row = { ...f, device: navigator.userAgent.slice(0, 300) }
  if (!sb) {
    const q = JSON.parse(localStorage.getItem('wgt.beta') || '[]'); q.push({ ...row, at: new Date().toISOString() })
    localStorage.setItem('wgt.beta', JSON.stringify(q)); return true
  }
  const { error } = await sb.from('beta_feedback').insert(row)
  return !error
}

// ——— «Семья вместе»: приглашение взрослых по ссылке ———
export type Member = { userId: string; name: string; role: 'parent' | 'caregiver'; isMe: boolean; since: string }
const JOIN = 'wg_join'
export const pendingJoin = { get: () => localStorage.getItem(JOIN), set: (c: string | null) => (c ? localStorage.setItem(JOIN, c) : localStorage.removeItem(JOIN)) }

/** null — функция на сервере ещё не установлена (миграция family_invites не выполнена). */
export async function familyMembers(): Promise<Member[] | null> {
  if (!sb) return []
  const { data, error } = await sb.rpc('my_family_members')
  if (error) return null
  return (data ?? []).map((m: { user_id: string; name: string; role: Member['role']; is_me: boolean; since: string }) => ({ userId: m.user_id, name: m.name, role: m.role, isMe: m.is_me, since: m.since }))
}
export async function createInvite(role: Member['role']): Promise<string> {
  if (!sb) throw new Error('offline')
  const { data, error } = await sb.rpc('create_family_invite', { p_role: role })
  if (error) throw new Error(error.message)
  return data as string
}
export async function peekInvite(code: string): Promise<{ inviter: string; role: Member['role']; valid: boolean } | null> {
  if (!sb) return null
  const { data, error } = await sb.rpc('peek_family_invite', { p_code: code })
  if (error || !data?.length) return null
  return data[0]
}
/** Принять приглашение и загрузить общую семью. Ошибка: invite_invalid | invite_used | own_family_has_data | другое. */
export async function acceptInvite(code: string): Promise<void> {
  if (!sb) throw new Error('offline')
  const { error } = await sb.rpc('accept_family_invite', { p_code: code })
  if (error) {
    const m = ['invite_invalid', 'invite_used', 'own_family_has_data'].find(k => error.message.includes(k))
    throw new Error(m ?? 'error')
  }
  pendingJoin.set(null)
  await pullAll()
  if (!getState().onboarded) setState({ onboarded: true }) // у общей семьи уже есть профиль детей
}
export async function leaveFamily() {
  if (!sb) return
  const { error } = await sb.rpc('leave_family')
  if (error) throw new Error(error.message.includes('last_member') ? 'last_member' : 'error')
  familyId = null
  await pullAll()
}

// ── Оплата тарифа (Finik). Сервер решает цену и продлевает тариф по уведомлению Finik.
export async function payEnabled(): Promise<boolean> {
  if (!sb) return false
  try { const r = await fetch('/api/pay', { cache: 'no-store' }); return r.ok && !!(await r.json()).enabled } catch { return false }
}
export type PayError = 'auth' | 'rate' | 'no_family' | 'finik' | 'offline' | 'other'
export async function startPay(tier: 'good' | 'best', period: 'month' | 'year', lang: 'ru' | 'kg'): Promise<{ url: string } | { error: PayError }> {
  if (!sb) return { error: 'other' }
  const { data } = await sb.auth.getSession()
  const token = data.session?.access_token
  if (!token) return { error: 'auth' }
  try {
    const r = await fetch('/api/pay', { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ tier, period, lang }) })
    const j = await r.json().catch(() => ({})) as { url?: string; error?: string }
    if (j.url) return { url: j.url }
    return { error: (['auth', 'rate', 'no_family', 'finik'] as const).find(x => x === j.error) ?? 'other' }
  } catch { return { error: 'offline' } }
}
/** pending | paid | short | null (нет такого заказа). После 'paid' тариф подтягивается заново. */
export async function paymentStatus(id: string): Promise<string | null> {
  if (!sb) return null
  const { data, error } = await sb.rpc('payment_status', { p_id: id })
  if (error) return null
  if (data === 'paid') await pullAll().catch(() => {})
  return (data as string | null) ?? null
}

// ── Панель владельца (/admin). Всё проверяет база: не-админ получает «forbidden».
export async function adminIs(): Promise<boolean> {
  if (!sb) return false
  const { data, error } = await sb.rpc('admin_is')
  return !error && data === true
}
export type AdminStats = Record<'users' | 'users_7d' | 'onboarded' | 'families' | 'children' | 'pregnancies' | 'plans_good' | 'plans_best' | 'paid_30d' | 'feedback' | 'feedback_7d' | 'community_pending', number>
export type AdminFeedback = { created_at: string; kind: string; message: string; page: string | null; contact: string | null; lang: string | null; email: string | null }
export type AdminPayment = { created_at: string; tier: string; period: string; amount: number; status: string; paid_at: string | null; email: string | null }
export type AdminSub = { tier: string; starts_at: string; until: string | null; source: string; note: string | null; emails: string | null }
async function rpc<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  if (!sb) throw new Error('offline')
  const { data, error } = await sb.rpc(fn, args)
  if (error) throw error
  return data as T
}
export const adminStats = () => rpc<AdminStats>('admin_stats')
export const adminFeedback = (limit = 100) => rpc<AdminFeedback[]>('admin_feedback', { p_limit: limit })
export const adminPayments = (limit = 100) => rpc<AdminPayment[]>('admin_payments', { p_limit: limit })
export const adminSubs = () => rpc<AdminSub[]>('admin_subscriptions')
export const adminGrant = (email: string, tier: 'good' | 'best', days: number | null, note?: string) => rpc<string>('admin_grant', { p_email: email, p_tier: tier, p_days: days, p_note: note || null })
export const adminRevoke = (email: string) => rpc<number>('admin_revoke', { p_email: email })
