import { generateKeyPairSync } from 'node:crypto'
import { describe, expect, it, vi } from 'vitest'
import { canonical, sign } from './finik'
import { handleFinikWebhook, handlePay } from './pay'

const kp = () => generateKeyPairSync('rsa', { modulusLength: 2048, publicKeyEncoding: { type: 'spki', format: 'pem' }, privateKeyEncoding: { type: 'pkcs1', format: 'pem' } })
const finik = kp() // «ключ Finik» для вебхуков
const ours = kp()  // наш ключ для запросов
const ENV = {
  FINIK_API_KEY: 'api-key', FINIK_ACCOUNT_ID: 'acc-1', FINIK_PRIVATE_KEY: ours.privateKey, FINIK_SANDBOX: '1',
  FINIK_PUBLIC_KEY: finik.publicKey, FINIK_WEBHOOK_SECRET: 's'.repeat(48), SUPABASE_URL: 'https://db.test', SUPABASE_ANON_KEY: 'anon',
}

function webhook(body: object, path = '/api/finik') {
  const headers = { host: 'wegrow.test', 'content-type': 'application/json', 'x-api-timestamp': '1781763261255' }
  const signature = sign(canonical('POST', path, headers, body), finik.privateKey)
  return new Request('https://wegrow.test' + path, { method: 'POST', headers: { ...headers, signature }, body: JSON.stringify(body) })
}
const paid = (over: object = {}) => ({ status: 'SUCCEEDED', amount: 968, transactionId: 'tx-1', fields: { paymentId: '11111111-1111-1111-1111-111111111111' }, data: { accountId: 'acc-1' }, ...over })

describe('/api/pay', () => {
  it('без ключей Finik оплата выключена', async () => {
    expect(await (await handlePay(new Request('https://w.test/api/pay'), {})).json()).toEqual({ enabled: false, sandbox: false })
    expect((await handlePay(new Request('https://w.test/api/pay', { method: 'POST' }), {})).status).toBe(503)
    expect(await (await handlePay(new Request('https://w.test/api/pay'), ENV)).json()).toEqual({ enabled: true, sandbox: true })
  })
  it('создаёт заказ от имени пользователя и возвращает страницу Finik', async () => {
    const f = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      const u = String(url)
      if (u.endsWith('/rpc/start_payment')) {
        expect((init!.headers as Record<string, string>).Authorization).toBe('Bearer user-jwt')
        expect(JSON.parse(String(init!.body))).toEqual({ p_tier: 'good', p_period: 'year' })
        return Response.json([{ id: 'order-1', amount: 9680 }])
      }
      expect(u).toBe('https://beta.api.acquiring.averspay.kg/v1/payment')
      const b = JSON.parse(String(init!.body))
      expect(b).toMatchObject({ Amount: 9680, PaymentId: 'order-1', RedirectUrl: 'https://wegrow.test/plans?paid=order-1', Lang: 'ky', Data: { webhookUrl: 'https://wegrow.test/api/finik', accountId: 'acc-1' } })
      return new Response(null, { status: 302, headers: { Location: 'https://qr.finik/pay/abc' } })
    })
    const req = new Request('https://wegrow.test/api/pay', { method: 'POST', headers: { Authorization: 'Bearer user-jwt' }, body: JSON.stringify({ tier: 'good', period: 'year', lang: 'kg', amount: 1 }) })
    const r = await handlePay(req, ENV, f as typeof fetch)
    expect(await r.json()).toEqual({ url: 'https://qr.finik/pay/abc', id: 'order-1' })
  })
  it('без входа и с неверным тарифом — отказ', async () => {
    expect((await handlePay(new Request('https://w.test/api/pay', { method: 'POST', body: '{}' }), ENV)).status).toBe(401)
    expect((await handlePay(new Request('https://w.test/api/pay', { method: 'POST', headers: { Authorization: 'Bearer x' }, body: JSON.stringify({ tier: 'gold', period: 'year' }) }), ENV)).status).toBe(400)
  })
})

describe('/api/finik', () => {
  it('подписанная оплата продлевает тариф через базу с секретом', async () => {
    const f = vi.fn(async (_u: string | URL | Request, init?: RequestInit) => {
      expect(JSON.parse(String(init!.body))).toEqual({ p_secret: 's'.repeat(48), p_payment_id: '11111111-1111-1111-1111-111111111111', p_transaction_id: 'tx-1', p_amount: 968 })
      return Response.json('paid')
    })
    const r = await handleFinikWebhook(webhook(paid()), ENV, f as typeof fetch)
    expect(r.status).toBe(200)
    expect(await r.json()).toEqual({ ok: true, result: 'paid' })
  })
  it('поддельная подпись и чужой счёт до базы не доходят', async () => {
    const f = vi.fn()
    const forged = webhook(paid()); const body = JSON.stringify(paid({ amount: 19360 }))
    const r1 = await handleFinikWebhook(new Request(forged.url, { method: 'POST', headers: forged.headers, body }), ENV, f as typeof fetch)
    expect(r1.status).toBe(401)
    expect((await handleFinikWebhook(webhook(paid({ data: { accountId: 'someone-else' } })), ENV, f as typeof fetch)).status).toBe(401)
    expect(f).not.toHaveBeenCalled()
  })
  it('сбой базы — не 200, чтобы Finik повторил', async () => {
    const r = await handleFinikWebhook(webhook(paid()), ENV, (async () => new Response('down', { status: 503 })) as typeof fetch)
    expect(r.status).toBe(502)
  })
})
