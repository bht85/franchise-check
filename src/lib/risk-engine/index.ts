import type {
  Question,
  QuestionAnswer,
  DocumentExtraction,
  RiskResult,
  RiskFlag,
  FollowupQuestion,
  FinalVerdict,
  Brand,
  ScoreBreakdownItem,
  ScoreExplanation,
} from '@/types'
import { formatKRW } from '@/types'
import { QuestionEngine } from '@/lib/question-engine'
import { parseKoreanAmountToWon } from '@/lib/document-parser/extractor'
import type { FtcBrandSummary } from '@/lib/ftc-api'

const RISK_HUB_STEPS = new Set([1, 3, 4, 5, 6, 7])

// ============================================================
// 리스크 계산 엔진 (설문 + AI 문서 추출 20개 필드 통합 교차 검증)
// ============================================================

export interface UserSituation {
  own_capital: number | null
  use_loan: string | null
  monthly_loan_payment: number | null
  has_experience: boolean | null
  operation_style: string | null
  target_monthly_profit: number | null
  monthly_living_cost: number | null
}

export interface RiskEngineInput {
  sessionId: string
  questions: Question[]
  answers: Record<string, QuestionAnswer>
  answersByKey: Record<string, QuestionAnswer>
  extractions: DocumentExtraction[]
  brand: Brand
  userSituation: UserSituation
  ftcSummary?: FtcBrandSummary | null
}

export interface RiskEngineOutput {
  result: Omit<RiskResult, 'id' | 'calculated_at'>
  scoreExplanation: ScoreExplanation
  flags: Omit<RiskFlag, 'id' | 'created_at'>[]
  followupQuestions: Omit<FollowupQuestion, 'id' | 'created_at'>[]
  negotiationMessage: string
  verdict: FinalVerdict
}

function getAnswerValue(
  answersByKey: Record<string, QuestionAnswer>,
  key: string
): unknown {
  return answersByKey[key]?.answer_value ?? null
}

function getAnswerState(
  answersByKey: Record<string, QuestionAnswer>,
  key: string
) {
  return answersByKey[key]?.answer_state ?? 'not_checked'
}

function getExtraction(
  extractions: DocumentExtraction[],
  field: string
): DocumentExtraction | undefined {
  return extractions.find(
    (e) =>
      e.field_key === field &&
      e.confidence !== 'not_found' &&
      Boolean(e.extracted_value && e.extracted_value.trim())
  )
}

function pctDiff(a: number, b: number): number {
  if (b === 0) return 0
  return Math.abs((a - b) / b)
}

function resolveCostAmount(
  answersByKey: Record<string, QuestionAnswer>,
  extractions: DocumentExtraction[],
  answerKey: string,
  extractionField: string
): number {
  const fromSurvey = Number(getAnswerValue(answersByKey, answerKey) ?? 0)
  if (fromSurvey > 0) return fromSurvey
  const ext = getExtraction(extractions, extractionField)
  return parseKoreanAmountToWon(ext?.extracted_value) ?? 0
}

function isZeroOrExemptText(val: string | null | undefined): boolean {
  if (!val) return true
  const t = val.replace(/\s+/g, '').toLowerCase()
  return /없음|면제|무료|부과하지않|해당없음|^none$|^0원?$|^0만원?$/.test(t)
}

function isUnverifiedChoice(val: unknown): boolean {
  if (val === null || val === undefined || val === '') return true
  return ['unknown', 'not_checked', 'not_requested', 'requested_not_received'].includes(
    String(val)
  )
}

function estimateTotalInvestment(input: RiskEngineInput): number {
  const { answersByKey, extractions, brand, ftcSummary } = input
  const franchiseFee = resolveCostAmount(answersByKey, extractions, 'franchise_fee_confirmed', 'franchise_fee')
  const educationFee = resolveCostAmount(answersByKey, extractions, 'education_fee_confirmed', 'education_fee')
  const deposit = resolveCostAmount(answersByKey, extractions, 'deposit_confirmed', 'deposit')
  const equipment = resolveCostAmount(answersByKey, extractions, 'equipment_cost_confirmed', 'equipment_cost')
  const posCost = Number(getAnswerValue(answersByKey, 'pos_cost_confirmed') ?? 0)
  const inventory = resolveCostAmount(answersByKey, extractions, 'initial_inventory_cost', 'initial_inventory')

  const extInterior = parseKoreanAmountToWon(getExtraction(extractions, 'interior_cost')?.extracted_value) ?? 0
  const perPyeong = Number(getAnswerValue(answersByKey, 'interior_cost_per_pyeong') ?? 0)
  const estimatedPyeong =
    brand?.store_size_sqm && brand.store_size_sqm > 0
      ? Math.max(8, Math.round(brand.store_size_sqm / 3.3058))
      : 15
  const interiorTotal = extInterior > 0 ? extInterior : perPyeong > 0 ? perPyeong * estimatedPyeong : 0

  const itemizedSum =
    franchiseFee + educationFee + deposit + equipment + posCost + inventory + interiorTotal
  const hqClaimedTotal = Number(getAnswerValue(answersByKey, 'hq_claimed_total_cost') ?? 0)
  const ftcStartupTotal = ftcSummary?.totalStartupCostWon ?? 0

  return Math.max(itemizedSum, hqClaimedTotal, ftcStartupTotal)
}

export class RiskEngine {
  calculate(input: RiskEngineInput): RiskEngineOutput {
    const flags = this.detectAll(input)
    const scoreExplanation = this.buildScoreExplanation(input, flags)
    const result = this.calcScores(input, flags, scoreExplanation.totalScore)
    const followupQuestions = this.generateFollowupQuestions(flags, input)
    const negotiationMessage = this.generateNegotiationMessage(flags, input)
    const verdict = this.determineVerdict(result, flags)

    return {
      result,
      scoreExplanation,
      flags,
      followupQuestions,
      negotiationMessage,
      verdict,
    }
  }

  private calcScores(
    input: RiskEngineInput,
    flags: Omit<RiskFlag, 'id' | 'created_at'>[],
    readinessScore: number
  ): Omit<RiskResult, 'id' | 'calculated_at'> {
    return {
      session_id: input.sessionId,
      readiness_score: readinessScore,
      info_check_score: this.calcInfoCheck(input),
      financial_burden_score: this.calcFinancialBurden(input),
      hq_transparency_score: this.calcHqTransparency(input),
      contract_check_score: this.calcContractCheck(input),
      sales_check_score: this.calcSalesCheck(input),
      operation_fit_score: this.calcOperationFit(input),
      total_missing_risk: this.calcMissingRisk(input, flags),
    }
  }

  private buildBrandBenchmarkGrade(
    ftc?: FtcBrandSummary | null
  ): ScoreExplanation['brandBenchmarkGrade'] {
    if (!ftc) return null
    const bench = ftc.industryBenchmark
    const salesDiffPct =
      bench && bench.avgMonthlySalesWon > 0 && ftc.monthlyAvgSalesWon > 0
        ? Math.round(
            ((ftc.monthlyAvgSalesWon - bench.avgMonthlySalesWon) / bench.avgMonthlySalesWon) * 100
          )
        : null

    const parts: string[] = [`전국 ${ftc.storeCount.toLocaleString()}개점`]
    if (ftc.monthlyAvgSalesWon > 0) {
      parts.push(
        `월매출 ${formatKRW(ftc.monthlyAvgSalesWon)}${
          salesDiffPct !== null
            ? ` (업종평균 ${salesDiffPct >= 0 ? `+${salesDiffPct}` : salesDiffPct}%)`
            : ''
        }`
      )
    }
    parts.push(
      `해지·종료율 ${ftc.closureRatePct}%${
        bench ? ` (업종평균 ${bench.avgClosureRatePct}%)` : ''
      }`
    )
    const summary = parts.join(' · ')

    if (
      ftc.closureRatePct >= 12 ||
      (salesDiffPct !== null && salesDiffPct <= -25)
    ) {
      return {
        grade: 'caution',
        label: '공정위 공식 지표 주의 구간',
        summary,
      }
    }

    if (
      ftc.closureRatePct <= 5 &&
      ((salesDiffPct !== null && salesDiffPct >= 10) || ftc.storeCount >= 300)
    ) {
      return {
        grade: 'excellent',
        label: '공정위 공식 지표 양호 (업종 평균 상회)',
        summary,
      }
    }

    return {
      grade: 'average',
      label: '공정위 공식 지표 업종 평균 수준',
      summary,
    }
  }

