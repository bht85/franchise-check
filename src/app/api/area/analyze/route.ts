import { NextRequest, NextResponse } from 'next/server'
import { analyzeDongCompetition } from '@/lib/sdsc-api'
import { checkRateLimit, getClientIp } from '@/lib/security'

export async function GET(req: NextRequest) {
  const ip = getClientIp(req)
  const rl = checkRateLimit(`area-analyze:${ip}`, 60, 60_000)
  if (!rl.allowed) {
    return NextResponse.json(
      { error: '조회 요청이 너무 많습니다. 잠시 후 다시 시도해주세요.', analysis: null },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } }
    )
  }

  const signguCd = (req.nextUrl.searchParams.get('signguCd') ?? '').trim()
  const adongCd = (req.nextUrl.searchParams.get('adongCd') ?? '').trim()
  const categoryId = (req.nextUrl.searchParams.get('category') ?? 'cafe').trim()

  if (!/^\d{5}$/.test(signguCd) || !/^\d{8,10}$/.test(adongCd)) {
    return NextResponse.json(
      { error: '유효한 시·군·구 및 행정동 코드가 필요합니다.', analysis: null },
      { status: 400 }
    )
  }

  const analysis = await analyzeDongCompetition({ signguCd, adongCd, categoryId })
  if (!analysis) {
    return NextResponse.json(
      { error: '상권 데이터를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.', analysis: null },
      { status: 502 }
    )
  }

  return NextResponse.json(
    { analysis },
    {
      headers: {
        'Cache-Control': 'public, s-maxage=600, stale-while-revalidate=3600',
      },
    }
  )
}
