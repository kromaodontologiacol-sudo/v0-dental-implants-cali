import { NextRequest, NextResponse } from 'next/server'
import crypto from 'crypto'

// API de conversiones de Meta. Requiere en Vercel:
// META_PIXEL_ID=938390369245808 y META_CAPI_TOKEN=<token del Administrador de eventos>
const sha256 = (v: string) => crypto.createHash('sha256').update(v).digest('hex')

export async function POST(req: NextRequest) {
  const pixelId = process.env.META_PIXEL_ID
  const token = process.env.META_CAPI_TOKEN
  if (!pixelId || !token) return NextResponse.json({ skipped: 'missing env' })

  const b = await req.json()
  const user_data: Record<string, unknown> = {
    client_ip_address: req.headers.get('x-forwarded-for')?.split(',')[0]?.trim(),
    client_user_agent: req.headers.get('user-agent'),
    fbp: b.fbp,
    fbc: b.fbc,
    country: [sha256('co')],
    ct: [sha256('cali')],
  }
  if (b.phone) {
    let digits = String(b.phone).replace(/\D/g, '')
    if (digits.length === 10) digits = '57' + digits
    user_data.ph = [sha256(digits)]
  }
  if (b.name) {
    const [fn, ...rest] = String(b.name).trim().toLowerCase().split(/\s+/)
    user_data.fn = [sha256(fn)]
    if (rest.length) user_data.ln = [sha256(rest.join(' '))]
  }

  const res = await fetch(
    `https://graph.facebook.com/v21.0/${pixelId}/events?access_token=${token}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        data: [
          {
            event_name: b.eventName,
            event_time: Math.floor(Date.now() / 1000),
            event_id: b.eventId,
            event_source_url: b.url,
            action_source: 'website',
            user_data,
          },
        ],
      }),
    }
  )
  return NextResponse.json(await res.json(), { status: res.ok ? 200 : 500 })
}