  /**
   * 투명한 점수 산출 근거 생성 (이중 과도 감점 제거 + 항목별 가감점 영수증 제공)
   */
  private buildScoreExplanation(
    input: RiskEngineInput,
    flags: Omit<RiskFlag, 'id' | 'created_at'>[]
  ): ScoreExplanation {
    const masterHubQs = input.questions.filter(
      (q) => q.is_active && RISK_HUB_STEPS.has(q.step_number)
    )
    const activeQs = new QuestionEngine({
      questions: masterHubQs,
      answers: input.answers,
    }).buildQueue()
    const conditionalCount = Math.max(0, masterHubQs.length - activeQs.length)
    let confirmedCount = 0
    let ftcAutoCount = 0
    let unknownCount = 0
    let uncheckedCount = 0

    for (const q of activeQs) {
      const ans = input.answersByKey[q.question_key]
      const state = ans?.answer_state ?? 'not_checked'
      const val = ans?.answer_value
      if (state === 'confirmed' && !isUnverifiedChoice(val)) {
        confirmedCount++
        if (ans?.source_type === 'disclosure_doc') ftcAutoCount++
      } else if (state === 'unknown' || (state === 'confirmed' && isUnverifiedChoice(val))) {
        unknownCount++
      } else {
        uncheckedCount++
      }
    }

    const baseScore = this.calcInfoCheck(input)
    const remainingCount = unknownCount + uncheckedCount
    const items: ScoreBreakdownItem[] = [
      {
        label: '기본 항목 확인 점수',
        detail: `기본 ${activeQs.length}개 중 ${confirmedCount}개 확인 · 미확인 ${remainingCount}개${
          conditionalCount > 0 ? ` (조건부 ${conditionalCount}개 별도)` : ''
        }${ftcAutoCount > 0 ? ` · 공정위 공식 ${ftcAutoCount}개 자동 반영` : ''}`,
        delta: baseScore,
        kind: 'base',
      },
    ]

    let running = baseScore

    const confirmedDocs = input.extractions.filter((e) => e.confidence === 'confirmed').length
    if (confirmedDocs >= 5) {
      items.push({
        label: '서류 원문 AI 대조 가산점',
        detail: `업로드 서류에서 핵심 계약·비용 조항 ${confirmedDocs}건 원문 확인`,
        delta: 8,
        kind: 'bonus',
      })
      running += 8
    }

    // 1) 본사 설명 vs 공식/서류 불일치 감점
    const discrepancyFlags = flags.filter((f) => f.flag_type === 'discrepancy')
    let substantivePenalty = 0
    if (discrepancyFlags.length > 0) {
      const rawDed = discrepancyFlags.reduce(
        (sum, f) => sum + (f.severity === 'critical' ? 14 : 7),
        0
      )
      const ded = Math.min(28, rawDed)
      substantivePenalty += ded
      running -= ded
      items.push({
        label: `본사 설명 · 공식 수치 불일치 (${discrepancyFlags.length}건)`,
        detail: discrepancyFlags.map((f) => f.title).join(' / '),
        delta: -ded,
        kind: 'deduction',
      })
    }

    // 2) 계약 조건 · 해지율 위험 감점
    const contractFlags = flags.filter((f) => f.flag_type === 'contract_risk')
    if (contractFlags.length > 0) {
      const rawDed = contractFlags.reduce(
        (sum, f) => sum + (f.severity === 'critical' ? 12 : f.severity === 'warning' ? 5 : 0),
        0
      )
      const ded = Math.min(24, rawDed)
      if (ded > 0) {
        substantivePenalty += ded
        running -= ded
        items.push({
          label: `계약 조항 · 폐점률 주의 (${contractFlags.length}건)`,
          detail: contractFlags.map((f) => f.title).join(' / '),
          delta: -ded,
          kind: 'deduction',
        })
      }
    }

    // 3) 자기자본 대비 창업비 초과 / 고정비 부담 감점
    const financialFlags = flags.filter((f) => f.flag_type === 'financial_risk')
    if (financialFlags.length > 0) {
      const rawDed = financialFlags.reduce(
        (sum, f) => sum + (f.severity === 'critical' ? 10 : f.severity === 'warning' ? 5 : 0),
        0
      )
      const ded = Math.min(18, rawDed)
      if (ded > 0) {
        substantivePenalty += ded
        running -= ded
        items.push({
          label: `자본 · 수익 구조 부담 (${financialFlags.length}건)`,
          detail: financialFlags.map((f) => f.title).join(' / '),
          delta: -ded,
          kind: 'deduction',
        })
      }
    }

    // 4) 계약 서명 전 필수 실사(산정서·영업지역·현직 점주) 미완료 감점
    // 초기/미완료 상태에서는 기본 점수(확인 항목 비율)에 이미 0점으로 반영되므로 이중 감점을 줄이고,
    // 직접 '미수령/모름/아니오'로 확인된 핵심 항목 중심으로만 완만하게 감점합니다.
    const missingCriticalFlags = flags.filter((f) => f.flag_type === 'missing_critical')
    if (missingCriticalFlags.length > 0) {
      const checkedRatio = activeQs.length > 0 ? confirmedCount / activeQs.length : 0
      const maxMissingDed = checkedRatio >= 0.6 ? 12 : Math.max(2, Math.round(checkedRatio * 10))
      const ded = Math.min(maxMissingDed, missingCriticalFlags.length * 2)
      running -= ded
      items.push({
        label: `서명 전 필수 실사 미완료 (${missingCriticalFlags.length}건)`,
        detail: missingCriticalFlags.map((f) => f.title).join(' / '),
        delta: -ded,
        kind: 'deduction',
      })
    }

    const totalScore = Math.max(0, Math.min(100, running))
    const potentialMaxScore = Math.max(totalScore, Math.min(100, 100 - substantivePenalty))

    return {
      totalScore,
      confirmedCount,
      ftcAutoCount,
      unknownCount,
      uncheckedCount,
      totalQuestions: activeQs.length,
      conditionalCount,
      potentialMaxScore,
      brandBenchmarkGrade: this.buildBrandBenchmarkGrade(input.ftcSummary),
      items,
    }
  }

  private calcInfoCheck(input: RiskEngineInput): number {
    const { questions, answers, answersByKey } = input
    if (questions.length === 0) return 0
    const masterHubQs = questions.filter(
      (q) => q.is_active && RISK_HUB_STEPS.has(q.step_number)
    )
    const activeQueue =
      masterHubQs.length > 0
        ? new QuestionEngine({ questions: masterHubQs, answers }).buildQueue()
        : questions.filter((q) => q.is_active)
    let totalWeight = 0
    let confirmedWeight = 0
    for (const q of activeQueue) {
      totalWeight += q.risk_weight
      const state = getAnswerState(answersByKey, q.question_key)
      const val = getAnswerValue(answersByKey, q.question_key)
      if (state === 'confirmed' && !isUnverifiedChoice(val)) {
        confirmedWeight += q.risk_weight
      } else if (state === 'unknown' || (state === 'confirmed' && isUnverifiedChoice(val))) {
        confirmedWeight += q.risk_weight * 0.3
      }
    }
    if (totalWeight === 0) return 0
    return Math.round((confirmedWeight / totalWeight) * 100)
  }

  private calcFinancialBurden(input: RiskEngineInput): number {
    const { userSituation, answersByKey } = input
    let burden = 0

    const ownCapital = userSituation.own_capital ?? 0
    const totalInvestment = estimateTotalInvestment(input)
    const operatingFund = Number(getAnswerValue(answersByKey, 'initial_operating_fund') ?? 0)
    const totalNeeded = totalInvestment + operatingFund

    if (ownCapital > 0 && totalNeeded > 0) {
      const ratio = totalNeeded / ownCapital
      if (ratio > 2.0) burden += 40
      else if (ratio > 1.5) burden += 25
      else if (ratio > 1.0) burden += 15
    }

    const loanPlan = userSituation.use_loan
    if (loanPlan === 'major' || loanPlan === 'true') burden += 20
    else if (loanPlan === 'partial') burden += 10

    const monthlyLoan = userSituation.monthly_loan_payment ?? 0
    const livingCost = userSituation.monthly_living_cost ?? 0
    const targetProfit = userSituation.target_monthly_profit ?? 0
    const monthlyFixed = monthlyLoan + livingCost

    if (targetProfit > 0 && monthlyFixed > 0) {
      if (monthlyFixed >= targetProfit) burden += 35
      else if (monthlyFixed >= targetProfit * 0.7) burden += 15
    }

    return Math.min(100, burden)
  }

