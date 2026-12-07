import { NextRequest, NextResponse } from 'next/server'
import { createSupabaseServerClient } from '@/lib/supabase/server'
import {
  checkRateLimit,
  sanitizeText,
  verifySameOrigin,
} from '@/lib/security'

const ALLOWED_LOAN_VALUES = new Set(['', 'no', 'partial', 'major', 'true', 'false'])
const ALLOWED_TIMELINE_VALUES = new Set(['', 'within_2m', 'within_6m', 'after_6m', 'transfer'])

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

  const { data: existing } = await supabase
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
    safeUpdates.target_industry = sanitizeText(incoming.target_industry, 50)
  }

  if ('target_region' in incoming) {
    safeUpdates.target_region = sanitizeText(incoming.target_region, 60)
  }

  if ('open_timeline' in incoming) {
    const rawTimeline = String(incoming.open_timeline ?? '').trim()
    if (ALLOWED_TIMELINE_VALUES.has(rawTimeline)) {
      safeUpdates.open_timeline = rawTimeline
    }
  }

  if ('marketing_opt_in' in incoming) {
    const optedIn = incoming.marketing_opt_in === true || incoming.marketing_opt_in === 'true'
    safeUpdates.marketing_opt_in = optedIn
    safeUpdates.marketing_opt_in_at = optedIn ? new Date().toISOString() : null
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

  const { error } = await supabase
    .from('user_profiles')
    .upsert({ user_id: user.id, preferences: mergedPreferences }, { onConflict: 'user_id' })

  if (error) {
    return NextResponse.json({ error: '프로필 저장 중 오류가 발생했습니다.' }, { status: 500 })
  }

  return NextResponse.json({ success: true })
}
