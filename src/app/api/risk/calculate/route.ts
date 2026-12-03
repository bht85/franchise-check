import { NextRequest, NextResponse } from 'next/server'
import { createSupabaseServerClient } from '@/lib/supabase/server'
import { getCachedActiveQuestions } from '@/lib/supabase/queries'
import { RiskEngine } from '@/lib/risk-engine'
import type { QuestionAnswer, DocumentExtraction } from '@/types'

export async function POST(req: NextRequest) {
  const supabase = await createSupabaseServerClient()
  const [{ data: { user } }, { session_id }] = await Promise.all([
    supabase.auth.getUser(),
    req.json(),
  ])

  if (!user) return new Response('Unauthorized', { status: 401 })
  if (!session_id) return NextResponse.json({ error: 'session_id 필수' }, { status: 400 })

  // 세션, 질문(캐시), 답변, 업로드된 문서 추출 결과를 병렬 조회
  const [sessionResult, qList, answersResult, docsResult] = await Promise.all([
    supabase
      .from('brand_sessions')
      .select('*, brand:brands(*)')
      .eq('id', session_id)
      .eq('user_id', user.id)
      .single(),
    getCachedActiveQuestions(),
    supabase.from('question_answers').select('*').eq('session_id', session_id),
    supabase
      .from('documents')
      .select('id, document_extractions(*)')
      .eq('session_id', session_id)
      .eq('parse_status', 'done'),
  ])

  const session = sessionResult.data
  if (!session) return NextResponse.json({ error: '세션 없음' }, { status: 404 })

  const aList = (answersResult.data ?? []) as QuestionAnswer[]
  const extractions: DocumentExtraction[] = (docsResult.data ?? []).flatMap(
    (doc) => (doc.document_extractions as DocumentExtraction[] | null) ?? []
  )

  const answersMap: Record<string, QuestionAnswer> = {}
  const answersByKeyMap: Record<string, QuestionAnswer> = {}
  const keyMap: Record<string, string> = {}
  qList.forEach((q) => {
    keyMap[q.id] = q.question_key
  })

  aList.forEach((a) => {
    answersMap[a.question_id] = a
    const key = keyMap[a.question_id]
    if (key) answersByKeyMap[key] = a
  })

  const expVal = answersByKeyMap['has_food_experience']?.answer_value ?? answersByKeyMap['has_experience']?.answer_value
  const userSituation = {
    own_capital: Number(answersByKeyMap['own_capital']?.answer_value || 0),
    use_loan: String(answersByKeyMap['loan_plan']?.answer_value || answersByKeyMap['use_loan']?.answer_value || ''),
    has_experience: expVal === 'yes' || expVal === 'partial' || expVal === 'true',
    operation_style: String(answersByKeyMap['operation_style']?.answer_value || ''),
    monthly_loan_payment: Number(answersByKeyMap['monthly_loan_payment']?.answer_value || 0),
    monthly_living_cost: Number(answersByKeyMap['monthly_living_cost']?.answer_value || 0),
    target_monthly_profit: Number(answersByKeyMap['target_monthly_profit']?.answer_value || 0),
  }

  const engine = new RiskEngine()

  try {
    const output = engine.calculate({
      sessionId: session_id,
      questions: qList,
      answers: answersMap,
      answersByKey: answersByKeyMap,
      extractions,
      brand: session.brand,
      userSituation,
    })

    const reportData = {
      brand: session.brand,
      risk_result: output.result,
      flags: output.flags,
      followup_questions: output.followupQuestions,
      user_situation: userSituation,
    }

    const { data: existingReport } = await supabase
      .from('reports')
      .select('id')
      .eq('session_id', session_id)
      .maybeSingle()

    const saveRes = existingReport
      ? await supabase
          .from('reports')
          .update({
            report_data: reportData,
            verdict: output.verdict,
          })
          .eq('id', existingReport.id)
          .select()
          .single()
      : await supabase
          .from('reports')
          .insert({
            session_id,
            report_data: reportData,
            verdict: output.verdict,
          })
          .select()
          .single()

    if (saveRes.error || !saveRes.data) {
      console.error('Report save error:', saveRes.error || 'No report returned')
      return NextResponse.json(
        { error: saveRes.error?.message || '리포트 저장 실패' },
        { status: 500 }
      )
    }

    const newStatus = session.completion_pct >= 100 ? 'completed' : 'in_progress'
    await supabase.from('brand_sessions').update({ status: newStatus }).eq('id', session_id)

    return NextResponse.json({ report: saveRes.data, share_token: saveRes.data.share_token })
  } catch (err) {
    console.error('RiskEngine calculation error:', err)
    return NextResponse.json({ error: '분석 중 오류 발생' }, { status: 500 })
  }
}
