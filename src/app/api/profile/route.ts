import { NextRequest, NextResponse } from 'next/server'
import { createSupabaseAdminClient, createSupabaseServerClient } from '@/lib/supabase/server'
import {
  checkRateLimit,
  sanitizeText,
  verifySameOrigin,
} from '@/lib/security'
import { fetchUserPersonalizationByUserId } from '@/lib/server-personalization'
import {
  STORE_PYEONG_OPTIONS,
  STORE_STATUS_OPTIONS,
  type SavedCompareEntry,
  type ToolCalculatorPrefs,
} from '@/lib/user-matching'

const ALLOWED_LOAN_VALUES = new Set(['', 'no', 'partial', 'major', 'true', 'false'])
const ALLOWED_TIMELINE_VALUES = new Set(['', 'within_2m', 'within_6m', 'after_6m', 'transfer'])
const ALLOWED_PYEONG_VALUES = new Set(['', ...STORE_PYEONG_OPTIONS.map((o) => o.value)])
const ALLOWED_STORE_STATUS_VALUES = new Set(['', ...STORE_STATUS_OPTIONS.map((o) => o.value)])
const ALLOWED_EXTRA_KEYS = new Set([
  'demolition',
  'electric',
  'hvac',
  'signage',
  'gas_duct',
  'reserve',
])

function clampNum(val: unknown, min: number, max: number, fallback: number): number {
  const n = Number(val)
  if (!Number.isFinite(n)) return fallback
  return Math.min(max, Math.max(min, Math.round(n * 10) / 10))
}

function sanitizeToolCalculator(raw: unknown): ToolCalculatorPrefs | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const r = raw as Record<string, unknown>
  const extras = Array.isArray(r.selectedExtras)
    ? r.selectedExtras
        .map((k) => String(k))
        .filter((k) => ALLOWED_EXTRA_KEYS.has(k))
        .slice(0, 10)
    : ['demolition', 'electric', 'hvac', 'signage', 'reserve']

  const lastBrandName = sanitizeText(r.lastBrandName ?? '', 60)
  return {
    monthlySales: clampNum(r.monthlySales, 0, 100_000, 3500),
    cogsPct: clampNum(r.cogsPct, 0, 95, 38),
    rent: clampNum(r.rent, 0, 50_000, 220),
    labor: clampNum(r.labor, 0, 50_000, 450),
    etcPct: clampNum(r.etcPct, 0, 80, 8),
    deliverySharePct: clampNum(r.deliverySharePct, 0, 100, 30),
    initialInvest: clampNum(r.initialInvest, 0, 500_000, 8500),
    storePyeong: clampNum(r.storePyeong, 1, 500, 15),
    interiorPerPyeong: clampNum(r.interiorPerPyeong, 0, 2000, 180),
    hqBaseFees: clampNum(r.hqBaseFees, 0, 100_000, 1500),
    equipmentCost: clampNum(r.equipmentCost, 0, 100_000, 2500),
    propertyCost: clampNum(r.propertyCost, 0, 500_000, 3000),
    selectedExtras: extras,
    menuPrice: clampNum(r.menuPrice, 1000, 500_000, 22000),
    foodAndPackCost: clampNum(r.foodAndPackCost, 0, 500_000, 7500),
    platformFeePct: clampNum(r.platformFeePct, 0, 50, 12.8),
    ownerDeliveryFee: clampNum(r.ownerDeliveryFee, 0, 50_000, 3200),
    couponAdCost: clampNum(r.couponAdCost, 0, 50_000, 1000),
    monthlyFixedForDelivery: clampNum(r.monthlyFixedForDelivery, 0, 50_000, 400),
    ...(lastBrandName ? { lastBrandName } : {}),
    updatedAt: new Date().toISOString(),
  }
}

