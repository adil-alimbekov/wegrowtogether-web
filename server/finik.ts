// Finik (finik.kg, эквайринг AversPay): оплата по QR в сомах.
// Документация: https://www.finik.kg/documentation/web-sdk/
// Подпись: RSA-SHA256 (PKCS#1 v1.5) над канонической строкой
//   <метод в нижнем регистре>\n<путь>\nhost:<Host>&<x-api-* по алфавиту, name:value через &>\n[<query>\n]<тело JSON: ключи верхнего уровня по алфавиту>
// Сверено с примером подписанного вебхука из документации Finik (см. finik.test.ts).
import { createPrivateKey, createPublicKey, createSign, createVerify } from 'node:crypto'

export const PROD_HOST = 'api.acquiring.averspay.kg'
export const SANDBOX_HOST = 'beta.api.acquiring.averspay.kg'

// Публичные ключи Finik для проверки вебхуков (Справочник → публичные ключи).
export const PROD_PUBLIC_KEY = `-----BEGIN PUBLIC KEY-----
MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAuF/PUmhMPPidcMxhZBPb
BSGJoSphmCI+h6ru8fG8guAlcPMVlhs+ThTjw2LHABvciwtpj51ebJ4EqhlySPyT
hqSfXI6Jp5dPGJNDguxfocohaz98wvT+WAF86DEglZ8dEsfoumojFUy5sTOBdHEu
g94B4BbrJvjmBa1YIx9Azse4HFlWhzZoYPgyQpArhokeHOHIN2QFzJqeriANO+wV
aUMta2AhRVZHbfyJ36XPhGO6A5FYQWgjzkI65cxZs5LaNFmRx6pjnhjIeVKKgF99
4OoYCzhuR9QmWkPl7tL4Kd68qa/xHLz0Psnuhm0CStWOYUu3J7ZpzRK8GoEXRcr8
tQIDAQAB
-----END PUBLIC KEY-----`
export const SANDBOX_PUBLIC_KEY = `-----BEGIN PUBLIC KEY-----
MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAwlrlKz/8gLWd1ARWGA/8
o3a3Qy8G+hPifyqiPosiTY6nCHovANMIJXk6DH4qAqqZeLu8pLGxudkPbv8dSyG7
F9PZEAryMPzjoB/9P/F6g0W46K/FHDtwTM3YIVvstbEbL19m8yddv/xCT9JPPJTb
LsSTVZq5zCqvKzpupwlGS3Q3oPyLAYe+ZUn4Bx2J1WQrBu3b08fNaR3E8pAkCK27
JqFnP0eFfa817VCtyVKcFHb5ij/D0eUP519Qr/pgn+gsoG63W4pPHN/pKwQUUiAy
uLSHqL5S2yu1dffyMcMVi9E/Q2HCTcez5OvOllgOtkNYHSv9pnrMRuws3u87+hNT
ZwIDAQAB
-----END PUBLIC KEY-----`

type Headers_ = Record<string, string | undefined>
const pem = (v: string) => v.replace(/\\n/g, '\n').trim()

