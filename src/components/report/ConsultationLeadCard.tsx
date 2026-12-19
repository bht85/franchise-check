'use client'

import { useState } from 'react'
import Link from 'next/link'
import {
  Scale,
  Landmark,
  Hammer,
  MonitorSmartphone,
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  ShieldCheck,
  ChevronDown,
  X,
} from 'lucide-react'
import { trackFunnelEvent } from '@/lib/analytics'
import { getPublishedPromoEndDate } from '@/lib/operator-info'
import type { ConsultationLead, LeadSourceChannel, LeadType } from '@/types'

interface Props {
  sessionId?: string
  sourceChannel?: LeadSourceChannel
  brandName?: string
  defaultCapitalMan?: number
  hasFinancialGap?: boolean
  hasInteriorAlert?: boolean
  existingLeads?: ConsultationLead[]
  compact?: boolean
  primaryTypes?: LeadType[]
}

const LEAD_CARDS: Array<{
  type: LeadType
  title: string
  formTitle: string
  step1Benefit: string
  desc: string
  cta: string
  recipient: string
  purpose: string
  icon: typeof Scale
}> = [
  {
    type: 'policy_loan',
    title: '정책자금 · 창업자금',
    formTitle: '소상공인 정책자금 · 창업대출 조건 확인',
    step1Benefit: '입력한 지역·예산 기준 가능한 소상공인 정책자금 및 저금리 한도 범위를 안내합니다.',
    desc: '고금리 일반 대출 전, 내 예산과 업종 기준으로 가능한 정책자금 한도를 먼저 확인합니다.',
    cta: '조건 먼저 확인',
    recipient: '소상공인 정책자금 · 창업금융 제휴 파트너',
    purpose: '신청자 조건 맞춤 정책자금·창업자금 한도 사전 진단 및 무료 안내',
    icon: Landmark,
  },
  {
    type: 'interior_quote',
    title: '인테리어 비교견적',
    formTitle: '상업 인테리어 · 별도공사 투명 비교견적',
    step1Benefit: '본사 견적과 비교할 수 있는 철거·전기증설·냉난방·간판 시세 체크포인트를 안내합니다.',
    desc: '철거·전기증설·냉난방·간판 포함 실제 시세를 본사 견적과 투명하게 비교해 드립니다.',
    cta: '비교 조건 선택',
    recipient: '상업공간 인테리어 비교견적 제휴 파트너',
    purpose: '매장 면적·별도공사 항목 기준 투명 비교견적 및 시세 검토 안내',
    icon: Hammer,
  },
  {
    type: 'store_setup',
    title: 'POS · 통신 · 세무 패키지',
    formTitle: 'POS·키오스크·CCTV·개업 세무 오픈 패키지',
    step1Benefit: '오픈 전 필수 설비·세무 기장 묶음 견적과 불필요한 약정 피하는 조건을 안내합니다.',
    desc: '매장 오픈 필수 설비(POS·키오스크·인터넷·보안·세무기장) 초기 비용 절감 제휴 조건을 안내받습니다.',
    cta: '패키지 조건 확인',
    recipient: 'POS·키오스크·통신(인터넷/CCTV)·개업 세무 제휴 파트너',
    purpose: '개업 필수 설비 묶음 견적 및 초기 세무 기장 조건 안내',
    icon: MonitorSmartphone,
  },
  {
    type: 'legal_review',
    title: '가맹거래사 계약 검토',
    formTitle: '가맹거래사 1:1 계약서 · 특약 검토',
    step1Benefit: '리포트에서 발견된 주의 조항과 본사 요청용 특약 문구 가능 여부를 1:1로 점검합니다.',
    desc: '위약금·영업지역·필수품목 불리 조항 점검 및 본사 요청용 특약 문구를 상담합니다.',
    cta: '검토 조건 선택',
    recipient: '가맹거래 · 가맹계약 법률 자문 제휴 파트너',
    purpose: '정보공개서·가맹계약서 불리 조항 점검 및 특약 문구 무료 1차 상담',
    icon: Scale,
  },
]

