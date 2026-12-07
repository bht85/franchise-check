export const dynamic = 'force-dynamic'

import { redirect } from 'next/navigation'
import { createSupabaseServerClient } from '@/lib/supabase/server'
import { getCachedActiveQuestions } from '@/lib/supabase/queries'
import { findFtcBrandRecord } from '@/lib/ftc-api'
import { syncFtcOfficialAnswersForSession } from '@/lib/ftc-auto-answers'
import SurveyPageClient from '@/components/survey/SurveyPageClient'
import type { QuestionAnswer } from '@/types'

interface Props {
  params: Promise<{ sessionId: string }>
  searchParams: Promise<{ step?: string }>
}

export default async function SurveyPage({ params, searchParams }: Props) {
  const supabase = await createSupabaseServerClient()
  const [{ data: { user } }, { sessionId }, { step }] = await Promise.all([
    supabase.auth.getUser(),
    params,
    searchParams,
  ])

  if (!user) redirect('/login')
  const userId = user.id
  const stepNumber = step ? parseInt(step, 10) : null

  // 세션, 마스터 질문(캐시), 기존 답변, 프로필 프리셋을 병렬 조회
  const [sessionResult, allQuestions, answersResult, profileResult] = await Promise.all([
    supabase
      .from('brand_sessions')
      .select('*, brand:brands(*)')
      .eq('id', sessionId)
      .eq('user_id', userId)
      .single(),
    getCachedActiveQuestions(),
    supabase.from('question_answers').select('*').eq('session_id', sessionId),
    supabase.from('user_profiles').select('preferences').eq('user_id', userId).single(),
  ])

  if (!sessionResult.data) {
    redirect('/dashboard')
  }

  const brand = sessionResult.data.brand as { brand_name?: string; hq_name?: string } | null
  const ftcSummary = brand?.brand_name
    ? await findFtcBrandRecord(brand.brand_name, brand.hq_name).catch(() => null)
    : null

  const questions =
    stepNumber != null && !Number.isNaN(stepNumber)
      ? allQuestions.filter((q) => q.step_number === stepNumber)
      : allQuestions

  const syncedAnswers = await syncFtcOfficialAnswersForSession({
    sessionId,
    ftc: ftcSummary,
    allQuestions,
    existingAnswers: (answersResult.data ?? []) as QuestionAnswer[],
  })
  const finalAnswers = [...syncedAnswers]
  const prefs = profileResult.data?.preferences as Record<string, string> | undefined

  if (prefs && allQuestions.length > 0) {
    const answerQIds = new Set(finalAnswers.map((a) => a.question_id))
    const keyToId: Record<string, string> = {}
    for (const q of allQuestions) {
      keyToId[q.question_key] = q.id
    }

    // use_loan 프리셋을 loan_plan 질문 옵션에 맞춰 호환 매핑
    const normalizedPrefs: Record<string, string> = { ...prefs }
    if (prefs.use_loan === 'false' && !prefs.loan_plan) {
      normalizedPrefs.loan_plan = 'no'
    }

    for (const [key, val] of Object.entries(normalizedPrefs)) {
      const qId = keyToId[key]
      if (qId && val !== undefined && val !== null && val !== '' && !answerQIds.has(qId)) {
        finalAnswers.push({
          id: `preset-${key}`,
          session_id: sessionId,
          question_id: qId,
          answer_value: val,
          answer_state: 'confirmed',
          source_type: null,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        } as QuestionAnswer)
      }
    }
  }

  return (
    <SurveyPageClient
      sessionId={sessionId}
      initialQuestions={questions}
      initialAnswers={finalAnswers}
      stepNumber={stepNumber}
    />
  )
}
