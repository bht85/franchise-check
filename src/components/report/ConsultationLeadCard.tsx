'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Scale, Landmark, Hammer, CheckCircle2, ArrowRight, X } from 'lucide-react'
import type { ConsultationLead } from '@/types'

type LeadType = 'legal_review' | 'policy_loan' | 'interior_quote'

interface Props {
  sessionId: string
  brandName: string
  hasFinancialGap?: boolean
  hasInteriorAlert?: boolean
  existingLeads?: ConsultationLead[]
}

const LEAD_TYPE_LABELS: Record<LeadType, string> = {
  legal_review: '가맹거래사 1:1 계약 검토 신청',
  policy_loan: '소상공인 정책자금 · 창업자금 진단 신청',
  interior_quote: '상업 인테리어 · 별도공사 투명 비교견적 신청',
}

export default function ConsultationLeadCard({
  sessionId,
  brandName,
  hasFinancialGap = false,
  hasInteriorAlert = false,
  existingLeads = [],
}: Props) {
  const [activeType, setActiveType] = useState<LeadType | null>(null)
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [region, setRegion] = useState('')
  const [timeline, setTimeline] = useState('')
  const [note, setNote] = useState('')
  // 개인정보보호법 준수: 사전 체크 금지 (반드시 이용자 직접 체크)
  const [agreed, setAgreed] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [submittedTypes, setSubmittedTypes] = useState<string[]>(
    existingLeads.map((l) => l.lead_type)
  )
  const [error, setError] = useState<string | null>(null)

  const openForm = (type: LeadType) => {
    setActiveType(type)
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
    if (!agreed) {
      setError('상담 연결을 위한 개인정보 수집 및 전달 동의에 체크해 주세요.')
      return
    }

    setSubmitting(true)
    setError(null)
    try {
      const res = await fetch('/api/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          session_id: sessionId,
          lead_type: activeType,
          contact_name: name,
          contact_phone: phone,
          target_region: region,
          open_timeline: timeline,
          note,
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

  return (
    <section className="bg-[#13151C] border border-white/10 rounded-2xl p-5 sm:p-6 print:hidden">
      <div className="mb-4">
        <p className="text-[11px] font-black tracking-wider text-[#F59E0B] uppercase mb-1">
          FREE EXPERT &amp; COST SAVING MATCH
        </p>
        <h2 className="text-base sm:text-lg font-extrabold text-[#F8FAFC] break-keep">
          창업 비용을 아끼거나 계약 리스크를 줄이는 무료 맞춤 연결
        </h2>
        <p className="text-xs text-[#9CA3AF] mt-1 break-keep">
          본인이 직접 신청한 항목만 담당 전문가에게 연결되며, <strong className="text-[#CBD5E1]">{brandName}</strong> 가맹본부에는 연락처가 절대 전달되지 않습니다.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {/* 1. 가맹거래사 계약 검토 */}
        <div className="bg-[#161820] border border-white/10 rounded-xl p-4 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <Scale size={16} className="text-[#F59E0B] shrink-0" />
              <span className="text-sm font-bold text-[#F8FAFC] break-keep">가맹거래사 계약 검토</span>
            </div>
            <p className="text-xs text-[#9CA3AF] leading-relaxed break-keep mb-4">
              위약금·영업지역·필수품목 불리 조항 점검 및 본사 요청용 특약 문구를 상담합니다.
            </p>
          </div>
          {submittedTypes.includes('legal_review') ? (
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-300 py-2">
              <CheckCircle2 size={15} />
              검토 상담 신청 완료
            </div>
          ) : (
            <button
              type="button"
              onClick={() => openForm('legal_review')}
              className="w-full py-2.5 px-3 rounded-lg bg-[#F59E0B]/15 hover:bg-[#F59E0B]/25 border border-[#F59E0B]/35 text-[#F59E0B] text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              계약서 검토 요청
              <ArrowRight size={13} />
            </button>
          )}
        </div>

        {/* 2. 정책자금 / 창업대출 상담 */}
        <div
          className={`bg-[#161820] border rounded-xl p-4 flex flex-col justify-between ${
            hasFinancialGap ? 'border-[#F59E0B]/40' : 'border-white/10'
          }`}
        >
          <div>
            <div className="flex items-center justify-between gap-1.5 mb-2">
              <div className="flex items-center gap-2">
                <Landmark size={16} className="text-[#F59E0B] shrink-0" />
                <span className="text-sm font-bold text-[#F8FAFC] break-keep">정책자금 · 창업자금</span>
              </div>
              {hasFinancialGap && (
                <span className="text-[10px] font-bold bg-[#F59E0B]/20 text-[#F59E0B] px-1.5 py-0.5 rounded shrink-0">
                  추천
                </span>
              )}
            </div>
            <p className="text-xs text-[#9CA3AF] leading-relaxed break-keep mb-4">
              고금리 일반 대출 전, 내 자기자본·업종 기준으로 가능한 소상공인 정책자금 한도를 확인합니다.
            </p>
          </div>
          {submittedTypes.includes('policy_loan') ? (
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-300 py-2">
              <CheckCircle2 size={15} />
              자금 진단 신청 완료
            </div>
          ) : (
            <button
              type="button"
              onClick={() => openForm('policy_loan')}
              className="w-full py-2.5 px-3 rounded-lg bg-white/8 hover:bg-white/12 border border-white/15 text-[#F8FAFC] text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              정책자금 한도 확인
              <ArrowRight size={13} />
            </button>
          )}
        </div>

        {/* 3. 상업 인테리어 · 별도공사 투명 비교견적 */}
        <div
          className={`bg-[#161820] border rounded-xl p-4 flex flex-col justify-between ${
            hasInteriorAlert ? 'border-[#F59E0B]/40' : 'border-white/10'
          }`}
        >
          <div>
            <div className="flex items-center justify-between gap-1.5 mb-2">
              <div className="flex items-center gap-2">
                <Hammer size={16} className="text-[#F59E0B] shrink-0" />
                <span className="text-sm font-bold text-[#F8FAFC] break-keep">인테리어 비교견적</span>
              </div>
              {hasInteriorAlert && (
                <span className="text-[10px] font-bold bg-[#F59E0B]/20 text-[#F59E0B] px-1.5 py-0.5 rounded shrink-0">
                  추천
                </span>
              )}
            </div>
            <p className="text-xs text-[#9CA3AF] leading-relaxed break-keep mb-4">
              자체 시공 허용 시 본사 견적 대비 철거·냉난방·전기증설 포함 적정 시세를 비교해 드립니다.
            </p>
          </div>
          {submittedTypes.includes('interior_quote') ? (
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-300 py-2">
              <CheckCircle2 size={15} />
              비교견적 신청 완료
            </div>
          ) : (
            <button
              type="button"
              onClick={() => openForm('interior_quote')}
              className="w-full py-2.5 px-3 rounded-lg bg-white/8 hover:bg-white/12 border border-white/15 text-[#F8FAFC] text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              투명 비교견적 요청
              <ArrowRight size={13} />
            </button>
          )}
        </div>
      </div>

      {/* 인라인 신청 폼 */}
      {activeType && (
        <form
          onSubmit={handleSubmit}
          className="mt-4 pt-4 border-t border-white/10 space-y-3"
        >
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold text-[#F59E0B]">{LEAD_TYPE_LABELS[activeType]}</p>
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input
              type="text"
              placeholder="창업 희망 지역 (예: 서울 마포구)"
              value={region}
              onChange={(e) => setRegion(e.target.value)}
              className="bg-[#0B0C10] border border-white/15 focus:border-[#F59E0B] rounded-xl px-3.5 py-2.5 text-sm text-white outline-none placeholder:text-[#6B7280]"
            />
            <select
              value={timeline}
              onChange={(e) => setTimeline(e.target.value)}
              className="bg-[#0B0C10] border border-white/15 focus:border-[#F59E0B] rounded-xl px-3.5 py-2.5 text-sm text-white outline-none"
            >
              <option value="">예상 오픈 시기 (선택)</option>
              <option value="1~2개월 내">1~2개월 내 계약 임박</option>
              <option value="3~6개월 내">3~6개월 내 준비 중</option>
              <option value="6개월 이후">6개월 이후 · 사전 검토</option>
              <option value="양도양수·전환">기존 매장 양도양수 · 전환</option>
            </select>
          </div>

          <input
            type="text"
            placeholder="궁금한 점이나 통화 편한 시간대 (선택)"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="w-full bg-[#0B0C10] border border-white/15 focus:border-[#F59E0B] rounded-xl px-3.5 py-2.5 text-sm text-white outline-none placeholder:text-[#6B7280]"
          />

          <div className="bg-[#0B0C10] border border-white/10 rounded-xl p-3 space-y-2">
            <label className="flex items-start gap-2 text-xs text-[#CBD5E1] cursor-pointer select-none leading-relaxed break-keep">
              <input
                type="checkbox"
                checked={agreed}
                onChange={(e) => setAgreed(e.target.checked)}
                className="mt-0.5 accent-[#F59E0B]"
              />
              <span>
                <strong className="text-[#F59E0B]">[필수]</strong> 신청하신 무료 사전 상담 연결을 위한 개인정보 수집·이용 및 담당 전문 파트너 전달에 동의합니다.
              </span>
            </label>
            <p className="text-[11px] text-[#717784] leading-relaxed pl-5 break-keep">
              • 항목: 성함, 연락처, 희망 지역·시기, 리포트 요약(브랜드명·준비도 점수·예산 구간) / 보유기간: 상담 완료 후 1년(철회 요청 시 즉시 파기). 프랜차이즈 본사에는 제공되지 않습니다.{' '}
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
            {submitting ? '접수 중...' : '무료 사전 상담 신청하기'}
          </button>
        </form>
      )}
    </section>
  )
}
