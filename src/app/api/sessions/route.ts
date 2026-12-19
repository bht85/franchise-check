import { NextRequest, NextResponse } from 'next/server'
import { createSupabaseServerClient, createSupabaseAdminClient } from '@/lib/supabase/server'
import { getCachedActiveQuestions } from '@/lib/supabase/queries'
import { findFtcBrandRecord } from '@/lib/ftc-api'
import { buildFtcOfficialAnswerRows } from '@/lib/ftc-auto-answers'
import { checkRateLimit, isAdminUser, sanitizeText, verifySameOrigin } from '@/lib/security'
import { isFounderProfileComplete } from '@/lib/user-matching'
import type { SourceType } from '@/types'

// GET /api/sessions - 사용자의 세션 목록
export async function GET() {
  const supabase = await createSupabaseServerClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return new Response('Unauthorized', { status: 401 })

  const rl = checkRateLimit(`sessions-list:${user.id}`, 60, 60_000)
  if (!rl.allowed) {
    return NextResponse.json(
      { error: '요청이 너무 많습니다. 잠시 후 다시 시도해주세요.' },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } }
    )
  }

  const { data, error } = await supabase
    .from('brand_sessions')
    .select('*, brand:brands(*)')
    .eq('user_id', user.id)
    .order('updated_at', { ascending: false })

  if (error) {
    console.error('[api/sessions] list failed:', error.message)
    return NextResponse.json({ error: '세션 목록을 불러오지 못했습니다.' }, { status: 500 })
  }

  return NextResponse.json({ sessions: data })
}

