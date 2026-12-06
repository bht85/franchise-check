'use client'

import { useState } from 'react'
import { Scale, Landmark, CheckCircle2, ArrowRight, X } from 'lucide-react'
import type { ConsultationLead } from '@/types'

interface Props {
  sessionId: string
  brandName: string
  hasFinancialGap?: boolean
  existingLeads?: ConsultationLead[]
}

export default function ConsultationLeadCard({
  sessionId,
  brandName,
  hasFinancialGap = false,
  existingLeads = [],
}: Props) {
  const [activeType, setActiveType] = useState<'legal_review' | 'policy_loan' | null>(null)
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [note, setNote] = useState('')
  const [agreed, setAgreed] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [submittedTypes, setSubmittedTypes] = useState<string[]>(
    existingLeads.map((l) => l.lead_type)
  )
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!activeType) return
    if (!name.trim() || !phone.trim()) {
      setError('성함과 연락처를 모두 입력해 주세요.')
      return
    }
    if (!agreed) {
      setError('상담 연결을 위한 개인정보 수집에 동의해 주세요.')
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
          note,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || '신청 중 오류가 발생했습니다.')

      setSubmittedTypes((prev) => Array.from(new Set([...prev, activeType])))
      setActiveType(null)
      setNote('')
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
          EXPERT &amp; FINANCE SUPPORT
        </p>
        <h2 className="text-base sm:text-lg font-extrabold text-[#F8FAFC] break-keep">
          혼자 결정하기 부담스럽다면 전문가에게 바로 연결하세요
        </h2>
        <p className="text-xs text-[#9CA3AF] mt-1 break-keep">
          현재 생성된 <strong className="text-[#CBD5E1]">{brandName}</strong> 검증 리포트 요약을 바탕으로 빠르게 진단해 드립니다.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {/* 가맹거래사 계약 검토 */}
        <div className="bg-[#161820] border border-white/10 rounded-xl p-4 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <Scale size={16} className="text-[#F59E0B]" />
              <span className="text-sm font-bold text-[#F8FAFC]">가맹거래사 1:1 계약 검토</span>
            </div>
            <p className="text-xs text-[#9CA3AF] leading-relaxed break-keep mb-4">
              위약금·영업지역·필수품목 독소조항 점검 및 본사 요청용 특약 문구 작성을 도와드립니다.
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
              onClick={() => {
                setActiveType('legal_review')
                setError(null)
              }}
              className="w-full py-2.5 px-3 rounded-lg bg-[#F59E0B]/15 hover:bg-[#F59E0B]/25 border border-[#F59E0B]/35 text-[#F59E0B] text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              계약서 전문가 검토 요청
              <ArrowRight size={13} />
            </button>
          )}
        </div>

        {/* 정책자금 / 창업대출 상담 */}
        <div
          className={`bg-[#161820] border rounded-xl p-4 flex flex-col justify-between ${
            hasFinancialGap ? 'border-[#F59E0B]/40' : 'border-white/10'
          }`}
        >
          <div>
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="flex items-center gap-2">
                <Landmark size={16} className="text-[#F59E0B]" />
                <span className="text-sm font-bold text-[#F8FAFC]">정책자금 · 창업자금 진단</span>
              </div>
              {hasFinancialGap && (
                <span className="text-[10px] font-bold bg-[#F59E0B]/20 text-[#F59E0B] px-1.5 py-0.5 rounded">
                  추천
                </span>
              )}
            </div>
            <p className="text-xs text-[#9CA3AF] leading-relaxed break-keep mb-4">
              고금리 일반 대출 전, 내 자기자본과 업종 기준으로 신청 가능한 소상공인 정책자금을 먼저 확인하세요.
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
              onClick={() => {
                setActiveType('policy_loan')
                setError(null)
              }}
              className="w-full py-2.5 px-3 rounded-lg bg-white/8 hover:bg-white/12 border border-white/15 text-[#F8FAFC] text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              정책자금 가능 여부 확인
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
            <p className="text-xs font-bold text-[#F59E0B]">
              {activeType === 'legal_review'
                ? '가맹거래사 1:1 계약 검토 신청'
                : '소상공인 정책자금 · 창업자금 진단 신청'}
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
              placeholder="성함"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="bg-[#0B0C10] border border-white/15 focus:border-[#F59E0B] rounded-xl px-3.5 py-2.5 text-sm text-white outline-none placeholder:text-[#6B7280]"
            />
            <input
              type="tel"
              placeholder="연락처 (010-0000-0000)"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="bg-[#0B0C10] border border-white/15 focus:border-[#F59E0B] rounded-xl px-3.5 py-2.5 text-sm text-white outline-none placeholder:text-[#6B7280]"
            />
          </div>

          <input
            type="text"
            placeholder="궁금한 점이나 통화 편한 시간대 (선택)"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="w-full bg-[#0B0C10] border border-white/15 focus:border-[#F59E0B] rounded-xl px-3.5 py-2.5 text-sm text-white outline-none placeholder:text-[#6B7280]"
          />

          <label className="flex items-center gap-2 text-xs text-[#9CA3AF] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={agreed}
              onChange={(e) => setAgreed(e.target.checked)}
              className="accent-[#F59E0B]"
            />
            상담 안내 연락을 위한 이름·연락처 및 검증 리포트 요약 전달에 동의합니다.
          </label>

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
