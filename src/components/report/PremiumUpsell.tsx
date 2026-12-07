'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { Lock, CheckCircle2, X, FileSearch, Scale, AlertTriangle, Layers } from 'lucide-react'

interface Props {
  sessionId: string
  brandName?: string
  criticalCount?: number
  warningCount?: number
}

function LockedSection({
  icon,
  title,
  teaser,
  badge,
}: {
  icon: React.ReactNode
  title: string
  teaser: string
  badge?: string
}) {
  return (
    <section className="bg-[#13151C] rounded-2xl p-5 sm:p-6 relative overflow-hidden cursor-pointer hover:border-[#F59E0B]/50 transition-all group border border-white/10 print:bg-white print:border-slate-200">
      <div className="flex items-center justify-between gap-2 mb-4">
        <div className="flex items-center gap-2">
          {icon}
          <h2 className="font-bold text-[#F8FAFC] print:text-slate-900 text-base">{title}</h2>
        </div>
        {badge && (
          <span className="text-[11px] font-bold bg-rose-500/15 text-rose-300 border border-rose-500/30 px-2.5 py-0.5 rounded-full">
            {badge}
          </span>
        )}
      </div>

      <div className="relative min-h-[160px] sm:min-h-[145px]">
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
            클릭해서 PDF · 사진 AI 스캔으로 실제 조항 대조하기
          </p>
        </div>
      </div>
    </section>
  )
}

export default function PremiumUpsell({
  sessionId,
  brandName = '이 브랜드',
  criticalCount = 0,
  warningCount = 0,
}: Props) {
  const [showModal, setShowModal] = useState(false)
  const totalAlerts = criticalCount + warningCount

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
        {totalAlerts > 0 && (
          <div className="bg-[#161820] border border-[#F59E0B]/35 rounded-2xl p-4 flex items-start gap-3 cursor-pointer hover:border-[#F59E0B]/60 transition-colors">
            <AlertTriangle size={18} className="text-[#F59E0B] shrink-0 mt-0.5" />
            <div className="text-xs sm:text-sm text-[#D1D5DB] leading-relaxed break-keep">
              <strong className="text-[#F8FAFC]">{brandName}</strong> 자가 점검 결과 총{' '}
              <strong className="text-[#F59E0B]">{totalAlerts}건의 위험·주의 신호</strong>가 확인되었습니다. 정보공개서와 가맹계약서를 업로드해 구두 설명과 서류 문구가 일치하는지 반드시 대조하세요.
            </div>
          </div>
        )}

        <LockedSection
          icon={<FileSearch size={18} className="text-[#F59E0B]" />}
          title="정보공개서 · 견적서 숨은 비용 대조"
          badge={criticalCount > 0 ? `즉시 확인 ${criticalCount}건` : undefined}
          teaser="가맹비, 인테리어, 평균 매출 수치의 구두 설명 vs 서류 차이를 자동 계산합니다"
        />
        <LockedSection
          icon={<Scale size={18} className="text-[#F59E0B]" />}
          title="가맹계약서 독소·주의 조항 및 협상 초안"
          teaser="중도해지 위약금, 리뉴얼 강제, 필수품목 조항 발췌 및 본사 카톡 초안을 생성합니다"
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
                <span className="text-[#9CA3AF] text-xs">AI 서류 · 촬영본 정밀 스캔</span>
              </div>

              <h3 className="text-[#F8FAFC] font-bold text-xl leading-snug mb-3 break-keep">
                {totalAlerts > 0 ? (
                  <>
                    감지된 <span className="text-[#F59E0B]">{totalAlerts}건의 주의 신호</span>,
                    <br />
                    실제 계약서 원문으로 대조해 볼까요?
                  </>
                ) : (
                  <>
                    설문만으로 놓치기 쉬운
                    <br />
                    계약서 속 <span className="text-[#F59E0B]">주의 조항</span>까지 확인해 볼까요?
                  </>
                )}
              </h3>

              <ul className="space-y-2.5 mb-6 mt-5">
                <li className="flex items-start gap-2.5 text-sm text-[#D1D5DB]">
                  <CheckCircle2 size={17} className="text-[#F59E0B] shrink-0 mt-0.5" />
                  <span className="break-keep">
                    PDF는 물론 <strong className="text-[#F8FAFC]">스마트폰 계약서 사진(JPG/PNG)</strong>도 AI 비전으로 즉시 스캔
                  </span>
                </li>
                <li className="flex items-start gap-2.5 text-sm text-[#D1D5DB]">
                  <CheckCircle2 size={17} className="text-[#F59E0B] shrink-0 mt-0.5" />
                  <span className="break-keep">
                    20개 비용·위약금 지표 추출 및 <strong className="text-[#F8FAFC]">본사 협상 카톡 초안</strong> 생성
                  </span>
                </li>
                <li className="flex items-start gap-2.5 text-sm text-[#D1D5DB]">
                  <CheckCircle2 size={17} className="text-[#F59E0B] shrink-0 mt-0.5" />
                  <span className="break-keep">
                    7일간 <strong className="text-[#F8FAFC]">최대 5회 수정 계약서 재분석</strong> 지원
                  </span>
                </li>
              </ul>

              <form method="POST" action="/api/checkout">
                <input type="hidden" name="sessionId" value={sessionId} />
                <button
                  type="submit"
                  className="w-full bg-[#F59E0B] hover:bg-[#FBBF24] text-[#0B0C10] font-bold py-3.5 rounded-xl flex items-center justify-center gap-2 transition-all active:scale-[0.98] cursor-pointer"
                >
                  <Lock size={16} />
                  5,000원에 이 브랜드 서류 스캔 열기
                </button>
              </form>

              <Link
                href="/pricing"
                className="mt-2.5 w-full bg-[#161820] hover:bg-[#1E212B] border border-white/10 text-[#CBD5E1] text-xs font-semibold py-2.5 rounded-xl flex items-center justify-center gap-1.5 transition-colors"
              >
                <Layers size={13} className="text-[#F59E0B]" />
                여러 후보 비교 중이라면? 3브랜드 패스(12,900원) 보기
              </Link>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
