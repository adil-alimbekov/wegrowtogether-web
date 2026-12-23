// Бесплатный Supabase усыпляет проект после недели без запросов к базе.
// Vercel Cron раз в день вызывает /api/keepalive: несколько лёгких чтений, без записи и без личных данных.
const URL_FALLBACK = 'https://kubowpswicqisqscbbgz.supabase.co'
const KEY_FALLBACK = 'sb_publishable_iyM1oKBEbooH6wb6vmm7hQ_DHz4zoNH' // публичный ключ, он и так есть в сборке сайта

export async function handleKeepalive(req: Request, env = process.env): Promise<Response> {
  const secret = env.CRON_SECRET
  if (secret && req.headers.get('authorization') !== `Bearer ${secret}`) return new Response('forbidden', { status: 403 })
  const url = (env.SUPABASE_URL || env.VITE_SUPABASE_URL || URL_FALLBACK).trim().replace(/\/+$/, '')
  const key = (env.SUPABASE_ANON_KEY || env.VITE_SUPABASE_ANON_KEY || KEY_FALLBACK).trim()
  const h = { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }
  const hits = [
    fetch(`${url}/rest/v1/rpc/peek_family_invite`, { method: 'POST', headers: h, body: JSON.stringify({ p_code: 'keepalive0' }) }),
    fetch(`${url}/rest/v1/beta_feedback?select=id&limit=1`, { headers: h }),
    fetch(`${url}/auth/v1/health`, { headers: h }),
  ]
  const res = await Promise.allSettled(hits)
  const codes = res.map(r => (r.status === 'fulfilled' ? r.value.status : 0))
  // Причина сбоя без адресов и ключей: код ошибки сети (ENOTFOUND, ECONNREFUSED…) или «bad_url».
  const why = (e: unknown) => {
    const c = (e as { cause?: { code?: string } })?.cause?.code
    return c ?? (e instanceof TypeError && /URL/i.test(e.message) ? 'bad_url' : (e as Error)?.name ?? 'error')
  }
  const errors = res.flatMap(r => (r.status === 'rejected' ? [why(r.reason)] : []))
  const source = env.SUPABASE_URL ? 'SUPABASE_URL' : env.VITE_SUPABASE_URL ? 'VITE_SUPABASE_URL' : 'fallback'
  let host = ''
  try { host = new URL(url).host.endsWith('.supabase.co') ? 'supabase.co' : 'other' } catch { host = 'bad_url' }
  // 5xx/0 — база недоступна (например, уже усыплена): отдаём 503, чтобы это было видно в логах Vercel.
  const down = codes.every(c => c === 0 || c >= 500)
  return Response.json({ ok: !down, codes, errors, source, host, at: new Date().toISOString() }, { status: down ? 503 : 200, headers: { 'Cache-Control': 'no-store' } })
}
