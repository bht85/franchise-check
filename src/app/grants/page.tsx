import { Suspense } from 'react'
import type { Metadata } from 'next'
import DashboardHeader from '@/components/layout/DashboardHeader'
import GrantsExplorerClient from '@/components/grants/GrantsExplorerClient'
import ConsultationLeadCard from '@/components/report/ConsultationLeadCard'
import { getServerPersonalization } from '@/lib/server-personalization'
import { safeJsonLd } from '@/lib/security'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: '소상공인·예비창업자 지원금 · 정책자금 공고 실시간 조회 | 가맹검증',
  description:
    '중소벤처기업부 기업마당 실시간 공고 API로 지역별 소상공인 정책자금, 창업 지원사업, 경영·시설 자금 공고를 로그인 없이 한눈에 확인하세요.',
  alternates: { canonical: '/grants' },
  openGraph: {
    title: '소상공인 지원금 · 정책자금 실시간 공고 | 가맹검증',
    description:
      '지금 신청 가능한 내 지역 소상공인·예비창업자 정책자금과 정부 지원사업을 마감일(D-Day) 순으로 빠르게 찾아보세요.',
  },
}

export default async function GrantsPage() {
  const personalization = await getServerPersonalization()
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: '가맹검증 소상공인·예비창업자 지원금 공고 조회',
    url: 'https://www.fc-check.shop/grants',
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
              LIVE GOVERNMENT GRANTS
            </span>
            <span className="text-xs text-[#717784]">중소벤처기업부 기업마당 실시간 연계</span>
          </div>
          <h1 className="text-2xl sm:text-4xl font-extrabold text-white tracking-tight mb-3 break-keep">
            지금 신청 가능한 <span className="text-[#F59E0B]">소상공인 · 창업 지원금</span>을 확인하세요
          </h1>
          <p className="text-sm sm:text-base text-[#9CA3AF] leading-relaxed break-keep">
            일반 고금리 대출을 받기 전, 중앙부처와 지자체에서 모집 중인 정책자금·창업 지원·점포 지원 공고를 지역별로 바로 찾아볼 수 있습니다.
          </p>
        </div>

        <Suspense fallback={<div className="h-64 bg-[#13151C] rounded-2xl border border-white/10 animate-pulse" />}>
          <GrantsExplorerClient
            isLoggedIn={personalization.isLoggedIn}
            hasCustomProfileOrSession={personalization.hasCustomProfileOrSession}
            matchContext={personalization.matchContext}
          />
        </Suspense>

        <div className="mt-10">
          <ConsultationLeadCard
            sourceChannel="grants"
            brandName="소상공인·정책자금 조회"
            hasFinancialGap
            compact
          />
        </div>
      </main>
    </div>
  )
}
