import { afterEach, describe, expect, it, vi } from 'vitest'
import { handleKeepalive } from './keepalive'

afterEach(() => vi.unstubAllGlobals())

describe('keepalive', () => {
  it('убирает пробелы и перевод строки из переменных Vercel', async () => {
    const seen: string[] = []
    vi.stubGlobal('fetch', vi.fn(async (u: string, o?: RequestInit) => { seen.push(u + ' ' + (o?.headers as Record<string, string>).apikey); return new Response('[]', { status: 200 }) }))
    const r = await handleKeepalive(new Request('http://x'), { SUPABASE_URL: ' https://a.supabase.co/\n', SUPABASE_ANON_KEY: 'key\n' })
    const body = await r.json()
    expect(r.status).toBe(200)
    expect(body.ok).toBe(true)
    expect(seen[0]).toBe('https://a.supabase.co/rest/v1/rpc/peek_family_invite key')
  })
  it('при недоступной базе отдаёт 503 и код ошибки без адреса', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw Object.assign(new TypeError('fetch failed'), { cause: { code: 'ENOTFOUND' } }) }))
    const r = await handleKeepalive(new Request('http://x'), {})
    const body = await r.json()
    expect(r.status).toBe(503)
    expect(body.errors).toEqual(['ENOTFOUND', 'ENOTFOUND', 'ENOTFOUND'])
    expect(JSON.stringify(body)).not.toContain('kubow')
  })
  it('с CRON_SECRET пускает только Vercel Cron', async () => {
    expect((await handleKeepalive(new Request('http://x'), { CRON_SECRET: 's' })).status).toBe(403)
  })
})
