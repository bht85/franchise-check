import {
  formatKRW,
  type Brand,
  type DocumentExtraction,
  type Question,
  type QuestionAnswer,
  type SourceType,
} from '@/types'
import { QuestionEngine } from '@/lib/question-engine'
import { RiskEngine, type RiskEngineOutput, type UserSituation } from '@/lib/risk-engine'
import type { FtcBrandSummary } from '@/lib/ftc-api'

export const VERIFICATION_CATEGORIES = [
  { index: '01', step: 1, label: '나의 창업 상황', desc: '자금 규모, 경험, 운영 방식' },
  { index: '02', step: 3, label: '본사 상담 내용', desc: '상담 내용 및 본사 신뢰도' },
  { index: '03', step: 4, label: '투자금/비용 확인', desc: '초기 투자비용 및 월 고정비' },
  { index: '04', step: 5, label: '매출/수익 확인', desc: '예상 매출 및 손익분기점' },
  { index: '05', step: 6, label: '계약조건 확인', desc: '계약 기간, 위약금, 갱신 조건' },
  { index: '06', step: 7, label: '본사/가맹점 확인', desc: '실제 가맹점 방문 및 본사 검증' },
] as const

export const HUB_CATEGORY_STEPS = new Set<number>(VERIFICATION_CATEGORIES.map((c) => c.step))

const UNVERIFIED_VALUES = new Set([
  'unknown',
  'not_checked',
  'not_requested',
  'requested_not_received',
])

const SOURCE_LABELS: Partial<Record<SourceType, string>> = {
  disclosure_doc: '공정위 정보공개서',
  contract: '가맹계약서',
  hq_document: '본사 제공 문서',
  hq_email: '본사 이메일',
  hq_sms: '본사 문자',
  hq_verbal: '본사 구두 설명',
  actual_owner: '실제 점주 확인',
  self_verified: '직접 확인',
}

export interface CategoryProgressSummary {
  index: string
  step: number
  label: string
  desc: string
  totalCount: number
  answeredCount: number
  confirmedCount: number
  ftcAutoCount: number
  completionPct: number
  score: number
  completedAt: string | null
}

export interface ConfirmedItemSummary {
  questionKey: string
  stepNumber: number
  categoryLabel: string
  questionText: string
  displayValue: string
  sourceLabel: string | null
}

export interface MissingActionItem {
  questionId: string
  questionKey: string
  stepNumber: number
  categoryLabel: string
  questionText: string
  riskWeight: number
  riskLevel: 'high' | 'medium' | 'low'
  answerState: 'not_checked' | 'unknown'
  estimatedGainScore: number
  href: string
}

export interface UnifiedSessionSummary {
  readinessScore: number
  overallProgressPct: number
  answeredCount: number
  confirmedCount: number
  totalQuestions: number
  conditionalCount: number
  unknownCount: number
  uncheckedCount: number
  completedCategoriesCount: number
  totalCategoriesCount: number
  categories: CategoryProgressSummary[]
  recommendedNextCategory: CategoryProgressSummary | null
  confirmedItems: ConfirmedItemSummary[]
  missingItemsSorted: MissingActionItem[]
  nextThreeActions: MissingActionItem[]
  riskOutput: RiskEngineOutput
}

export function formatAnswerDisplayValue(q: Question, a: QuestionAnswer): string {
  const val = a.answer_value
  if (val === null || val === undefined || val === '') return '확인 완료'

  if (q.answer_type === 'amount') {
    const num = Number(val)
    if (Number.isFinite(num) && num > 0) return formatKRW(num)
    return `${val}`
  }

  if (q.answer_type === 'boolean') {
    if (val === true || val === 'true' || val === 'yes') return '예'
    if (val === false || val === 'false' || val === 'no') return '아니오'
  }

  if (Array.isArray(val)) {
    const labels = val.map((item) => {
      const opt = q.options?.find((o) => o.option_key === String(item))
      return opt?.option_text ?? String(item)
    })
    return labels.join(', ')
  }

  const matchedOpt = q.options?.find((o) => o.option_key === String(val))
  if (matchedOpt) return matchedOpt.option_text

  return String(val)
}