function sanitizeSavedCompares(raw: unknown): SavedCompareEntry[] | null {
  if (!Array.isArray(raw)) return null
  const result: SavedCompareEntry[] = []
  const seenIds = new Set<string>()
  for (const item of raw.slice(0, 10)) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue
    const obj = item as Record<string, unknown>
    const id = sanitizeText(obj.id ?? '', 40) || `cmp-${Date.now()}-${result.length}`
    if (seenIds.has(id)) continue
    const brands = Array.isArray(obj.brands)
      ? Array.from(
          new Set(obj.brands.map((b) => sanitizeText(b, 60)).filter((b) => b.length > 0))
        ).slice(0, 4)
      : []
    if (brands.length === 0) continue
    seenIds.add(id)
    const defaultName =
      brands.length === 1 ? brands[0] : `${brands[0]} 외 ${brands.length - 1}개`
    result.push({
      id,
      name: sanitizeText(obj.name ?? '', 40) || defaultName,
      brands,
      savedAt: sanitizeText(obj.savedAt ?? '', 40) || new Date().toISOString(),
    })
  }
  return result
}

export async function GET(req: NextRequest) {
  const supabase = await createSupabaseServerClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    return NextResponse.json({ authenticated: false, needsOnboarding: false }, { status: 401 })
  }

  const rl = checkRateLimit(`profile-get:${user.id}`, 60, 60_000)
  if (!rl.allowed) {
    return NextResponse.json(
      { error: '요청이 너무 많습니다. 잠시 후 다시 시도해주세요.' },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } }
    )
  }

  if (req.nextUrl.searchParams.get('full') === '1') {
    const personalization = await fetchUserPersonalizationByUserId(user.id)
    return NextResponse.json(personalization, {
      headers: { 'Cache-Control': 'private, no-store' },
    })
  }

  const admin = createSupabaseAdminClient()
  const { data: existing } = await admin
    .from('user_profiles')
    .select('preferences')
    .eq('user_id', user.id)
    .maybeSingle()

  const prefs = (existing?.preferences as Record<string, unknown> | null) ?? {}
  const hasRegion = Boolean(String(prefs.target_region ?? '').trim())
  const hasIndustry = Boolean(String(prefs.target_industry ?? '').trim())
  const onboardingDone = prefs.onboarding_done === true

  return NextResponse.json(
    {
      authenticated: true,
      needsOnboarding: !onboardingDone && !hasRegion && !hasIndustry,
      preferences: {
        target_region: String(prefs.target_region ?? ''),
        target_industry: String(prefs.target_industry ?? ''),
        use_loan: String(prefs.use_loan ?? ''),
        open_timeline: String(prefs.open_timeline ?? ''),
        store_pyeong_band: String(prefs.store_pyeong_band ?? ''),
        store_status: String(prefs.store_status ?? ''),
      },
    },
    { headers: { 'Cache-Control': 'private, no-store' } }
  )
}

