import { NextRequest, NextResponse } from 'next/server'
import { findFtcBrandRecord } from '@/lib/ftc-api'
import { checkRateLimit, getClientIp, sanitizeText } from '@/lib/security'

export async function GET(req: NextRequest) {
  const ip = getClientIp(req)
  const rl = checkRateLimit(`ftc-detail:${ip}`, 90, 60_000)
  if (!rl.allowed) {
    return NextResponse.json(
      { error: '요청이 너무 많습니다. 잠시 후 다시 시도해주세요.', brand: null },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } }
    )
  }

  const brandName = sanitizeText(req.nextUrl.searchParams.get('brand') ?? '', 80)
  const hqName = sanitizeText(req.nextUrl.searchParams.get('hq') ?? '', 80)

  if (!brandName) {
    return NextResponse.json({ brand: null })
  }

  const brand = await findFtcBrandRecord(brandName, hqName || null)
  return NextResponse.json(
    { brand },
    {
      headers: {
        'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=3600',
      },
    }
  )
}