// POST /api/sessions - 새 세션 생성 + 프로필 기본 조건 자동 반영 + 크레딧 차감
export async function POST(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: 'Forbidden origin' }, { status: 403 })
  }

  const supabase = await createSupabaseServerClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return new Response('Unauthorized', { status: 401 })
  const userId = user.id

  const rl = checkRateLimit(`sessions-create:${userId}`, 10, 60_000)
  if (!rl.allowed) {
    return NextResponse.json(
      { error: '세션 생성 요청이 너무 많습니다. 잠시 후 다시 시도해주세요.' },
      { status: 429 }
    )
  }

  let body: Record<string, unknown>
  try {
    body = (await req.json()) as Record<string, unknown>
  } catch {
    return NextResponse.json({ error: '잘못된 요청 형식입니다.' }, { status: 400 })
  }

  const brand_name = sanitizeText(body.brand_name, 80)
  const hq_name = sanitizeText(body.hq_name, 80)
  const consultant_name = sanitizeText(body.consultant_name, 50)
  const rawDate = sanitizeText(body.consultation_date, 20)
  const consultation_date = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : null

  if (!brand_name || !hq_name) {
    return NextResponse.json({ error: '브랜드명과 본사명은 필수입니다.' }, { status: 400 })
  }

  const admin = createSupabaseAdminClient()
  const [{ count, error: countError }, { data: profile }] = await Promise.all([
    admin
      .from('brand_sessions')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', userId),
    admin
      .from('user_profiles')
      .select('preferences')
      .eq('user_id', userId)
      .maybeSingle(),
  ])

  if (countError) {
    return NextResponse.json({ error: '세션 확인 중 오류가 발생했습니다.' }, { status: 500 })
  }

  const isAdmin = isAdminUser(user.email)
  const prefs = (profile?.preferences as Record<string, unknown> | null) ?? {}
  const premiumCredits = Math.max(0, Number(prefs.premium_credits ?? 0))
  const savedRegion = sanitizeText(prefs.target_region, 140)
  // 일시적 전 기능 무료 버전: 10초 창업 조건 입력 완료 시 브랜드 검증·AI 스캔 무제한 무료 (어뷰징 방지 상한 30개)
  const FREE_BETA_SESSION_CAP = 30
  const currentCount = count ?? 0

  if (!isAdmin && !isFounderProfileComplete(prefs)) {
    return NextResponse.json(
      {
        error:
          '기간 한정 무료 검증(최대 30개 브랜드)을 시작하려면 먼저 10초 창업 기본 조건(지역·업종·자본·시기)을 입력해 주세요.',
        needsProfile: true,
      },
      { status: 403 }
    )
  }

  if (!isAdmin && currentCount >= FREE_BETA_SESSION_CAP) {
    return NextResponse.json(
      {
        error: `시스템 악용 방지를 위해 계정당 최대 ${FREE_BETA_SESSION_CAP}개 브랜드까지 무료 생성할 수 있습니다.`,
        quotaReached: true,
      },
      { status: 429 }
    )
  }

  // 브랜드 조회 또는 생성
  let brandId: string
  const { data: existingBrand } = await supabase
    .from('brands')
    .select('id')
    .eq('user_id', userId)
    .eq('brand_name', brand_name)
    .eq('hq_name', hq_name)
    .maybeSingle()

  if (existingBrand) {
    brandId = existingBrand.id
  } else {
    const { data: newBrand, error: brandError } = await supabase
      .from('brands')
      .insert({
        user_id: userId,
        brand_name,
        hq_name,
        consultation_date,
        consultant_name: consultant_name || null,
        expected_location: savedRegion || null,
      })
      .select('id')
      .single()
    if (brandError) {
      return NextResponse.json({ error: '브랜드 저장 중 오류가 발생했습니다.' }, { status: 500 })
    }
    brandId = newBrand.id
  }

  const grantPremium = true

  if (premiumCredits > 0) {
    await admin.from('user_profiles').upsert(
      {
        user_id: userId,
        preferences: {
          ...prefs,
          premium_credits: Math.max(premiumCredits - 1, 0),
        },
      },
      { onConflict: 'user_id' }
    )
  }

  // 프로필 기본값(자기자본, 대출계획, 월 상환액) + 공정위 공식 정보공개서 수치 자동 입력
  const [questions, ftc] = await Promise.all([
    getCachedActiveQuestions(),
    findFtcBrandRecord(brand_name, hq_name).catch(() => null),
  ])
  const qByKey = new Map(questions.map((q) => [q.question_key, q]))

  const prefillRows: Array<{
    question_id: string
    answer_value: unknown
    answer_state: 'confirmed'
    source_type?: SourceType | null
  }> = []

  const addPrefill = (key: string, value: unknown, sourceType: SourceType | null = null) => {
    const q = qByKey.get(key)
    if (!q) return
    if (prefillRows.some((r) => r.question_id === q.id)) return
    prefillRows.push({
      question_id: q.id,
      answer_value: value,
      answer_state: 'confirmed',
      source_type: sourceType,
    })
  }

  const ownCapitalNum = Number(prefs.own_capital || 0)
  if (ownCapitalNum > 0) {
    addPrefill('own_capital', ownCapitalNum, 'self_verified')
  }

  const rawLoan = String(prefs.use_loan ?? '')
  const mappedLoan =
    rawLoan === 'true'
      ? 'partial'
      : rawLoan === 'false'
      ? 'no'
      : ['no', 'partial', 'major'].includes(rawLoan)
      ? rawLoan
      : ''
  if (mappedLoan) {
    addPrefill('loan_plan', mappedLoan, 'self_verified')
  }

  const monthlyLoanNum = Number(prefs.monthly_loan_payment || 0)
  if (monthlyLoanNum > 0 && mappedLoan !== 'no') {
    addPrefill('monthly_loan_payment', monthlyLoanNum, 'self_verified')
  }

  // 공정위 공식 등록 데이터가 있는 브랜드는 10개 공식 지표(가맹비·교육비·보증금·매출·산정기간·산정매장·직영점·가맹점수·신규·폐점) 자동 확정 (중복 설문 생략)
  if (ftc) {
    for (const ftcRow of buildFtcOfficialAnswerRows(ftc, questions)) {
      addPrefill(ftcRow.question_key, ftcRow.answer_value, ftcRow.source_type)
    }
  }

  const initialPct =
    questions.length > 0 ? Math.round((prefillRows.length / questions.length) * 100) : 0

  const { data: session, error: sessionError } = await admin
    .from('brand_sessions')
    .insert({
      user_id: userId,
      brand_id: brandId,
      status: 'in_progress',
      is_premium: grantPremium,
      completion_pct: initialPct,
    })
    .select()
    .single()

  if (sessionError) {
    return NextResponse.json({ error: '세션 생성 중 오류가 발생했습니다.' }, { status: 500 })
  }

  if (prefillRows.length > 0) {
    await admin.from('question_answers').insert(
      prefillRows.map((row) => ({
        session_id: session.id,
        question_id: row.question_id,
        answer_value: row.answer_value,
        answer_state: row.answer_state,
        source_type: row.source_type ?? null,
      }))
    )
  }

  return NextResponse.json({ session }, { status: 201 })
}