export async function POST(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: 'Forbidden origin' }, { status: 403 })
  }

  const supabase = await createSupabaseServerClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return new Response('Unauthorized', { status: 401 })

  const rl = checkRateLimit(`profile:${user.id}`, 20, 60_000)
  if (!rl.allowed) {
    return NextResponse.json(
      { error: '요청이 너무 많습니다. 잠시 후 다시 시도해주세요.' },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } }
    )
  }

  let body: { preferences?: Record<string, unknown> }
  try {
    body = (await req.json()) as { preferences?: Record<string, unknown> }
  } catch {
    return NextResponse.json({ error: '잘못된 요청 형식입니다.' }, { status: 400 })
  }

  const incoming =
    body?.preferences && typeof body.preferences === 'object' && !Array.isArray(body.preferences)
      ? body.preferences
      : {}

  const admin = createSupabaseAdminClient()
  const { data: existing } = await admin
    .from('user_profiles')
    .select('preferences')
    .eq('user_id', user.id)
    .maybeSingle()

  const prev = (existing?.preferences as Record<string, unknown> | null) ?? {}

  // 화이트리스트 필드만 허용하여 extra_session_credits / premium_credits 클라이언트 변조 원천 차단
  const safeUpdates: Record<string, unknown> = {}

  if ('own_capital' in incoming) {
    const num = Number(incoming.own_capital)
    safeUpdates.own_capital =
      Number.isFinite(num) && num >= 0 && num <= 100_000_000_000 ? Math.round(num) : 0
  }

  if ('use_loan' in incoming) {
    const rawLoan = String(incoming.use_loan ?? '').trim()
    if (ALLOWED_LOAN_VALUES.has(rawLoan)) {
      safeUpdates.use_loan = rawLoan
    }
  }

  if ('monthly_loan_payment' in incoming) {
    const num = Number(incoming.monthly_loan_payment)
    safeUpdates.monthly_loan_payment =
      Number.isFinite(num) && num >= 0 && num <= 1_000_000_000 ? Math.round(num) : 0
  }

  if ('target_industry' in incoming) {
    safeUpdates.target_industry = sanitizeText(incoming.target_industry, 120)
  }

  if ('target_region' in incoming) {
    safeUpdates.target_region = sanitizeText(incoming.target_region, 140)
  }

  if ('target_industries' in incoming && Array.isArray(incoming.target_industries)) {
    const arr = Array.from(
      new Set(incoming.target_industries.map((x) => sanitizeText(x, 40)).filter(Boolean))
    ).slice(0, 4)
    safeUpdates.target_industries = arr
    if (!('target_industry' in safeUpdates) && arr.length > 0) {
      safeUpdates.target_industry = arr.join(', ')
    }
  }

  if ('target_regions' in incoming && Array.isArray(incoming.target_regions)) {
    const arr = Array.from(
      new Set(incoming.target_regions.map((x) => sanitizeText(x, 30)).filter(Boolean))
    ).slice(0, 4)
    safeUpdates.target_regions = arr
  }

  if ('open_timeline' in incoming) {
    const rawTimeline = String(incoming.open_timeline ?? '').trim()
    if (ALLOWED_TIMELINE_VALUES.has(rawTimeline)) {
      safeUpdates.open_timeline = rawTimeline
    }
  }

  if ('store_pyeong_band' in incoming) {
    const rawPyeong = String(incoming.store_pyeong_band ?? '').trim()
    if (ALLOWED_PYEONG_VALUES.has(rawPyeong)) {
      safeUpdates.store_pyeong_band = rawPyeong
    }
  }

  if ('store_status' in incoming) {
    const rawStatus = String(incoming.store_status ?? '').trim()
    if (ALLOWED_STORE_STATUS_VALUES.has(rawStatus)) {
      safeUpdates.store_status = rawStatus
    }
  }

  if ('marketing_opt_in' in incoming) {
    const optedIn = incoming.marketing_opt_in === true || incoming.marketing_opt_in === 'true'
    safeUpdates.marketing_opt_in = optedIn
    safeUpdates.marketing_opt_in_at = optedIn ? new Date().toISOString() : null
  }

  if ('tool_calculator' in incoming) {
    const calc = sanitizeToolCalculator(incoming.tool_calculator)
    if (calc) safeUpdates.tool_calculator = calc
  }

  if ('saved_compares' in incoming) {
    const list = sanitizeSavedCompares(incoming.saved_compares)
    if (list !== null) safeUpdates.saved_compares = list
  }

  if ('onboarding_done' in incoming) {
    safeUpdates.onboarding_done = incoming.onboarding_done === true
  }

  const mergedPreferences: Record<string, unknown> = {
    ...prev,
    ...safeUpdates,
  }
  // 서버 전용 크레딧 필드는 항상 기존 DB 값 유지
  if ('extra_session_credits' in prev) {
    mergedPreferences.extra_session_credits = prev.extra_session_credits
  } else {
    delete mergedPreferences.extra_session_credits
  }
  if ('premium_credits' in prev) {
    mergedPreferences.premium_credits = prev.premium_credits
  } else {
    delete mergedPreferences.premium_credits
  }

  const { error } = await admin
    .from('user_profiles')
    .upsert({ user_id: user.id, preferences: mergedPreferences }, { onConflict: 'user_id' })

  if (error) {
    console.error('[api/profile] upsert failed:', error.message)
    return NextResponse.json({ error: '프로필 저장 중 오류가 발생했습니다.' }, { status: 500 })
  }

  return NextResponse.json({ success: true })
}
