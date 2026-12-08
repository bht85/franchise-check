import { NextRequest, NextResponse } from 'next/server'
import { searchBizinfoGrants, type GrantCategoryFilter } from '@/lib/bizinfo-api'
import { checkRateLimit, getClientIp, sanitizeText } from '@/lib/security'

const ALLOWED_CATEGORIES = new Set<GrantCategoryFilter>([
  'founder',
  'finance',
  'startup',
  'management',
  'all',
])

export async function GET(req: NextRequest) {
  const ip = getClientIp(req)
  const rl = checkRateLimit(`grants-search:${ip}`, 90, 60_000)
  if (!rl.allowed) {
    return NextResponse.json(
      { error: '요청이 너무 많습니다. 잠시 후 다시 시도해주세요.', items: [] },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } }
    )
  }

  const region = sanitizeText(req.nextUrl.searchParams.get('region') ?? '전체', 20) || '전체'
  const rawCategory = (req.nextUrl.searchParams.get('category') ?? 'founder') as GrantCategoryFilter
  const category: GrantCategoryFilter = ALLOWED_CATEGORIES.has(rawCategory)
    ? rawCategory
    : 'founder'
  const query = sanitizeText(req.nextUrl.searchParams.get('q') ?? '', 50)
  const sigunguHint = sanitizeText(req.nextUrl.searchParams.get('gu') ?? '', 20)
  const limitParam = Number(req.nextUrl.searchParams.get('limit') ?? 30)
  const limit = Number.isFinite(limitParam) ? Math.min(Math.max(limitParam, 1), 60) : 30

  try {
    const result = await searchBizinfoGrants({ region, category, query, sigunguHint, limit })
    return NextResponse.json(result, {
      headers: {
        'Cache-Control': 'public, s-maxage=600, stale-while-revalidate=3600',
      },
    })
  } catch (err) {
    console.error('[grants/search] failed:', err)
    return NextResponse.json(
      { error: '지원사업 공고를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.', items: [], totalMatched: 0 },
      { status: 502 }
    )
  }
}