export function extractUserSituationFromAnswers(
  answersByKey: Record<string, QuestionAnswer>
): UserSituation {
  const expVal =
    answersByKey['has_food_experience']?.answer_value ??
    answersByKey['has_experience']?.answer_value
  return {
    own_capital: Number(answersByKey['own_capital']?.answer_value || 0) || null,
    use_loan:
      String(
        answersByKey['loan_plan']?.answer_value ||
          answersByKey['use_loan']?.answer_value ||
          ''
      ) || null,
    has_experience: expVal === 'yes' || expVal === 'partial' || expVal === 'true',
    operation_style: String(answersByKey['operation_style']?.answer_value || '') || null,
    monthly_loan_payment: Number(answersByKey['monthly_loan_payment']?.answer_value || 0) || null,
    monthly_living_cost: Number(answersByKey['monthly_living_cost']?.answer_value || 0) || null,
    target_monthly_profit: Number(answersByKey['target_monthly_profit']?.answer_value || 0) || null,
  }
}

/**
 * 빠른 진단 · 허브 · 영역별 설문 · 리포트 · 대시보드 카드가 모두 공유하는 단일 준비도·진행률 계산기
 */
export function computeUnifiedSessionSummary(params: {
  sessionId: string
  brand: Brand
  questions: Question[]
  answers: QuestionAnswer[]
  extractions?: DocumentExtraction[]
  userSituation?: UserSituation
  ftcSummary?: FtcBrandSummary | null
}): UnifiedSessionSummary {
  const { sessionId, brand, questions, answers, extractions = [], ftcSummary } = params

  const hubQuestions = questions.filter((q) => q.is_active && HUB_CATEGORY_STEPS.has(q.step_number))
  const answersMap: Record<string, QuestionAnswer> = {}
  const answersByKey: Record<string, QuestionAnswer> = {}
  const keyById: Record<string, string> = {}

  for (const q of questions) {
    keyById[q.id] = q.question_key
  }
  for (const a of answers) {
    answersMap[a.question_id] = a
    const key = keyById[a.question_id]
    if (key) answersByKey[key] = a
  }

  const engine = new QuestionEngine({ questions: hubQuestions, answers: answersMap })
  const activeQueue = engine.buildQueue()
  const totalQuestions = activeQueue.length
  const totalQueueWeight = Math.max(
    1,
    activeQueue.reduce((s, q) => s + q.risk_weight, 0)
  )

  let answeredCount = 0
  let confirmedCount = 0
  let unknownCount = 0
  let uncheckedCount = 0

  const confirmedItems: ConfirmedItemSummary[] = []
  const missingItemsSorted: MissingActionItem[] = []
  const catLabelByStep = Object.fromEntries(VERIFICATION_CATEGORIES.map((c) => [c.step, c.label]))

  for (const q of activeQueue) {
    const a = answersMap[q.id]
    const state = a?.answer_state ?? 'not_checked'
    const isUnverifiedVal = UNVERIFIED_VALUES.has(String(a?.answer_value ?? ''))
    const catLabel = catLabelByStep[q.step_number] ?? '점검 항목'

    if (a && state !== 'not_checked') {
      answeredCount++
    }

    if (a && state === 'confirmed' && !isUnverifiedVal) {
      confirmedCount++
      confirmedItems.push({
        questionKey: q.question_key,
        stepNumber: q.step_number,
        categoryLabel: catLabel,
        questionText: q.question_text.split('\n')[0],
        displayValue: formatAnswerDisplayValue(q, a),
        sourceLabel: a.source_type ? SOURCE_LABELS[a.source_type] ?? null : null,
      })
    } else {
      if (state === 'unknown' || (state === 'confirmed' && isUnverifiedVal)) {
        unknownCount++
      } else {
        uncheckedCount++
      }
      const riskLevel: MissingActionItem['riskLevel'] =
        q.risk_weight >= 4 ? 'high' : q.risk_weight >= 2 ? 'medium' : 'low'
      const estimatedGainScore = Math.max(1, Math.round((q.risk_weight / totalQueueWeight) * 100))
      missingItemsSorted.push({
        questionId: q.id,
        questionKey: q.question_key,
        stepNumber: q.step_number,
        categoryLabel: catLabel,
        questionText: q.question_text.split('\n')[0],
        riskWeight: q.risk_weight,
        riskLevel,
        answerState: state === 'unknown' ? 'unknown' : 'not_checked',
        estimatedGainScore,
        href: `/session/${sessionId}/survey?step=${q.step_number}&q=${encodeURIComponent(q.question_key)}`,
      })
    }
  }

  missingItemsSorted.sort((a, b) => {
    if (b.riskWeight !== a.riskWeight) return b.riskWeight - a.riskWeight
    if (a.answerState !== b.answerState) return a.answerState === 'unknown' ? -1 : 1
    return a.stepNumber - b.stepNumber
  })

  const categories: CategoryProgressSummary[] = VERIFICATION_CATEGORIES.map((cat) => {
    const qs = activeQueue.filter((q) => q.step_number === cat.step)
    const totalCount = qs.length
    const stepAnswered = qs.filter((q) => {
      const a = answersMap[q.id]
      return a && a.answer_state !== 'not_checked'
    })
    const stepAnsweredCount = stepAnswered.length
    const stepConfirmedCount = qs.filter((q) => {
      const a = answersMap[q.id]
      return a && a.answer_state === 'confirmed' && !UNVERIFIED_VALUES.has(String(a.answer_value ?? ''))
    }).length
    const ftcAutoCount = qs.filter((q) => {
      const a = answersMap[q.id]
      return a?.source_type === 'disclosure_doc' && a?.answer_state === 'confirmed'
    }).length
    const completionPct =
      totalCount > 0 ? Math.min(100, Math.round((stepAnsweredCount / totalCount) * 100)) : 0

    const totalWeight = qs.reduce((s, q) => s + q.risk_weight, 0)
    const scoredWeight = qs.reduce((s, q) => {
      const a = answersMap[q.id]
      if (!a || a.answer_state === 'not_checked') return s
      if (a.answer_state === 'confirmed' && !UNVERIFIED_VALUES.has(String(a.answer_value ?? ''))) {
        return s + q.risk_weight
      }
      return s + q.risk_weight * 0.35
    }, 0)
    const score = totalWeight > 0 ? Math.round((scoredWeight / totalWeight) * 100) : 0

    let completedAt: string | null = null
    if (completionPct === 100 && stepAnswered.length > 0) {
      const timestamps = stepAnswered
        .map((q) => answersMap[q.id]?.updated_at || answersMap[q.id]?.created_at)
        .filter((ts): ts is string => Boolean(ts))
        .sort()
      completedAt = timestamps[timestamps.length - 1] ?? null
    }

    return {
      ...cat,
      totalCount,
      answeredCount: stepAnsweredCount,
      confirmedCount: stepConfirmedCount,
      ftcAutoCount,
      completionPct,
      score,
      completedAt,
    }
  })

  const completedCategoriesCount = categories.filter((c) => c.completionPct === 100).length
  // 다음 추천 영역 우선순위 통일: 진행 중인 영역(1~99%) 우선 → 미시작 영역(0%) 순 → 단계 번호 오름차순
  const recommendedCategoryOrder = [
    ...categories.filter((c) => c.completionPct > 0 && c.completionPct < 100),
    ...categories.filter((c) => c.completionPct === 0),
  ]
  const recommendedNextCategory = recommendedCategoryOrder[0] ?? null
  const categoryPriorityRank = new Map(
    recommendedCategoryOrder.map((cat, idx) => [cat.step, idx])
  )

  const nextThreeActions = [...missingItemsSorted]
    .sort((a, b) => {
      const rankA = categoryPriorityRank.get(a.stepNumber) ?? 999
      const rankB = categoryPriorityRank.get(b.stepNumber) ?? 999
      if (rankA !== rankB) return rankA - rankB
      if (b.riskWeight !== a.riskWeight) return b.riskWeight - a.riskWeight
      if (a.answerState !== b.answerState) return a.answerState === 'unknown' ? -1 : 1
      return a.stepNumber - b.stepNumber
    })
    .slice(0, 3)

  const conditionalCount = Math.max(0, hubQuestions.length - totalQuestions)

  const overallProgressPct =
    totalQuestions > 0 ? Math.min(100, Math.round((answeredCount / totalQuestions) * 100)) : 0

  const userSituation = params.userSituation ?? extractUserSituationFromAnswers(answersByKey)
  const riskOutput = new RiskEngine().calculate({
    sessionId,
    questions,
    answers: answersMap,
    answersByKey,
    extractions,
    brand,
    userSituation,
    ftcSummary,
  })

  return {
    readinessScore: riskOutput.result.readiness_score,
    overallProgressPct,
    answeredCount,
    confirmedCount,
    totalQuestions,
    conditionalCount,
    unknownCount,
    uncheckedCount,
    completedCategoriesCount,
    totalCategoriesCount: categories.length,
    categories,
    recommendedNextCategory,
    confirmedItems,
    missingItemsSorted,
    nextThreeActions,
    riskOutput,
  }
}
