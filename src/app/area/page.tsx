import { Suspense } from 'react'
import type { Metadata } from 'next'
import DashboardHeader from '@/components/layout/DashboardHeader'
import AreaCheckerClient from '@/components/area/AreaCheckerClient'
import ConsultationLeadCard from '@/components/report/ConsultationLeadCard'
import { getServerPersonalization } from '@/lib/server-personalization'
import { safeJsonLd } from '@/lib/security'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: '우리 동네 상권 경쟁밀도 · 영업 점포 수 무료 조회 | 가맹검증',
  description:
    '소상공인시장진흥공단 공식 상가(상권)정보 API로 창업 희망 행정동의 카페·치킨·분식·한식 실제 영업 점포 수와 구 평균 대비 과밀도를 로그인 없이 확인하세요.',
  alternates: { canonical: '/area' },
  openGraph: {
    title: '우리 동네 상권 경쟁밀도 체커 | 가맹검증',
    description:
      '내가 창업할 동네에 같은 업종 매장이 몇 개나 영업 중일까? 소상공인시장진흥공단 공식 데이터로 3초 만에 확인해 보세요.',
  },
}

export default async function AreaCheckerPage() {
  const personalization = await getServerPersonalization()
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: '가맹검증 우리 동네 상권 경쟁밀도 체커',
    url: 'https://www.fc-check.shop/area',
    applicationCategory: 'BusinessApplication',
    operatingSystem: 'Web',
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'KRW' },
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
        <div className="max-w-2xl mb-8">
          <div className="flex items-baseline gap-2 mb-2">
            <span className="text-sm font-black tracking-wider text-[#F59E0B] uppercase">
              LOCAL AREA DENSITY CHECK
            </span>
            <span className="text-xs text-[#717784]">소상공인시장진흥공단 공식 상권 API</span>
          </div>
          <h1 className="text-2xl sm:text-4xl font-extrabold text-white tracking-tight mb-3 break-keep">
            내가 창업할 동네, <span className="text-[#F59E0B]">경쟁 매장</span>이 몇 개나 있을까?
          </h1>
          <p className="text-sm sm:text-base text-[#9CA3AF] leading-relaxed break-keep">
            &ldquo;이 상권은 아직 경쟁이 적다&rdquo;는 말 대신, 소상공인시장진흥공단에 등록된 행정동별 실제 영업 업소 수와 구 평균 대비 과밀 배수를 로그인 없이 바로 확인하세요.
          </p>
        </div>

        <Suspense fallback={<div className="h-64 bg-[#13151C] rounded-2xl border border-white/10 animate-pulse" />}>
          <AreaCheckerClient
            isLoggedIn={personalization.isLoggedIn}
            hasCustomProfileOrSession={personalization.hasCustomProfileOrSession}
            matchContext={personalization.matchContext}
          />
        </Suspense>

        <div className="mt-10">
          <ConsultationLeadCard
            sourceChannel="area"
            brandName="상권 밀집도 분석"
            compact
          />
        </div>
      </main>
    </div>
  )
}
