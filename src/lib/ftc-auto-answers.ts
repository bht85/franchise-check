import { createSupabaseAdminClient } from '@/lib/supabase/admin'
import type { FtcBrandSummary } from '@/lib/ftc-api'
import type { Question, QuestionAnswer } from '@/types'

export interface FtcPrefillRow {
  question_id: string
  question_key: string
  answer_value: unknown
  answer_state: 'confirmed'
  source_type: 'disclosure_doc'
}

/**
 * 공정위 Open API 데이터로 즉시 확정할 수 있는 최대 10개 공식 정보공개서 질문 자동 답변 생성
 * (사용자에게 이미 공정위에 있는 숫자를 다시 묻지 않도록 자동 완료 처리)
 */
export function buildFtcOfficialAnswerRows(
  ftc: FtcBrandSummary,
  questions: Question[]
): FtcPrefillRow[] {
  const qByKey = new Map(questions.map((q) => [q.question_key, q]))
  const rows: FtcPrefillRow[] = []

  const add = (key: string, value: unknown) => {
    const q = qByKey.get(key)
    if (!q) return
    rows.push({
      question_id: q.id,
      question_key: key,
      answer_value: value,
      answer_state: 'confirmed',
      source_type: 'disclosure_doc',
    })
  }

  const hasStartupStats =
    ftc.totalStartupCostWon > 0 ||
    ftc.franchiseFeeWon > 0 ||
    ftc.educationFeeWon > 0 ||
    ftc.depositWon > 0

  // STEP 4: 공식 가맹비 · 교육비 · 보증금 (0원 면제 브랜드도 공식 0원으로 확정)
  if (hasStartupStats) {
    add('franchise_fee_confirmed', ftc.franchiseFeeWon)
    add('education_fee_confirmed', ftc.educationFeeWon)
    add('deposit_confirmed', ftc.depositWon)
  }

  // STEP 5: 공식 월평균 매출 · 산정 기간(직전 1년 법정 기준) · 산정 매장 수
  if (ftc.monthlyAvgSalesWon > 0) {
    add('disclosure_avg_sales', ftc.monthlyAvgSalesWon)
    add('sales_calculation_period', 'recent_1y')
    if (ftc.storeCount > 0) {
      add('sales_store_count', `${ftc.storeCount.toLocaleString()}개 (${ftc.year} 공정위 기준)`)
    }
  }

  // STEP 7: 본사 직영점 유무 · 전국 가맹점 수 · 신규 개점 수 · 폐점(해지+종료) 수
  if (typeof ftc.directStoreCount === 'number') {
    add('direct_store_exists', ftc.directStoreCount > 0 ? 'yes' : 'no')
  }

  if (ftc.storeCount > 0 || ftc.closureCount > 0) {
    add(
      'total_store_count',
      `${ftc.storeCount.toLocaleString()}개${
        typeof ftc.directStoreCount === 'number'
          ? ` (직영 ${ftc.directStoreCount.toLocaleString()}개)`
          : ''
      }`
    )
    add('new_stores_last_year', `${ftc.newCount.toLocaleString()}개`)
    add(
      'closed_stores_last_year',
      `${ftc.closureCount.toLocaleString()}개 (해지 ${ftc.cancelCount}·종료 ${ftc.endCount})`
    )
  }

  return rows
}

/**
 * 기존에 생성된 세션이라도 공정위 매칭 브랜드라면 누락된 공식 수치 답변을 자동 동기화하여
 * 사용자에게 중복 질문을 던지지 않도록 보장
 */
export async function syncFtcOfficialAnswersForSession(params: {
  sessionId: string
  ftc: FtcBrandSummary | null
  allQuestions: Question[]
  existingAnswers: QuestionAnswer[]
}): Promise<QuestionAnswer[]> {
  const { sessionId, ftc, allQuestions, existingAnswers } = params
  if (!ftc || allQuestions.length === 0) return existingAnswers

  const candidates = buildFtcOfficialAnswerRows(ftc, allQuestions)
  if (candidates.length === 0) return existingAnswers

  const PURE_STAT_KEYS = new Set([
    'disclosure_avg_sales',
    'sales_calculation_period',
    'sales_store_count',
    'direct_store_exists',
    'total_store_count',
    'new_stores_last_year',
    'closed_stores_last_year',
  ])

  const existingByQId = new Map(existingAnswers.map((a) => [a.question_id, a]))
  const toUpsert: FtcPrefillRow[] = []

  for (const row of candidates) {
    const prev = existingByQId.get(row.question_id)
    const isPureStat = PURE_STAT_KEYS.has(row.question_key)
    if (
      !prev ||
      prev.answer_state !== 'confirmed' ||
      (isPureStat && prev.source_type !== 'disclosure_doc')
    ) {
      toUpsert.push(row)
    }
  }

  if (toUpsert.length === 0) return existingAnswers

  try {
    const admin = createSupabaseAdminClient()
    const nowIso = new Date().toISOString()
    const { data: saved } = await admin
      .from('question_answers')
      .upsert(
        toUpsert.map((r) => ({
          session_id: sessionId,
          question_id: r.question_id,
          answer_value: r.answer_value,
          answer_state: r.answer_state,
          source_type: r.source_type,
        })),
        { onConflict: 'session_id, question_id' }
      )
      .select('*')

    const mergedMap = new Map(existingAnswers.map((a) => [a.question_id, a]))
    for (const s of (saved ?? []) as QuestionAnswer[]) {
      mergedMap.set(s.question_id, s)
    }
    // DB 응답 지연 시에도 메모리 상태 즉시 보장
    for (const r of toUpsert) {
      if (!mergedMap.has(r.question_id)) {
        mergedMap.set(r.question_id, {
          id: `ftc-${r.question_id}`,
          session_id: sessionId,
          question_id: r.question_id,
          answer_value: r.answer_value,
          answer_state: 'confirmed',
          source_type: 'disclosure_doc',
          created_at: nowIso,
          updated_at: nowIso,
        })
      }
    }

    const mergedList = Array.from(mergedMap.values())
    const answeredCount = mergedList.filter((a) => a.answer_state !== 'not_checked').length
    const pct = Math.min(100, Math.round((answeredCount / allQuestions.length) * 100))
    await admin.from('brand_sessions').update({ completion_pct: pct }).eq('id', sessionId)

    return mergedList
  } catch (err) {
    console.warn('[ftc-sync] Failed to backfill FTC official answers:', err)
    return existingAnswers
  }
}