  private calcHqTransparency(input: RiskEngineInput): number {
    const { answersByKey, extractions, ftcSummary } = input
    let score = 0

    const stateSalesEst = getAnswerState(answersByKey, 'sales_estimate_received')
    const valSalesEst = getAnswerValue(answersByKey, 'sales_estimate_received')
    const stateDoc = getAnswerState(answersByKey, 'hq_sales_doc_received')
    const valDoc = getAnswerValue(answersByKey, 'hq_sales_doc_received')

    if (stateDoc === 'confirmed') {
      if (stateSalesEst === 'confirmed') {
        if (valSalesEst === 'received') score += 45
        else if (valSalesEst === 'not_requested') score += 25
        else if (valSalesEst === 'requested_not_received') score += 15
        else if (valSalesEst === 'unknown') score += 10
      } else if (getExtraction(extractions, 'average_sales')) {
        score += 35
      }

      if (valDoc === 'yes') score += 35
      else if (valDoc === 'no') score += 20
      else if (valDoc === 'unknown') score += 15
    } else {
      // 퀵체크 등 hq_sales_doc_received 미입력 시 sales_estimate_received·문서추출·공정위 공시로 투명성 80점 배분
      if (stateSalesEst === 'confirmed') {
        if (valSalesEst === 'received') score += 80
        else if (valSalesEst === 'not_requested') score += 45
        else if (valSalesEst === 'requested_not_received') score += 25
        else if (valSalesEst === 'unknown') score += 20
      } else if (getExtraction(extractions, 'average_sales') || extractions.some((e) => e.confidence === 'confirmed')) {
        score += 60
      } else if (ftcSummary && ftcSummary.monthlyAvgSalesWon > 0) {
        score += 35
      }
    }

    const stateTerritory = getAnswerState(answersByKey, 'hq_claimed_territory')
    const valTerritory = getAnswerValue(answersByKey, 'hq_claimed_territory')
    if (stateTerritory === 'confirmed') {
      if (valTerritory && valTerritory !== 'unknown') score += 20
      else score += 10
    } else if (getExtraction(extractions, 'territory')) {
      score += 20
    }

    return Math.max(0, Math.min(100, score))
  }

  private calcContractCheck(input: RiskEngineInput): number {
    const { answersByKey, extractions } = input
    const pairs: Array<[string, string | null]> = [
      ['contract_term', 'contract_term'],
      ['renewal_conditions', 'renewal_conditions'],
      ['early_termination', 'termination_conditions'],
      ['territory_in_contract', 'territory'],
      ['remodeling_obligation', 'remodeling_obligation'],
      ['non_compete_clause', null],
      ['transfer_restriction', null],
      ['promo_cost_sharing', null],
    ]
    let confirmedCount = 0
    for (const [qKey, extField] of pairs) {
      const state = getAnswerState(answersByKey, qKey)
      const val = getAnswerValue(answersByKey, qKey)
      const hasExt = extField ? Boolean(getExtraction(extractions, extField)) : false
      if ((state === 'confirmed' && !isUnverifiedChoice(val)) || hasExt) confirmedCount++
    }
    return Math.round((confirmedCount / pairs.length) * 100)
  }

  private calcSalesCheck(input: RiskEngineInput): number {
    const { answersByKey, extractions } = input
    let score = 0
    const checks: Array<[string, number, string | null]> = [
      ['disclosure_avg_sales', 25, 'average_sales'],
      ['sales_estimate_received', 20, null],
      ['hq_sales_is_average_of_all', 15, null],
      ['top_store_concentration', 15, null],
      ['delivery_fee_profitability', 15, null],
      ['sales_calculation_period', 5, null],
      ['sales_store_count', 5, 'store_count'],
    ]
    for (const [key, weight, extField] of checks) {
      const state = getAnswerState(answersByKey, key)
      const val = getAnswerValue(answersByKey, key)
      const hasExt = extField ? Boolean(getExtraction(extractions, extField)) : false
      if ((state === 'confirmed' && !isUnverifiedChoice(val)) || hasExt) {
        score += weight
      }
    }
    return Math.min(100, score)
  }

  private calcOperationFit(input: RiskEngineInput): number {
    const { userSituation } = input
    let score = 70
    if (userSituation.has_experience === true) score += 15
    else if (userSituation.has_experience === false) score -= 10

    if (userSituation.operation_style === 'full_time') score += 10
    else if (userSituation.operation_style === 'employee') score -= 10

    return Math.max(0, Math.min(100, score))
  }

  private calcMissingRisk(
    input: RiskEngineInput,
    flags: Omit<RiskFlag, 'id' | 'created_at'>[]
  ): number {
    const { questions, answersByKey } = input
    let risk = 0
    for (const q of questions) {
      if (!q.is_active) continue
      const state = getAnswerState(answersByKey, q.question_key)
      const val = getAnswerValue(answersByKey, q.question_key)
      if (state === 'not_checked') risk += q.risk_weight
      else if (state === 'unknown' || isUnverifiedChoice(val)) risk += q.missing_weight
    }
    const criticalCount = flags.filter((f) => f.severity === 'critical').length
    risk += criticalCount * 5
    const maxRisk = questions.reduce((s, q) => s + q.risk_weight, 0) + 30
    return Math.min(100, Math.round((risk / maxRisk) * 100))
  }

  private detectAll(input: RiskEngineInput): Omit<RiskFlag, 'id' | 'created_at'>[] {
    return [
      ...this.detectSalesDiscrepancy(input),
      ...this.detectRoyaltyDiscrepancy(input),
      ...this.detectInteriorDiscrepancy(input),
      ...this.detectFtcOfficialRisks(input),
      ...this.detectModernDisputeRisks(input),
      ...this.detectDocumentClauseRisks(input),
      ...this.detectFinancialRisk(input),
      ...this.detectMissingCritical(input),
      ...this.detectOwnerVerification(input),
    ]
  }

  /** 불일치 1: 본사 구두 매출 vs 정보공개서/문서 매출 */
  private detectSalesDiscrepancy(input: RiskEngineInput): Omit<RiskFlag, 'id' | 'created_at'>[] {
    const flags: Omit<RiskFlag, 'id' | 'created_at'>[] = []
    const hqSales = Number(getAnswerValue(input.answersByKey, 'hq_claimed_monthly_sales') ?? 0)
    const docSales = Number(getAnswerValue(input.answersByKey, 'disclosure_avg_sales') ?? 0)
    const extractedSales = getExtraction(input.extractions, 'average_sales')

    if (hqSales > 0 && docSales > 0) {
      const diff = pctDiff(hqSales, docSales)
      if (diff >= 0.15) {
        flags.push({
          session_id: input.sessionId,
          flag_type: 'discrepancy',
          severity: diff >= 0.3 ? 'critical' : 'warning',
          title: '본사 설명 매출과 정보공개서 매출 차이 발견',
          description: `본사 담당자가 설명한 월 평균 매출(${formatKRW(hqSales)})과 정보공개서 평균 매출(${formatKRW(docSales)}) 사이에 ${Math.round(diff * 100)}% 차이가 있습니다. 산정 기준 매장 수와 기간을 서면으로 확인하세요.`,
          related_question_ids: [],
          related_doc_fields: ['average_sales'],
        })
      }
    }

    if (extractedSales?.extracted_value && hqSales > 0) {
      const extractedMonthly = parseKoreanAmountToWon(extractedSales.extracted_value, {
        normalizeMonthly: true,
      })
      if (extractedMonthly && extractedMonthly > 0) {
        const diff = pctDiff(hqSales, extractedMonthly)
        if (diff >= 0.15) {
          const pageLabel = extractedSales.source_page ? ` (${extractedSales.source_page}p)` : ''
          flags.push({
            session_id: input.sessionId,
            flag_type: 'discrepancy',
            severity: diff >= 0.3 ? 'critical' : 'warning',
            title: '본사 설명 매출과 업로드 서류 수치 불일치',
            description: `상담 시 안내받은 월 매출(${formatKRW(hqSales)})과 업로드 문서 기재 수치(${extractedSales.extracted_value}, 월 환산 약 ${formatKRW(extractedMonthly)}) 간에 ${Math.round(diff * 100)}% 차이가 확인됩니다.${pageLabel}`,
            related_question_ids: [],
            related_doc_fields: ['average_sales'],
          })
        }
      }
    }

    // 공정위 공식 정보공개서 평균 매출 vs 본사 구두 설명 비교
    const ftcMonthly = input.ftcSummary?.monthlyAvgSalesWon ?? 0
    if (ftcMonthly > 0 && hqSales > 0) {
      const diff = pctDiff(hqSales, ftcMonthly)
      if (hqSales > ftcMonthly && diff >= 0.15) {
        flags.push({
          session_id: input.sessionId,
          flag_type: 'discrepancy',
          severity: diff >= 0.3 ? 'critical' : 'warning',
          title: `본사 설명 매출이 공정위 공식 평균보다 ${Math.round(diff * 100)}% 높음`,
          description: `상담 시 들은 월 예상 매출(${formatKRW(hqSales)})은 공정거래위원회 ${input.ftcSummary?.year}년 공식 등록 월평균 매출(${formatKRW(ftcMonthly)})보다 ${Math.round(diff * 100)}% 높습니다. 본사가 상위 매장을 기준으로 설명했는지 산정 근거를 확인하세요.`,
          related_question_ids: [],
          related_doc_fields: ['average_sales'],
        })
      }
    }

    return flags
  }

