import { NextRequest, NextResponse } from 'next/server'
import { createSupabaseServerClient } from '@/lib/supabase/server'
import { getCachedActiveQuestions } from '@/lib/supabase/queries'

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
  const supabase = await createSupabaseServerClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return new Response('Unauthorized', { status: 401 })
  const userId = user.id

  const body = await req.json()
  const { brand_name, hq_name, consultation_date, consultant_name } = body

  if (!brand_name || !hq_name) {
    return NextResponse.json({ error: '브랜드명과 본사명은 필수입니다.' }, { status: 400 })
  }

  const [{ count, error: countError }, { data: profile }] = await Promise.all([
    supabase
      .from('brand_sessions')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', userId),
    supabase
      .from('user_profiles')
      .select('preferences')
      .eq('user_id', userId)
      .maybeSingle(),
  ])

  if (countError) {
    return NextResponse.json({ error: countError.message }, { status: 500 })
  }

  const prefs = (profile?.preferences as Record<string, unknown> | null) ?? {}
  const extraCredits = Number(prefs.extra_session_credits ?? 0)
  const premiumCredits = Number(prefs.premium_credits ?? 0)
  const hasPaidCookie = req.cookies.get('paid_for_new_session')?.value === 'true'

  if (count !== null && count >= 1 && extraCredits <= 0 && !hasPaidCookie) {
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
        consultation_date: consultation_date || null,
        consultant_name: consultant_name || null,
      })
      .select('id')
      .single()
    if (brandError) return NextResponse.json({ error: brandError.message }, { status: 500 })
    brandId = newBrand.id
  }

  const grantPremium = premiumCredits > 0

  // 크레딧 차감 저장
  if ((count !== null && count >= 1 && extraCredits > 0) || grantPremium) {
    await supabase.from('user_profiles').upsert(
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

  // 프로필 기본값(자기자본, 대출계획, 월 상환액)을 초기 설문 답변으로 자동 입력
  const questions = await getCachedActiveQuestions()
  const qByKey = new Map(questions.map((q) => [q.question_key, q]))

  const prefillRows: Array<{
    question_id: string
    answer_value: unknown
    answer_state: 'confirmed'
  }> = []

  const ownCapitalNum = Number(prefs.own_capital || 0)
  const ownCapQ = qByKey.get('own_capital')
  if (ownCapitalNum > 0 && ownCapQ) {
    prefillRows.push({
      question_id: ownCapQ.id,
      answer_value: ownCapitalNum,
      answer_state: 'confirmed',
    })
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
  const loanPlanQ = qByKey.get('loan_plan')
  if (mappedLoan && loanPlanQ) {
    prefillRows.push({
      question_id: loanPlanQ.id,
      answer_value: mappedLoan,
      answer_state: 'confirmed',
    })
  }

  const monthlyLoanNum = Number(prefs.monthly_loan_payment || 0)
  const monthlyLoanQ = qByKey.get('monthly_loan_payment')
  if (monthlyLoanNum > 0 && mappedLoan !== 'no' && monthlyLoanQ) {
    prefillRows.push({
      question_id: monthlyLoanQ.id,
      answer_value: monthlyLoanNum,
      answer_state: 'confirmed',
    })
  }

  const initialPct =
    questions.length > 0 ? Math.round((prefillRows.length / questions.length) * 100) : 0

  const { data: session, error: sessionError } = await supabase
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

  if (sessionError) return NextResponse.json({ error: sessionError.message }, { status: 500 })

  if (prefillRows.length > 0) {
    await supabase.from('question_answers').insert(
      prefillRows.map((row) => ({
        session_id: session.id,
        question_id: row.question_id,
        answer_value: row.answer_value,
        answer_state: row.answer_state,
      }))
    )
  }

  const response = NextResponse.json({ session }, { status: 201 })
  if (hasPaidCookie) {
    response.cookies.delete('paid_for_new_session')
  }

  return response
}
