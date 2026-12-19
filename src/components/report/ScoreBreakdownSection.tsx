import { Calculator, CheckCircle2, MinusCircle, PlusCircle, Building2, ArrowUpRight } from 'lucide-react'
import type { ScoreExplanation } from '@/types'

export default function ScoreBreakdownSection({
  explanation,
  brandName,
}: {
  explanation: ScoreExplanation
  brandName?: string
}) {
  const benchGrade = explanation.brandBenchmarkGrade
  const remainingCount = explanation.uncheckedCount + explanation.unknownCount

  const gradeBadgeCls =
    benchGrade?.grade === 'excellent'
      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30 print:bg-emerald-50 print:text-emerald-800 print:border-emerald-200'
      : benchGrade?.grade === 'caution'
      ? 'bg-rose-500/15 text-rose-300 border-rose-500/30 print:bg-rose-50 print:text-rose-700 print:border-rose-200'
      : 'bg-white/8 text-[#CBD5E1] border-white/15 print:bg-slate-100 print:text-slate-700 print:border-slate-300'

  return (
    <section className="bg-[#13151C] print:bg-white rounded-2xl p-5 sm:p-6 border border-white/10 print:border-slate-200 space-y-4">
      {/* 상단: 점수의 정의 명확화 */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Calculator size={17} className="text-[#F59E0B] print:text-amber-600 shrink-0" />
            <h2 className="font-bold text-[#F8FAFC] print:text-slate-900 text-base">
              왜 {explanation.totalScore}점인가요? (점수 산출 근거)
            </h2>
          </div>
          <p className="text-xs text-[#9CA3AF] print:text-slate-600 leading-relaxed break-keep">
            이 점수는 <strong className="text-[#E2E8F0] print:text-slate-800">{brandName || '브랜드'} 자체의 인기·품질 점수</strong>가 아니라, 계약서에 도장을 찍기 전 <strong className="text-[#F59E0B] print:text-amber-700">내가 확인을 마친 비율과 재무·계약 안전도</strong>를 계산한 준비도 점수입니다.
          </p>
        </div>
      </div>

      {/* 브랜드 공정위 기초 지표 vs 나의 확인 진척도 구분 카드 */}
      {benchGrade && (
        <div className="bg-[#0B0C10] print:bg-slate-50 border border-white/10 print:border-slate-200 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Building2 size={15} className="text-[#F59E0B] print:text-amber-600 shrink-0" />
            <span className="text-xs font-bold text-[#F8FAFC] print:text-slate-900">
              브랜드 공식 데이터 평가
            </span>
            <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${gradeBadgeCls}`}>
              {benchGrade.label}
            </span>
          </div>
          <p className="text-[11px] sm:text-xs text-[#9CA3AF] print:text-slate-600 tabular-nums break-keep">
            {benchGrade.summary}
          </p>
        </div>
      )}

      {/* 항목별 가감점 영수증 */}
      <div className="divide-y divide-white/8 print:divide-slate-200 border border-white/8 print:border-slate-200 rounded-xl overflow-hidden bg-[#0E1016] print:bg-white">
        {explanation.items.map((item, idx) => {
          const isPositive = item.delta >= 0
          return (
            <div key={idx} className="px-4 py-3 flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5 min-w-0">
                {item.kind === 'base' ? (
                  <CheckCircle2 size={15} className="text-emerald-400 print:text-emerald-600 shrink-0 mt-0.5" />
                ) : item.kind === 'bonus' ? (
                  <PlusCircle size={15} className="text-emerald-400 print:text-emerald-600 shrink-0 mt-0.5" />
                ) : (
                  <MinusCircle size={15} className="text-rose-400 print:text-rose-600 shrink-0 mt-0.5" />
                )}
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-bold text-[#F8FAFC] print:text-slate-900 break-keep">
                    {item.label}
                  </p>
                  <p className="text-[11px] sm:text-xs text-[#8E95A2] print:text-slate-600 mt-0.5 leading-relaxed break-keep">
                    {item.detail}
                  </p>
                </div>
              </div>
              <span
                className={`text-sm sm:text-base font-extrabold tabular-nums shrink-0 ${
                  isPositive
                    ? 'text-emerald-400 print:text-emerald-700'
                    : 'text-rose-400 print:text-rose-600'
                }`}
              >
                {item.kind === 'base'
                  ? `${item.delta}점`
                  : item.delta > 0
                  ? `+${item.delta}점`
                  : `${item.delta}점`}
              </span>
            </div>
          )
        })}

        {/* 최종 합계 행 */}
        <div className="px-4 py-3 bg-[#161820] print:bg-slate-50 flex items-center justify-between gap-3">
          <span className="text-xs sm:text-sm font-bold text-[#CBD5E1] print:text-slate-800">
            현재 나의 계약 서명 준비도 합계
          </span>
          <span className="text-base sm:text-lg font-extrabold text-[#F59E0B] print:text-amber-700 tabular-nums">
            {explanation.totalScore}점
          </span>
        </div>
      </div>

      {/* 점수 상승 가이드 */}
      {remainingCount > 0 && explanation.potentialMaxScore > explanation.totalScore && (
        <div className="flex items-start gap-2 text-xs text-[#CBD5E1] print:text-slate-700 bg-[#F59E0B]/10 print:bg-amber-50 border border-[#F59E0B]/25 print:border-amber-200 rounded-xl px-3.5 py-2.5 break-keep">
          <ArrowUpRight size={15} className="text-[#F59E0B] print:text-amber-600 shrink-0 mt-0.5" />
          <span>
            기본 <strong className="text-white print:text-slate-900">{explanation.totalQuestions}개</strong> 중{' '}
            {explanation.confirmedCount}개 확인 · 미확인{' '}
            <strong className="text-white print:text-slate-900">{remainingCount}개</strong>
            {explanation.conditionalCount && explanation.conditionalCount > 0
              ? ` (조건부 ${explanation.conditionalCount}개 별도)`
              : ''}
            를 마저 점검하면 최대{' '}
            <strong className="text-[#F59E0B] print:text-amber-700 tabular-nums">
              {explanation.potentialMaxScore}점
            </strong>
            까지 올라갑니다.
          </span>
        </div>
      )}
    </section>
  )
}