export function canonical(method: string, path: string, headers: Headers_, body: unknown, query?: Record<string, string | null>): string {
  const host = Object.entries(headers).find(([k]) => k.toLowerCase() === 'host')?.[1]
  if (!host) throw new Error('Host header required')
  const api = Object.entries(headers)
    .filter(([k, v]) => k.toLowerCase().startsWith('x-api-') && v != null)
    .map(([k, v]) => [k.toLowerCase(), String(v)] as const)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
  const parts = [method.toLowerCase(), decodeURIComponent(path || ''), [`host:${host}`, ...api.map(([k, v]) => `${k}:${v}`)].join('&')]
  if (query && Object.keys(query).length) {
    const enc = (s: string) => encodeURIComponent(decodeURIComponent(s)).replace(/[!'()*]/g, c => '%' + c.charCodeAt(0).toString(16).toUpperCase())
    parts.push(Object.keys(query).sort().map(k => `${enc(k)}=${enc(query[k] ?? '')}`).join('&'))
  }
  const b = body && typeof body === 'object' && Object.keys(body).length ? body as Record<string, unknown> : null
  parts.push(b ? JSON.stringify(Object.fromEntries(Object.keys(b).sort().map(k => [k, b[k]]))) : '')
  return parts.join('\n')
}

export function sign(data: string, privateKey: string): string {
  return createSign('RSA-SHA256').update(data, 'utf8').sign(createPrivateKey(pem(privateKey)), 'base64')
}

export function verify(data: string, signature: string, publicKey: string): boolean {
  try { return createVerify('RSA-SHA256').update(data, 'utf8').verify(createPublicKey(pem(publicKey)), signature, 'base64') } catch { return false }
}

export type FinikConfig = { apiKey: string; accountId: string; privateKey: string; sandbox: boolean; publicKey?: string }

export function finikConfig(env: Record<string, string | undefined> = process.env): FinikConfig | null {
  const apiKey = env.FINIK_API_KEY?.trim(), accountId = env.FINIK_ACCOUNT_ID?.trim(), privateKey = env.FINIK_PRIVATE_KEY?.trim()
  if (!apiKey || !accountId || !privateKey) return null
  return { apiKey, accountId, privateKey, sandbox: env.FINIK_SANDBOX === '1' || env.FINIK_SANDBOX === 'true', publicKey: env.FINIK_PUBLIC_KEY?.trim() || undefined }
}

export type NewPayment = { amount: number; paymentId: string; description: string; redirectUrl: string; webhookUrl: string; lang?: 'ru' | 'ky' }

/** Готовит подписанный запрос «создать оплату». Finik отвечает 302 со страницей оплаты в Location. */
export function paymentRequest(cfg: FinikConfig, p: NewPayment, now = Date.now()) {
  if (!Number.isInteger(p.amount) || p.amount <= 0) throw new Error('amount must be whole som')
  const host = cfg.sandbox ? SANDBOX_HOST : PROD_HOST
  const body = {
    Amount: p.amount,
    CardType: 'FINIK_QR',
    Data: { accountId: cfg.accountId, description: p.description, name_en: 'WeGrowTogether', webhookUrl: p.webhookUrl },
    Lang: p.lang ?? 'ru',
    PaymentId: p.paymentId,
    RedirectUrl: p.redirectUrl,
  }
  const ts = String(now)
  const signature = sign(canonical('POST', '/v1/payment', { Host: host, 'x-api-key': cfg.apiKey, 'x-api-timestamp': ts }, body), cfg.privateKey)
  return {
    url: `https://${host}/v1/payment`,
    init: {
      method: 'POST',
      redirect: 'manual' as const,
      headers: { 'content-type': 'application/json', 'x-api-key': cfg.apiKey, 'x-api-timestamp': ts, signature },
      body: JSON.stringify(body), // ключи уже по алфавиту — ровно то, что подписано
    },
  }
}

export async function createPayment(cfg: FinikConfig, p: NewPayment, f: typeof fetch = fetch): Promise<string> {
  const { url, init } = paymentRequest(cfg, p)
  const r = await f(url, init)
  const loc = r.headers.get('location')
  if (r.status >= 300 && r.status < 400 && loc) return loc
  if (r.ok) { const j = await r.json().catch(() => null) as { paymentUrl?: string } | null; if (j?.paymentUrl) return j.paymentUrl }
  const err = await r.text().catch(() => '')
  throw new Error(`finik ${r.status}: ${err.slice(0, 200)}`)
}

export type WebhookResult =
  | { ok: false; why: 'signature' | 'account' | 'json' }
  | { ok: true; paid: boolean; paymentId: string; transactionId: string; amount: number }

/** Проверяет вебхук Finik. path — публичный путь, который вызвал Finik (например /api/finik). */
export function parseWebhook(cfg: Pick<FinikConfig, 'accountId' | 'sandbox' | 'publicKey'>, raw: string, headers: Headers_, path: string): WebhookResult {
  let data: Record<string, unknown>
  try { data = JSON.parse(raw || '{}'); if (!data || typeof data !== 'object' || Array.isArray(data)) throw 0 } catch { return { ok: false, why: 'json' } }
  const sig = Object.entries(headers).find(([k]) => k.toLowerCase() === 'signature')?.[1]
  let canon = ''
  try { canon = canonical('POST', path, headers, data) } catch { return { ok: false, why: 'signature' } }
  if (!sig || !verify(canon, sig, cfg.publicKey ?? (cfg.sandbox ? SANDBOX_PUBLIC_KEY : PROD_PUBLIC_KEY))) return { ok: false, why: 'signature' }
  // Один ключ Finik подписывает вебхуки всех продавцов: подпись значит «от Finik», а не «оплачено нам».
  const extra = (data.data ?? {}) as { accountId?: string }
  if (String(extra.accountId ?? '') !== cfg.accountId) return { ok: false, why: 'account' }
  const fields = (data.fields ?? {}) as { paymentId?: string }
  return {
    ok: true,
    paid: String(data.status ?? '').toLowerCase() === 'succeeded' || String(data.status ?? '').toLowerCase() === 'success',
    paymentId: String(fields.paymentId ?? data.paymentId ?? ''),
    transactionId: String(data.transactionId ?? data.id ?? ''),
    amount: Number(data.amount ?? 0),
  }
}
