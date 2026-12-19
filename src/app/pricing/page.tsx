import type { Metadata } from 'next'
import Link from 'next/link'
import { Check, ArrowRight, ShieldCheck, Layers, FileSearch, Handshake } from 'lucide-react'
import DashboardHeader from '@/components/layout/DashboardHeader'
import SiteFooter from '@/components/layout/SiteFooter'
import { getPublishedPromoEndDate, PROMO_INFO } from '@/lib/operator-info'
import { getServerHeaderAuth } from '@/lib/server-personalization'

export const metadata: Metadata = {
  title: '이용 안내 · 상시 무료 · 기간 한정 계약 검증 | 가맹검증',
  description:
    '브랜드 상세·비교표·상권·지원금·계산기는 로그인 없이 상시 무료, 59항목(기본 50 + 조건부 9) 맞춤형 계약 검증 및 AI 서류 스캔은 기간 한정 무료(최대 30개 브랜드 · 일 5회)로 제공됩니다.',
  alternates: { canonical: '/pricing' },
}

function FeatureItem({ text, highlight = false }: { text: string; highlight?: boolean }) {
  return (
    <div className="flex items-start gap-2.5 text-sm">
      <Check
        size={16}
        className={`shrink-0 mt-0.5 ${highlight ? 'text-[#F59E0B]' : 'text-[#9CA3AF]'}`}
      />
      <span className={highlight ? 'text-white font-medium break-keep' : 'text-[#D1D5DB] break-keep'}>
        {text}
      </span>
    </div>
  )
}

