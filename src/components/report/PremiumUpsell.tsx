'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { FileSearch, CheckCircle2, AlertTriangle, ArrowRight } from 'lucide-react'
import FounderConditionForm, {
  type FounderConditionInitial,
} from '@/components/profile/FounderConditionForm'
import { getPublishedPromoEndDate } from '@/lib/operator-info'

interface Props {
  sessionId: string
  brandName?: string
  criticalCount?: number
  warningCount?: number
  profileComplete?: boolean
  profileRequired?: boolean
  aiQuotaReached?: boolean
  initialPrefs?: FounderConditionInitial | null
}

export default function PremiumUpsell({
  sessionId,
  brandName = '이 브랜드',
  criticalCount = 0,
  warningCount = 0,
  profileComplete = true,
  profileRequired = false,
  aiQuotaReached = false,
  initialPrefs = null,
}: Props) {
  const router = useRouter()
  const [unlocked, setUnlocked] = useState(profileComplete)
  const [showConditionForm, setShowConditionForm] = useState(profileRequired && !profileComplete)
  const totalAlerts = criticalCount + warningCount
  const promoEndDate = getPublishedPromoEndDate()

  return (
    <section className="bg-[#13151C] rounded-2xl p-5 sm:p-6 border border-[#F59E0B]/30 print:hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <FileSearch size={18} className="text-[#F59E0B]" />
          <h2 className="font-bold text-[#F8FAFC] text-base">
            정보공개서 · 가맹계약서 AI 원문 대조
          </h2>
        </div>
        <span className="text-[11px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 px-2.5 py-0.5 rounded-full">
          기간 한정 전 기능 무료 · AI 서류 스캔 무료{promoEndDate ? ` (${promoEndDate})` : ''}
        </span>
      </div>

      {aiQuotaReached && (
        <div className="bg-amber-500/12 border border-amber-500/30 rounded-xl p-3.5 mb-4 text-xs sm:text-sm text-amber-200 break-keep">
          시스템 악용 방지를 위한 계정당 최대 30개 무료 AI 스캔 상한에 도달했습니다.
        </div>
      )}

      {profileRequired && !unlocked && (
        <div className="bg-[#F59E0B]/12 border border-[#F59E0B]/35 rounded-xl p-3.5 mb-4 text-xs sm:text-sm text-[#FBBF24] break-keep">
          무료 AI 서류 스캔을 열기 전, 아래에서 10초 창업 조건(지역·업종·자본·시기)을 먼저 저장해 주세요.
        </div>
      )}

      {totalAlerts > 0 ? (
        <div className="bg-[#0B0C10] border border-white/10 rounded-xl p-3.5 mb-4 flex items-start gap-2.5">
          <AlertTriangle size={16} className="text-[#F59E0B] shrink-0 mt-0.5" />
          <p className="text-xs sm:text-sm text-[#D1D5DB] leading-relaxed break-keep">
            <strong className="text-[#F8FAFC]">{brandName}</strong> 점검 결과 총{' '}
            <strong className="text-[#F59E0B]">{totalAlerts}건의 확인·주의 항목</strong>이 있습니다. 본사로부터 받은 정보공개서나 계약서(PDF 또는 사진)가 있다면 업로드하여 구두 설명과 실제 문구가 같은지 바로 대조해 보세요.
          </p>
        </div>
      ) : (
        <p className="text-xs sm:text-sm text-[#9CA3AF] leading-relaxed break-keep mb-4">
          본사로부터 받은 정보공개서·가맹계약서·견적서(PDF 또는 스마트폰 촬영 사진)를 올리면 20개 핵심 비용·위약금 조항을 자동 추출해 구두 설명과 대조합니다.
        </p>
      )}

      <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-5 text-xs text-[#CBD5E1]">
        <li className="flex items-center gap-2">
          <CheckCircle2 size={14} className="text-[#F59E0B] shrink-0" />
          <span>PDF 및 스마트폰 촬영본(JPG/PNG) 지원</span>
        </li>
        <li className="flex items-center gap-2">
          <CheckCircle2 size={14} className="text-[#F59E0B] shrink-0" />
          <span>중도해지 위약금·필수품목·리뉴얼 원문 발췌</span>
        </li>
        <li className="flex items-center gap-2">
          <CheckCircle2 size={14} className="text-[#F59E0B] shrink-0" />
          <span>본사 담당자 전송용 카톡 확인 메시지 생성</span>
        </li>
        <li className="flex items-center gap-2">
          <CheckCircle2 size={14} className="text-[#F59E0B] shrink-0" />
          <span>수정 계약서 최대 5회 재분석 무료 지원</span>
        </li>
      </ul>

      {!unlocked ? (
        showConditionForm ? (
          <div className="bg-[#0B0C10] border border-[#F59E0B]/35 rounded-xl p-4 sm:p-5">
            <p className="text-sm font-bold text-white mb-3 break-keep">
              10초 창업 조건 입력 후 무료 AI 스캔 바로 열기
            </p>
            <FounderConditionForm
              initialValues={initialPrefs}
              submitLabel="조건 저장하고 AI 서류 스캔 열기"
              onSaved={() => {
                setUnlocked(true)
                setShowConditionForm(false)
                router.refresh()
              }}
              onDismiss={() => setShowConditionForm(false)}
              dismissLabel="접기"
            />
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setShowConditionForm(true)}
            className="w-full bg-[#F59E0B] hover:bg-[#FBBF24] text-[#0B0C10] font-bold py-3.5 rounded-xl flex items-center justify-center gap-2 transition-all active:scale-[0.98] cursor-pointer text-sm"
          >
            10초 창업 조건 입력하고 무료로 서류 스캔 열기
            <ArrowRight size={16} />
          </button>
        )
      ) : (
        <form method="POST" action="/api/checkout">
          <input type="hidden" name="sessionId" value={sessionId} />
          <button
            type="submit"
            className="w-full bg-[#F59E0B] hover:bg-[#FBBF24] text-[#0B0C10] font-bold py-3.5 rounded-xl flex items-center justify-center gap-2 transition-all active:scale-[0.98] cursor-pointer text-sm"
          >
            무료로 서류 업로드 · AI 조항 대조하기
            <ArrowRight size={16} />
          </button>
        </form>
      )}
    </section>
  )
}
