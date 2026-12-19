'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import type { DocumentType, Question, QuestionAnswer, AnswerState, SourceType } from '@/types'
import { cn } from '@/lib/utils'
import { getQuestionVisual } from '@/lib/question-visuals'
import { ExternalLink, ArrowRight, ChevronDown, ChevronLeft, ChevronRight, FileText, Info } from 'lucide-react'
import { SelectableCard } from '@/components/ui/SelectableCard'
import { AmountField } from '@/components/ui/AmountField'
import { ProgressChapter } from '@/components/ui/ProgressChapter'

export interface SurveyDocExtractionSummary {
  fieldKey: string
  value: string
  sourceText: string | null
  sourcePage: number | null
  docType: DocumentType
  filename: string
  confidence: 'confirmed' | 'uncertain'
}

interface QuestionCardProps {
  question: Question
  currentAnswer?: QuestionAnswer
  onAnswer: (value: unknown, state: AnswerState, sourceType?: SourceType) => void
  onNext: () => void
  onPrevious: () => void
  hasPrevious: boolean
  hasNext: boolean
  progress: { current: number; total: number; percentage: number; stepLabel: string }
  slideDirection?: 'next' | 'prev'
  hideProgressHeader?: boolean
  sessionId?: string
  isPremium?: boolean
  brandName?: string
  docExtractionsByField?: Record<string, SurveyDocExtractionSummary>
}

const DOC_TYPE_LABELS: Record<DocumentType, string> = {
  contract: '가맹계약서',
  disclosure_doc: '정보공개서',
  sales_estimate: '예상매출액 산정서',
  hq_material: '본사 제공 자료',
  quote: '창업견적서',
  consultation_record: '상담 내역',
  other: '업로드 서류',
}

const QUESTION_TO_DOC_FIELD: Record<string, string> = {
  royalty_confirmed: 'royalty',
  ad_fee_confirmed: 'advertising_fee',
  franchise_fee_confirmed: 'franchise_fee',
  education_fee_confirmed: 'education_fee',
  deposit_confirmed: 'deposit',
  interior_cost_per_pyeong: 'interior_cost',
  equipment_cost_confirmed: 'equipment_cost',
  initial_inventory_cost: 'initial_inventory',
  pos_cost_confirmed: 'other_costs',
  disclosure_avg_sales: 'average_sales',
  contract_term: 'contract_term',
  renewal_conditions: 'renewal_conditions',
  early_termination: 'termination_conditions',
  early_termination_penalty: 'termination_conditions',
  territory_in_contract: 'territory',
  required_purchase_exists: 'required_purchase',
  remodeling_obligation: 'remodeling_obligation',
}

const FTC_API_UNAVAILABLE_GUIDE: Record<string, string> = {
  royalty_confirmed:
    '공정위 공공 Open API에는 브랜드별 로열티(계속가맹금) 금액·비율이 제공되지 않아 자동 채움이 불가합니다. 정보공개서 원문(‘가맹점사업자의 부담’) 또는 계약서에서 확인해 주세요.',
  ad_fee_confirmed:
    '공정위 공공 Open API에는 광고·판촉 분담금 요율이 별도 제공되지 않습니다. 정보공개서 원문 또는 계약서 조항에서 확인해 주세요.',
}