  /** 공정거래위원회 공식 데이터 기반 추가 리스크 점검 */
  private detectFtcOfficialRisks(input: RiskEngineInput): Omit<RiskFlag, 'id' | 'created_at'>[] {
    const flags: Omit<RiskFlag, 'id' | 'created_at'>[] = []
    const ftc = input.ftcSummary
    if (!ftc) return flags

    const totalBase = ftc.storeCount + ftc.closureCount
    if (totalBase >= 10 && ftc.closureRatePct >= 12) {
      flags.push({
        session_id: input.sessionId,
        flag_type: 'contract_risk',
        severity: ftc.closureRatePct >= 20 ? 'critical' : 'warning',
        title: `공정위 공식 자료상 높은 해지·종료율 (${ftc.closureRatePct}%)`,
        description: `공정거래위원회 ${ftc.year}년 공식 기준 전체 매장(${ftc.storeCount.toLocaleString()}개) 대비 계약해지·종료 매장이 ${ftc.closureCount}개(${ftc.closureRatePct}%)입니다. 폐점 사유와 양도양수(${ftc.transferCount}건) 비중을 점주들과 직접 확인하세요.`,
        related_question_ids: [],
        related_doc_fields: ['store_count', 'closure_count'],
      })
    }

    if (totalBase >= 10 && ftc.turnoverRatePct >= 15 && ftc.transferCount > 0) {
      flags.push({
        session_id: input.sessionId,
        flag_type: 'contract_risk',
        severity: ftc.turnoverRatePct >= 25 ? 'critical' : 'warning',
        title: `폐점·명의변경(손바뀜) 합산 연 ${ftc.turnoverRatePct}% 변동 주의`,
        description: `해지·종료(${ftc.closureCount}개)에 양도양수 명의변경(${ftc.transferCount}건)을 더하면 연간 총 ${ftc.turnoverCount}개 매장의 주인이 바뀌었습니다. 간판이 남아 있어도 실제 수익성 때문에 점주가 이탈하는지 확인하세요.`,
        related_question_ids: [],
        related_doc_fields: ['store_count', 'closure_count'],
      })
    }

    if (ftc.storeCount >= 10 && ftc.closureCount > ftc.newCount && ftc.closureCount >= 5) {
      flags.push({
        session_id: input.sessionId,
        flag_type: 'contract_risk',
        severity: 'warning',
        title: `신규 개점(${ftc.newCount}개)보다 폐점(${ftc.closureCount}개)이 많은 순감 상태`,
        description: `최근 1년간 새로 열린 매장(${ftc.newCount}개)보다 계약 해지·종료 매장(${ftc.closureCount}개)이 더 많습니다. 출점 확장기인지 브랜드 성숙·쇠퇴기인지 점검하세요.`,
        related_question_ids: [],
        related_doc_fields: ['store_count', 'closure_count'],
      })
    }

    const salesPts = (ftc.history ?? [])
      .filter((h) => h.monthlyAvgSalesWon > 0)
      .sort((a, b) => Number(a.year) - Number(b.year))
    if (salesPts.length >= 2) {
      const firstPt = salesPts[0]
      const lastPt = salesPts[salesPts.length - 1]
      const changePct = Math.round(
        ((lastPt.monthlyAvgSalesWon - firstPt.monthlyAvgSalesWon) / firstPt.monthlyAvgSalesWon) *
          100
      )
      if (changePct <= -15) {
        flags.push({
          session_id: input.sessionId,
          flag_type: 'financial_risk',
          severity: changePct <= -25 ? 'critical' : 'warning',
          title: `공정위 최근 추이상 공식 월매출 ${Math.abs(changePct)}% 하락 (${firstPt.year}→${lastPt.year})`,
          description: `공시 월평균 매출이 ${firstPt.year}년 ${formatKRW(firstPt.monthlyAvgSalesWon)}에서 ${lastPt.year}년 ${formatKRW(lastPt.monthlyAvgSalesWon)}으로 감소했습니다. 본사가 과거 최고점 매출을 기준으로 설명하지 않는지 확인하세요.`,
          related_question_ids: [],
          related_doc_fields: ['average_sales'],
        })
      }
    }

    const hqFee = Number(getAnswerValue(input.answersByKey, 'hq_claimed_franchise_fee') ?? 0)
    if (hqFee > 0 && ftc.franchiseFeeWon > 0 && pctDiff(ftc.franchiseFeeWon, hqFee) >= 0.2) {
      flags.push({
        session_id: input.sessionId,
        flag_type: 'discrepancy',
        severity: 'warning',
        title: '본사 안내 가맹비와 공정위 등록 가맹비 차이',
        description: `상담 시 안내받은 가맹비(${formatKRW(hqFee)})와 공정위 등록 가맹비(${formatKRW(ftc.franchiseFeeWon)})에 차이가 있습니다. 한시 면제 조건이라면 특약 명시를 확인하세요.`,
        related_question_ids: [],
        related_doc_fields: ['franchise_fee'],
      })
    }

    const userInteriorPerPyeong = Number(
      getAnswerValue(input.answersByKey, 'interior_cost_per_pyeong') ?? 0
    )
    const officialUnitInterior = ftc.interiorCost?.unitAreaCostAvgWon ?? 0
    if (
      userInteriorPerPyeong > 0 &&
      officialUnitInterior > 0 &&
      userInteriorPerPyeong > officialUnitInterior * 1.25
    ) {
      const overPct = Math.round(
        ((userInteriorPerPyeong - officialUnitInterior) / officialUnitInterior) * 100
      )
      flags.push({
        session_id: input.sessionId,
        flag_type: 'discrepancy',
        severity: overPct >= 40 ? 'critical' : 'warning',
        title: `제시받은 평당 인테리어비가 공정위 공식 단가보다 ${overPct}% 높음`,
        description: `입력하신 평당 인테리어비(${formatKRW(userInteriorPerPyeong)})가 공정위 공식 신고 평당 인테리어 범위(${ftc.interiorCost?.unitAreaCostRangeText})보다 높습니다. 본사 지정 시공 거품이나 별도공사 포함 여부를 비교견적으로 대조하세요.`,
        related_question_ids: [],
        related_doc_fields: ['interior_cost'],
      })
    }

    const fin = ftc.hqFinancial
    if (fin) {
      if (fin.isCapitalImpaired) {
        flags.push({
          session_id: input.sessionId,
          flag_type: 'financial_risk',
          severity: 'critical',
          title: `가맹본부 자본잠식 위험 (${fin.accountingYear}년 결산 공시)`,
          description: `공정위 공시 재무제표상 본사 자본(${fin.capitalText})이 0원 이하(자본잠식) 상태입니다. 가맹본부 경영 악화 시 물류 공급 중단 및 브랜드 존속 위험을 계약 전 반드시 확인하세요.`,
          related_question_ids: [],
          related_doc_fields: ['hq_financial'],
        })
      } else if (fin.isOperatingLoss) {
        flags.push({
          session_id: input.sessionId,
          flag_type: 'financial_risk',
          severity: fin.netIncomeAvgWon < 0 ? 'critical' : 'warning',
          title: `가맹본부 영업적자 기록 (${fin.accountingYear}년 ${fin.operatingProfitText})`,
          description: `가맹본부 최근 결산 영업이익이 적자(${fin.operatingProfitText})입니다. 가맹점 지원 여력과 본사 재무 안정성을 꼼꼼히 점검하세요.`,
          related_question_ids: [],
          related_doc_fields: ['hq_financial'],
        })
      } else if (fin.debtRatioPct !== null && fin.debtRatioPct >= 250) {
        flags.push({
          session_id: input.sessionId,
          flag_type: 'financial_risk',
          severity: fin.debtRatioPct >= 400 ? 'critical' : 'warning',
          title: `가맹본부 부채비율 과다 (추정 ${fin.debtRatioPct}%)`,
          description: `가맹본부의 공시 자본(${fin.capitalText}) 대비 부채(${fin.debtText}) 비중이 높습니다. 본사 재무 건전성을 확인하세요.`,
          related_question_ids: [],
          related_doc_fields: ['hq_financial'],
        })
      }
    }

    const lv = ftc.lawViolation
    if (lv?.hasViolation) {
      const isSevere =
        lv.criminalPenaltyCount > 0 || lv.civilLossCount > 0 || lv.ftcCorrectionCount >= 2
      flags.push({
        session_id: input.sessionId,
        flag_type: 'contract_risk',
        severity: isSevere ? 'critical' : 'warning',
        title: `가맹본부 법 위반·제재 이력 ${lv.totalCount}건 확인 (${lv.year}년 공시)`,
        description: `공정위 공시 기준 시정조치 ${lv.ftcCorrectionCount}건, 민사소송 패소 ${lv.civilLossCount}건, 형벌 선고 ${lv.criminalPenaltyCount}건이 기록되어 있습니다. 위반 사유와 불리 조항 여부를 계약 전 반드시 점검하세요.`,
        related_question_ids: [],
        related_doc_fields: ['hq_law_violation'],
      })
    }

    const bench = ftc.industryBenchmark
    if (
      bench &&
      ftc.monthlyAvgSalesWon > 0 &&
      bench.avgMonthlySalesWon > 0 &&
      ftc.monthlyAvgSalesWon < bench.avgMonthlySalesWon * 0.75
    ) {
      const gapPct = Math.round(
        ((bench.avgMonthlySalesWon - ftc.monthlyAvgSalesWon) / bench.avgMonthlySalesWon) * 100
      )
      flags.push({
        session_id: input.sessionId,
        flag_type: 'financial_risk',
        severity: 'warning',
        title: `공식 월매출이 ${bench.categoryName} 업종 평균보다 ${gapPct}% 낮음`,
        description: `공정위 등록 월평균 매출(${formatKRW(ftc.monthlyAvgSalesWon)})이 동종 업종(${bench.categoryName} ${bench.brandCount}개 브랜드) 평균(${formatKRW(bench.avgMonthlySalesWon)})보다 낮습니다. 투자비 회수 기간을 보수적으로 점검하세요.`,
        related_question_ids: [],
        related_doc_fields: ['average_sales'],
      })
    }

    if (
      bench &&
      ftc.totalStartupCostWon > 0 &&
      bench.avgStartupCostWon > 0 &&
      ftc.totalStartupCostWon > bench.avgStartupCostWon * 1.35
    ) {
      const overPct = Math.round(
        ((ftc.totalStartupCostWon - bench.avgStartupCostWon) / bench.avgStartupCostWon) * 100
      )
      flags.push({
        session_id: input.sessionId,
        flag_type: 'financial_risk',
        severity: 'info',
        title: `초기 공식 창업비가 ${bench.categoryName} 업종 평균보다 ${overPct}% 높음`,
        description: `공정위 기준 초기 창업비용(${formatKRW(ftc.totalStartupCostWon)})이 동종 업종 평균(${formatKRW(bench.avgStartupCostWon)})보다 높습니다. 장비·시설 단가 세부 내역을 비교 확인하세요.`,
        related_question_ids: [],
        related_doc_fields: ['other_costs'],
      })
    }

    return flags
  }

