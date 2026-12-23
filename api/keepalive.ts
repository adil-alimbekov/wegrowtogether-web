// Vercel Function: ежедневный пинг базы (см. vercel.json → crons).
import { handleKeepalive } from '../server/keepalive.js'
export async function GET(req: Request) { return handleKeepalive(req) }