const CONTEXTUAL_LINKS: Record<string, { title: string; url: string }> = {
  has_disclosure_doc: { title: '공정거래위원회 가맹사업정보제공시스템', url: 'https://franchise.ftc.go.kr/' },
  disclosure_avg_sales: { title: '공정위 가맹사업정보 (매출 조회)', url: 'https://franchise.ftc.go.kr/' },
  royalty_confirmed: { title: '공정위 가맹사업정보 (정보공개서 원문 · 계속가맹금 확인)', url: 'https://franchise.ftc.go.kr/' },
  ad_fee_confirmed: { title: '공정위 가맹사업정보 (정보공개서 원문 · 광고판촉비 확인)', url: 'https://franchise.ftc.go.kr/' },
  contract_term: { title: '공정위 가맹사업정보 (정보공개서 원문 · 계약기간 확인)', url: 'https://franchise.ftc.go.kr/' },
  renewal_conditions: { title: '공정위 가맹사업정보 (정보공개서 원문 · 갱신조건 확인)', url: 'https://franchise.ftc.go.kr/' },
  early_termination: { title: '공정위 가맹사업정보 (정보공개서 원문 · 해지·위약금 확인)', url: 'https://franchise.ftc.go.kr/' },
  early_termination_penalty: { title: '공정위 가맹사업정보 (정보공개서 원문 · 해지·위약금 확인)', url: 'https://franchise.ftc.go.kr/' },
  territory_in_contract: { title: '공정위 가맹사업정보 (정보공개서 원문 · 영업지역 확인)', url: 'https://franchise.ftc.go.kr/' },
  required_purchase_exists: { title: '공정위 가맹사업정보 (정보공개서 원문 · 필수품목 확인)', url: 'https://franchise.ftc.go.kr/' },
  remodeling_obligation: { title: '공정위 가맹사업정보 (정보공개서 원문 · 환경개선 의무 확인)', url: 'https://franchise.ftc.go.kr/' },
  hq_financial_status: { title: '공정위 가맹사업정보 (본사 재무 조회)', url: 'https://franchise.ftc.go.kr/' },
  hq_financial_checked: { title: '공정위 가맹사업정보 (본사 재무 조회)', url: 'https://franchise.ftc.go.kr/' },
  building_registry_checked: { title: '정부24 건축물대장 무료 발급', url: 'https://www.gov.kr/portal/main/nologin' },
  store_usage_fit: { title: '정부24 건축물대장 무료 발급', url: 'https://www.gov.kr/portal/main/nologin' },
  real_estate_register_checked: { title: '대법원 인터넷등기소 (등기부등본 열람)', url: 'http://www.iros.go.kr/' },
  commercial_area_analysis: { title: '소상공인시장진흥공단 상권정보', url: 'https://sg.sbiz.or.kr/' },
}

// 텍스트형 문항도 타자 없이 클릭만으로 빠르게 고를 수 있는 프리셋 칩
const TEXT_QUICK_CHIPS: Record<string, string[]> = {
  expected_employee_count: ['0명 (1인·가족 운영)', '파트타임 1~2명', '직원 1명 + 알바', '직원 2~3명', '4명 이상'],
  hq_claimed_royalty_amount: ['면제 (0원)', '월 15~25만원 정액', '월 30~50만원 정액', '매출의 2~3%', '매출의 5% 이상'],
  ad_fee_confirmed: ['별도 분담금 없음', '매출의 1~2%', '월 고정 정액 분담', '행사 시 본사·점주 분담', '아직 미확인'],
  material_cost_pct_value: ['30% 미만', '30~35%', '36~40%', '41~45%', '45% 초과'],
  owner_actual_cost_rate: ['30~35% 수준', '36~40% 수준', '41~45% 수준', '45% 초과', '확인 못함'],
  sales_store_count: ['10개 미만', '10~50개', '50~200개', '200~500개', '500개 이상'],
  total_store_count: ['10개 미만', '10~50개', '50~200개', '200~500개', '500개 이상'],
  new_stores_last_year: ['0개', '1~5개', '6~20개', '21~50개', '50개 이상'],
  closed_stores_last_year: ['0개', '1~5개', '6~15개', '16~30개', '30개 이상'],
}

function renderHighlightedText(text: string, keyword: string) {
  if (!keyword || !text.includes(keyword)) {
    return text
  }
  const idx = text.indexOf(keyword)
  const before = text.slice(0, idx)
  const after = text.slice(idx + keyword.length)
  return (
    <>
      {before}
      <span className="text-[#F59E0B]">{keyword}</span>
      {after}
    </>
  )
}