function getContextualHeading(channel: LeadSourceChannel, brandName: string): string {
  switch (channel) {
    case 'tools':
      return '계산하신 자금 조건으로 정책자금 한도를 먼저 확인해 볼까요?'
    case 'compare':
      return '비교 중인 브랜드, 본사 인테리어 견적이 적정한지 비교해 볼까요?'
    case 'brand':
      return `${brandName} 계약 조건·주의 조항을 가맹거래사와 점검해 볼까요?`
    case 'grants':
      return '내 조건에 맞는 정책자금·창업대출 한도도 함께 확인해 볼까요?'
    case 'area':
      return '상권 확정 전후, POS·통신·세무 초기 설비 비용을 줄여볼까요?'
    case 'report':
      return '리포트 점검 후, 확인된 위험 조항과 정책자금 조건을 점검받아 보실까요?'
    default:
      return '검토하신 브랜드·조건에 맞춰 필요한 분야만 무료로 확인해 보세요'
  }
}

function getDefaultPrimaryTypes(
  channel: LeadSourceChannel,
  hasFinancialGap: boolean,
  hasInteriorAlert: boolean
): LeadType[] {
  switch (channel) {
    case 'tools':
      return ['policy_loan']
    case 'compare':
      return ['interior_quote']
    case 'brand':
      return ['legal_review']
    case 'grants':
      return ['policy_loan']
    case 'area':
      return ['store_setup']
    case 'report': {
      const list: LeadType[] = ['legal_review', 'policy_loan']
      if (hasInteriorAlert) list.push('interior_quote')
      if (!hasFinancialGap && list.length === 2) return list
      return list
    }
    default:
      return ['legal_review']
  }
}

const REGION_CHIPS = ['서울', '경기·인천', '부산·영남', '충청·대전', '전라·기타'] as const
const TIMELINE_CHIPS = ['1~2개월 내', '3~6개월 내', '6개월 이후', '양도양수·전환'] as const
const CONTACT_METHOD_CHIPS = ['카톡·문자 안내 우선', '전화 상담 가능'] as const
const CAPITAL_CHIPS = [
  { label: '3천만 미만', man: 2000 },
  { label: '3천~7천만', man: 5000 },
  { label: '7천만~1.5억', man: 10000 },
  { label: '1.5억 이상', man: 18000 },
] as const

