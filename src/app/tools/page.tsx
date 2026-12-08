import type { Metadata } from 'next'
import DashboardHeader from '@/components/layout/DashboardHeader'
import FreeToolsClient from '@/components/tools/FreeToolsClient'
import { getServerPersonalization } from '@/lib/server-personalization'

export const metadata: Metadata = {
  title: '자영업·프랜차이즈 무료 창업 계산기 3종 | 가맹검증',
  description:
    '로그인 없이 10초 만에 확인하는 프랜차이즈 실수익·원금회수(BEP) 계산기, 인테리어 숨은 별도공사 창업비 계산기, 배달앱 수수료 제외 건당 실마진 계산기.',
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
    applicationCategory: 'BusinessApplication',
    operatingSystem: 'Web',
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'KRW',
    },
  }

  return (
    <div className="min-h-[100dvh] bg-[#0B0C10] text-[#F8FAFC]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <DashboardHeader initialLoggedIn={personalization.isLoggedIn} />

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
        <div className="max-w-2xl mb-8 sm:mb-10">
          <div className="flex items-baseline gap-2 mb-2">
            <span className="text-sm font-black tracking-wider text-[#F59E0B] uppercase">
              FREE FOUNDER TOOLS
            </span>
            <span className="text-xs text-[#717784]">
              {personalization.isLoggedIn ? '내 계산 조건 저장·불러오기 지원' : '로그인 없이 즉시 사용'}
            </span>
          </div>
          <h1 className="text-2xl sm:text-4xl font-extrabold text-white tracking-tight mb-3 break-keep">
            계약 전 직접 두드려보는 <span className="text-[#F59E0B]">실전 손익 · 창업비</span> 계산기
          </h1>
          <p className="text-sm sm:text-base text-[#9CA3AF] leading-relaxed break-keep">
            홍보 브로슈어의 숫자 대신 원가율, 별도 공사, 부가세, 배달앱 수수료까지 반영한 현실 숫자를 10초 만에 확인하고 단톡방에 바로 공유해 보세요.
          </p>
        </div>

        <FreeToolsClient
          isLoggedIn={personalization.isLoggedIn}
          savedCalculator={personalization.savedCalculator}
          ownCapitalMan={personalization.ownCapitalMan}
        />
      </main>
    </div>
  )
}
