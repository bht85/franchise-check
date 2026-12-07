import Link from 'next/link'
import DashboardHeader from '@/components/layout/DashboardHeader'
import { Check, ArrowRight, ShieldCheck, Layers } from 'lucide-react'

function FeatureItem({ text, highlight = false }: { text: string; highlight?: boolean }) {
  return (
    <div className="flex items-start gap-2.5">
      <Check
        size={15}
        strokeWidth={2.5}
        className={`shrink-0 mt-1 ${highlight ? 'text-[#F59E0B]' : 'text-[#9CA3AF]'}`}
      />
      <span className="text-sm leading-snug text-[#CBD5E1] break-keep">{text}</span>
    </div>
  )
}

export default function PricingPage() {
  return (
    <div className="min-h-[100dvh] bg-[#0B0C10] text-white">
      <DashboardHeader />

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-12 sm:py-20">
        <div className="max-w-2xl mb-12 sm:mb-14">
          <div className="flex items-baseline mb-2">
            <span className="text-2xl font-black text-[#F59E0B] tabular-nums">PRICING</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight mb-3 break-keep">
            단건 실사부터 <span className="text-[#F59E0B]">3브랜드 비교 패스</span>까지
          </h1>
          <p className="text-base text-[#9CA3AF] leading-relaxed break-keep">
            월 정기구독 부담 없이 첫 번째 브랜드 기본 검증은 무료로 시작하고, 후보 브랜드를 여러 곳 비교할 때는 올인원 비교 패스로 합리적으로 점검하세요.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
          {/* 무료 요금제 */}
          <div className="bg-[#13151C] rounded-2xl border border-white/10 p-6 sm:p-7 flex flex-col">
            <h2 className="text-lg font-bold text-white mb-1.5">첫 검증 무료</h2>
            <p className="text-sm text-[#9CA3AF] mb-6 break-keep">
              최초 1회, 프랜차이즈 계약의 핵심 요건을 직접 점검합니다.
            </p>
            <div className="text-3xl sm:text-4xl font-extrabold text-white tabular-nums mb-7">
              0<span className="text-base font-medium text-[#9CA3AF] ml-1">원</span>
            </div>
            <div className="flex-1 space-y-3.5 mb-8">
              <FeatureItem text="최초 1개 브랜드 기본 검증 무료" />
              <FeatureItem text="6개 영역 카드뉴스형 자가 진단" />
              <FeatureItem text="계약 준비도 점수 및 미확인 항목 정리" />
              <FeatureItem text="본사 재질문 리스트 및 공유 브리핑" />
            </div>
            <Link
              href="/session/new"
              className="w-full py-3.5 rounded-xl font-semibold text-sm text-center border border-white/15 text-white hover:bg-white/5 transition-all active:scale-[0.98]"
            >
              무료로 시작하기
            </Link>
          </div>

          {/* 단건 추가 / AI 서류 스캔 */}
          <div className="bg-[#13151C] rounded-2xl border border-white/10 p-6 sm:p-7 flex flex-col">
            <h2 className="text-lg font-bold text-white mb-1.5">단건 이용권 · AI 서류 스캔</h2>
            <p className="text-sm text-[#9CA3AF] mb-6 break-keep">
              브랜드 1곳만 집중 검토하거나 계약서 PDF/사진을 정밀 대조할 때 선택합니다.
            </p>
            <div className="text-3xl sm:text-4xl font-extrabold text-white tabular-nums mb-7">
              5,000
              <span className="text-base font-medium text-[#9CA3AF] ml-1">원</span>
              <span className="text-xs font-normal text-[#717784] ml-1">/ 1건</span>
            </div>
            <div className="flex-1 space-y-3.5 mb-8">
              <FeatureItem text="정보공개서·계약서 PDF 및 촬영본 AI 비전 스캔" />
              <FeatureItem text="구두 설명 대비 불일치 조항 및 원문 발췌" />
              <FeatureItem text="결제일 기준 7일간 최대 5회 수정 계약서 재분석" />
              <FeatureItem text="추가 브랜드 검증 단건 추가 가능 (5,000원)" />
            </div>
            <div className="space-y-2">
              <Link
                href="/dashboard"
                className="block w-full py-3 rounded-xl font-semibold text-sm text-center bg-white/10 text-white hover:bg-white/15 transition-all active:scale-[0.98]"
              >
                내 리포트에서 AI 스캔 열기
              </Link>
              <form method="POST" action="/api/checkout/new-session">
                <input type="hidden" name="plan" value="single" />
                <button
                  type="submit"
                  className="block w-full py-2.5 rounded-xl font-medium text-xs text-center text-[#9CA3AF] hover:text-white transition-colors cursor-pointer"
                >
                  + 브랜드 1개 단건 추가하기
                </button>
              </form>
            </div>
          </div>

          {/* 3브랜드 비교 올인원 패스 */}
          <div className="bg-[#171A24] rounded-2xl border border-[#F59E0B]/50 p-6 sm:p-7 flex flex-col shadow-[0_24px_50px_-24px_rgba(245,158,11,0.22)]">
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <h2 className="text-lg font-bold text-white flex items-center gap-1.5">
                <Layers size={17} className="text-[#F59E0B]" />
                3브랜드 비교 올인원
              </h2>
              <span className="bg-[#F59E0B] text-[#0B0C10] text-[11px] font-extrabold px-2.5 py-0.5 rounded-full shrink-0">
                57% 절약
              </span>
            </div>
            <p className="text-sm text-[#CBD5E1] mb-4 break-keep">
              창업 후보 3개 브랜드의 검증권과 AI 서류 정밀 스캔을 한 번에 묶었습니다.
            </p>
            <div className="mb-7">
              <p className="text-xs text-[#717784] line-through tabular-nums mb-0.5">
                개별 구매 시 30,000원
              </p>
              <div className="text-3xl sm:text-4xl font-extrabold text-[#F59E0B] tabular-nums">
                12,900
                <span className="text-base font-medium text-[#CBD5E1] ml-1">원</span>
                <span className="text-xs font-normal text-[#9CA3AF] ml-1">/ 3개 브랜드</span>
              </div>
            </div>
            <div className="flex-1 space-y-3.5 mb-8">
              <FeatureItem text="새 프랜차이즈 검증권 3회 즉시 적립" highlight />
              <FeatureItem text="3개 브랜드 모두 프리미엄 AI 서류 스캔 자동 포함" highlight />
              <FeatureItem text="대시보드 다중 브랜드 나란히 비교 표 제공" highlight />
              <FeatureItem text="저장된 내 창업 자금 조건 자동 연동" highlight />
            </div>
            <form method="POST" action="/api/checkout/new-session">
              <input type="hidden" name="plan" value="bundle3" />
              <button
                type="submit"
                className="w-full py-3.5 rounded-xl font-bold text-sm text-center bg-[#F59E0B] text-[#0B0C10] hover:bg-[#FBBF24] transition-all active:scale-[0.98] inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                3브랜드 올인원 패스 시작하기
                <ArrowRight size={16} />
              </button>
            </form>
          </div>
        </div>

        <div className="mt-10 rounded-2xl bg-[#13151C] border border-white/10 p-5 sm:p-6 flex items-start gap-3.5">
          <ShieldCheck size={20} className="text-[#F59E0B] shrink-0 mt-0.5" />
          <div className="text-sm text-[#9CA3AF] leading-relaxed break-keep">
            <strong className="text-white font-semibold">문서 보안 원칙:</strong> 업로드한 정보공개서와 가맹계약서(PDF 및 촬영 이미지)는 비공개 저장소에 격리되며, AI 모델 학습에 사용되지 않습니다. 현재 베타 운영 기간 동안 결제 흐름은 체험 모드로 즉시 적립됩니다.
          </div>
        </div>
      </main>
    </div>
  )
}
