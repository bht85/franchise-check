export const dynamic = 'force-dynamic'

import { redirect } from 'next/navigation'
import { createSupabaseServerClient } from '@/lib/supabase/server'
import { getCachedActiveQuestions } from '@/lib/supabase/queries'
import QuickCheckClient from '@/components/survey/QuickCheckClient'
import type { QuestionAnswer } from '@/types'

interface Props {
  params: Promise<{ sessionId: string }>
}

export default async function QuickCheckPage({ params }: Props) {
  const supabase = await createSupabaseServerClient()
  const [{ data: { user } }, { sessionId }] = await Promise.all([
    supabase.auth.getUser(),
    params,
  ])
  if (!user) redirect('/login')

  // 세션, 퀵체크 질문(캐시), 기존 답변을 병렬 조회
  const [sessionResult, allQuestions, answersResult] = await Promise.all([
    supabase
      .from('brand_sessions')
      .select('*, brand:brands(brand_name)')
      .eq('id', sessionId)
      .eq('user_id', user.id)
      .single(),
    getCachedActiveQuestions(),
    supabase.from('question_answers').select('*').eq('session_id', sessionId),
  ])

  const session = sessionResult.data
  if (sessionResult.error || !session) redirect('/dashboard')

  const brandName = (session.brand as { brand_name?: string } | null)?.brand_name || '브랜드'
  const questions = allQuestions.filter((q) => q.is_quick_check)

  if (questions.length === 0) {
    redirect(`/session/${sessionId}?quick=done`)
  }

  return (
    <QuickCheckClient
      sessionId={sessionId}
      brandName={brandName}
      initialQuestions={questions}
      initialAnswers={(answersResult.data ?? []) as QuestionAnswer[]}
    />
  )
}