export default async function PricingGuidePage() {
  const [promoEndDate, headerAuth] = await Promise.all([
    Promise.resolve(getPublishedPromoEndDate()),
    getServerHeaderAuth(),
  ])
  return (
    <div className="min-h-[100dvh] bg-[#0B0C10] text-white">
      <DashboardHeader
        initialLoggedIn={headerAuth.isLoggedIn}
        initialAvatarUrl={headerAuth.avatarUrl}
        initialDisplayName={headerAuth.displayName}
      />

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-12 sm:py-16">
        <div className="max-w-2xl mb-10 sm:mb-12">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-xs font-bold text-emerald-300 mb-3">
            조회·비교·계산기 상시 무료 · 계약 검증·AI 스캔 기간 한정 무료
          </div>
          <h1 className="text-2xl sm:text-4xl font-extrabold text-white tracking-tight leading-tight break-keep">
            조회는 로그인 없이 <span className="text-[#F59E0B]">상시 무료</span>,
            <br />
            계약 검증·AI 스캔은 <span className="text-[#F59E0B]">기간 한정 무료</span>
          </h1>
          <p className="text-sm sm:text-base text-[#9CA3AF] mt-3 leading-relaxed break-keep">
            로그인·연락처 없이 쓰는 브랜드 상세 정보공개서(/brand)·비교표·상권 밀집도·지원금 공고·손익계산기는 <strong className="text-white">상시 무료</strong>입니다. 카카오 로그인 후 희망 지역·업종·자본·시기를 입력하면 맞춤형 59항목(기본 50 + 조건부 9) 계약 검증과 AI 서류 스캔(최대 {PROMO_INFO.maxFreeBrands}개 브랜드 · 일 {PROMO_INFO.dailyAiScanLimit}회)을 추가 결제 없이 이용하실 수 있습니다.
          </p>
          <div className="mt-4 bg-[#13151C] border border-white/10 rounded-xl p-4 text-xs text-[#CBD5E1] space-y-1.5 break-keep">
            <p>
              • <strong className="text-[#F59E0B]">프로모션 기간:</strong>{' '}
              <span className="text-white font-semibold">
                {promoEndDate ?? '한시적 무료 운영 중 (종료 전 사전 공지)'}
              </span>
            </p>
            <p className="text-[#9CA3AF] leading-relaxed">
              • <strong className="text-[#CBD5E1]">종료 후 기존 이용자 안내:</strong>{' '}
              {PROMO_INFO.postPromoPolicy}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-stretch">
          {/* 1. 한시적 전 기능 무료 계약 검증 */}
          <div className="bg-[#171A24] rounded-2xl border border-[#F59E0B]/45 p-6 sm:p-7 flex flex-col shadow-[0_24px_50px_-24px_rgba(245,158,11,0.18)]">
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <h2 className="text-lg font-bold text-white flex items-center gap-1.5">
                <Layers size={17} className="text-[#F59E0B]" />
                브랜드 계약 검증
              </h2>
              <span className="bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[11px] font-extrabold px-2.5 py-0.5 rounded-full shrink-0">
                기간 한정 무료
              </span>
            </div>
            <p className="text-sm text-[#CBD5E1] mb-6 break-keep">
              창업 조건(지역·업종·자본·시기)을 10초 입력하면 계약 검증과 대시보드 비교를 무료로 이용합니다.
            </p>
            <div className="text-3xl sm:text-4xl font-extrabold text-[#F59E0B] tabular-nums mb-7">
              0
              <span className="text-base font-medium text-[#CBD5E1] ml-1">원</span>
              <span className="text-xs font-normal text-[#9CA3AF] ml-1.5">/ 기간 한정 무료</span>
            </div>
            <div className="flex-1 space-y-3.5 mb-8">
              <FeatureItem text="창업 조건 10초 입력 시 기간 한정 계약 검증 무료" highlight />
              <FeatureItem text="공정위 공식 매출·폐점률·본사 재무·법 위반 자동 대조" highlight />
              <FeatureItem text="59항목(기본 50 + 조건부 9) 체크리스트 & 본사 맞춤 질문지 생성" highlight />
              <FeatureItem
                text={`프로모션 기간 중 계정당 최대 ${PROMO_INFO.maxFreeBrands}개 브랜드 검증 지원`}
                highlight
              />
            </div>
            <Link
              href="/session/new"
              className="w-full py-3.5 rounded-xl font-bold text-sm text-center bg-[#F59E0B] text-[#0B0C10] hover:bg-[#FBBF24] transition-all active:scale-[0.98] inline-flex items-center justify-center gap-2"
            >
              무료 브랜드 검증 시작하기
              <ArrowRight size={16} />
            </Link>
          </div>

          {/* 2. AI 서류 정밀 스캔 */}
          <div className="bg-[#13151C] rounded-2xl border border-white/10 p-6 sm:p-7 flex flex-col">
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <h2 className="text-lg font-bold text-white flex items-center gap-1.5">
                <FileSearch size={17} className="text-[#F59E0B]" />
                AI 서류 · 사진 스캔
              </h2>
              <span className="bg-[#F59E0B]/15 text-[#F59E0B] border border-[#F59E0B]/30 text-[11px] font-bold px-2.5 py-0.5 rounded-full shrink-0">
                베타 무료
              </span>
            </div>
            <p className="text-sm text-[#9CA3AF] mb-6 break-keep">
              실제 정보공개서·가맹계약서 원문을 올려 구두 설명과 대조합니다.
            </p>
            <div className="text-3xl sm:text-4xl font-extrabold text-white tabular-nums mb-7">
              0
              <span className="text-base font-medium text-[#9CA3AF] ml-1">원</span>
              <span className="text-xs font-normal text-[#717784] ml-1.5">/ 창업 조건 입력 시 무료</span>
            </div>
            <div className="flex-1 space-y-3.5 mb-8">
              <FeatureItem text="정보공개서·계약서 PDF 및 스마트폰 촬영본 AI 스캔" />
              <FeatureItem text="20개 핵심 비용·위약금·리뉴얼 주의 조항 자동 발췌" />
              <FeatureItem text="본사 담당자 전송용 카톡·문자 협상 초안 생성" />
              <FeatureItem
                text={`남용 방지를 위해 1일 최대 ${PROMO_INFO.dailyAiScanLimit}회 · 최대 ${PROMO_INFO.maxFreeBrands}개 브랜드 지원`}
              />
            </div>
            <Link
              href="/dashboard"
              className="block w-full py-3 rounded-xl font-semibold text-sm text-center bg-white/10 text-white hover:bg-white/15 transition-all active:scale-[0.98]"
            >
              내 리포트에서 AI 스캔 열기
            </Link>
          </div>

          {/* 3. 선택형 전문가·비용 절감 연결 */}
          <div className="bg-[#13151C] rounded-2xl border border-white/10 p-6 sm:p-7 flex flex-col">
            <h2 className="text-lg font-bold text-white mb-1.5 flex items-center gap-1.5">
              <Handshake size={17} className="text-[#F59E0B]" />
              전문가 · 비용절감 연결
            </h2>
            <p className="text-sm text-[#9CA3AF] mb-6 break-keep">
              리포트 확인 후 본인이 직접 도움을 요청한 경우에만 연결됩니다.
            </p>
            <div className="text-2xl sm:text-3xl font-extrabold text-white mb-7">
              신청자 선택형
              <span className="block text-xs font-normal text-[#717784] mt-1">
                사전 상담 신청 무료
              </span>
            </div>
            <div className="flex-1 space-y-3.5 mb-8">
              <FeatureItem text="가맹거래사 1:1 계약서 독소조항 및 특약 사전 상담" />
              <FeatureItem text="소상공인 정책자금 및 저금리 창업대출 가능 한도 확인" />
              <FeatureItem text="본사 견적 비교용 상업 인테리어·별도공사 투명 비교견적" />
              <FeatureItem text="프랜차이즈 가맹본부에는 연락처가 절대 전달되지 않음" />
            </div>
            <Link
              href="/tools"
              className="block w-full py-3 rounded-xl font-semibold text-sm text-center bg-white/8 border border-white/12 text-[#CBD5E1] hover:text-white hover:bg-white/12 transition-all"
            >
              무료 실수익 계산기 먼저 써보기
            </Link>
          </div>
        </div>

        <div className="mt-10 rounded-2xl bg-[#13151C] border border-white/10 p-5 sm:p-6 flex items-start gap-3.5">
          <ShieldCheck size={20} className="text-[#F59E0B] shrink-0 mt-0.5" />
          <div className="text-sm text-[#9CA3AF] leading-relaxed break-keep">
            <strong className="text-white font-semibold">투명한 개인정보 보호 약속:</strong> 업로드한 계약서와 점검 내역은 본인 계정에만 암호화 격리 보관되며, 프랜차이즈 본사 영업 목적으로 절대 활용되지 않습니다. 자세한 내용은{' '}
            <Link href="/privacy" className="text-[#F59E0B] underline underline-offset-2 hover:text-[#FBBF24]">
              개인정보처리방침
            </Link>
            에서 확인하실 수 있습니다.
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  )
}
