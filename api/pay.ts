// Vercel Function: оплата тарифа через Finik (логика в server/pay.ts).
import { handlePay } from '../server/pay.js'
export async function GET(req: Request) { return handlePay(req) }
export async function POST(req: Request) { return handlePay(req) }
