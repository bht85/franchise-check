import { NextRequest, NextResponse } from 'next/server'
import { fetchDongList, fetchSidoList, fetchSigunguList } from '@/lib/sdsc-api'
import { checkRateLimit, getClientIp } from '@/lib/security'

export async function GET(req: NextRequest) {
  const ip = getClientIp(req)
  const rl = checkRateLimit(`area-regions:${ip}`, 120, 60_000)
  if (!rl.allowed) {
    return NextResponse.json(
      { error: '요청이 너무 많습니다.', items: [] },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } }
    )
  }

  const level = req.nextUrl.searchParams.get('level') ?? 'sido'
  const parent = (req.nextUrl.searchParams.get('parent') ?? '').trim()

  let items = []
  if (level === 'sido') {
    items = await fetchSidoList()
  } else if (level === 'sigungu') {
    items = await fetchSigunguList(parent)
  } else if (level === 'dong') {
    items = await fetchDongList(parent)
  } else {
    return NextResponse.json({ error: 'Invalid level', items: [] }, { status: 400 })
  }

  return NextResponse.json(
    { items },
    {
      headers: {
        'Cache-Control': 'public, s-maxage=1800, stale-while-revalidate=86400',
      },
    }
  )
}
