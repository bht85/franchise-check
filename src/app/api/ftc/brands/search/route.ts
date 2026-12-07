import { NextRequest, NextResponse } from 'next/server'
import { searchFtcBrands } from '@/lib/ftc-api'
import { checkRateLimit, getClientIp, sanitizeText } from '@/lib/security'

export async function GET(req: NextRequest) {
  const ip = getClientIp(req)
  const rl = checkRateLimit(`ftc-search:${ip}`, 90, 60_000)
  if (!rl.allowed) {
    return NextResponse.json(
      { error: '검색 요청이 너무 많습니다. 잠시 후 다시 시도해주세요.', brands: [] },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } }
    )
  }

  const q = sanitizeText(req.nextUrl.searchParams.get('q') ?? '', 50)
  const limitParam = Number(req.nextUrl.searchParams.get('limit') ?? 8)
  const limit = Number.isFinite(limitParam) ? Math.min(Math.max(limitParam, 1), 20) : 8

  if (q.length < 1) {
    return NextResponse.json({ brands: [] })
  }

  const brands = await searchFtcBrands(q, limit)
  return NextResponse.json(
    { brands },
    {
      headers: {
        'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=3600',
      },
    }
  )
}
