import { NextRequest, NextResponse } from 'next/server'
import { compareFtcBrands } from '@/lib/ftc-api'
import { checkRateLimit, getClientIp, sanitizeText } from '@/lib/security'

export async function GET(req: NextRequest) {
  const ip = getClientIp(req)
  const rl = checkRateLimit(`ftc-compare:${ip}`, 60, 60_000)
  if (!rl.allowed) {
    return NextResponse.json(
      { error: '비교 요청이 너무 많습니다. 잠시 후 다시 시도해주세요.', brands: [] },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } }
    )
  }

  const rawParam = req.nextUrl.searchParams.get('brands') ?? ''
  const autoFillPeers = req.nextUrl.searchParams.get('peers') === '1'
  const queries = rawParam
    .split(',')
    .map((part) => sanitizeText(part, 60))
    .filter((q) => q.length > 0)
    .slice(0, 4)

  if (queries.length === 0) {
    return NextResponse.json({ brands: [] })
  }

  const brands = await compareFtcBrands(queries, autoFillPeers)
  return NextResponse.json(
    { brands },
    {
      headers: {
        'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=3600',
      },
    }
  )
}
