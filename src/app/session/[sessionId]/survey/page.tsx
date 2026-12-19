export const dynamic = 'force-dynamic'

import { redirect } from 'next/navigation'
import { createSupabaseServerClient } from '@/lib/supabase/server'
import { getCachedActiveQuestions } from '@/lib/supabase/queries'
import { findFtcBrandRecord } from '@/lib/ftc-api'
import { syncFtcOfficialAnswersForSession } from '@/lib/ftc-auto-answers'
import SurveyPageClient from '@/components/survey/SurveyPageClient'
import type { SurveyDocExtractionSummary } from '@/components/survey/QuestionCard'
import type { Brand, DocumentExtraction, DocumentType, QuestionAnswer } from '@/types'

interface Props {
  params: Promise<{ sessionId: string }>
  searchParams: Promise<{ step?: string; q?: string }>
}

export default async function SurveyPage({ params, searchParams }: Props) {
  const supabase = await createSupabaseServerClient()
  const [{ data: { user } }, { sessionId }, { step, q: focusQuestionKey }] = await Promise.all([
    supabase.auth.getUser(),
    params,
    searchParams,
  ])

  if (!user) redirect('/login')
  const userId = user.id
  const stepNumber = step ? parseInt(step, 10) : null

  // 세션, 마스터 질문(캐시), 기존 답변, 프로필 프리셋, 업로드 문서 추출 결과를 병렬 조회
  const [sessionResult, allQuestions, answersResult, profileResult, docsResult] = await Promise.all([
    supabase
      .from('brand_sessions')
      .select('*, brand:brands(*)')
      .eq('id', sessionId)
      .eq('user_id', userId)
      .single(),
    getCachedActiveQuestions(),
    supabase.from('question_answers').select('*').eq('session_id', sessionId),
    supabase.from('user_profiles').select('preferences').eq('user_id', userId).single(),
    supabase
      .from('documents')
      .select('id, doc_type, original_filename, parse_status, document_extractions(*)')
      .eq('session_id', sessionId)
      .eq('parse_status', 'done')
      .order('created_at', { ascending: false }),
  ])

  if (!sessionResult.data) {
    redirect('/dashboard')
  }

  const brandRow = sessionResult.data.brand as Brand | null
  const ftcSummary = brandRow?.brand_name
    ? await findFtcBrandRecord(brandRow.brand_name, brandRow.hq_name).catch(() => null)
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

  // 업로드된 서류(계약서 > 정보공개서 > 기타, 확정 > 불확실 우선)에서 추출된 항목 매핑
  const docPriority: Record<string, number> = {
    contract: 4,
    disclosure_doc: 3,
    sales_estimate: 2,
    hq_material: 2,
    quote: 1,
    consultation_record: 1,
    other: 0,
  }
  const flatExtractions: DocumentExtraction[] = []
  const docExtractionsByField: Record<string, SurveyDocExtractionSummary> = {}
  for (const doc of docsResult.data ?? []) {
    const docType = (doc.doc_type ?? 'other') as DocumentType
    const filename = String(doc.original_filename ?? '')
    const exts = (doc.document_extractions ?? []) as DocumentExtraction[]
    for (const ext of exts) {
      if (ext.confidence === 'not_found' || !ext.extracted_value?.trim()) continue
      flatExtractions.push(ext)
      const candidate: SurveyDocExtractionSummary = {
        fieldKey: ext.field_key,
        value: ext.extracted_value.trim(),
        sourceText: ext.source_text ?? null,
        sourcePage: ext.source_page ?? null,
        docType,
        filename,
        confidence: ext.confidence === 'confirmed' ? 'confirmed' : 'uncertain',
      }
      const prev = docExtractionsByField[ext.field_key]
      if (!prev) {
        docExtractionsByField[ext.field_key] = candidate
      } else {
        const prevScore = (prev.confidence === 'confirmed' ? 10 : 0) + (docPriority[prev.docType] ?? 0)
        const nextScore = (candidate.confidence === 'confirmed' ? 10 : 0) + (docPriority[candidate.docType] ?? 0)
        if (nextScore > prevScore) {
          docExtractionsByField[ext.field_key] = candidate
        }
      }
    }
  }

  return (
    <SurveyPageClient
      sessionId={sessionId}
      initialQuestions={questions}
      allQuestions={allQuestions}
      initialAnswers={finalAnswers}
      allSessionAnswers={syncedAnswers}
      extractions={flatExtractions}
      ftcSummary={ftcSummary}
      stepNumber={stepNumber != null && !Number.isNaN(stepNumber) ? stepNumber : null}
      focusQuestionKey={focusQuestionKey?.trim() || null}
      isPremium={Boolean(sessionResult.data.is_premium)}
      brand={brandRow ?? undefined}
      brandName={brandRow?.brand_name ?? ''}
      docExtractionsByField={docExtractionsByField}
    />
  )
}
