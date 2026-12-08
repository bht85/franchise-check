import { NextRequest, NextResponse } from 'next/server'
import { createSupabaseServerClient } from '@/lib/supabase/server'
import { getCachedActiveQuestions } from '@/lib/supabase/queries'
import { RiskEngine } from '@/lib/risk-engine'
import { findFtcBrandRecord } from '@/lib/ftc-api'
import { syncFtcOfficialAnswersForSession } from '@/lib/ftc-auto-answers'
import { checkRateLimit, isValidUuid, verifySameOrigin } from '@/lib/security'
import type {
  QuestionAnswer,
  DocumentExtraction,
  DocumentType,
  ReportData,
  RiskFlag,
  FollowupQuestion,
  UploadedDocumentSummary,
} from '@/types'

export async function POST(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: 'Forbidden origin' }, { status: 403 })
  }

  const supabase = await createSupabaseServerClient()
  const [
    {
      data: { user },
    },
    body,
  ] = await Promise.all([supabase.auth.getUser(), req.json().catch(() => null)])

  if (!user) return new Response('Unauthorized', { status: 401 })

  const rl = checkRateLimit(`risk-calc:${user.id}`, 15, 60_000)
  if (!rl.allowed) {
    return NextResponse.json(
      { error: '리포트 생성 요청이 너무 많습니다. 잠시 후 다시 시도해주세요.' },
      { status: 429 }
    )
  }

  const session_id = (body as { session_id?: unknown } | null)?.session_id
  if (!isValidUuid(session_id)) {
    return NextResponse.json({ error: '유효한 session_id가 필요합니다.' }, { status: 400 })
  }

  const [sessionResult, qList, answersResult, docsResult, existingReportResult] =
    await Promise.all([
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
        .select('id, doc_type, original_filename, created_at, parse_status, document_extractions(*)')
        .eq('session_id', session_id)
        .eq('parse_status', 'done')
        .order('created_at', { ascending: false }),
      supabase
        .from('reports')
        .select('id, report_data')
        .eq('session_id', session_id)
        .maybeSingle(),
    ])

  const session = sessionResult.data
  if (!session) return NextResponse.json({ error: '세션 없음' }, { status: 404 })

  const existingReport = existingReportResult.data
  const prevReportData = (existingReport?.report_data ?? null) as Partial<ReportData> | null

  // 프리미엄 세션의 7일 기한 / 최대 5회 서류 재분석 제한 확인
  const doneDocs = docsResult.data ?? []
  const nowIso = new Date().toISOString()
  const premiumStartedAt =
    prevReportData?.premium_started_at ?? (session.is_premium ? nowIso : undefined)
  const prevReanalysisCount = prevReportData?.reanalysis_count ?? 0

  if (session.is_premium && doneDocs.length > 0) {
    if (premiumStartedAt) {
      const expiresAt = new Date(premiumStartedAt).getTime() + 7 * 24 * 60 * 60 * 1000
      if (Date.now() > expiresAt) {
        return NextResponse.json(
          { error: '프리미엄 서류 재분석 이용 기한(7일)이 만료되었습니다.' },
          { status: 403 }
        )
      }
    }
    if (prevReanalysisCount >= 5) {
      return NextResponse.json(
        { error: '프리미엄 서류 재분석 횟수(최대 5회)를 모두 사용하셨습니다.' },
        { status: 403 }
      )
    }
  }

  // doc_type별 최신 업로드 문서 1건씩 우선 반영
  const latestDocByType = new Map<string, (typeof doneDocs)[number]>()
  for (const doc of doneDocs) {
    if (!latestDocByType.has(doc.doc_type)) {
      latestDocByType.set(doc.doc_type, doc)
    }
  }
  const activeDocs = Array.from(latestDocByType.values())

  const groupedExtractions: Record<string, DocumentExtraction[]> = {}
  const uploadedDocuments: UploadedDocumentSummary[] = []
  const flatExtractions: DocumentExtraction[] = []

  for (const doc of activeDocs) {
    const docExts = ((doc.document_extractions as DocumentExtraction[] | null) ?? []).filter(
      (e) => e.confidence !== 'not_found' && e.extracted_value
    )
    groupedExtractions[doc.doc_type] = docExts
    flatExtractions.push(...docExts)
    uploadedDocuments.push({
      id: doc.id as string,
      doc_type: doc.doc_type as DocumentType,
      original_filename: doc.original_filename as string,
      created_at: doc.created_at as string,
      extraction_count: docExts.length,
    })
  }

  const brandObj = session.brand as { brand_name?: string; hq_name?: string } | null
  const ftcSummary = brandObj?.brand_name
    ? await findFtcBrandRecord(brandObj.brand_name, brandObj.hq_name).catch(() => null)
    : null

  const rawAList = (answersResult.data ?? []) as QuestionAnswer[]
  const aList = await syncFtcOfficialAnswersForSession({
    sessionId: session_id,
    ftc: ftcSummary,
    allQuestions: qList,
    existingAnswers: rawAList,
  })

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

  const expVal =
    answersByKeyMap['has_food_experience']?.answer_value ??
    answersByKeyMap['has_experience']?.answer_value
  const userSituation = {
    own_capital: Number(answersByKeyMap['own_capital']?.answer_value || 0),
    use_loan: String(
      answersByKeyMap['loan_plan']?.answer_value ||
        answersByKeyMap['use_loan']?.answer_value ||
        ''
    ),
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
      extractions: flatExtractions,
      brand: session.brand,
      userSituation,
      ftcSummary,
    })

    const typedFlags = output.flags as RiskFlag[]
    const typedFollowups = output.followupQuestions as FollowupQuestion[]
    const nextReanalysisCount =
      session.is_premium && activeDocs.length > 0
        ? prevReanalysisCount + 1
        : prevReanalysisCount

    const reportData: ReportData = {
      brand: session.brand,
      risk_result: output.result,
      score_explanation: output.scoreExplanation,
      flags: typedFlags,
      top_issues: typedFlags.filter((f) => f.severity === 'critical'),
      discrepancies: typedFlags.filter((f) => f.flag_type === 'discrepancy'),
      missing_items: typedFlags.filter((f) => f.flag_type === 'missing_critical'),
      followup_questions: typedFollowups,
      document_extractions: groupedExtractions,
      uploaded_documents: uploadedDocuments,
      negotiation_message: output.negotiationMessage,
      reanalysis_count: nextReanalysisCount,
      premium_started_at: premiumStartedAt,
      lead_requests: prevReportData?.lead_requests,
      ftc_summary: ftcSummary
        ? {
            year: ftcSummary.year,
            brandName: ftcSummary.brandName,
            hqName: ftcSummary.hqName,
            hqRepName: ftcSummary.hqRepName,
            categoryLarge: ftcSummary.categoryLarge,
            categoryMedium: ftcSummary.categoryMedium,
            majorProducts: ftcSummary.majorProducts,
            businessStartDate: ftcSummary.businessStartDate,
            storeCount: ftcSummary.storeCount,
            directStoreCount: ftcSummary.directStoreCount,
            newCount: ftcSummary.newCount,
            transferCount: ftcSummary.transferCount,
            closureCount: ftcSummary.closureCount,
            closureRatePct: ftcSummary.closureRatePct,
            turnoverCount: ftcSummary.turnoverCount,
            turnoverRatePct: ftcSummary.turnoverRatePct,
            monthlyAvgSalesWon: ftcSummary.monthlyAvgSalesWon,
            areaAvgSalesWon: ftcSummary.areaAvgSalesWon,
            areaMonthlySalesWon: ftcSummary.areaMonthlySalesWon,
            estimatedAvgPyeong: ftcSummary.estimatedAvgPyeong,
            franchiseFeeWon: ftcSummary.franchiseFeeWon,
            educationFeeWon: ftcSummary.educationFeeWon,
            depositWon: ftcSummary.depositWon,
            otherStartupFeeWon: ftcSummary.otherStartupFeeWon,
            totalStartupCostWon: ftcSummary.totalStartupCostWon,
            history: ftcSummary.history,
            regionalStores: ftcSummary.regionalStores,
            interiorCost: ftcSummary.interiorCost ?? null,
            hqFinancial: ftcSummary.hqFinancial ?? null,
            lawViolation: ftcSummary.lawViolation ?? null,
            industryBenchmark: ftcSummary.industryBenchmark ?? null,
          }
        : null,
      user_situation: userSituation,
      verdict: output.verdict,
      generated_at: nowIso,
    }

    // session_id UNIQUE 제약 기반 원자적 upsert (동시 요청 시 duplicate key 500 방지)
    const saveRes = await supabase
      .from('reports')
      .upsert(
        {
          session_id,
          report_data: reportData,
          verdict: output.verdict,
        },
        { onConflict: 'session_id' }
      )
      .select()
      .single()

    if (saveRes.error || !saveRes.data) {
      console.error('Report save error:', saveRes.error || 'No report returned')
      return NextResponse.json(
        { error: saveRes.error?.message || '리포트 저장 실패' },
        { status: 500 }
      )
    }

    const answeredCount = aList.filter((a) => a.answer_state !== 'not_checked').length
    const latestPct =
      qList.length > 0 ? Math.min(100, Math.round((answeredCount / qList.length) * 100)) : 0
    const newStatus = latestPct >= 100 ? 'completed' : 'in_progress'
    if (session.status !== newStatus || session.completion_pct !== latestPct) {
      await supabase
        .from('brand_sessions')
        .update({ status: newStatus, completion_pct: latestPct })
        .eq('id', session_id)
    }

    return NextResponse.json({ report: saveRes.data, share_token: saveRes.data.share_token })
  } catch (err) {
    console.error('RiskEngine calculation error:', err)
    return NextResponse.json({ error: '분석 중 오류 발생' }, { status: 500 })
  }
}
