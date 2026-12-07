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
  X,
} from 'lucide-react'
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
}

const LEAD_CARDS: Array<{
  type: LeadType
  title: string
  formTitle: string
  desc: string
  cta: string
  icon: typeof Scale
}> = [
  {
    type: 'policy_loan',
    title: '정책자금 · 창업자금',
    formTitle: '소상공인 정책자금 · 창업대출 한도 진단 신청',
    desc: '고금리 일반 대출 전, 내 예산과 업종 기준으로 가능한 정책자금 한도를 먼저 확인합니다.',
    cta: '한도 무료 확인',
    icon: Landmark,
  },
  {
    type: 'interior_quote',
    title: '인테리어 비교견적',
    formTitle: '상업 인테리어 · 별도공사 투명 비교견적 신청',
    desc: '철거·전기증설·냉난방·간판 포함 실제 시세를 본사 견적과 투명하게 비교해 드립니다.',
    cta: '비교견적 요청',
    icon: Hammer,
  },
  {
    type: 'store_setup',
    title: 'POS · 통신 · 세무 패키지',
    formTitle: 'POS·키오스크·CCTV·개업 세무 오픈 패키지 상담',
    desc: '매장 오픈 필수 설비(POS·키오스크·인터넷·보안·세무기장) 초기 비용 절감 제휴 조건을 안내받습니다.',
    cta: '오픈 혜택 확인',
    icon: MonitorSmartphone,
  },
  {
    type: 'legal_review',
    title: '가맹거래사 계약 검토',
    formTitle: '가맹거래사 1:1 계약서 · 특약 검토 신청',
    desc: '위약금·영업지역·필수품목 불리 조항 점검 및 본사 요청용 특약 문구를 상담합니다.',
    cta: '계약 검토 요청',
    icon: Scale,
  },
]

