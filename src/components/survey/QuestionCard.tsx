'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import Image from 'next/image'
import type { Question, QuestionAnswer, AnswerState, SourceType } from '@/types'
import { cn } from '@/lib/utils'
import { getQuestionVisual, type VisualThemeKey } from '@/lib/question-visuals'
import {
  HelpCircle,
  ExternalLink,
  ArrowRight,
  Wallet,
  Handshake,
  Ruler,
  TrendingUp,
  Store,
  FileSignature,
  ShieldCheck,
} from 'lucide-react'
import { SelectableCard } from '@/components/ui/SelectableCard'
import { AmountField } from '@/components/ui/AmountField'
import { ProgressChapter } from '@/components/ui/ProgressChapter'

interface QuestionCardProps {
  question: Question
  currentAnswer?: QuestionAnswer
  onAnswer: (value: unknown, state: AnswerState, sourceType?: SourceType) => void
  onNext: () => void
  onPrevious: () => void
  hasPrevious: boolean
  hasNext: boolean
  progress: { current: number; total: number; percentage: number; stepLabel: string }
  hideProgressHeader?: boolean
}

const CONTEXTUAL_LINKS: Record<string, { title: string; url: string }> = {
  has_disclosure_doc: { title: '공정거래위원회 가맹사업정보제공시스템', url: 'https://franchise.ftc.go.kr/' },
  disclosure_avg_sales: { title: '공정위 가맹사업정보 (매출 조회)', url: 'https://franchise.ftc.go.kr/' },
  hq_financial_status: { title: '공정위 가맹사업정보 (본사 재무 조회)', url: 'https://franchise.ftc.go.kr/' },
  hq_financial_checked: { title: '공정위 가맹사업정보 (본사 재무 조회)', url: 'https://franchise.ftc.go.kr/' },
  building_registry_checked: { title: '정부24 건축물대장 무료 발급', url: 'https://www.gov.kr/portal/main/nologin' },
  store_usage_fit: { title: '정부24 건축물대장 무료 발급', url: 'https://www.gov.kr/portal/main/nologin' },
  real_estate_register_checked: { title: '대법원 인터넷등기소 (등기부등본 열람)', url: 'http://www.iros.go.kr/' },
  commercial_area_analysis: { title: '소상공인시장진흥공단 상권정보', url: 'https://sg.sbiz.or.kr/' },
}