  /** 2025-2026 주요 가맹 분쟁 이슈(차액가맹금, 판촉비 분담, 배달 실마진, 중도해지 위약금) 점검 */
  private detectModernDisputeRisks(input: RiskEngineInput): Omit<RiskFlag, 'id' | 'created_at'>[] {
    const flags: Omit<RiskFlag, 'id' | 'created_at'>[] = []
    const { answersByKey, sessionId } = input

    const penalty = String(getAnswerValue(answersByKey, 'early_termination_penalty') ?? '')
    if (penalty === 'heavy' || penalty === 'vague') {
      flags.push({
        session_id: sessionId,
        flag_type: 'contract_risk',
        severity: penalty === 'heavy' ? 'critical' : 'warning',
        title:
          penalty === 'heavy'
            ? '중도해지 시 고액 위약금(손해배상 예정액) 위험'
            : '중도해지 위약금 산정 공식이 불명확함',
        description:
          '영업 부진으로 부득이하게 폐업할 때 잔여 계약기간 로열티나 평균 매출 비례 위약금이 청구되는 분쟁이 많습니다. 계약 전 예상 위약금 상한액을 서면으로 확인하세요.',
        related_question_ids: [],
        related_doc_fields: ['termination_conditions'],
      })
    }

    const marginCheck = String(getAnswerValue(answersByKey, 'margin_disclosure_checked') ?? '')
    if (marginCheck === 'confirmed_high') {
      flags.push({
        session_id: sessionId,
        flag_type: 'financial_risk',
        severity: 'warning',
        title: '필수 물류 품목 차액가맹금(유통 마진) 부담 주의',
        description:
          '본사 강제 구입 품목의 차액가맹금 비중이 높으면 매출이 나와도 실질 원가율이 상승해 점주 순수익이 크게 줄어듭니다. 주요 품목 납품 단가표를 요청해 시중 도매가와 비교하세요.',
        related_question_ids: [],
        related_doc_fields: ['required_purchase'],
      })
    } else if (marginCheck === 'unknown') {
      flags.push({
        session_id: sessionId,
        flag_type: 'missing_important',
        severity: 'warning',
        title: '필수 물류 마진(차액가맹금) 정보공개서 미확인',
        description:
          '정보공개서의 직전 연도 가맹점당 평균 차액가맹금 지급액과 매출 대비 비율(%)을 반드시 확인하세요.',
        related_question_ids: [],
        related_doc_fields: ['required_purchase'],
      })
    }

    const promoSharing = String(getAnswerValue(answersByKey, 'promo_cost_sharing') ?? '')
    if (promoSharing === 'owner_heavy') {
      flags.push({
        session_id: sessionId,
        flag_type: 'contract_risk',
        severity: 'warning',
        title: '할인 행사·모바일 쿠폰 비용 점주 과중 분담 주의',
        description:
          '판촉 행사나 모바일 상품권 수수료·할인액을 점주가 과도하게 부담하면 팔수록 손해가 날 수 있습니다. 사전 동의 요건(판촉 70%)과 본사 분담 비율 명시를 확인하세요.',
        related_question_ids: [],
        related_doc_fields: ['advertising_fee'],
      })
    }

    const deliveryMargin = String(getAnswerValue(answersByKey, 'delivery_fee_profitability') ?? '')
    if (deliveryMargin === 'calculated_low') {
      flags.push({
        session_id: sessionId,
        flag_type: 'financial_risk',
        severity: 'warning',
        title: '배달앱 수수료·배달비 차감 후 실마진 저하 위험',
        description:
          '배달 비중이 높은 매장에서는 중개수수료·결제수수료·점주 부담 배달비로 건당 매출의 25~35%가 차감될 수 있습니다. 무료 계산기에서 배달 건당 실마진을 재검증하세요.',
        related_question_ids: [],
        related_doc_fields: [],
      })
    }

    return flags
  }

