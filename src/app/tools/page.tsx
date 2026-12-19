import { Suspense } from 'react'
import type { Metadata } from 'next'
import DashboardHeader from '@/components/layout/DashboardHeader'
import FreeToolsClient from '@/components/tools/FreeToolsClient'
import ConsultationLeadCard from '@/components/report/ConsultationLeadCard'
import { getServerPersonalization } from '@/lib/server-personalization'
import { safeJsonLd } from '@/lib/security'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: '자영업·프랜차이즈 무료 창업 계산기 3종 | 가맹검증',
  description:
    '로그인 없이 10초 만에 확인하는 프랜차이즈 실수익·원금회수(BEP) 계산기, 인테리어 숨은 별도공사 창업비 계산기, 배달앱 수수료 제외 건당 실마진 계산기.',
  alternates: { canonical: '/tools' },
  openGraph: {
    title: '프랜차이즈 실수익 · 창업비 · 배달마진 무료 계산기 | 가맹검증',
    description:
      '본사가 말한 매출에서 원가·월세·인건비·배달수수료를 빼면 실제 통장에 얼마 남을까? 로그인 없이 10초 만에 계산해 보세요.',
  },
}

export default async function FreeToolsPage() {
  const personalization = await getServerPersonalization()
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: '가맹검증 자영업·프랜차이즈 무료 실전 계산기',
    url: 'https://www.fc-check.shop/tools',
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

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
        <div className="max-w-2xl mb-8 sm:mb-10">
          <div className="flex items-baseline gap-2 mb-2">
            <span className="text-sm font-black tracking-wider text-[#F59E0B] uppercase">
              FREE FOUNDER TOOLS
            </span>
            <span className="text-xs text-[#717784]">로그인 없이 즉시 사용 · 저장 지원</span>
          </div>
          <h1 className="text-2xl sm:text-4xl font-extrabold text-white tracking-tight mb-3 break-keep">
            계약 전 직접 두드려보는 <span className="text-[#F59E0B]">실전 손익 · 창업비</span> 계산기
          </h1>
          <p className="text-sm sm:text-base text-[#9CA3AF] leading-relaxed break-keep">
            홍보 브로슈어의 숫자 대신 원가율, 별도 공사, 부가세, 배달앱 수수료까지 반영한 현실 숫자를 10초 만에 확인하고 단톡방에 바로 공유해 보세요.
          </p>
        </div>

        <Suspense
          fallback={
            <div className="h-72 bg-[#13151C] border border-white/10 rounded-2xl animate-pulse" />
          }
        >
          <FreeToolsClient
            isLoggedIn={personalization.isLoggedIn}
            savedCalculator={personalization.savedCalculator}
            ownCapitalMan={personalization.ownCapitalMan}
          />
        </Suspense>

        <div className="mt-10">
          <ConsultationLeadCard
            sourceChannel="tools"
            brandName="실전 손익·창업비 계산기"
            compact
          />
        </div>
      </main>
    </div>
  )
}