const REGION_CHIPS = ['서울', '경기·인천', '부산·영남', '충청·대전', '전라·기타'] as const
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
}: Props) {
  const [activeType, setActiveType] = useState<LeadType | null>(null)
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [region, setRegion] = useState('')
  const [timeline, setTimeline] = useState('')
  const [capitalMan, setCapitalMan] = useState<number>(defaultCapitalMan ?? 0)
  const [note, setNote] = useState('')
  const [websiteHoneypot, setWebsiteHoneypot] = useState('')
  // 개인정보보호법 준수: 사전 체크 금지 (반드시 이용자 직접 체크)
  const [agreed, setAgreed] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [submittedTypes, setSubmittedTypes] = useState<string[]>(
    existingLeads.map((l) => l.lead_type)
  )
  const [error, setError] = useState<string | null>(null)

  const openForm = (type: LeadType) => {
    setActiveType(type)
    if (defaultCapitalMan && defaultCapitalMan > 0 && capitalMan <= 0) {
      setCapitalMan(defaultCapitalMan)
    }
    setAgreed(false)
    setError(null)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!activeType) return
    if (!name.trim() || !phone.trim()) {
      setError('성함과 연락처를 모두 입력해 주세요.')
      return
    }
    if (!region.trim()) {
      setError('창업 희망 지역을 선택하거나 입력해 주세요.')
      return
    }
    if (!agreed) {
      setError('개인정보 수집 및 상담 연결 동의에 체크해 주세요.')
      return
    }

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
          note,
          website: websiteHoneypot,
          consent_agreed: true,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || '신청 중 오류가 발생했습니다.')

      setSubmittedTypes((prev) => Array.from(new Set([...prev, activeType])))
      setActiveType(null)
      setNote('')
      setAgreed(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : '신청 실패')
    } finally {
      setSubmitting(false)
    }
  }

  const activeConfig = LEAD_CARDS.find((c) => c.type === activeType)

  return (
    <section
      className={
        compact
          ? 'bg-[#0E1016] border border-white/10 rounded-2xl p-4 sm:p-5 print:hidden'
          : 'bg-[#13151C] border border-white/10 rounded-2xl p-5 sm:p-6 print:hidden'
      }
    >
      <div className="mb-4">
        <p className="text-[11px] font-black tracking-wider text-[#F59E0B] uppercase mb-1">
          FREE COST SAVING &amp; EXPERT MATCH
        </p>
        <h2 className="text-base sm:text-lg font-extrabold text-[#F8FAFC] break-keep">
          {brandName
            ? `${brandName} 창업 비용을 아끼고 리스크를 줄이는 무료 맞춤 연결`
            : '창업 비용을 아끼고 리스크를 줄이는 무료 맞춤 연결'}
        </h2>
        <p className="text-xs text-[#9CA3AF] mt-1 break-keep">
          본인이 직접 신청하고 동의한 분야의 전문 파트너에게만 연결되며, <strong className="text-[#CBD5E1]">프랜차이즈 본사에는 연락처가 절대 전달되지 않습니다.</strong>
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {LEAD_CARDS.map((card) => {
          const Icon = card.icon
          const isRecommended =
            (card.type === 'policy_loan' && hasFinancialGap) ||
            (card.type === 'interior_quote' && hasInteriorAlert)
          const isSubmitted = submittedTypes.includes(card.type)

          return (
            <div
              key={card.type}
              className={`bg-[#161820] border rounded-xl p-4 flex flex-col justify-between ${
                isRecommended || card.type === 'legal_review'
                  ? 'border-[#F59E0B]/35'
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
                  {isRecommended && (
                    <span className="text-[10px] font-bold bg-[#F59E0B]/20 text-[#F59E0B] px-1.5 py-0.5 rounded shrink-0">
                      추천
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
        })}
      </div>

      {/* 인라인 신청 폼 */}
      {activeType && activeConfig && (
        <form
          onSubmit={handleSubmit}
          className="mt-4 pt-4 border-t border-white/10 space-y-3.5"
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

          <div className="flex items-center justify-between">
            <p className="text-xs sm:text-sm font-bold text-[#F59E0B]">
              {activeConfig.formTitle}
            </p>
            <button
              type="button"
              onClick={() => setActiveType(null)}
              className="text-[#9CA3AF] hover:text-white p-1 cursor-pointer"
              aria-label="폼 닫기"
            >
              <X size={15} />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input
              type="text"
              placeholder="성함 (필수)"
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

          {/* 희망 지역 원탭 칩 + 직접 입력 */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-semibold text-[#9CA3AF] mr-1">희망 지역:</span>
              {REGION_CHIPS.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRegion(r)}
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
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                placeholder="창업 희망 지역 시·구 입력 (필수, 예: 서울 마포구)"
                value={region}
                onChange={(e) => setRegion(e.target.value)}
                className="bg-[#0B0C10] border border-white/15 focus:border-[#F59E0B] rounded-xl px-3.5 py-2.5 text-sm text-white outline-none placeholder:text-[#6B7280]"
              />
              <select
                value={timeline}
                onChange={(e) => setTimeline(e.target.value)}
                className="bg-[#0B0C10] border border-white/15 focus:border-[#F59E0B] rounded-xl px-3.5 py-2.5 text-sm text-white outline-none"
              >
                <option value="">예상 오픈 · 계약 시기 (선택)</option>
                <option value="1~2개월 내">1~2개월 내 계약 임박</option>
                <option value="3~6개월 내">3~6개월 내 준비 중</option>
                <option value="6개월 이후">6개월 이후 · 사전 검토</option>
                <option value="양도양수·전환">기존 매장 양도양수 · 전환</option>
              </select>
            </div>
          </div>

          {/* 가용 예산 원탭 선택 (사전 상담 매칭 정확도 향상) */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-semibold text-[#9CA3AF] mr-1">가용 예산:</span>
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

          <input
            type="text"
            placeholder="궁금한 점이나 통화 편한 시간대 (선택)"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="w-full bg-[#0B0C10] border border-white/15 focus:border-[#F59E0B] rounded-xl px-3.5 py-2.5 text-sm text-white outline-none placeholder:text-[#6B7280]"
          />

          <div className="bg-[#0B0C10] border border-white/10 rounded-xl p-3 space-y-1.5">
            <label className="flex items-start gap-2 text-xs text-[#CBD5E1] cursor-pointer select-none leading-relaxed break-keep">
              <input
                type="checkbox"
                checked={agreed}
                onChange={(e) => setAgreed(e.target.checked)}
                className="mt-0.5 accent-[#F59E0B]"
              />
              <span>
                <strong className="text-[#F59E0B]">[필수]</strong> 신청하신 무료 사전 상담·견적 안내를 위한 개인정보 수집·이용 및 담당 전문 파트너(제3자) 제공에 동의합니다.
              </span>
            </label>
            <p className="text-[11px] text-[#717784] leading-relaxed pl-5 break-keep">
              • 제공받는 자: {activeConfig.title} 제휴 파트너 / 제공 항목: 성함, 연락처, 희망 지역·시기, 가용 예산, 검토 브랜드({brandName}) / 보유기간: 상담 완료 후 1년(철회 시 즉시 파기). 프랜차이즈 본사에는 제공되지 않습니다.{' '}
              <Link href="/privacy" className="underline hover:text-[#CBD5E1]">
                개인정보처리방침
              </Link>
            </p>
          </div>

          {error && <p className="text-xs text-rose-400">{error}</p>}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 rounded-xl bg-[#F59E0B] hover:bg-[#FBBF24] text-[#0B0C10] font-bold text-sm transition-colors disabled:opacity-50 cursor-pointer"
          >
            {submitting ? '안전하게 접수 중...' : '무료 사전 상담 · 견적 신청하기'}
          </button>
        </form>
      )}
    </section>
  )
}