const THEME_ICONS: Record<VisualThemeKey, typeof Wallet> = {
  capital: Wallet,
  consultation: Handshake,
  interior: Ruler,
  sales: TrendingUp,
  storefront: Store,
  contract: FileSignature,
  verification: ShieldCheck,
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
  hideProgressHeader = false,
}: QuestionCardProps) {
  const [localValue, setLocalValue] = useState<string>(
    currentAnswer?.answer_value != null ? String(currentAnswer.answer_value) : ''
  )
  const [localState, setLocalState] = useState<AnswerState>(
    currentAnswer?.answer_state ?? 'not_checked'
  )
  const [hasInteracted, setHasInteracted] = useState(false)

  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const pendingSaveRef = useRef<{ value: unknown; state: AnswerState } | null>(null)
  const onAnswerRef = useRef(onAnswer)
  onAnswerRef.current = onAnswer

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
      flushPendingSave()
    }
  }, [flushPendingSave])

  const handleNextClick = useCallback(() => {
    flushPendingSave()
    if (!hasInteracted && currentAnswer === undefined) {
      onAnswer(null, 'not_checked')
    }
    onNext()
  }, [flushPendingSave, hasInteracted, currentAnswer, onAnswer, onNext])

  const handlePrevClick = useCallback(() => {
    flushPendingSave()
    onPrevious()
  }, [flushPendingSave, onPrevious])

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' && e.target instanceof HTMLInputElement === false) {
        handleNextClick()
      }
      if (e.key === 'Enter' && question.answer_type !== 'select') {
        handleNextClick()
      }
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [handleNextClick, question.answer_type])

  const handleValueChange = (v: string) => {
    setHasInteracted(true)
    setLocalValue(v)
    const val = question.answer_type === 'amount' ? Number(v) || null : v
    const nextState: AnswerState = v ? 'confirmed' : 'not_checked'
    setLocalState(nextState)

    pendingSaveRef.current = { value: val, state: nextState }
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current)
    }
    debounceTimerRef.current = setTimeout(() => {
      if (pendingSaveRef.current) {
        const pending = pendingSaveRef.current
        pendingSaveRef.current = null
        onAnswer(pending.value, pending.state)
      }
    }, 450)
  }

  const handleSelectChange = (v: string) => {
    setHasInteracted(true)
    setLocalValue(v)
    setLocalState('confirmed')
    onAnswer(v, 'confirmed')
  }

  const isAnswered =
    localState === 'confirmed' ||
    localState === 'unknown' ||
    hasInteracted ||
    currentAnswer !== undefined ||
    (localValue && localValue.length > 0)

  const visual = getQuestionVisual(question.question_key, question.step_number)
  const ThemeIcon = THEME_ICONS[visual.theme]

  return (
    <div
      className={cn(
        'flex flex-col bg-[#F7F8FA] dark:bg-[#0A0F1A]',
        hideProgressHeader ? 'flex-1' : 'min-h-[100dvh]'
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

      <div className="flex-1 flex items-start justify-center px-4 py-5 sm:py-8 md:py-10">
        <div className="question-card-enter w-full max-w-2xl bg-white dark:bg-[#111827] rounded-2xl border border-[#E2E8F0] dark:border-[#1E293B] overflow-hidden shadow-[0_14px_40px_-24px_rgba(15,28,46,0.2)]">
          {/* 질문 테마 이미지 배너 */}
          <div className="relative w-full h-32 sm:h-44 border-b border-[#E2E8F0] dark:border-[#1E293B] bg-[#E2E8F0] dark:bg-[#182234] overflow-hidden">
            <Image
              src={visual.image}
              alt={visual.alt}
              fill
              priority
              sizes="(max-width: 768px) 100vw, 672px"
              className="object-cover"
            />
          </div>

          <div className="p-5 sm:p-8 md:p-9">
            {/* 질문 맥락 & 답변 의미 안내 */}
            <div className="flex items-start gap-2.5 mb-5 pb-4 border-b border-[#F1F4F8] dark:border-[#1E293B]">
              <div className="w-7 h-7 rounded-lg bg-[#ECFDF5] dark:bg-emerald-950/60 text-[#059669] dark:text-[#34D399] flex items-center justify-center shrink-0 mt-0.5">
                <ThemeIcon size={15} />
              </div>
              <div className="min-w-0">
                <span className="text-xs font-bold text-[#059669] dark:text-[#34D399] block">
                  {visual.focusLabel}
                </span>
                <p className="text-xs text-[#64748B] dark:text-[#94A3B8] leading-relaxed mt-0.5 break-keep">
                  {visual.meaningHint}
                </p>
              </div>
            </div>

            <h2 className="text-xl sm:text-2xl font-bold text-[#0F1C2E] dark:text-white leading-snug mb-6 sm:mb-7 break-keep">
              {question.question_text.split('\n').map((line, i) => (
                <span
                  key={i}
                  className={
                    i > 0
                      ? 'block text-sm sm:text-base font-medium text-rose-600 dark:text-rose-400 mt-2'
                      : ''
                  }
                >
                  {i === 0 ? `Q${progress.current}. ${line}` : line}
                </span>
              ))}
            </h2>

            <div className="mb-5">
              {question.answer_type === 'amount' && (
                <AmountField value={localValue} onChange={handleValueChange} />
              )}
              {question.answer_type === 'select' && (
                <div className="space-y-2.5">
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
                <div className="border-b-2 border-[#CBD5E1] dark:border-[#334155] focus-within:border-[#059669] transition-colors pb-3">
                  <input
                    type="text"
                    className="w-full text-lg sm:text-xl font-semibold text-[#0F1C2E] dark:text-white bg-transparent border-0 outline-none placeholder:text-[#94A3B8]"
                    placeholder="금액, 비율 또는 내용을 자유롭게 적어주세요"
                    value={localValue}
                    onChange={(e) => handleValueChange(e.target.value)}
                  />
                </div>
              )}
            </div>

            <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mb-5">
              모르시거나 아직 확인 전이라면 비워두고 다음으로 넘어가셔도 됩니다.
            </p>

            {question.description && (
              <div className="mt-5 bg-[#F7F8FA] dark:bg-[#182234] border border-[#E2E8F0] dark:border-[#293548] rounded-xl p-4 sm:p-5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#059669] dark:text-[#34D399] mb-1.5">
                  <HelpCircle size={14} />
                  왜 확인해야 하나요?
                </div>
                <div className="text-sm text-[#475569] dark:text-[#CBD5E1] leading-relaxed break-keep">
                  {question.description}
                </div>
              </div>
            )}

            {CONTEXTUAL_LINKS[question.question_key] && (
              <div className="mt-5 pt-5 border-t border-[#E2E8F0] dark:border-[#1E293B]">
                <a
                  href={CONTEXTUAL_LINKS[question.question_key].url}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="flex items-center justify-between bg-[#ECFDF5]/80 dark:bg-emerald-950/40 hover:bg-[#D1FAE5]/80 dark:hover:bg-emerald-950/70 border border-[#A7F3D0] dark:border-emerald-900 px-4 py-3.5 rounded-xl transition-colors group"
                >
                  <div>
                    <span className="text-[11px] font-semibold text-[#059669] dark:text-[#34D399] block mb-0.5">
                      공식 확인처
                    </span>
                    <span className="text-sm font-semibold text-[#0F1C2E] dark:text-white">
                      {CONTEXTUAL_LINKS[question.question_key].title}
                    </span>
                  </div>
                  <ExternalLink size={16} className="text-[#059669] dark:text-[#34D399] shrink-0" />
                </a>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 하단 네비게이션 */}
      <div className="sticky bottom-0 bg-white/95 dark:bg-[#0A0F1A]/95 backdrop-blur-md border-t border-[#E2E8F0] dark:border-[#1E293B] pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] sm:pb-0">
        <div className="max-w-2xl mx-auto px-4 py-3 sm:px-6 sm:py-4 flex gap-2.5 sm:gap-3 items-center">
          {hasPrevious && (
            <button
              type="button"
              onClick={handlePrevClick}
              className="border border-[#CBD5E1] dark:border-[#334155] text-[#475569] dark:text-[#CBD5E1] font-semibold py-3.5 px-5 rounded-xl hover:bg-[#F1F4F8] dark:hover:bg-[#182234] transition-all active:scale-[0.98] cursor-pointer"
            >
              이전
            </button>
          )}
          <button
            type="button"
            onClick={handleNextClick}
            className={cn(
              'flex-1 font-semibold py-3.5 rounded-xl transition-all active:scale-[0.98] text-base flex items-center justify-center gap-2 cursor-pointer',
              isAnswered
                ? 'bg-[#0F1C2E] dark:bg-[#059669] text-white hover:bg-[#1A2C47] dark:hover:bg-[#047857]'
                : 'bg-[#E2E8F0] dark:bg-[#1E293B] text-[#475569] dark:text-[#CBD5E1] hover:bg-[#CBD5E1] dark:hover:bg-[#334155]'
            )}
          >
            {hasNext ? '다음' : '완료'}
            <ArrowRight size={18} />
          </button>
          <span className="hidden md:block text-xs text-[#64748B] shrink-0">Enter</span>
        </div>
      </div>
    </div>
  )
}
