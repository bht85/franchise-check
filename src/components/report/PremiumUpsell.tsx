'use client'

import { useState, useEffect } from 'react'
import { Lock, CheckCircle2, X, FileSearch, Scale } from 'lucide-react'

interface Props {
  sessionId: string
}

function LockedSection({
  icon,
  title,
  teaser,
}: {
  icon: React.ReactNode
  title: string
  teaser: string
}) {
  return (
    <section className="bg-[#13151C] rounded-2xl p-5 sm:p-6 relative overflow-hidden cursor-pointer hover:border-[#F59E0B]/50 transition-all group border border-white/10 print:bg-white print:border-slate-200">
      <div className="flex items-center gap-2 mb-4">
        {icon}
        <h2 className="font-bold text-[#F8FAFC] print:text-slate-900 text-base">{title}</h2>
      </div>

      <div className="relative min-h-[170px] sm:min-h-[150px]">
        <div className="blur-xs opacity-40 select-none pointer-events-none transition-opacity group-hover:opacity-30">
          <div className="space-y-3.5">
            <div className="h-3.5 bg-white/15 rounded w-3/4" />
            <div className="h-3.5 bg-white/10 rounded w-1/2" />
            <div className="h-14 bg-white/[0.06] rounded-xl mt-3" />
            <div className="h-3.5 bg-white/10 rounded w-5/6" />
          </div>
        </div>

        <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-4">
          <div className="bg-[#161820] rounded-full p-3.5 mb-3 border border-[#F59E0B]/30 group-hover:scale-105 transition-transform">
            <Lock className="text-[#F59E0B]" size={20} />
          </div>
          <p className="text-sm font-bold text-[#F8FAFC] print:text-slate-900 mb-1 break-keep">{teaser}</p>
          <p className="text-xs text-[#F59E0B] font-semibold mt-0.5 group-hover:underline">
            클릭해서 AI 서류 분석 잠금 해제하기
          </p>
        </div>
      </div>
    </section>
  )
}

export default function PremiumUpsell({ sessionId }: Props) {
  const [showModal, setShowModal] = useState(false)

  useEffect(() => {
    const hasSeen = localStorage.getItem(`seen_paywall_${sessionId}`)
    if (!hasSeen) {
      const timer = setTimeout(() => {
        setShowModal(true)
        localStorage.setItem(`seen_paywall_${sessionId}`, 'true')
      }, 1500)
      return () => clearTimeout(timer)
    }
  }, [sessionId])

  return (
    <>
      <div onClick={() => setShowModal(true)} className="space-y-4">
        <LockedSection
          icon={<FileSearch size={18} className="text-[#F59E0B]" />}
          title="정보공개서 숨은 리스크"
          teaser="가맹비, 인테리어 비용 등 숨은 비용 차이를 확인하세요"
        />
        <LockedSection
          icon={<Scale size={18} className="text-[#F59E0B]" />}
          title="가맹계약서 주의 조항"
          teaser="과도한 위약금, 갱신 거절 사유 등 부담 조건을 점검합니다"
        />
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs">
          <div className="bg-[#13151C] border border-[#F59E0B]/25 rounded-2xl w-full max-w-sm p-6 sm:p-7 shadow-2xl relative overflow-y-auto max-h-[90dvh]">
            <button
              onClick={() => setShowModal(false)}
              className="absolute top-4 right-4 text-[#9CA3AF] hover:text-[#F8FAFC] w-9 h-9 flex items-center justify-center rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
              aria-label="닫기"
            >
              <X size={18} />
            </button>

            <div className="pt-1">
              <div className="flex items-center gap-2 mb-3">
                <span className="bg-[#F59E0B]/15 text-[#F59E0B] border border-[#F59E0B]/30 text-[11px] font-bold px-2.5 py-0.5 rounded-full">
                  PREMIUM
                </span>
                <span className="text-[#9CA3AF] text-xs">AI 서류 정밀 분석</span>
              </div>

              <h3 className="text-[#F8FAFC] font-bold text-xl leading-snug mb-3 break-keep">
                설문만으로 놓치기 쉬운
                <br />
                계약서 속 <span className="text-[#F59E0B]">주의 조항</span>까지 확인해 볼까요?
              </h3>

              <ul className="space-y-2.5 mb-7 mt-5">
                <li className="flex items-start gap-2.5 text-sm text-[#D1D5DB]">
                  <CheckCircle2 size={17} className="text-[#F59E0B] shrink-0 mt-0.5" />
                  <span>
                    가맹비 · 인테리어비 등 <strong className="text-[#F8FAFC]">숨은 비용 차이 검증</strong>
                  </span>
                </li>
                <li className="flex items-start gap-2.5 text-sm text-[#D1D5DB]">
                  <CheckCircle2 size={17} className="text-[#F59E0B] shrink-0 mt-0.5" />
                  <span>
                    과도한 위약금 및 <strong className="text-[#F8FAFC]">주의 필요 조항 탐지</strong>
                  </span>
                </li>
                <li className="flex items-start gap-2.5 text-sm text-[#D1D5DB]">
                  <CheckCircle2 size={17} className="text-[#F59E0B] shrink-0 mt-0.5" />
                  <span>
                    결제일 기준 7일간 <strong className="text-[#F8FAFC]">최대 5회 수정 계약서 재분석</strong>
                  </span>
                </li>
              </ul>

              <a
                href={`/api/checkout?sessionId=${sessionId}`}
                className="w-full bg-[#F59E0B] hover:bg-[#FBBF24] text-[#0B0C10] font-bold py-3.5 rounded-xl flex items-center justify-center gap-2 transition-all active:scale-[0.98]"
              >
                <Lock size={16} />
                5,000원에 잠금 해제
              </a>
              <p className="text-center text-xs text-[#717784] mt-3.5">
                결제 후 PDF 서류를 업로드해 정밀 분석을 시작합니다.
              </p>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