  /** 불일치 2: 본사 구두 "로열티 없음" vs 계약서/문서 로열티 존재 */
  private detectRoyaltyDiscrepancy(input: RiskEngineInput): Omit<RiskFlag, 'id' | 'created_at'>[] {
    const flags: Omit<RiskFlag, 'id' | 'created_at'>[] = []
    const hqRoyalty = getAnswerValue(input.answersByKey, 'hq_claimed_royalty')
    const contractRoyalty = String(getAnswerValue(input.answersByKey, 'royalty_confirmed') ?? '')
    const extractedRoyalty = getExtraction(input.extractions, 'royalty')

    if (
      hqRoyalty === 'none' &&
      contractRoyalty &&
      !isUnverifiedChoice(contractRoyalty) &&
      !isZeroOrExemptText(contractRoyalty)
    ) {
      flags.push({
        session_id: input.sessionId,
        flag_type: 'discrepancy',
        severity: 'critical',
        title: '로열티 설명과 계약서 내용 불일치',
        description:
          '본사 상담에서는 로열티가 없다고 안내받았으나, 계약 조건에는 로열티 조항이 확인됩니다. 실제 부과 기준과 면제 특약 명시 여부를 반드시 확인하세요.',
        related_question_ids: [],
        related_doc_fields: ['royalty'],
      })
    }

    if (
      hqRoyalty === 'none' &&
      extractedRoyalty &&
      !isZeroOrExemptText(extractedRoyalty.extracted_value)
    ) {
      const pageLabel = extractedRoyalty.source_page ? ` (${extractedRoyalty.source_page}p)` : ''
      flags.push({
        session_id: input.sessionId,
        flag_type: 'discrepancy',
        severity: 'critical',
        title: '로열티: 구두 "없음" 설명과 업로드 서류 불일치',
        description: `상담 시 로열티 없음으로 안내받았으나, 업로드 서류에서 "${extractedRoyalty.extracted_value}" 조항이 발견되었습니다${pageLabel}. 원문: ${extractedRoyalty.source_text?.substring(0, 100) ?? '문서 참조'}`,
        related_question_ids: [],
        related_doc_fields: ['royalty'],
      })
    }

    return flags
  }

  /** 불일치 3: 본사 인테리어 설명·평당 단가·별도공사 미확인 vs 견적서 / 업로드 문서 */
  private detectInteriorDiscrepancy(input: RiskEngineInput): Omit<RiskFlag, 'id' | 'created_at'>[] {
    const flags: Omit<RiskFlag, 'id' | 'created_at'>[] = []
    const hqInterior = Number(getAnswerValue(input.answersByKey, 'hq_claimed_interior_cost') ?? 0)
    const perPyeong = Number(getAnswerValue(input.answersByKey, 'interior_cost_per_pyeong') ?? 0)
    const extraChecked = String(getAnswerValue(input.answersByKey, 'extra_construction_cost_checked') ?? '')
    const confirmedInterior = Number(getAnswerValue(input.answersByKey, 'interior_cost_confirmed') ?? 0)
    const extractedInterior = getExtraction(input.extractions, 'interior_cost')

    if (perPyeong >= 2_800_000) {
      flags.push({
        session_id: input.sessionId,
        flag_type: 'financial_risk',
        severity: 'warning',
        title: `평당 인테리어 단가(${formatKRW(perPyeong)}) 고비용 구간`,
        description: `입력된 평당 인테리어 비용(${formatKRW(perPyeong)})이 높고, 철거·냉난방·전기증설 등 별도 공사가 추가되면 초기 투자비 회수가 길어질 수 있습니다. 자체 시공(감리비 납부) 허용 여부를 확인하세요.`,
        related_question_ids: [],
        related_doc_fields: ['interior_cost'],
      })
    }

    if (extraChecked === 'no' || extraChecked === 'not_checked' || extraChecked === 'unknown') {
      flags.push({
        session_id: input.sessionId,
        flag_type: 'missing_important',
        severity: 'warning',
        title: '인테리어 외 별도 공사(철거·전기증설·냉난방) 비용 미확인',
        description:
          '본사 기본 창업비 안내에는 철거, 전기·가스 증설, 냉난방기, 소방·닥트 공사가 제외되어 1,500만~3,000만원 이상 추가되는 경우가 흔합니다.',
        related_question_ids: [],
        related_doc_fields: ['interior_cost', 'other_costs'],
      })
    }

    if (hqInterior > 0 && confirmedInterior > 0) {
      const diff = pctDiff(confirmedInterior, hqInterior)
      if (diff >= 0.2) {
        flags.push({
          session_id: input.sessionId,
          flag_type: 'discrepancy',
          severity: diff >= 0.4 ? 'critical' : 'warning',
          title: '인테리어 비용: 상담 설명과 견적서 차이',
          description: `상담 시 안내받은 인테리어 비용(${formatKRW(hqInterior)})과 견적서 금액(${formatKRW(confirmedInterior)}) 사이에 ${Math.round(diff * 100)}% 차이가 있습니다. 별도 공사(철거·전기증설·냉난방) 제외 여부를 확인하세요.`,
          related_question_ids: [],
          related_doc_fields: ['interior_cost'],
        })
      }
    }

    if (hqInterior > 0 && extractedInterior?.extracted_value) {
      const extWon = parseKoreanAmountToWon(extractedInterior.extracted_value)
      if (extWon && extWon > 0) {
        const diff = pctDiff(extWon, hqInterior)
        if (diff >= 0.2) {
          flags.push({
            session_id: input.sessionId,
            flag_type: 'discrepancy',
            severity: diff >= 0.4 ? 'critical' : 'warning',
            title: '인테리어 비용: 상담 안내와 업로드 서류 차이',
            description: `상담 안내 금액(${formatKRW(hqInterior)})과 업로드 문서상 인테리어 비용(${extractedInterior.extracted_value}) 간에 ${Math.round(diff * 100)}% 차이가 발견되었습니다.`,
            related_question_ids: [],
            related_doc_fields: ['interior_cost'],
          })
        }
      }
    }

    return flags
  }

