import type { Metadata } from 'next'
import DashboardHeader from '@/components/layout/DashboardHeader'
import BrandCompareClient from '@/components/compare/BrandCompareClient'
import ConsultationLeadCard from '@/components/report/ConsultationLeadCard'
import { compareFtcBrands } from '@/lib/ftc-api'
import { getServerPersonalization } from '@/lib/server-personalization'
import { safeJsonLd } from '@/lib/security'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: '프랜차이즈 브랜드 한눈에 비교표 (매출·창업비·폐점률 맞대결) | 가맹검증',
  description:
    '로그인 없이 최대 4개 프랜차이즈의 공정위 공식 월평균 매출, 평당 매출, 3개년 추세, 초기 창업비, 폐점·손바뀜률을 한 장의 표로 나란히 비교하세요.',
  alternates: { canonical: '/compare' },
  openGraph: {
    title: '프랜차이즈 라이벌 한눈에 비교표 | 가맹검증',
    description:
      '메가 vs 컴포즈 vs 빽다방, 교촌 vs BHC vs BBQ 등 고민 중인 브랜드를 공정위 공식 숫자로 나란히 대조해 보세요.',
  },
}

export default async function BrandComparePage() {
  const [personalization, initialDefaultBrands] = await Promise.all([
    getServerPersonalization(),
    compareFtcBrands(['메가커피', '컴포즈커피', '빽다방', '더벤티']).catch(() => []),
  ])

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: '가맹검증 프랜차이즈 다중 브랜드 비교표',
    url: 'https://www.fc-check.shop/compare',
    applicationCategory: 'BusinessApplication',
    operatingSystem: 'Web',
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'KRW',
    },
  }

  return (
    <div className="min-h-[100dvh] bg-[#0B0C10] text-[#F8FAFC] pb-20 md:pb-0">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(jsonLd) }}
      />
      <DashboardHeader
        initialLoggedIn={personalization.isLoggedIn}
        initialAvatarUrl={personalization.avatarUrl}
        initialDisplayName={personalization.displayName}
      />

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
        <div className="max-w-2xl mb-8">
          <div className="flex items-baseline gap-2 mb-2">
            <span className="text-sm font-black tracking-wider text-[#F59E0B] uppercase">
              SIDE-BY-SIDE COMPARISON
            </span>
            <span className="text-xs text-[#717784]">로그인 없이 최대 4개 브랜드 맞대결</span>
          </div>
          <h1 className="text-2xl sm:text-4xl font-extrabold text-white tracking-tight mb-3 break-keep">
            고민 중인 프랜차이즈, <span className="text-[#F59E0B]">한 장의 표</span>로 나란히 비교하세요
          </h1>
          <p className="text-sm sm:text-base text-[#9CA3AF] leading-relaxed break-keep">
            영업사원 설명 대신 공정위 공식 월매출·평당 효율·3개년 추세·창업비·손바뀜률을 나란히 놓고 우열을 확인한 뒤, 가족·동업자에게 링크로 바로 공유할 수 있습니다.
          </p>
        </div>

        <BrandCompareClient
          isLoggedIn={personalization.isLoggedIn}
          savedCompares={personalization.savedCompares}
          sessionBrands={personalization.sessionBrands}
          initialDefaultBrands={initialDefaultBrands}
        />

        <div className="mt-10">
          <ConsultationLeadCard
            sourceChannel="compare"
            brandName="브랜드 비교표 검토"
            compact
          />
        </div>
      </main>
    </div>
  )
}
