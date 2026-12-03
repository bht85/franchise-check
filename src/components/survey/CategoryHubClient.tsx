'use client'

import { useState, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import {
  ArrowLeft,
  ArrowRight,
  Wallet,
  Handshake,
  Coins,
  TrendingUp,
  FileSignature,
  SearchCheck,
  CheckCircle2,
  BarChart3,
  Newspaper,
  X,
  Loader2,
} from 'lucide-react'
import type { Question, QuestionAnswer } from '@/types'
import { QuestionEngine } from '@/lib/question-engine'
import QuickResultTeaser from '@/components/survey/QuickResultTeaser'

const CATEGORIES = [
  { step: 1, label: '나의 창업 상황', icon: Wallet, desc: '자금 규모, 경험, 운영 방식' },
  { step: 3, label: '본사 상담 내용', icon: Handshake, desc: '상담 내용 및 본사 신뢰도' },
  { step: 4, label: '투자금/비용 확인', icon: Coins, desc: '초기 투자비용 및 월 고정비' },
  { step: 5, label: '매출/수익 확인', icon: TrendingUp, desc: '예상 매출 및 손익분기점' },
  { step: 6, label: '계약조건 확인', icon: FileSignature, desc: '계약 기간, 위약금, 갱신 조건' },
  { step: 7, label: '본사/가맹점 확인', icon: SearchCheck, desc: '실제 가맹점 방문 및 본사 검증' },
] as const

function getScoreBadge(score: number) {
  if (score >= 75) {
    return {
      label: '양호',
      cls: 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-900',
    }
  }
  if (score >= 50) {
    return {
      label: '추가 확인 필요',
      cls: 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-900',
    }
  }
  if (score >= 30) {
    return {
      label: '주의',
      cls: 'bg-orange-50 dark:bg-orange-950/50 text-orange-700 dark:text-orange-300 border-orange-200 dark:border-orange-900',
    }
  }
  return {
    label: '확인 필요',
    cls: 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-900',
  }
}

export interface NewsItem {
  title: string
  link: string
  date: string
}

interface Props {
  sessionId: string
  brandName: string
  hqName: string
  initialQuestions: Question[]
  initialAnswers: QuestionAnswer[]
  justCompletedStep: number | null
  latestNews?: NewsItem[]
  showTeaser?: boolean
}

export default function CategoryHubClient({
  sessionId,
  brandName,
  hqName,
  initialQuestions,
  initialAnswers,
  justCompletedStep,
  latestNews,
  showTeaser,
}: Props) {
  const router = useRouter()
  const [isReportLoading, setIsReportLoading] = useState(false)
  const [showBanner, setShowBanner] = useState(true)

  const answersMap = useMemo(() => {
    const map: Record<string, QuestionAnswer> = {}
    for (const a of initialAnswers) {
      map[a.question_id] = a
    }
    return map
  }, [initialAnswers])

  const categoryStats = useMemo(() => {
    const engine = new QuestionEngine({
      questions: initialQuestions,
      answers: answersMap,
    })
    const activeQueue = engine.buildQueue()

    return CATEGORIES.map((cat) => {
      const questions = activeQueue.filter((q) => q.step_number === cat.step)
      const totalCount = questions.length
      const answeredCount = questions.filter((q) => answersMap[q.id] !== undefined).length
      const completionPct = totalCount > 0 ? Math.round((answeredCount / totalCount) * 100) : 0

      const totalWeight = questions.reduce((s, q) => s + q.risk_weight, 0)
      const scoredWeight = questions.reduce((s, q) => {
        const a = answersMap[q.id]
        if (!a || a.answer_state === 'not_checked') return s
        if (a.answer_state === 'confirmed') return s + q.risk_weight
        return s + q.risk_weight * 0.4
      }, 0)
      const score = totalWeight > 0 ? Math.round((scoredWeight / totalWeight) * 100) : 0

      return { ...cat, totalCount, answeredCount, completionPct, score }
    })
  }, [initialQuestions, answersMap])

  const startedCount = categoryStats.filter((c) => c.completionPct > 0).length
  const completedCount = categoryStats.filter((c) => c.completionPct === 100).length
  const justCompletedCategory = justCompletedStep
    ? CATEGORIES.find((c) => c.step === justCompletedStep)
    : null

  const handleReportClick = async () => {
    setIsReportLoading(true)
    try {
      const res = await fetch('/api/risk/calculate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ session_id: sessionId }),
      })
      if (!res.ok) throw new Error('분석 실패')
      router.push(`/session/${sessionId}/report`)
    } catch {
      alert('분석 중 오류가 발생했습니다. 다시 시도해주세요.')
      setIsReportLoading(false)
    }
  }

  if (isReportLoading) {
    return (
      <div className="min-h-[100dvh] bg-[#F7F8FA] dark:bg-[#0A0F1A] flex items-center justify-center px-4">
        <div className="text-center bg-white dark:bg-[#111827] rounded-2xl p-10 border border-[#E2E8F0] dark:border-[#1E293B] max-w-sm w-full shadow-sm">
          <Loader2 className="w-9 h-9 text-[#059669] animate-spin mx-auto mb-5" />
          <p className="text-lg font-bold text-[#0F1C2E] dark:text-white mb-1.5">리포트 생성 중</p>
          <p className="text-sm text-[#475569] dark:text-[#94A3B8] leading-relaxed">
            입력하신 내용을 기준으로 리스크와 미확인 항목을 정리하고 있습니다.
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-[100dvh] bg-[#F7F8FA] dark:bg-[#0A0F1A] flex flex-col">
      {/* 상단 헤더 */}
      <header className="sticky top-0 z-30 h-16 bg-white/90 dark:bg-[#0A0F1A]/90 backdrop-blur-md border-b border-[#E2E8F0] dark:border-[#1E293B]">
        <div className="max-w-3xl h-full mx-auto px-4 sm:px-6 flex items-center justify-between">
          <Link
            href="/dashboard"
            className="text-sm font-medium text-[#475569] dark:text-[#94A3B8] hover:text-[#0F1C2E] dark:hover:text-white transition-colors inline-flex items-center gap-1.5 min-h-[40px] -ml-1"
          >
            <ArrowLeft size={16} />
            대시보드
          </Link>
          <span className="font-bold text-[#0F1C2E] dark:text-white text-sm sm:text-base truncate max-w-[180px] sm:max-w-[260px]">
            {brandName}
          </span>
          <div className="w-16" />
        </div>
      </header>

      <main className="flex-1 max-w-3xl mx-auto w-full px-4 sm:px-6 py-7 space-y-5">
        {/* 브랜드 정보 & 전체 진행률 통합 카드 */}
        <div className="bg-white dark:bg-[#111827] rounded-2xl border border-[#E2E8F0] dark:border-[#1E293B] p-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-5 border-b border-[#F1F4F8] dark:border-[#1E293B]">
            <div>
              <span className="text-xs font-semibold text-[#059669] dark:text-[#34D399] block mb-1">
                검증 중인 브랜드
              </span>
              <h1 className="text-2xl font-extrabold text-[#0F1C2E] dark:text-white tracking-tight">
                {brandName}
              </h1>
              <p className="text-sm text-[#64748B] dark:text-[#94A3B8] mt-0.5">{hqName}</p>
            </div>
            <div className="text-left sm:text-right">
              <span className="text-xs text-[#64748B] dark:text-[#94A3B8] block">완료된 영역</span>
              <span className="text-xl font-extrabold text-[#0F1C2E] dark:text-white tabular-nums">
                {completedCount}
                <span className="text-sm font-medium text-[#64748B] dark:text-[#94A3B8]">
                  {' '}
                  / {CATEGORIES.length}
                </span>
              </span>
            </div>
          </div>

          <div className="pt-4">
            <div className="w-full bg-[#E2E8F0] dark:bg-[#1E293B] rounded-full h-2 overflow-hidden">
              <div
                className="bg-[#059669] h-2 rounded-full transition-all duration-500"
                style={{ width: `${(completedCount / CATEGORIES.length) * 100}%` }}
              />
            </div>
            <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-2 tabular-nums">
              {startedCount}개 영역 시작됨 / {completedCount}개 완료
            </p>
          </div>
        </div>

        {/* 빠른 진단 결과 티저 */}
        {showTeaser && <QuickResultTeaser questions={initialQuestions} answers={initialAnswers} />}

        {/* 카테고리 완료 알림 배너 */}
        {justCompletedCategory && showBanner && (
          <div className="bg-[#ECFDF5] dark:bg-emerald-950/40 border border-[#A7F3D0] dark:border-emerald-900 rounded-xl px-4 py-3.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-sm font-semibold text-[#047857] dark:text-[#34D399]">
              <CheckCircle2 size={17} className="shrink-0" />
              <span>{justCompletedCategory.label} 점검을 완료했습니다. 다음 영역을 선택하세요.</span>
            </div>
            <button
              onClick={() => setShowBanner(false)}
              className="text-[#059669] hover:text-[#047857] p-1.5 rounded-lg cursor-pointer"
              aria-label="닫기"
            >
              <X size={16} />
            </button>
          </div>
        )}

        {/* 카테고리 카드 그리드 */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5">
          {categoryStats.map((cat) => {
            const Icon = cat.icon
            const scoreBadge = cat.answeredCount > 0 ? getScoreBadge(cat.score) : null

            return (
              <button
                key={cat.step}
                type="button"
                onClick={() => router.push(`/session/${sessionId}/survey?step=${cat.step}`)}
                className="cursor-pointer bg-white dark:bg-[#111827] rounded-2xl border border-[#E2E8F0] dark:border-[#1E293B] p-5 text-left hover:border-[#059669]/50 dark:hover:border-emerald-500/40 hover:shadow-[0_12px_28px_-20px_rgba(15,28,46,0.22)] transition-all duration-200 active:scale-[0.98] flex flex-col group"
              >
                <div className="flex justify-between items-start w-full mb-3.5">
                  <div className="w-10 h-10 rounded-xl bg-[#F1F4F8] dark:bg-[#182234] text-[#0F1C2E] dark:text-[#34D399] flex items-center justify-center group-hover:bg-[#0F1C2E] group-hover:text-white dark:group-hover:bg-[#059669] transition-colors">
                    <Icon size={19} />
                  </div>
                  {cat.completionPct === 100 && (
                    <span className="inline-flex items-center gap-1 bg-[#ECFDF5] dark:bg-emerald-950/60 border border-[#A7F3D0] dark:border-emerald-900 text-[#047857] dark:text-[#34D399] text-[11px] font-semibold px-2.5 py-0.5 rounded-full">
                      <CheckCircle2 size={11} />
                      완료
                    </span>
                  )}
                </div>

                <p className="font-bold text-[#0F1C2E] dark:text-white text-sm leading-tight mb-1">
                  {cat.label}
                </p>
                <p className="text-xs text-[#64748B] dark:text-[#94A3B8] leading-snug mb-4 min-h-[32px] break-keep">
                  {cat.desc}
                </p>

                <div className="w-full bg-[#E2E8F0] dark:bg-[#1E293B] rounded-full h-1.5 mb-2 mt-auto overflow-hidden">
                  <div
                    className="bg-[#059669] h-1.5 rounded-full transition-all duration-500"
                    style={{ width: `${cat.completionPct}%` }}
                  />
                </div>

                <div className="flex items-center justify-between gap-2 w-full">
                  <span className="text-xs text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                    {cat.answeredCount} / {cat.totalCount} 문항
                  </span>
                  {scoreBadge && (
                    <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${scoreBadge.cls}`}>
                      {scoreBadge.label}
                    </span>
                  )}
                </div>
              </button>
            )
          })}
        </div>

        {/* 리포트 생성 버튼 */}
        <div className="pt-2 pb-4">
          {startedCount > 0 ? (
            <button
              onClick={handleReportClick}
              className="w-full bg-[#0F1C2E] dark:bg-[#059669] text-white font-semibold py-4 rounded-xl text-base hover:bg-[#1A2C47] dark:hover:bg-[#047857] transition-all active:scale-[0.98] flex items-center justify-center gap-2 cursor-pointer shadow-xs"
            >
              <BarChart3 size={18} />
              {completedCount === CATEGORIES.length ? '최종 리포트 보기' : '중간 점검 리포트 보기'}
              <ArrowRight size={17} />
            </button>
          ) : (
            <div className="space-y-2">
              <button
                disabled
                className="w-full bg-[#E2E8F0] dark:bg-[#1E293B] text-[#64748B] font-semibold py-4 rounded-xl text-base cursor-not-allowed flex items-center justify-center gap-2"
              >
                <BarChart3 size={18} />
                리포트 보기
              </button>
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8] text-center">
                카테고리를 1개 이상 답변하시면 중간 점검 리포트를 확인할 수 있습니다.
              </p>
            </div>
          )}
        </div>

        {/* 브랜드 최근 뉴스 */}
        {latestNews && latestNews.length > 0 && (
          <div className="bg-white dark:bg-[#111827] rounded-2xl border border-[#E2E8F0] dark:border-[#1E293B] p-6 mb-8">
            <div className="flex items-center gap-2 mb-4">
              <Newspaper size={16} className="text-[#059669] dark:text-[#34D399]" />
              <h2 className="text-sm font-bold text-[#0F1C2E] dark:text-white">{brandName} 최근 뉴스</h2>
            </div>
            <div className="divide-y divide-[#F1F4F8] dark:divide-[#1E293B]">
              {latestNews.map((news, idx) => (
                <a
                  key={idx}
                  href={news.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block py-3 first:pt-0 last:pb-0 group"
                >
                  <div className="text-sm font-medium text-[#0F1C2E] dark:text-[#F1F5F9] group-hover:text-[#059669] dark:group-hover:text-[#34D399] leading-snug line-clamp-2 transition-colors">
                    {news.title}
                  </div>
                  <div className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-1">{news.date}</div>
                </a>
              ))}
            </div>
            <p className="text-[11px] text-[#94A3B8] mt-4">Google News 검색 결과 기준</p>
          </div>
        )}
      </main>
    </div>
  )
}