  /** 업로드된 서류(20개 추출 필드) 기반 계약·운영 주의 조항 탐지 */
  private detectDocumentClauseRisks(input: RiskEngineInput): Omit<RiskFlag, 'id' | 'created_at'>[] {
    const flags: Omit<RiskFlag, 'id' | 'created_at'>[] = []
    const { extractions, answersByKey, sessionId } = input
    if (extractions.length === 0) return flags

    // 가맹비 불일치
    const hqFee = Number(getAnswerValue(answersByKey, 'hq_claimed_franchise_fee') ?? 0)
    const extFee = getExtraction(extractions, 'franchise_fee')
    if (hqFee > 0 && extFee?.extracted_value) {
      const extFeeWon = parseKoreanAmountToWon(extFee.extracted_value)
      if (extFeeWon && extFeeWon > 0 && pctDiff(extFeeWon, hqFee) >= 0.2) {
        flags.push({
          session_id: sessionId,
          flag_type: 'discrepancy',
          severity: 'warning',
          title: '가맹비: 구두 안내 금액과 서류 기재 금액 차이',
          description: `상담 시 들은 가맹비(${formatKRW(hqFee)})와 문서상 가맹비(${extFee.extracted_value})에 차이가 있습니다. 프로모션 면제 조건이 계약서 특약에 적혀 있는지 확인하세요.`,
          related_question_ids: [],
          related_doc_fields: ['franchise_fee'],
        })
      }
    }

    // 중도해지 및 위약금 조항
    const extTerm = getExtraction(extractions, 'termination_conditions')
    if (extTerm?.extracted_value) {
      const text = `${extTerm.extracted_value} ${extTerm.source_text ?? ''}`
      const highPenalty = /위약벌|잔여.*(50|60|70|80|100)%|전액|반환하지\s*아니/.test(text)
      flags.push({
        session_id: sessionId,
        flag_type: 'contract_risk',
        severity: highPenalty ? 'critical' : 'warning',
        title: highPenalty
          ? '계약서 중도해지·위약금 고부담 조항 주의'
          : '서류상 중도해지 위약금 산정 기준 확인',
        description: `업로드 서류에서 확인된 해지/위약금 조건: "${extTerm.extracted_value}"${extTerm.source_page ? ` (${extTerm.source_page}p)` : ''}. 영업 부진으로 인한 해지 시 예상 손해배상액을 구체적인 숫자로 시뮬레이션해 보세요.`,
        related_question_ids: [],
        related_doc_fields: ['termination_conditions'],
      })
    }

    // 점포 리뉴얼(환경개선) 의무
    const extRemodel = getExtraction(extractions, 'remodeling_obligation')
    if (extRemodel?.extracted_value && !isZeroOrExemptText(extRemodel.extracted_value)) {
      flags.push({
        session_id: sessionId,
        flag_type: 'contract_risk',
        severity: 'warning',
        title: '인테리어 리뉴얼(환경개선) 요구 조항 확인',
        description: `문서상 리뉴얼 조건: "${extRemodel.extracted_value}". 가맹사업법상 법정 본사 분담 비율(20%~40%)이 계약서에 명시되어 있는지 대조하세요.`,
        related_question_ids: [],
        related_doc_fields: ['remodeling_obligation'],
      })
    }

    // 필수구입품목(물류 마진)
    const extPurchase = getExtraction(extractions, 'required_purchase')
    if (extPurchase?.extracted_value && !isZeroOrExemptText(extPurchase.extracted_value)) {
      flags.push({
        session_id: sessionId,
        flag_type: 'contract_risk',
        severity: 'info',
        title: '필수구입품목 및 물류 조건 점검',
        description: `문서 확인 내용: "${extPurchase.extracted_value}". 시중 구매 가능 공산품까지 본사 강제 구매 품목으로 묶여 있는지 품목표를 확인하세요.`,
        related_question_ids: [],
        related_doc_fields: ['required_purchase'],
      })
    }

    // 폐점률 점검 (가맹점 수 대비 폐점 수)
    const extStores = getExtraction(extractions, 'store_count')
    const extClosures = getExtraction(extractions, 'closure_count')
    if (extStores?.extracted_value && extClosures?.extracted_value) {
      const storeNum = Number(extStores.extracted_value.replace(/[^0-9]/g, ''))
      const closureMatch = extClosures.extracted_value.match(/\d+/)
      const closureNum = closureMatch ? Number(closureMatch[0]) : 0
      if (storeNum > 0 && closureNum > 0 && closureNum / (storeNum + closureNum) >= 0.1) {
        const rate = Math.round((closureNum / (storeNum + closureNum)) * 100)
        flags.push({
          session_id: sessionId,
          flag_type: 'contract_risk',
          severity: rate >= 18 ? 'critical' : 'warning',
          title: `문서상 폐점·해지 비중(${rate}%) 주의`,
          description: `전체 매장(${extStores.extracted_value}) 대비 폐점·해지(${extClosures.extracted_value}) 비중이 높게 나타납니다. 최근 명의변경(양도양수) 건수까지 포함해 실제 이탈률을 본사에 문의하세요.`,
          related_question_ids: [],
          related_doc_fields: ['store_count', 'closure_count'],
        })
      }
    }

    return flags
  }

  private detectFinancialRisk(input: RiskEngineInput): Omit<RiskFlag, 'id' | 'created_at'>[] {
    const flags: Omit<RiskFlag, 'id' | 'created_at'>[] = []
    const { userSituation, answersByKey } = input

    const ownCapital = userSituation.own_capital ?? 0
    const totalInvestment = estimateTotalInvestment(input)
    const operatingFund = Number(getAnswerValue(answersByKey, 'initial_operating_fund') ?? 0)

    if (ownCapital > 0 && totalInvestment > 0) {
      const totalNeeded = totalInvestment + operatingFund
      if (totalNeeded > ownCapital) {
        flags.push({
          session_id: input.sessionId,
          flag_type: 'financial_risk',
          severity: totalNeeded > ownCapital * 1.5 ? 'critical' : 'warning',
          title: '자기자본 대비 초기 필요 자금 초과',
          description: `확인된 초기 투자비와 예비 운영자금 합계(${formatKRW(totalNeeded)})가 보유 자기자본(${formatKRW(ownCapital)})을 ${formatKRW(totalNeeded - ownCapital)} 초과합니다.`,
          related_question_ids: [],
          related_doc_fields: [],
        })
      }
    }

    const monthlyLoan = userSituation.monthly_loan_payment ?? 0
    const livingCost = userSituation.monthly_living_cost ?? 0
    const targetProfit = userSituation.target_monthly_profit ?? 0
    if (monthlyLoan > 0 && livingCost > 0 && targetProfit > 0) {
      const monthlyFixed = monthlyLoan + livingCost
      if (monthlyFixed >= targetProfit) {
        flags.push({
          session_id: input.sessionId,
          flag_type: 'financial_risk',
          severity: 'critical',
          title: '월 고정 지출이 목표 순수익 이상',
          description: `월 대출 원리금(${formatKRW(monthlyLoan)})과 생활비(${formatKRW(livingCost)}) 합계(${formatKRW(monthlyFixed)})가 목표 월 순수익(${formatKRW(targetProfit)}) 이상입니다.`,
          related_question_ids: [],
          related_doc_fields: [],
        })
      }
    }

    return flags
  }

  private detectMissingCritical(input: RiskEngineInput): Omit<RiskFlag, 'id' | 'created_at'>[] {
    const flags: Omit<RiskFlag, 'id' | 'created_at'>[] = []
    const { answersByKey, extractions } = input

    const criticalItems: Array<{
      key: string
      extField?: string
      title: string
      description: string
    }> = [
      {
        key: 'sales_estimate_received',
        title: '예상매출액 산정서를 받지 못했거나 요청하지 않음',
        description: '예상매출액 산정서는 가맹사업법상 의무 제공 문서입니다. 계약 전 반드시 본사에 서면 교부를 요청하세요.',
      },
      {
        key: 'early_termination',
        extField: 'termination_conditions',
        title: '중도해지 조건을 확인하지 않음',
        description: '중도해지 위약금과 조건은 향후 사업 중단 시 큰 영향을 미칩니다. 계약서에서 반드시 확인하세요.',
      },
      {
        key: 'territory_in_contract',
        extField: 'territory',
        title: '영업지역 계약서 명시 여부를 확인하지 않음',
        description: '구두 약속과 달리 계약서 도면에 영업지역이 없으면 법적 보호를 받을 수 없습니다.',
      },
    ]

    for (const item of criticalItems) {
      if (item.extField && getExtraction(extractions, item.extField)) continue
      const state = getAnswerState(answersByKey, item.key)
      const val = getAnswerValue(answersByKey, item.key)
      const isMissing =
        state !== 'not_checked' && (state === 'unknown' || isUnverifiedChoice(val))

      if (isMissing) {
        flags.push({
          session_id: input.sessionId,
          flag_type: 'missing_critical',
          severity: 'critical',
          title: item.title,
          description: item.description,
          related_question_ids: [],
          related_doc_fields: [],
        })
      }
    }

    return flags
  }

  private detectOwnerVerification(input: RiskEngineInput): Omit<RiskFlag, 'id' | 'created_at'>[] {
    const flags: Omit<RiskFlag, 'id' | 'created_at'>[] = []
    const state = getAnswerState(input.answersByKey, 'actual_owner_contacted')
    const ownerContacted = getAnswerValue(input.answersByKey, 'actual_owner_contacted')

    if (state !== 'not_checked' && ownerContacted !== 'yes') {
      flags.push({
        session_id: input.sessionId,
        flag_type: 'missing_critical',
        severity: 'critical',
        title: '실제 가맹점주와 직접 대화하지 않음',
        description:
          '본사가 소개해 준 매장이 아닌, 정보공개서 목록에서 직접 고른 현직 점주 최소 2~3명과 대화해 실제 순수익과 물류 단가를 확인하세요.',
        related_question_ids: [],
        related_doc_fields: [],
      })
    }

    return flags
  }

  private determineVerdict(
    result: Omit<RiskResult, 'id' | 'calculated_at'>,
    flags: Omit<RiskFlag, 'id' | 'created_at'>[]
  ): FinalVerdict {
    // 단순 미확인(missing_critical)과 실제 위험/수치 불일치(discrepancy/contract_risk/financial_risk)를 엄격히 구분
    const substantiveCriticalCount = flags.filter(
      (f) => f.severity === 'critical' && f.flag_type !== 'missing_critical'
    ).length
    const missingCriticalCount = flags.filter((f) => f.flag_type === 'missing_critical').length

    if (substantiveCriticalCount >= 2) return 'expert_consultation'
    if (
      substantiveCriticalCount >= 1 &&
      flags.some((f) => f.flag_type === 'discrepancy' && f.severity === 'critical')
    ) {
      return 'expert_consultation'
    }
    if (result.readiness_score < 55 || missingCriticalCount >= 1) return 'need_more_info'
    if (result.readiness_score >= 80 && result.info_check_score >= 70 && substantiveCriticalCount === 0) {
      return 'well_confirmed'
    }
    return 'mostly_confirmed'
  }

