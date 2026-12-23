// /api/pay — создать оплату тарифа; /api/finik — принять уведомление Finik об оплате.
// Ключи Finik и секрет вебхука живут только в переменных Vercel.
import { createPayment, finikConfig, parseWebhook } from './finik.js'

type Env = Record<string, string | undefined>
const URL_FALLBACK = 'https://kubowpswicqisqscbbgz.supabase.co'
const KEY_FALLBACK = 'sb_publishable_iyM1oKBEbooH6wb6vmm7hQ_DHz4zoNH' // публичный ключ сайта
const supa = (env: Env) => ({
  url: (env.SUPABASE_URL || env.VITE_SUPABASE_URL || URL_FALLBACK).trim().replace(/\/+$/, ''),
  key: (env.SUPABASE_ANON_KEY || env.VITE_SUPABASE_ANON_KEY || KEY_FALLBACK).trim(),
})
const site = (req: Request, env: Env) => (env.SITE_URL?.trim() || new URL(req.url).origin).replace(/\/+$/, '')
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } })

const NAMES = { good: { ru: 'Хорошие родители', ky: 'Жакшы ата-эне' }, best: { ru: 'Лучшие родители', ky: 'Мыкты ата-эне' } }

/** GET: включена ли оплата. POST {tier, period, lang} с токеном пользователя: ссылка на оплату Finik. */
export async function handlePay(req: Request, env: Env = process.env, f: typeof fetch = fetch): Promise<Response> {
  const cfg = finikConfig(env)
  const ready = !!(cfg && env.FINIK_WEBHOOK_SECRET)
  if (req.method === 'GET') return json({ enabled: ready, sandbox: !!cfg?.sandbox })
  if (!ready || !cfg) return json({ error: 'not_configured' }, 503)
  const token = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '')
  if (!token) return json({ error: 'auth' }, 401)
  const b = await req.json().catch(() => null) as { tier?: string; period?: string; lang?: string } | null
  const tier = b?.tier === 'good' || b?.tier === 'best' ? b.tier : null
  const period = b?.period === 'month' || b?.period === 'year' ? b.period : null
  if (!tier || !period) return json({ error: 'bad_plan' }, 400)
  const lang = b?.lang === 'kg' || b?.lang === 'ky' ? 'ky' : 'ru'

  // Заказ создаётся от имени пользователя: сервер не видит чужих семей, цену берёт база.
  const { url, key } = supa(env)
  const r = await f(`${url}/rest/v1/rpc/start_payment`, {
    method: 'POST',
    headers: { apikey: key, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ p_tier: tier, p_period: period }),
  })
  if (r.status === 401) return json({ error: 'auth' }, 401)
  const rows = await r.json().catch(() => null) as { id: string; amount: number }[] | { message?: string } | null
  if (!r.ok || !Array.isArray(rows) || !rows[0]) {
    const msg = (rows as { message?: string } | null)?.message ?? ''
    return json({ error: /too many/.test(msg) ? 'rate' : /no family/.test(msg) ? 'no_family' : 'order' }, r.ok ? 500 : r.status === 400 ? 429 : 502)
  }
  const { id, amount } = rows[0]
  const base = site(req, env)
  const months = period === 'year' ? (lang === 'ky' ? '1 жыл' : '1 год') : (lang === 'ky' ? '1 ай' : '1 месяц')
  try {
    const payUrl = await createPayment(cfg, {
      amount, paymentId: id, lang,
      description: `WeGrowTogether: ${NAMES[tier][lang]}, ${months}`,
      redirectUrl: `${base}/plans?paid=${id}`,
      webhookUrl: `${base}/api/finik`,
    }, f)
    return json({ url: payUrl, id })
  } catch (e) {
    console.error('finik create', (e as Error).message)
    return json({ error: 'finik' }, 502)
  }
}

/** Вебхук Finik: проверка подписи и счёта, затем продление тарифа в базе (повтор безопасен). */
export async function handleFinikWebhook(req: Request, env: Env = process.env, f: typeof fetch = fetch): Promise<Response> {
  const cfg = finikConfig(env)
  const secret = env.FINIK_WEBHOOK_SECRET?.trim()
  if (!cfg || !secret) return json({ error: 'not_configured' }, 503)
  const raw = await req.text()
  const headers: Record<string, string> = {}
  req.headers.forEach((v, k) => { headers[k] = v })
  if (!headers.host) headers.host = new URL(req.url).host
  const path = new URL(req.url).pathname
  const w = parseWebhook(cfg, raw, headers, path)
  if (!w.ok) { console.warn('finik webhook refused', w.why); return json({ error: w.why }, w.why === 'json' ? 400 : 401) }
  if (!w.paid || !w.paymentId) return json({ ok: true, ignored: true })
  const { url, key } = supa(env)
  const r = await f(`${url}/rest/v1/rpc/finik_paid`, {
    method: 'POST',
    headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ p_secret: secret, p_payment_id: w.paymentId, p_transaction_id: w.transactionId, p_amount: w.amount }),
  })
  // Не 200 — Finik повторит позже (сначала через минуту, потом реже), так что сбой базы не теряет оплату.
  if (!r.ok) { console.error('finik_paid', r.status, (await r.text().catch(() => '')).slice(0, 200)); return json({ error: 'db' }, 502) }
  const result = await r.json().catch(() => '')
  if (result === 'short' || result === 'unknown') console.warn('finik payment', result, w.paymentId)
  return json({ ok: true, result })
}
