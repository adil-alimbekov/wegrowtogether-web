// Бесплатный Supabase усыпляет проект после недели без запросов к базе.
// Vercel Cron раз в день вызывает /api/keepalive: несколько лёгких чтений, без записи и без личных данных.
const URL_FALLBACK = 'https://kubowpswicqisqscbbgz.supabase.co'
const KEY_FALLBACK = 'sb_publishable_iyM1oKBEbooH6wb6vmm7hQ_DHz4zoNH' // публичный ключ, он и так есть в сборке сайта

export async function handleKeepalive(req: Request, env = process.env): Promise<Response> {
  const secret = env.CRON_SECRET
  if (secret && req.headers.get('authorization') !== `Bearer ${secret}`) return new Response('forbidden', { status: 403 })
  const url = env.SUPABASE_URL || env.VITE_SUPABASE_URL || URL_FALLBACK
  const key = env.SUPABASE_ANON_KEY || env.VITE_SUPABASE_ANON_KEY || KEY_FALLBACK
  const h = { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }
  const hits = [
    fetch(`${url}/rest/v1/rpc/peek_family_invite`, { method: 'POST', headers: h, body: JSON.stringify({ p_code: 'keepalive0' }) }),
    fetch(`${url}/rest/v1/beta_feedback?select=id&limit=1`, { headers: h }),
    fetch(`${url}/auth/v1/health`, { headers: h }),
  ]
  const res = await Promise.allSettled(hits)
  const codes = res.map(r => (r.status === 'fulfilled' ? r.value.status : 0))
  // 5xx/0 — база недоступна (например, уже усыплена): отдаём 503, чтобы это было видно в логах Vercel.
  const down = codes.every(c => c === 0 || c >= 500)
  return Response.json({ ok: !down, codes, at: new Date().toISOString() }, { status: down ? 503 : 200, headers: { 'Cache-Control': 'no-store' } })
}