  generateFollowupQuestions(
    flags: Omit<RiskFlag, 'id' | 'created_at'>[],
    input: RiskEngineInput
  ): Omit<FollowupQuestion, 'id' | 'created_at'>[] {
    const questions: Omit<FollowupQuestion, 'id' | 'created_at'>[] = []
    const { answersByKey, sessionId } = input
    let priority = 1

    const salesDiscrepancy = flags.find(
      (f) => f.flag_type === 'discrepancy' && f.title.includes('매출')
    )
    if (salesDiscrepancy) {
      const hqSales = Number(getAnswerValue(answersByKey, 'hq_claimed_monthly_sales') ?? 0)
      const docSales = Number(getAnswerValue(answersByKey, 'disclosure_avg_sales') ?? 0)
      questions.push({
        session_id: sessionId,
        question_text:
          hqSales > 0 && docSales > 0
            ? `상담 과정에서 안내받은 월 평균 매출(${formatKRW(hqSales)})과 정보공개서 평균 매출(${formatKRW(docSales)}) 수치가 다른 이유와 산정 기준 매장을 서면으로 설명 부탁드립니다.`
            : '상담 시 안내받은 예상 매출과 서류상 평균 매출 수치에 차이가 있습니다. 산정 근거 자료(대상 매장 수·기간)를 서면으로 요청드립니다.',
        context: '본사 구두 설명과 공식 서류 매출 수치 간 차이 확인',
        priority: priority++,
        is_answered: false,
      })
    }

    const royaltyDiscrepancy = flags.find(
      (f) => f.flag_type === 'discrepancy' && f.title.includes('로열티')
    )
    if (royaltyDiscrepancy) {
      questions.push({
        session_id: sessionId,
        question_text:
          '상담 시 로열티가 없다고 안내받았으나 서류상 로열티 조항이 확인됩니다. 면제 조건이라면 계약서 특약사항에 "계약 기간 전체 로열티 면제"를 명시해 수정 계약서로 보내주실 수 있나요?',
        context: '로열티 구두 설명과 서류 내용 불일치',
        priority: priority++,
        is_answered: false,
      })
    }

    const interiorDiscrepancy = flags.find(
      (f) => f.flag_type === 'discrepancy' && f.title.includes('인테리어')
    )
    if (interiorDiscrepancy) {
      questions.push({
        session_id: sessionId,
        question_text:
          '안내받은 인테리어 비용과 서류/견적서 금액 사이에 차이가 있습니다. 철거·전기증설·냉난방·간판을 모두 포함한 최종 확정 견적서(세부 단가표 포함)를 제공해 주실 수 있나요?',
        context: '인테리어 비용 차액 및 별도 공사 확인',
        priority: priority++,
        is_answered: false,
      })
    }

    const salesEstimate = getAnswerValue(answersByKey, 'sales_estimate_received')
    if (salesEstimate !== 'received') {
      const storeCount = input.ftcSummary?.storeCount ?? 0
      const isLargeHq = storeCount >= 100
      questions.push({
        session_id: sessionId,
        question_text: isLargeHq
          ? '계약 체결 14일 전까지 정보공개서와 인근 가맹점 현황문서, 예상매출액 산정서(가맹점 100개 이상 본부 의무 서류)를 서면(또는 이메일)으로 교부해 주시기 바랍니다.'
          : '계약 체결 14일 전까지 정보공개서와 인근 가맹점 현황문서, 그리고 안내해 주신 예상 매출의 산정 근거 자료를 서면(또는 이메일)으로 받아볼 수 있을까요?',
        context: isLargeHq ? '가맹사업법상 의무 서류 사전 수령' : '정보공개서·매출 근거 사전 수령',
        priority: priority++,
        is_answered: false,
      })
    }

    const territory = getAnswerValue(answersByKey, 'territory_in_contract')
    if (isUnverifiedChoice(territory)) {
      questions.push({
        session_id: sessionId,
        question_text:
          '계약서 별지 도면에 보호받는 영업지역 경계(반경 m)가 정확히 표시되는지, 직영점이나 배달 전용 매장 입점도 제한되는지 확인 부탁드립니다.',
        context: '영업지역 보호 범위 및 예외 조항 확인',
        priority: priority++,
        is_answered: false,
      })
    }

    const marginCheck = String(getAnswerValue(answersByKey, 'margin_disclosure_checked') ?? '')
    if (marginCheck === 'confirmed_high' || isUnverifiedChoice(marginCheck)) {
      questions.push({
        session_id: sessionId,
        question_text:
          '정보공개서 기준 가맹점당 평균 차액가맹금 비율(%)과 주요 필수 물류 품목의 납품 단가표(최근 1년 단가 인상 내역 포함)를 확인 부탁드립니다.',
        context: '필수 물류 차액가맹금(유통 마진) 및 원가율 검증',
        priority: priority++,
        is_answered: false,
      })
    }

    const promoSharing = String(getAnswerValue(answersByKey, 'promo_cost_sharing') ?? '')
    if (promoSharing === 'owner_heavy' || isUnverifiedChoice(promoSharing)) {
      questions.push({
        session_id: sessionId,
        question_text:
          '본사 판촉 행사 및 모바일 쿠폰·할인 프로모션 진행 시 점주 사전 동의 절차와 본사·가맹점 비용 분담 비율이 계약서 몇 조에 명시되어 있는지 안내 부탁드립니다.',
        context: '판촉·쿠폰 비용 분담 비율 사전 명확화',
        priority: priority++,
        is_answered: false,
      })
    }

    questions.push({
      session_id: sessionId,
      question_text:
        '계약 중도 해지 시 영업 위약금과 시설 위약금의 구체적인 산정 공식, 그리고 필수구입품목(물류) 중 시중 구매가 허용되는 품목 범위를 서면으로 확인하고 싶습니다.',
      context: '중도해지 위약금 및 필수품목 구속 조건 명확화',
      priority: priority++,
      is_answered: false,
    })

    return questions.slice(0, 8)
  }

  /** 실제 탐지된 불일치·위험 항목을 바탕으로 본사 담당자에게 바로 보낼 카톡/문자 초안 생성 */
  generateNegotiationMessage(
    flags: Omit<RiskFlag, 'id' | 'created_at'>[],
    input: RiskEngineInput
  ): string {
    const consultant = input.brand?.consultant_name?.trim() || '담당자님'
    const brandName = input.brand?.brand_name?.trim() || '브랜드'
    const discrepancies = flags.filter((f) => f.flag_type === 'discrepancy')
    const contractRisks = flags.filter((f) => f.flag_type === 'contract_risk')
    const criticalMissing = flags.filter((f) => f.flag_type === 'missing_critical')

    const bulletLines: string[] = []

    for (const d of discrepancies.slice(0, 3)) {
      bulletLines.push(`• ${d.title}: ${d.description}`)
    }
    for (const c of contractRisks.slice(0, 2)) {
      bulletLines.push(`• ${c.title}: ${c.description}`)
    }
    if (bulletLines.length === 0) {
      for (const m of criticalMissing.slice(0, 2)) {
        bulletLines.push(`• ${m.title}: 계약 서명 전 서면 자료로 확인 부탁드립니다.`)
      }
    }
    if (bulletLines.length === 0) {
      bulletLines.push(
        '• 상담 시 안내해 주신 초기 창업비용 세부 내역(별도 공사 포함 여부)과 로열티·위약금 기준을 계약서 특약 및 서면 자료로 한 번 더 확인 부탁드립니다.'
      )
    }

    return `${consultant}, 안녕하세요. ${brandName} 가맹계약 검토 중인 예비 창업자입니다.\n보내주신 자료와 계약 조건을 꼼꼼히 확인하다가 서명 전에 아래 사항을 서면(카톡 또는 이메일)으로 명확히 확인받고 싶어 연락드립니다.\n\n${bulletLines.join('\n')}\n\n구두 설명과 계약서 문구가 다를 경우 계약서 기준으로 효력이 발생한다고 하여, 위 내용이 반영된 자료나 특약 문구를 회신해 주시면 검토 후 진행하겠습니다. 감사합니다.`
  }
}
