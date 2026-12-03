import Link from 'next/link'
import DashboardHeader from '@/components/layout/DashboardHeader'
import { Check, ArrowRight, ShieldCheck, Sparkles } from 'lucide-react'

function FeatureItem({ text, accent = false }: { text: string; accent?: boolean }) {
  return (
    <div className="flex items-start gap-2.5">
      <div
        className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
          accent
            ? 'bg-emerald-500/20 text-emerald-400'
            : 'bg-[#ECFDF5] dark:bg-emerald-950/50 text-[#059669] dark:text-[#34D399]'
        }`}
      >
        <Check size={12} strokeWidth={2.5} />
      </div>
      <span
        className={`text-sm leading-snug break-keep ${
          accent ? 'text-slate-200' : 'text-[#334155] dark:text-[#CBD5E1]'
        }`}
      >
        {text}
      </span>
    </div>
  )
}

export default function PricingPage() {
  return (
    <div className="min-h-[100dvh] bg-[#F7F8FA] dark:bg-[#0A0F1A]">
      <DashboardHeader />

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-12 sm:py-20">
        <div className="max-w-2xl mb-12 sm:mb-14">
          <h1 className="text-3xl sm:text-4xl font-extrabold text-[#0F1C2E] dark:text-white tracking-tight mb-3 break-keep">
            검증할 브랜드와 깊이에 맞는 플랜을 선택하세요
          </h1>
          <p className="text-base text-[#475569] dark:text-[#94A3B8] leading-relaxed break-keep">
            구독 부담 없이 필요할 때 건당 결제하는 구조입니다. 첫 번째 프랜차이즈 기본 검증은 무료입니다.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
          {/* 무료 요금제 */}
          <div className="bg-white dark:bg-[#111827] rounded-2xl border border-[#E2E8F0] dark:border-[#1E293B] p-6 sm:p-7 flex flex-col">
            <h2 className="text-lg font-bold text-[#0F1C2E] dark:text-white mb-1.5">첫 검증 무료</h2>
            <p className="text-sm text-[#64748B] dark:text-[#94A3B8] mb-6 break-keep">
              최초 1회, 프랜차이즈 계약의 기본 요건을 점검합니다.
            </p>
            <div className="text-3xl sm:text-4xl font-extrabold text-[#0F1C2E] dark:text-white tabular-nums mb-7">
              0<span className="text-base font-medium text-[#64748B] dark:text-[#94A3B8] ml-1">원</span>
            </div>
            <div className="flex-1 space-y-3.5 mb-8">
              <FeatureItem text="최초 1개 브랜드 기본 검증 무료" />
              <FeatureItem text="6개 영역 정밀 자가 진단" />
              <FeatureItem text="계약 준비도 점수 및 미확인 항목 정리" />
              <FeatureItem text="본사 재질문 리스트 자동 생성" />
            </div>
            <Link
              href="/session/new"
              className="w-full py-3.5 rounded-xl font-semibold text-sm text-center border border-[#CBD5E1] dark:border-[#334155] text-[#0F1C2E] dark:text-white hover:bg-[#F1F4F8] dark:hover:bg-[#182234] transition-all active:scale-[0.98]"
            >
              무료로 시작하기
            </Link>
          </div>

          {/* 추가 검증권 */}
          <div className="bg-white dark:bg-[#111827] rounded-2xl border border-[#E2E8F0] dark:border-[#1E293B] p-6 sm:p-7 flex flex-col">
            <h2 className="text-lg font-bold text-[#0F1C2E] dark:text-white mb-1.5">추가 검증권</h2>
            <p className="text-sm text-[#64748B] dark:text-[#94A3B8] mb-6 break-keep">
              여러 브랜드를 나란히 비교하고 싶을 때 단건으로 추가합니다.
            </p>
            <div className="text-3xl sm:text-4xl font-extrabold text-[#0F1C2E] dark:text-white tabular-nums mb-7">
              5,000
              <span className="text-base font-medium text-[#64748B] dark:text-[#94A3B8] ml-1">원</span>
              <span className="text-xs font-normal text-[#94A3B8] ml-1">/ 1건</span>
            </div>
            <div className="flex-1 space-y-3.5 mb-8">
              <FeatureItem text="새로운 프랜차이즈 1개 추가 검증" />
              <FeatureItem text="저장된 내 창업 조건(자본금 등) 자동 연동" />
              <FeatureItem text="대시보드에서 여러 브랜드 점수 비교" />
            </div>
            <Link
              href="/api/checkout/new-session"
              className="w-full py-3.5 rounded-xl font-semibold text-sm text-center bg-[#F1F4F8] dark:bg-[#182234] text-[#0F1C2E] dark:text-white hover:bg-[#E2E8F0] dark:hover:bg-[#23314A] transition-all active:scale-[0.98]"
            >
              추가 검증 시작하기
            </Link>
          </div>

          {/* 프리미엄 AI 리포트 */}
          <div className="bg-[#0F1C2E] rounded-2xl border border-[#1E334E] p-6 sm:p-7 flex flex-col text-white shadow-[0_20px_48px_-24px_rgba(15,28,46,0.45)]">
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <h2 className="text-lg font-bold text-white">프리미엄 AI 리포트</h2>
              <span className="inline-flex items-center gap-1 bg-emerald-500/20 text-[#34D399] text-xs font-semibold px-2.5 py-1 rounded-full shrink-0">
                <Sparkles size={12} />
                추천
              </span>
            </div>
            <p className="text-sm text-slate-300 mb-6 break-keep">
              정보공개서와 가맹계약서 PDF를 직접 스캔해 교차 검증합니다.
            </p>
            <div className="text-3xl sm:text-4xl font-extrabold text-white tabular-nums mb-7">
              5,000
              <span className="text-base font-medium text-slate-300 ml-1">원</span>
              <span className="text-xs font-normal text-slate-400 ml-1">/ 1건</span>
            </div>
            <div className="flex-1 space-y-3.5 mb-8">
              <FeatureItem text="정보공개서·계약서 PDF 심층 AI 스캔" accent />
              <FeatureItem text="구두 설명 대비 주의 조항 및 불일치 탐지" accent />
              <FeatureItem text="결제일 기준 7일간 최대 5회 재분석 지원" accent />
              <FeatureItem text="인쇄 및 PDF 저장용 리포트 제공" accent />
            </div>
            <Link
              href="/dashboard"
              className="w-full py-3.5 rounded-xl font-semibold text-sm text-center bg-[#059669] text-white hover:bg-[#047857] transition-all active:scale-[0.98] inline-flex items-center justify-center gap-2"
            >
              내 리포트에서 업그레이드
              <ArrowRight size={16} />
            </Link>
          </div>
        </div>

        <div className="mt-10 rounded-2xl bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] p-5 sm:p-6 flex items-start gap-3.5">
          <ShieldCheck size={20} className="text-[#059669] dark:text-[#34D399] shrink-0 mt-0.5" />
          <div className="text-sm text-[#475569] dark:text-[#94A3B8] leading-relaxed break-keep">
            <strong className="text-[#0F1C2E] dark:text-white font-semibold">문서 보안 원칙:</strong> 업로드한 정보공개서와 가맹계약서는 비공개 저장소에 격리되며, AI 모델 학습에 사용되지 않습니다. 현재 베타 운영 기간 동안 결제 흐름은 체험 모드로 동작합니다.
          </div>
        </div>
      </main>
    </div>
  )
}
