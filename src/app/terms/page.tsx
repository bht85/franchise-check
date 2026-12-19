import type { Metadata } from 'next'
import Link from 'next/link'
import { FileText } from 'lucide-react'
import DashboardHeader from '@/components/layout/DashboardHeader'
import SiteFooter from '@/components/layout/SiteFooter'
import { getPublishedOperatorInfo, getPublishedPromoEndDate, OPERATOR_INFO, PROMO_INFO } from '@/lib/operator-info'
import { getServerHeaderAuth } from '@/lib/server-personalization'

export const metadata: Metadata = {
  title: '이용약관 | 가맹검증',
  description:
    '가맹검증(fc-check.shop) 서비스 이용 조건, 한시적 전 기능 무료 프로모션 운영 기준 및 면책 사항 안내입니다.',
  alternates: { canonical: '/terms' },
}

export default async function TermsPage() {
  const [promoEndDate, headerAuth] = await Promise.all([
    Promise.resolve(getPublishedPromoEndDate()),
    getServerHeaderAuth(),
  ])
  const publishedOp = getPublishedOperatorInfo()
  return (
    <div className="min-h-[100dvh] bg-[#0B0C10] text-[#F8FAFC]">
      <DashboardHeader
        initialLoggedIn={headerAuth.isLoggedIn}
        initialAvatarUrl={headerAuth.avatarUrl}
        initialDisplayName={headerAuth.displayName}
      />

      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-6">
        <div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F59E0B]/15 border border-[#F59E0B]/30 text-xs font-bold text-[#F59E0B] mb-3">
            <FileText size={13} />
            TERMS OF SERVICE
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            가맹검증 서비스 이용약관
          </h1>
          {publishedOp.companyName && (
            <p className="text-xs text-[#9CA3AF] mt-2">
              운영자: {publishedOp.companyName}
              {publishedOp.businessRegNo ? ` (사업자등록번호: ${publishedOp.businessRegNo})` : ''}
            </p>
          )}
        </div>

        <div className="space-y-5 text-sm text-[#CBD5E1] leading-relaxed break-keep">
          <section className="bg-[#13151C] border border-white/10 rounded-2xl p-6 space-y-2">
            <h2 className="text-base font-bold text-white">제1조 (목적 및 서비스 내용)</h2>
            <p className="text-[#9CA3AF]">
              본 약관은 {publishedOp.companyName ?? OPERATOR_INFO.serviceName}(이하 &quot;운영자&quot;)가 운영하는 가맹검증(fc-check.shop) 웹사이트에서 제공하는 공정위 정보공개서 조회, 브랜드 비교, 상권·지원금 조회, 가맹계약 실사 체크리스트 및 AI 문서 요약 서비스의 이용 조건을 정합니다.
            </p>
          </section>

          <section className="bg-[#13151C] border border-white/10 rounded-2xl p-6 space-y-2">
            <h2 className="text-base font-bold text-white">제2조 (상시 무료 및 한시적 프로모션 기준)</h2>
            <ul className="list-disc pl-5 space-y-1.5 text-[#9CA3AF]">
              <li>브랜드 정보공개서 상세(/brand), 브랜드 비교표(/compare), 상권 밀집도(/area), 지원금 공고(/grants), 손익계산기(/tools)는 로그인·연락처 입력 없이 상시 무료로 이용할 수 있습니다.</li>
              <li>
                현재 한시적 무료 프로모션 기간{promoEndDate ? `(${promoEndDate})` : ''}으로, 로그인 후 창업 조건(희망 지역·업종·자기자본·오픈 시기)을 입력한 회원은 개인별 계약 체크리스트 검증 및 AI 문서 스캔을 추가 결제 없이 무료로 이용할 수 있습니다(안정적 운영을 위해 계정당 최대 {PROMO_INFO.maxFreeBrands}개 브랜드, AI 스캔 1일 {PROMO_INFO.dailyAiScanLimit}회 상한 적용).
              </li>
              <li>{PROMO_INFO.postPromoPolicy}</li>
            </ul>
          </section>

          <section className="bg-[#13151C] border border-white/10 rounded-2xl p-6 space-y-2">
            <h2 className="text-base font-bold text-white">제3조 (공공 데이터 출처 및 면책)</h2>
            <p className="text-[#9CA3AF]">
              본 서비스에 표시되는 가맹점 수, 매출, 창업비용, 재무 및 법 위반 이력은 공정거래위원회 가맹사업거래 Open API 등 공공기관 데이터를 기반으로 제공되며, 공시 시점에 따른 시차가 발생할 수 있습니다. 또한 본 서비스는 법률·세무·투자 자문을 대체하지 않으며, 최종 계약 체결 전 반드시 가맹본부 제공 서면 자료 확인 및 가맹거래사·변호사 자문을 권장합니다.
            </p>
          </section>

          <section className="bg-[#13151C] border border-white/10 rounded-2xl p-6 space-y-2">
            <h2 className="text-base font-bold text-white">제4조 (운영자 연락처 및 분쟁 해결)</h2>
            <p className="text-[#9CA3AF]">
              서비스 이용 및 환불 관련 문의는{' '}
              {publishedOp.contactEmail && (
                <>
                  <strong className="text-white">{publishedOp.contactEmail}</strong> 또는{' '}
                </>
              )}
              <Link href="/contact" className="text-[#F59E0B] underline">
                문의하기 페이지
              </Link>
              를 통해 접수해 주세요. 시행일자: 2026년 12월 14일.
            </p>
          </section>
        </div>
      </main>

      <SiteFooter />
    </div>
  )
}
