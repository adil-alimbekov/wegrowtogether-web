// Vercel Function: вебхук Finik об успешной оплате (логика в server/pay.ts).
import { handleFinikWebhook } from '../server/pay.js'
export async function POST(req: Request) { return handleFinikWebhook(req) }