export default function ConsultationLeadCard({
  sessionId,
  sourceChannel = 'report',
  brandName = '검토 브랜드',
  defaultCapitalMan,
  hasFinancialGap = false,
  hasInteriorAlert = false,
  existingLeads = [],
  compact = false,
  primaryTypes,
}: Props) {
  const [activeType, setActiveType] = useState<LeadType | null>(null)
  const [showOtherFields, setShowOtherFields] = useState(false)
  const [step, setStep] = useState<1 | 2>(1)
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [region, setRegion] = useState('')
  const [timeline, setTimeline] = useState('')
  const [capitalMan, setCapitalMan] = useState<number>(defaultCapitalMan ?? 0)
  const [contactMethod, setContactMethod] = useState<string>('카톡·문자 안내 우선')
  const [note, setNote] = useState('')
  const [websiteHoneypot, setWebsiteHoneypot] = useState('')
  // 개인정보보호법 준수: 제3자 제공 필수 동의 & 선택 마케팅 동의 분리 (둘 다 기본 미체크)
  const [agreed, setAgreed] = useState(false)
  const [marketingOptIn, setMarketingOptIn] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [submittedTypes, setSubmittedTypes] = useState<string[]>(
    existingLeads.map((l) => l.lead_type)
  )
  const [error, setError] = useState<string | null>(null)

  const openForm = (type: LeadType) => {
    setActiveType(type)
    setStep(1)
    if (defaultCapitalMan && defaultCapitalMan > 0 && capitalMan <= 0) {
      setCapitalMan(defaultCapitalMan)
    }
    setAgreed(false)
    setMarketingOptIn(false)
    setError(null)
  }

  const closeForm = () => {
    setActiveType(null)
    setStep(1)
    setError(null)
  }

  const handleGoStep2 = () => {
    if (!region.trim()) {
      setError('먼저 창업 희망 지역을 선택하거나 입력해 주세요.')
      return
    }
    setError(null)
    setStep(2)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!activeType) return
    if (step === 1) {
      handleGoStep2()
      return
    }
    if (!name.trim() || !phone.trim()) {
      setError('안내받으실 성함과 연락처를 입력해 주세요.')
      return
    }
    if (!region.trim()) {
      setError('창업 희망 지역을 선택하거나 입력해 주세요.')
      return
    }
    if (!agreed) {
      setError('개인정보 수집 및 선택한 분야 안내 동의에 체크해 주세요.')
      return
    }

    const formattedNote = note.trim()
      ? `[${contactMethod}] ${note.trim()}`
      : `[${contactMethod}]`

    setSubmitting(true)
    setError(null)
    try {
      const res = await fetch('/api/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          session_id: sessionId || undefined,
          source_channel: sourceChannel,
          brand_name: brandName,
          lead_type: activeType,
          contact_name: name,
          contact_phone: phone,
          target_region: region,
          open_timeline: timeline,
          own_capital_man: capitalMan > 0 ? capitalMan : undefined,
          contact_method: contactMethod,
          note: formattedNote,
          website: websiteHoneypot,
          consent_agreed: true,
          marketing_opt_in: marketingOptIn,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || '신청 중 오류가 발생했습니다.')

      trackFunnelEvent('lead_apply', {
        lead_type: activeType,
        channel: sourceChannel,
        brand_name: brandName,
      })

      setSubmittedTypes((prev) => Array.from(new Set([...prev, activeType])))
      setActiveType(null)
      setStep(1)
      setNote('')
      setAgreed(false)
      setMarketingOptIn(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : '신청 실패')
    } finally {
      setSubmitting(false)
    }
  }

  const activeConfig = LEAD_CARDS.find((c) => c.type === activeType)
  const resolvedPrimarySet = new Set(
    primaryTypes && primaryTypes.length > 0
      ? primaryTypes
      : getDefaultPrimaryTypes(sourceChannel, hasFinancialGap, hasInteriorAlert)
  )
  const primaryCards = LEAD_CARDS.filter((c) => resolvedPrimarySet.has(c.type))
  const secondaryCards = LEAD_CARDS.filter((c) => !resolvedPrimarySet.has(c.type))
  const selectedCapLabel =
    CAPITAL_CHIPS.find((c) => c.man === capitalMan)?.label ??
    (capitalMan > 0 ? `약 ${capitalMan.toLocaleString()}만원` : '예산 미선택')

  const renderCard = (card: (typeof LEAD_CARDS)[number]) => {
    const Icon = card.icon
    const isRecommended =
      (card.type === 'policy_loan' && hasFinancialGap) ||
      (card.type === 'interior_quote' && hasInteriorAlert)
    const isSubmitted = submittedTypes.includes(card.type)
    const isSelected = activeType === card.type

    return (
      <div
        key={card.type}
        className={`bg-[#161820] border rounded-xl p-4 flex flex-col justify-between transition-colors ${
          isSelected
            ? 'border-[#F59E0B]'
            : isRecommended || primaryCards.length === 1
            ? 'border-[#F59E0B]/40'
            : 'border-white/10'
        }`}
      >
        <div>
          <div className="flex items-center justify-between gap-1.5 mb-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <Icon size={15} className="text-[#F59E0B] shrink-0" />
              <span className="text-xs sm:text-sm font-bold text-[#F8FAFC] truncate">
                {card.title}
              </span>
            </div>
            {(isRecommended || primaryCards.length === 1) && (
              <span className="text-[10px] font-bold bg-[#F59E0B]/20 text-[#F59E0B] px-1.5 py-0.5 rounded shrink-0">
                {sourceChannel === 'report' ? '리포트 추천' : '맥락 추천'}
              </span>
            )}
          </div>
          <p className="text-xs text-[#9CA3AF] leading-relaxed break-keep mb-4">
            {card.desc}
          </p>
        </div>

        {isSubmitted ? (
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-300 py-2">
            <CheckCircle2 size={14} />
            신청 완료
          </div>
        ) : (
          <button
            type="button"
            onClick={() => openForm(card.type)}
            className="w-full py-2.5 px-3 rounded-lg bg-[#F59E0B]/12 hover:bg-[#F59E0B]/22 border border-[#F59E0B]/30 text-[#FBBF24] text-xs font-bold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer"
          >
            {card.cta}
            <ArrowRight size={12} />
          </button>
        )}
      </div>
    )
  }

  return (
    <section
      className={
        compact
          ? 'bg-[#0E1016] border border-white/10 rounded-2xl p-4 sm:p-5 print:hidden'
          : 'bg-[#13151C] border border-white/10 rounded-2xl p-5 sm:p-6 print:hidden'
      }
    >
      <div className="mb-4">
        <p className="text-[11px] font-black tracking-wider text-[#9CA3AF] uppercase mb-1">
          OPTIONAL FOUNDER SUPPORT
        </p>
        <h2 className="text-base sm:text-lg font-extrabold text-[#F8FAFC] break-keep">
          {getContextualHeading(sourceChannel, brandName)}
        </h2>
        <p className="text-xs text-[#9CA3AF] mt-1 break-keep">
          선택 사항입니다. <strong className="text-[#CBD5E1]">조회는 연락처 없이 상시 무료이며, 59항목(기본 50 + 조건부 9) 계약 검증·AI 스캔도 로그인 후 창업 조건 입력만으로 기간 한정 무료{getPublishedPromoEndDate() ? `(${getPublishedPromoEndDate()})` : ''}</strong>입니다. (가맹본부 전달 금지)
        </p>
      </div>

      <div
        className={
          primaryCards.length === 1
            ? 'grid grid-cols-1 gap-3'
            : primaryCards.length === 2
            ? 'grid grid-cols-1 sm:grid-cols-2 gap-3'
            : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3'
        }
      >
        {primaryCards.map(renderCard)}
      </div>

      {secondaryCards.length > 0 && (
        <div className="mt-3">
          <button
            type="button"
            onClick={() => setShowOtherFields((prev) => !prev)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#9CA3AF] hover:text-white py-1.5 cursor-pointer transition-colors"
          >
            <span>다른 창업 도움 분야 보기 ({secondaryCards.length}개)</span>
            <ChevronDown
              size={14}
              className={`text-[#F59E0B] transition-transform ${showOtherFields ? 'rotate-180' : ''}`}
            />
          </button>

          {showOtherFields && (
            <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {secondaryCards.map(renderCard)}
            </div>
          )}
        </div>
      )}

      {/* 2단계 저마찰 신청 패널 (1단계: 조건만 선택 / 2단계: 연락처 + 동의) */}
      {activeType && activeConfig && (
        <form
          onSubmit={handleSubmit}
          className="mt-4 pt-4 border-t border-white/10 space-y-4"
        >
          {/* 스팸 봇 차단 허니팟 */}
          <input
            type="text"
            tabIndex={-1}
            autoComplete="off"
            value={websiteHoneypot}
            onChange={(e) => setWebsiteHoneypot(e.target.value)}
            className="hidden"
            aria-hidden="true"
          />

          <div className="flex items-center justify-between gap-2">
            <div>
              <span className="text-[10px] font-bold tracking-wider text-[#F59E0B] uppercase block">
                STEP {step} / 2 · {step === 1 ? '창업 조건 먼저 선택 (연락처 입력 없음)' : '안내받을 연락처 확인'}
              </span>
              <p className="text-xs sm:text-sm font-bold text-white mt-0.5">
                {activeConfig.formTitle}
              </p>
            </div>
            <button
              type="button"
              onClick={closeForm}
              className="text-[#9CA3AF] hover:text-white p-1.5 rounded-lg hover:bg-white/5 cursor-pointer shrink-0"
              aria-label="패널 닫기"
            >
              <X size={15} />
            </button>
          </div>

          {step === 1 ? (
            <div className="space-y-3.5">
              {/* 1. 희망 지역 */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs font-semibold text-[#CBD5E1] mr-1">
                    1. 희망 지역 <span className="text-[#F59E0B]">*</span>
                  </span>
                  {REGION_CHIPS.map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => {
                        setRegion(r)
                        setError(null)
                      }}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                        region === r
                          ? 'bg-[#F59E0B] text-[#0B0C10] border-[#F59E0B] font-bold'
                          : 'bg-[#0B0C10] text-[#CBD5E1] border-white/12 hover:border-[#F59E0B]/40'
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  placeholder="상세 시·구 직접 입력 가능 (예: 서울 마포구)"
                  value={region}
                  onChange={(e) => {
                    setRegion(e.target.value)
                    setError(null)
                  }}
                  className="w-full bg-[#0B0C10] border border-white/15 focus:border-[#F59E0B] rounded-xl px-3.5 py-2.5 text-sm text-white outline-none placeholder:text-[#6B7280]"
                />
              </div>

              {/* 2. 가용 예산 */}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-semibold text-[#CBD5E1] mr-1">2. 가용 예산:</span>
                {CAPITAL_CHIPS.map((c) => {
                  const selected = capitalMan === c.man
                  return (
                    <button
                      key={c.label}
                      type="button"
                      onClick={() => setCapitalMan(c.man)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                        selected
                          ? 'bg-[#F59E0B] text-[#0B0C10] border-[#F59E0B] font-bold'
                          : 'bg-[#0B0C10] text-[#CBD5E1] border-white/12 hover:border-[#F59E0B]/40'
                      }`}
                    >
                      {c.label}
                    </button>
                  )
                })}
              </div>

              {/* 3. 오픈 시기 */}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-semibold text-[#CBD5E1] mr-1">3. 오픈 시기:</span>
                {TIMELINE_CHIPS.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTimeline(t)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                      timeline === t
                        ? 'bg-[#F59E0B] text-[#0B0C10] border-[#F59E0B] font-bold'
                        : 'bg-[#0B0C10] text-[#CBD5E1] border-white/12 hover:border-[#F59E0B]/40'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>

              {/* 4. 선호 안내 방식 */}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-semibold text-[#CBD5E1] mr-1">4. 선호 안내 방식:</span>
                {CONTACT_METHOD_CHIPS.map((method) => (
                  <button
                    key={method}
                    type="button"
                    onClick={() => setContactMethod(method)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                      contactMethod === method
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50 font-bold'
                        : 'bg-[#0B0C10] text-[#CBD5E1] border-white/12 hover:border-white/30'
                    }`}
                  >
                    {method}
                  </button>
                ))}
              </div>

              {/* 1단계 조건 요약 안내 박스 */}
              <div className="bg-[#0B0C10] border border-[#F59E0B]/25 rounded-xl p-3.5 text-xs text-[#CBD5E1] leading-relaxed break-keep">
                <p className="font-bold text-[#F59E0B] mb-1">안내 예정 내용 요약</p>
                <p>{activeConfig.step1Benefit}</p>
              </div>

              {error && <p className="text-xs text-rose-400">{error}</p>}

              <button
                type="button"
                onClick={handleGoStep2}
                className="w-full py-3 rounded-xl bg-[#F59E0B] hover:bg-[#FBBF24] text-[#0B0C10] font-bold text-sm inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                다음: 선택한 조건으로 안내받기
                <ArrowRight size={15} />
              </button>
            </div>
          ) : (
            <div className="space-y-3.5">
              {/* 1단계 선택 요약 + 돌아가기 */}
              <div className="flex flex-wrap items-center justify-between gap-2 bg-[#0B0C10] border border-white/10 rounded-xl px-3.5 py-2.5 text-xs">
                <div className="text-[#CBD5E1] break-keep">
                  <span className="text-[#9CA3AF]">선택 조건: </span>
                  <strong className="text-white">{region}</strong> · {selectedCapLabel}
                  {timeline ? ` · ${timeline}` : ''} ·{' '}
                  <span className="text-emerald-300 font-semibold">{contactMethod}</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setStep(1)
                    setError(null)
                  }}
                  className="inline-flex items-center gap-1 text-[#F59E0B] hover:text-[#FBBF24] font-semibold cursor-pointer shrink-0"
                >
                  <ArrowLeft size={12} />
                  조건 수정
                </button>
              </div>

              <div className="flex items-start gap-2 text-xs text-emerald-300/90 bg-emerald-500/8 border border-emerald-500/20 rounded-xl px-3.5 py-2.5 break-keep">
                <ShieldCheck size={15} className="shrink-0 mt-0.5" />
                <span>
                  입력하신 연락처는 선택하신 <strong>{activeConfig.title}</strong> 안내에만 사용되며, 프랜차이즈 가맹본부나 타 업체에는 절대 전달되지 않습니다.
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  placeholder="성함 또는 닉네임 (필수)"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="bg-[#0B0C10] border border-white/15 focus:border-[#F59E0B] rounded-xl px-3.5 py-2.5 text-sm text-white outline-none placeholder:text-[#6B7280]"
                />
                <input
                  type="tel"
                  placeholder="연락처 010-0000-0000 (필수)"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="bg-[#0B0C10] border border-white/15 focus:border-[#F59E0B] rounded-xl px-3.5 py-2.5 text-sm text-white outline-none placeholder:text-[#6B7280]"
                />
              </div>

              <input
                type="text"
                placeholder="추가 메모나 편한 연락 시간대 (선택)"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="w-full bg-[#0B0C10] border border-white/15 focus:border-[#F59E0B] rounded-xl px-3.5 py-2.5 text-sm text-white outline-none placeholder:text-[#6B7280]"
              />

              <div className="bg-[#0B0C10] border border-white/10 rounded-xl p-3.5 space-y-2.5">
                <label className="flex items-start gap-2 text-xs text-[#CBD5E1] cursor-pointer select-none leading-relaxed break-keep">
                  <input
                    type="checkbox"
                    checked={agreed}
                    onChange={(e) => setAgreed(e.target.checked)}
                    className="mt-0.5 accent-[#F59E0B]"
                  />
                  <span>
                    <strong className="text-[#F59E0B]">[필수]</strong> {activeConfig.title} 무료 안내를 위한 개인정보 수집 및 아래 제3자 제공에 동의합니다.
                  </span>
                </label>
                <div className="text-[11px] text-[#9CA3AF] leading-relaxed pl-5 space-y-0.5 break-keep bg-white/[0.02] rounded-lg p-2.5 border border-white/6">
                  <p>• <strong className="text-[#CBD5E1]">제공받는 자:</strong> {activeConfig.recipient}</p>
                  <p>• <strong className="text-[#CBD5E1]">제공 목적:</strong> {activeConfig.purpose}</p>
                  <p>• <strong className="text-[#CBD5E1]">제공 항목:</strong> 성함, 연락처, 희망 지역({region})·시기, 가용 예산, 선호 방식({contactMethod}), 검토 대상({brandName})</p>
                  <p>
                    • <strong className="text-[#CBD5E1]">보유·이용 기간:</strong> 상담 완료 후 1년 (철회 요청 시 즉시 파기 · 가맹본부 전달 금지) ·{' '}
                    <Link href="/privacy" className="underline hover:text-white">
                      개인정보처리방침
                    </Link>
                  </p>
                </div>

                <label className="flex items-start gap-2 pt-2 border-t border-white/8 text-xs text-[#CBD5E1] cursor-pointer select-none leading-relaxed break-keep">
                  <input
                    type="checkbox"
                    checked={marketingOptIn}
                    onChange={(e) => setMarketingOptIn(e.target.checked)}
                    className="mt-0.5 accent-[#F59E0B]"
                  />
                  <span>
                    <strong className="text-[#9CA3AF]">[선택]</strong> 내 창업 조건에 맞는 정부 지원금 공고 · 비용 절감 안내 수신에 동의합니다. (미동의해도 신청 및 무료 기능 이용에 제한이 없습니다)
                  </span>
                </label>
              </div>

              {error && <p className="text-xs text-rose-400">{error}</p>}

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 rounded-xl bg-[#F59E0B] hover:bg-[#FBBF24] text-[#0B0C10] font-bold text-sm transition-colors disabled:opacity-50 cursor-pointer"
              >
                {submitting ? '안전하게 접수 중...' : `${activeConfig.title} 무료 안내 신청하기`}
              </button>
            </div>
          )}
        </form>
      )}
    </section>
  )
}
