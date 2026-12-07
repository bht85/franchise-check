import { NextRequest, NextResponse } from 'next/server'
import { createSupabaseServerClient, createSupabaseAdminClient } from '@/lib/supabase/server'
import { getCachedActiveQuestions } from '@/lib/supabase/queries'
import { findFtcBrandRecord } from '@/lib/ftc-api'
import { checkRateLimit, sanitizeText, verifySameOrigin } from '@/lib/security'
import type { SourceType } from '@/types'

// GET /api/sessions - 사용자의 세션 목록
export async function GET() {
  const supabase = await createSupabaseServerClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return new Response('Unauthorized', { status: 401 })

  const { data, error } = await supabase
    .from('brand_sessions')
    .select('*, brand:brands(*)')
    .eq('user_id', user.id)
    .order('updated_at', { ascending: false })

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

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

  const prefs = (profile?.preferences as Record<string, unknown> | null) ?? {}
  const extraCredits = Math.max(0, Number(prefs.extra_session_credits ?? 0))
  const premiumCredits = Math.max(0, Number(prefs.premium_credits ?? 0))

  // 위조 가능한 쿠키(paid_for_new_session) 우회 완전 제거: DB 크레딧 잔액만 신뢰
  if (count !== null && count >= 1 && extraCredits <= 0) {
    return NextResponse.json({ error: '추가 검증을 진행하려면 이용권이 필요합니다.' }, { status: 403 })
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
      })
      .select('id')
      .single()
    if (brandError) {
      return NextResponse.json({ error: '브랜드 저장 중 오류가 발생했습니다.' }, { status: 500 })
    }
    brandId = newBrand.id
  }

  const grantPremium = premiumCredits > 0

  // 서버 전용(service_role) 클라이언트로 크레딧 차감 저장
  if ((count !== null && count >= 1 && extraCredits > 0) || grantPremium) {
    await admin.from('user_profiles').upsert(
      {
        user_id: userId,
        preferences: {
          ...prefs,
          extra_session_credits:
            count !== null && count >= 1 ? Math.max(extraCredits - 1, 0) : extraCredits,
          premium_credits: grantPremium ? Math.max(premiumCredits - 1, 0) : premiumCredits,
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

  // 공정위 공식 등록 데이터가 있는 브랜드는 사용자가 일일이 정보공개서를 뒤지지 않도록 7개 공식 지표 선반영
  if (ftc) {
    if (ftc.franchiseFeeWon > 0) {
      addPrefill('franchise_fee_confirmed', ftc.franchiseFeeWon, 'disclosure_doc')
    }
    if (ftc.educationFeeWon > 0) {
      addPrefill('education_fee_confirmed', ftc.educationFeeWon, 'disclosure_doc')
    }
    if (ftc.depositWon > 0) {
      addPrefill('deposit_confirmed', ftc.depositWon, 'disclosure_doc')
    }
    if (ftc.monthlyAvgSalesWon > 0) {
      addPrefill('disclosure_avg_sales', ftc.monthlyAvgSalesWon, 'disclosure_doc')
    }
    if (ftc.storeCount > 0) {
      addPrefill(
        'total_store_count',
        `${ftc.storeCount.toLocaleString()}개 (${ftc.year} 공정위 기준)`,
        'disclosure_doc'
      )
      addPrefill('new_stores_last_year', `${ftc.newCount.toLocaleString()}개`, 'disclosure_doc')
      addPrefill(
        'closed_stores_last_year',
        `${ftc.closureCount.toLocaleString()}개 (해지 ${ftc.cancelCount}·종료 ${ftc.endCount})`,
        'disclosure_doc'
      )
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