export default function QuestionCard({
  question,
  currentAnswer,
  onAnswer,
  onNext,
  onPrevious,
  hasPrevious,
  hasNext,
  progress,
  slideDirection = 'next',
  hideProgressHeader = false,
  sessionId,
  isPremium = false,
  brandName = '',
  docExtractionsByField,
}: QuestionCardProps) {
  const [localValue, setLocalValue] = useState<string>(
    currentAnswer?.answer_value != null ? String(currentAnswer.answer_value) : ''
  )
  const [localState, setLocalState] = useState<AnswerState>(
    currentAnswer?.answer_state ?? 'not_checked'
  )
  const [hasInteracted, setHasInteracted] = useState(false)
  const [showWhy, setShowWhy] = useState(false)
  const [dragX, setDragX] = useState(0)
  const [isDragging, setIsDragging] = useState(false)

  const scrollAreaRef = useRef<HTMLDivElement | null>(null)
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const autoAdvanceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const wheelCooldownRef = useRef<number>(0)
  const touchStartRef = useRef<{ x: number; y: number; locked: 'h' | 'v' | null; blocked: boolean }>({
    x: 0,
    y: 0,
    locked: null,
    blocked: false,
  })
  const pendingSaveRef = useRef<{ value: unknown; state: AnswerState } | null>(null)
  const onAnswerRef = useRef(onAnswer)
  useEffect(() => {
    onAnswerRef.current = onAnswer
  }, [onAnswer])

  const flushPendingSave = useCallback(() => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current)
      debounceTimerRef.current = null
    }
    if (pendingSaveRef.current) {
      const { value, state } = pendingSaveRef.current
      pendingSaveRef.current = null
      onAnswerRef.current(value, state)
    }
  }, [])

  useEffect(() => {
    return () => {
      if (autoAdvanceTimerRef.current) {
        clearTimeout(autoAdvanceTimerRef.current)
        autoAdvanceTimerRef.current = null
      }
      flushPendingSave()
    }
  }, [flushPendingSave])

  const handleNextClick = useCallback(() => {
    if (autoAdvanceTimerRef.current) {
      clearTimeout(autoAdvanceTimerRef.current)
      autoAdvanceTimerRef.current = null
    }
    flushPendingSave()
    if (!hasInteracted && currentAnswer === undefined) {
      onAnswer(null, 'not_checked')
    }
    onNext()
  }, [flushPendingSave, hasInteracted, currentAnswer, onAnswer, onNext])

  const handlePrevClick = useCallback(() => {
    if (autoAdvanceTimerRef.current) {
      clearTimeout(autoAdvanceTimerRef.current)
      autoAdvanceTimerRef.current = null
    }
    flushPendingSave()
    onPrevious()
  }, [flushPendingSave, onPrevious])

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      const isInput =
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement

      if (e.key === 'Enter') {
        if (!isInput || question.answer_type !== 'select') {
          handleNextClick()
        }
        return
      }

      if (!isInput) {
        if (e.key === 'ArrowRight') {
          e.preventDefault()
          handleNextClick()
        } else if (e.key === 'ArrowLeft' && hasPrevious) {
          e.preventDefault()
          handlePrevClick()
        }
      }
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [handleNextClick, handlePrevClick, hasPrevious, question.answer_type])

  const handleValueChange = (v: string) => {
    setHasInteracted(true)
    setLocalValue(v)
    const val =
      question.answer_type === 'amount'
        ? v === ''
          ? null
          : Number(v)
        : v
    const isUnverifiedText = v === '아직 미확인' || v === '확인 못함'
    const nextState: AnswerState = !v ? 'not_checked' : isUnverifiedText ? 'unknown' : 'confirmed'
    setLocalState(nextState)

    pendingSaveRef.current = { value: val, state: nextState }
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current)
    }
    debounceTimerRef.current = setTimeout(() => {
      if (pendingSaveRef.current) {
        const pending = pendingSaveRef.current
        pendingSaveRef.current = null
        onAnswer(pending.value, pending.state, 'self_verified')
      }
    }, 350)
  }

  const handleSelectChange = (v: string) => {
    setHasInteracted(true)
    setLocalValue(v)
    const isUnverifiedChoice = [
      'unknown',
      'not_checked',
      'not_requested',
      'requested_not_received',
    ].includes(v)
    const nextState: AnswerState = isUnverifiedChoice ? 'unknown' : 'confirmed'
    setLocalState(nextState)
    onAnswer(v, nextState)

    if (hasNext) {
      if (autoAdvanceTimerRef.current) {
        clearTimeout(autoAdvanceTimerRef.current)
      }
      autoAdvanceTimerRef.current = setTimeout(() => {
        autoAdvanceTimerRef.current = null
        onNext()
      }, 280)
    }
  }

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length !== 1) return
    const target = e.target as HTMLElement | null
    const tag = target?.tagName
    const blocked = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT'
    touchStartRef.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY,
      locked: null,
      blocked,
    }
  }

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    const start = touchStartRef.current
    if (start.blocked || e.touches.length !== 1) return

    const dx = e.touches[0].clientX - start.x
    const dy = e.touches[0].clientY - start.y

    if (!start.locked) {
      if (Math.abs(dx) > 12 || Math.abs(dy) > 12) {
        if (Math.abs(dx) > Math.abs(dy) * 1.2) {
          start.locked = 'h'
          setIsDragging(true)
        } else {
          start.locked = 'v'
          return
        }
      } else {
        return
      }
    }

    if (start.locked === 'h') {
      const resistance =
        (dx > 0 && !hasPrevious) || (dx < 0 && !hasNext) ? 0.22 : 0.72
      const clamped = Math.max(-88, Math.min(88, dx * resistance))
      setDragX(clamped)
    }
  }

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    const start = touchStartRef.current
    if (start.locked !== 'h') {
      setDragX(0)
      setIsDragging(false)
      return
    }

    const endX = e.changedTouches[0]?.clientX ?? start.x
    const dx = endX - start.x
    setDragX(0)
    setIsDragging(false)

    const SWIPE_THRESHOLD = 55
    if (dx <= -SWIPE_THRESHOLD && hasNext) {
      handleNextClick()
    } else if (dx >= SWIPE_THRESHOLD && hasPrevious) {
      handlePrevClick()
    }
  }

  const handleTouchCancel = () => {
    setDragX(0)
    setIsDragging(false)
    touchStartRef.current.locked = null
  }

  // 맥북 트랙패드 두 손가락 좌우 스와이프 지원
  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (Math.abs(e.deltaX) < 38 || Math.abs(e.deltaX) < Math.abs(e.deltaY) * 1.4) return
    const now = Date.now()
    if (now - wheelCooldownRef.current < 520) return
    wheelCooldownRef.current = now
    if (e.deltaX > 0) {
      handleNextClick()
    } else if (e.deltaX < 0 && hasPrevious) {
      handlePrevClick()
    }
  }

  const isAnswered =
    localState === 'confirmed' ||
    localState === 'unknown' ||
    hasInteracted ||
    currentAnswer !== undefined ||
    (localValue && localValue.length > 0)

  const visual = getQuestionVisual(question.question_key, question.step_number)
  const lines = question.question_text.split('\n')
  const mappedFieldKey = QUESTION_TO_DOC_FIELD[question.question_key]
  const matchedExtraction = mappedFieldKey ? docExtractionsByField?.[mappedFieldKey] : undefined
  const apiGuideText = FTC_API_UNAVAILABLE_GUIDE[question.question_key]

  return (
    <div
      className={cn(
        'flex flex-col bg-[#0B0C10]',
        hideProgressHeader ? 'flex-1 min-h-0' : 'h-[100dvh] overflow-hidden'
      )}
    >
      {!hideProgressHeader && (
        <ProgressChapter
          current={progress.current}
          total={progress.total}
          percentage={progress.percentage}
          stepLabel={progress.stepLabel}
        />
      )}

      <div className="flex-1 min-h-0 flex items-stretch sm:items-center justify-center px-3.5 py-3 sm:px-8 sm:py-6 overflow-hidden overscroll-x-contain">
        <div className="relative w-full max-w-2xl h-full sm:h-[min(640px,100%)]">
          {/* 카드뉴스 스타일 좌우 화살표 (모바일·데스크톱 공통) */}
          {hasPrevious && (
            <button
              type="button"
              onClick={handlePrevClick}
              aria-label="이전 질문"
              className="flex absolute left-1.5 sm:-left-5 top-1/2 -translate-y-1/2 z-20 w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-[#1C1F2A]/90 border border-white/15 text-[#F8FAFC] hover:border-[#F59E0B] hover:text-[#F59E0B] items-center justify-center shadow-lg transition-all cursor-pointer"
            >
              <ChevronLeft size={18} />
            </button>
          )}
          <button
            type="button"
            onClick={handleNextClick}
            aria-label={hasNext ? '다음 질문' : '진단 완료'}
            className={cn(
              'flex absolute right-1.5 sm:-right-5 top-1/2 -translate-y-1/2 z-20 w-8 h-8 sm:w-10 sm:h-10 rounded-full items-center justify-center shadow-lg transition-all cursor-pointer border',
              hasNext
                ? 'bg-[#1C1F2A]/90 border-white/15 text-[#F8FAFC] hover:border-[#F59E0B] hover:text-[#F59E0B]'
                : 'bg-[#F59E0B] border-[#F59E0B] text-[#0B0C10] hover:bg-[#FBBF24]'
            )}
          >
            <ChevronRight size={18} />
          </button>

          {/* 카드뉴스 스타일 고정 규격 풀블리드 배경 카드 (터치 & 트랙패드 좌우 스와이프 지원) */}
          <div
            onWheel={handleWheel}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            onTouchCancel={handleTouchCancel}
            style={
              dragX !== 0
                ? {
                    transform: `translateX(${dragX}px)`,
                    transition: isDragging ? 'none' : 'transform 220ms cubic-bezier(0.16, 1, 0.3, 1)',
                  }
                : undefined
            }
            className={cn(
              slideDirection === 'prev' ? 'question-slide-prev' : 'question-slide-next',
              'relative w-full h-full rounded-2xl border border-white/10 bg-[#111319] overflow-hidden shadow-[0_30px_70px_-25px_rgba(0,0,0,0.85)]'
            )}
          >
          {/* 배경 에디토리얼 사진 + 다크 스크림 */}
          <div className="absolute inset-0 pointer-events-none select-none">
            <Image
              src={visual.image}
              alt={visual.alt}
              fill
              priority
              sizes="(max-width: 768px) 100vw, 672px"
              className="object-cover object-center opacity-45"
            />
            <div
              className="absolute inset-0"
              style={{
                background:
                  'linear-gradient(180deg, rgba(13,15,20,0.95) 0%, rgba(13,15,20,0.84) 50%, rgba(13,15,20,0.72) 100%)',
              }}
            />
          </div>

          <div
            ref={scrollAreaRef}
            className="relative z-10 h-full overflow-y-auto overscroll-contain flex flex-col justify-between gap-4 p-4 sm:p-8"
          >
            {/* 상단 고정 영역: 번호 + 질문 + 선택/입력 */}
            <div className="shrink-0">
              {/* 카드뉴스형 인덱스 번호 + 카테고리 라벨 (한 줄 컴팩트) */}
              <div className="flex items-baseline justify-between gap-2 mb-2.5 sm:mb-5">
                <div className="flex items-baseline shrink-0">
                    <span className="text-2xl sm:text-3xl font-black text-[#F59E0B] tabular-nums tracking-tight leading-none">
                      {String(progress.current).padStart(2, '0')}
                    </span>
                    <span className="text-xs font-medium text-[#A8B0BE] tabular-nums ml-1">
                      / {String(progress.total).padStart(2, '0')}
                    </span>
                  </div>
                  <p className="text-xs font-medium text-[#CBD5E1] truncate">
                    {progress.stepLabel} · {visual.focusLabel}
                  </p>
              </div>

              {/* 키워드 강조 헤드라인 */}
              <h2 className="text-lg sm:text-[26px] font-extrabold text-white leading-[1.35] tracking-tight mb-3.5 sm:mb-5 break-keep">
                {lines.map((line, i) => (
                  <span
                    key={i}
                    className={
                      i > 0
                        ? 'block text-xs sm:text-base font-medium text-[#9CA3AF] mt-1.5 sm:mt-2 leading-relaxed'
                        : ''
                    }
                  >
                    {i === 0 ? renderHighlightedText(line, visual.highlightKeyword) : line}
                  </span>
                ))}
              </h2>

              {/* 입력 / 선택 영역 */}
              <div className="mb-2.5">
                {question.answer_type === 'amount' && (
                  <AmountField
                    value={localValue}
                    onChange={handleValueChange}
                    onConfirmNext={handleNextClick}
                    hasNext={hasNext}
                    questionKey={question.question_key}
                  />
                )}
                {question.answer_type === 'select' && (
                  <div className="space-y-2 sm:space-y-2.5">
                    {question.options?.map((opt) => (
                      <SelectableCard
                        key={opt.option_key}
                        option_key={opt.option_key}
                        option_text={opt.option_text}
                        selected={localValue === opt.option_key}
                        onClick={() => handleSelectChange(opt.option_key)}
                      />
                    ))}
                  </div>
                )}
                {question.answer_type === 'text' && (
                  <div className="space-y-2.5">
                    {TEXT_QUICK_CHIPS[question.question_key] && (
                      <div className="flex flex-wrap gap-1.5">
                        {TEXT_QUICK_CHIPS[question.question_key].map((chip) => {
                          const isSelected = localValue === chip
                          return (
                            <button
                              key={chip}
                              type="button"
                              onClick={() => {
                                handleValueChange(chip)
                                if (hasNext) {
                                  if (autoAdvanceTimerRef.current) {
                                    clearTimeout(autoAdvanceTimerRef.current)
                                  }
                                  autoAdvanceTimerRef.current = setTimeout(() => {
                                    autoAdvanceTimerRef.current = null
                                    flushPendingSave()
                                    onNext()
                                  }, 280)
                                }
                              }}
                              className={cn(
                                'px-3 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer border active:scale-[0.97]',
                                isSelected
                                  ? 'bg-[#F59E0B] text-[#0B0C10] border-[#F59E0B]'
                                  : 'bg-[#161820]/90 text-[#E2E8F0] border-white/12 hover:border-[#F59E0B]/50 hover:text-white'
                              )}
                            >
                              {chip}
                            </button>
                          )
                        })}
                      </div>
                    )}
                    <div className="bg-[#161820]/85 backdrop-blur-sm border border-white/12 focus-within:border-[#F59E0B] focus-within:ring-1 focus-within:ring-[#F59E0B]/30 rounded-xl px-4 py-3 sm:px-5 sm:py-3.5 transition-all">
                      <input
                        type="text"
                        className="w-full text-sm sm:text-lg font-semibold text-white bg-transparent border-0 outline-none placeholder:text-white/30"
                        placeholder={
                          TEXT_QUICK_CHIPS[question.question_key]
                            ? '위 버튼을 클릭하거나 세부 내용을 직접 적어주세요'
                            : '금액, 비율 또는 내용을 자유롭게 적어주세요'
                        }
                        value={localValue}
                        onChange={(e) => handleValueChange(e.target.value)}
                      />
                    </div>
                  </div>
                )}
              </div>

              {matchedExtraction && (
                <div className="mb-2.5 bg-emerald-500/10 border border-emerald-500/30 rounded-xl p-3 space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px] font-bold text-emerald-300">
                    <span className="inline-flex items-center gap-1">
                      <FileText size={13} />
                      업로드 서류 추출값 ({DOC_TYPE_LABELS[matchedExtraction.docType] ?? '서류'})
                    </span>
                    {matchedExtraction.sourcePage != null && (
                      <span className="text-emerald-200/80">p.{matchedExtraction.sourcePage}</span>
                    )}
                  </div>
                  <p className="text-xs sm:text-sm font-extrabold text-white break-keep">
                    {matchedExtraction.value}
                  </p>
                  {matchedExtraction.sourceText && (
                    <p className="text-[11px] text-[#CBD5E1] line-clamp-2 break-keep">
                      원문: &ldquo;{matchedExtraction.sourceText}&rdquo;
                    </p>
                  )}
                </div>
              )}

              {!matchedExtraction && apiGuideText && (
                <div className="mb-2.5 bg-[#161820]/90 border border-[#F59E0B]/30 rounded-xl p-3 space-y-2">
                  <p className="text-[11px] sm:text-xs text-[#E2E8F0] leading-relaxed break-keep flex items-start gap-1.5">
                    <Info size={14} className="text-[#F59E0B] shrink-0 mt-0.5" />
                    <span>
                      {brandName ? `[${brandName}] ` : ''}
                      {apiGuideText}
                    </span>
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <a
                      href="https://franchise.ftc.go.kr/"
                      target="_blank"
                      rel="noreferrer noopener"
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0B0C10] border border-white/15 hover:border-[#F59E0B]/50 text-[11px] font-semibold text-[#FBBF24] transition-colors"
                    >
                      정보공개서 원문 조회
                      <ExternalLink size={11} />
                    </a>
                    {sessionId && isPremium && (
                      <Link
                        href={`/session/${sessionId}/upload`}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#F59E0B]/15 border border-[#F59E0B]/35 hover:bg-[#F59E0B]/25 text-[11px] font-semibold text-[#FBBF24] transition-colors"
                      >
                        <FileText size={11} />
                        PDF 올려서 자동 추출
                      </Link>
                    )}
                  </div>
                </div>
              )}

              {currentAnswer?.source_type === 'disclosure_doc' && !hasInteracted ? (
                <p className="text-xs font-medium text-[#FBBF24] bg-[#F59E0B]/10 border border-[#F59E0B]/25 rounded-lg px-3 py-2">
                  공정위 2025 공식 정보공개서 수치가 자동 반영되었습니다. 계약서 조건이 다르면 직접 수정하세요.
                </p>
              ) : (
                <p className="text-xs text-[#A8B0BE]">
                  모르시면 비워두고 다음으로 넘기시면 미확인 목록에 자동 정리됩니다.
                </p>
              )}
            </div>

            {/* 하단 고정 영역: 안내 카드 + 페이지네이션 점 */}
            <div className="mt-auto shrink-0">
              {/* 핵심 안내 + 접이식 상세 설명 */}
              <div className="bg-[#14161D]/88 backdrop-blur-md border border-white/10 rounded-xl overflow-hidden">
                <div className="p-3 sm:p-4">
                  <div className="border-l-2 border-[#F59E0B] pl-3">
                    <p className="text-xs font-bold text-[#F59E0B] mb-0.5">이 답변이 결정하는 것</p>
                    <p className="text-xs sm:text-sm text-[#F1F5F9] leading-relaxed break-keep">
                      {visual.meaningHint}
                    </p>
                  </div>
                </div>

                {(question.description || CONTEXTUAL_LINKS[question.question_key]) && (
                  <div className="border-t border-white/8">
                    <button
                      type="button"
                      onClick={() => setShowWhy((prev) => !prev)}
                      className="w-full px-3 py-2.5 sm:px-4 flex items-center justify-between text-xs font-semibold text-[#9CA3AF] hover:text-white transition-colors cursor-pointer"
                    >
                      <span>왜 확인해야 하나요?</span>
                      <ChevronDown
                        size={15}
                        className={cn(
                          'text-[#F59E0B] transition-transform duration-200',
                          showWhy && 'rotate-180'
                        )}
                      />
                    </button>

                    {showWhy && (
                      <div className="px-3 pb-3 sm:px-4 sm:pb-4 space-y-3 border-t border-white/5 pt-2.5">
                        {question.description && (
                          <p className="text-xs sm:text-sm text-[#CBD5E1] leading-relaxed break-keep border-l-2 border-white/25 pl-3">
                            {question.description}
                          </p>
                        )}
                        {CONTEXTUAL_LINKS[question.question_key] && (
                          <a
                            href={CONTEXTUAL_LINKS[question.question_key].url}
                            target="_blank"
                            rel="noreferrer noopener"
                            className="flex items-center justify-between bg-[#0B0C10]/70 hover:bg-[#1B1E28] border border-white/12 hover:border-[#F59E0B]/45 px-3.5 py-2.5 rounded-lg transition-all"
                          >
                            <div>
                              <span className="text-[10px] font-semibold text-[#F59E0B] block">
                                공식 확인처 바로가기
                              </span>
                              <span className="text-xs font-semibold text-white">
                                {CONTEXTUAL_LINKS[question.question_key].title}
                              </span>
                            </div>
                            <ExternalLink size={14} className="text-[#F59E0B] shrink-0" />
                          </a>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* 하단 슬라이드 페이지네이션 인디케이터 */}
              {progress.total <= 18 && (
                <div className="flex items-center justify-center gap-1.5 mt-3 sm:mt-3.5" aria-hidden="true">
                  {Array.from({ length: progress.total }).map((_, idx) => {
                    const isCurrent = idx + 1 === progress.current
                    return (
                      <span
                        key={idx}
                        className={cn(
                          'h-1.5 rounded-full transition-all',
                          isCurrent ? 'w-5 bg-[#F59E0B]' : 'w-1.5 bg-white/20'
                        )}
                      />
                    )
                  })}
                </div>
              )}

              <p className="hidden sm:block text-center text-xs text-[#9CA3AF] mt-2 pb-0.5 select-none">
                좌우 스와이프 · 화살표 버튼으로 카드를 넘기세요
              </p>
            </div>
          </div>
          </div>
        </div>
      </div>

      {/* 하단 고정 엄지 접근 이전/다음 액션 바 */}
      <div className="shrink-0 z-30 bg-[#0B0C10]/96 backdrop-blur-md border-t border-white/12 px-4 py-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom))]">
        <div className="max-w-2xl mx-auto flex items-center gap-2.5">
          {hasPrevious ? (
            <button
              type="button"
              onClick={handlePrevClick}
              className="min-h-[48px] px-4 rounded-xl bg-white/8 hover:bg-white/14 border border-white/12 text-sm font-bold text-[#CBD5E1] inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer transition-colors"
            >
              <ChevronLeft size={16} />
              이전
            </button>
          ) : null}
          <button
            type="button"
            onClick={handleNextClick}
            className="flex-1 min-h-[48px] px-5 rounded-xl bg-[#F59E0B] hover:bg-[#FBBF24] text-[#0B0C10] font-extrabold text-sm sm:text-base inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all active:scale-[0.99]"
          >
            <span>{hasNext ? '다음 문항으로' : '점검 완료하고 결과 보기'}</span>
            <ArrowRight size={17} />
          </button>
        </div>
      </div>
    </div>
  )
}
