import { cache } from 'react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import {
  Building2,
  Store,
  TrendingUp,
  AlertTriangle,
  Wallet,
  Scale,
  Calculator,
  ShieldCheck,
  ArrowRight,
  ChevronRight,
} from 'lucide-react'
import DashboardHeader from '@/components/layout/DashboardHeader'
import FtcDeepInsights from '@/components/ftc/FtcDeepInsights'
import { findFtcBrandRecord, getFtcPeerBrands, getTopFtcBrandsForSeo } from '@/lib/ftc-api'
import { safeJsonLd } from '@/lib/security'
import { formatKRW } from '@/types'

export const revalidate = 86400
export const dynamicParams = true

const getCachedBrandRecord = cache(async (query: string) =>
  findFtcBrandRecord(query).catch(() => null)
)

export async function generateStaticParams(): Promise<Array<{ slug: string }>> {
  try {
    const topBrands = await getTopFtcBrandsForSeo(20)
    return topBrands
      .filter((b) => b.brandName && !b.brandName.includes('/'))
      .map((b) => ({ slug: b.brandName }))
  } catch {
    return []
  }
}

interface Props {
  params: Promise<{ slug: string }>
}

function safeDecode(raw: string): string {
  try {
    return decodeURIComponent(raw).trim()
  } catch {
    return raw.trim()
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const decoded = safeDecode(slug)
  const brand = decoded ? await getCachedBrandRecord(decoded) : null

  if (!brand) {
    return {
      title: '브랜드 정보공개서 조회 | 가맹검증',
      robots: { index: false, follow: true },
    }
  }

  const salesTxt = brand.monthlyAvgSalesWon > 0 ? formatKRW(brand.monthlyAvgSalesWon) : '미공시'
  const costTxt = brand.totalStartupCostWon > 0 ? formatKRW(brand.totalStartupCostWon) : '미공시'
  const canonicalPath = `/brand/${encodeURIComponent(brand.brandName)}`

  return {
    title: `${brand.brandName} 창업비용·월평균 매출·폐점률·정보공개서 (${brand.year} 공정위) | 가맹검증`,
    description: `${brand.brandName}(${brand.hqName}) 공정거래위원회 공식 정보공개서 분석: 전국 가맹점 ${brand.storeCount.toLocaleString()}개, 월평균 매출 ${salesTxt}, 초기 창업비 ${costTxt}, 해지·종료율 ${brand.closureRatePct}%.`,
    keywords: [
      `${brand.brandName} 창업비용`,
      `${brand.brandName} 매출`,
      `${brand.brandName} 폐점률`,
      `${brand.brandName} 정보공개서`,
      `${brand.brandName} 인테리어`,
      brand.hqName,
    ],
    alternates: {
      canonical: canonicalPath,
    },
    openGraph: {
      title: `${brand.brandName} 창업비용·매출·폐점률 (${brand.year} 공정위 공식)`,
      description: `전국 가맹점 ${brand.storeCount.toLocaleString()}개 · 월평균 매출 ${salesTxt} · 초기 창업비 ${costTxt} · 해지율 ${brand.closureRatePct}%`,
      type: 'article',
      locale: 'ko_KR',
    },
  }
}

export default async function BrandDetailSeoPage({ params }: Props) {
  const { slug } = await params
  const decoded = safeDecode(slug)
  if (!decoded) notFound()

  const brand = await getCachedBrandRecord(decoded)
  if (!brand) notFound()

  const peers = await getFtcPeerBrands(brand, 6).catch(() => [])
  const bench = brand.industryBenchmark
  const categoryLabel = bench?.categoryName || brand.categoryMedium || brand.categoryLarge || '프랜차이즈'
  const salesTxt = brand.monthlyAvgSalesWon > 0 ? formatKRW(brand.monthlyAvgSalesWon) : '미공시'
  const costTxt = brand.totalStartupCostWon > 0 ? formatKRW(brand.totalStartupCostWon) : '미공시'
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://www.fc-check.shop'

  const salesDiffPct =
    bench && bench.avgMonthlySalesWon > 0 && brand.monthlyAvgSalesWon > 0
      ? Math.round(((brand.monthlyAvgSalesWon - bench.avgMonthlySalesWon) / bench.avgMonthlySalesWon) * 100)
      : null

  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: '가맹검증', item: baseUrl },
        { '@type': 'ListItem', position: 2, name: '브랜드 비교표', item: `${baseUrl}/compare` },
        {
          '@type': 'ListItem',
          position: 3,
          name: brand.brandName,
          item: `${baseUrl}/brand/${encodeURIComponent(brand.brandName)}`,
        },
      ],
    },
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: [
        {
          '@type': 'Question',
          name: `${brand.brandName} 초기 창업비용은 얼마인가요?`,
          acceptedAnswer: {
            '@type': 'Answer',
            text: `${brand.year}년 공정거래위원회 정보공개서 기준 ${brand.brandName}의 공식 초기 창업비 합계(가맹비·교육비·보증금·인테리어·기타)는 ${costTxt}입니다. 점포 보증금·권리금과 철거·전기증설 등 별도 공사는 제외된 수치입니다.`,
          },
        },
        {
          '@type': 'Question',
          name: `${brand.brandName} 가맹점 월평균 매출과 폐점률은 얼마인가요?`,
          acceptedAnswer: {
            '@type': 'Answer',
            text: `공시 기준 전국 가맹점 수는 ${brand.storeCount.toLocaleString()}개이며, 월평균 매출은 ${salesTxt}, 계약 해지·종료율은 ${brand.closureRatePct}%입니다.`,
          },
        },
        {
          '@type': 'Question',
          name: `${brand.brandName} 본사(${brand.hqName})의 재무 및 법 위반 이력은 어떤가요?`,
          acceptedAnswer: {
            '@type': 'Answer',
            text: `${brand.hqFinancial ? `본사 재무 건전성은 ${brand.hqFinancial.healthLabel}(매출 ${brand.hqFinancial.salesText}, 영업이익 ${brand.hqFinancial.operatingProfitText})입니다.` : '본사 재무 요약 정보는 정보공개서 공시 기준을 확인하세요.'} ${brand.lawViolation ? `법 위반·제재 이력은 총 ${brand.lawViolation.totalCount}건 확인되었습니다.` : ''}`,
          },
        },
      ],
    },
  ]

  return (
    <div className="min-h-[100dvh] bg-[#0B0C10] text-[#F8FAFC]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(jsonLd) }}
      />
      <DashboardHeader />

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-6">
        {/* 브레드크럼 */}
        <nav className="flex items-center gap-1.5 text-xs text-[#8E95A2] flex-wrap">
          <Link href="/" className="hover:text-white transition-colors">
            홈
          </Link>
          <ChevronRight size={12} />
          <Link href="/compare" className="hover:text-white transition-colors">
            브랜드 비교표
          </Link>
          <ChevronRight size={12} />
          <span className="text-[#F59E0B] font-semibold">{brand.brandName}</span>
        </nav>

        {/* 브랜드 헤더 */}
        <header className="bg-[#13151C] border border-[#F59E0B]/35 rounded-2xl p-5 sm:p-7">
          <div className="flex flex-wrap items-center gap-2 mb-3">
            <span className="text-[11px] font-extrabold px-2.5 py-0.5 rounded-full bg-[#F59E0B]/15 text-[#FBBF24] border border-[#F59E0B]/30">
              {brand.year} 공정위 정보공개서
            </span>
            <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-white/8 text-[#CBD5E1]">
              {categoryLabel}
            </span>
          </div>

          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <h1 className="text-2xl sm:text-4xl font-extrabold text-white tracking-tight break-keep">
                {brand.brandName}{' '}
                <span className="text-[#F59E0B] block sm:inline text-lg sm:text-2xl font-bold mt-1 sm:mt-0">
                  창업비용 · 매출 · 폐점률
                </span>
              </h1>
              <p className="text-sm text-[#9CA3AF] mt-1.5 flex items-center gap-1.5">
                <Building2 size={14} className="text-[#F59E0B]" />
                가맹본부: <strong className="text-white">{brand.hqName}</strong>
              </p>
            </div>

            <div className="flex flex-wrap gap-2 shrink-0">
              <Link
                href={`/compare?brands=${encodeURIComponent(brand.brandName)}&peers=1`}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/8 hover:bg-white/14 border border-white/12 text-xs font-bold text-white transition-colors"
              >
                <Scale size={14} className="text-[#F59E0B]" />
                경쟁사 비교표
              </Link>
              <Link
                href={`/tools?brand=${encodeURIComponent(brand.brandName)}`}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/8 hover:bg-white/14 border border-white/12 text-xs font-bold text-white transition-colors"
              >
                <Calculator size={14} className="text-[#F59E0B]" />
                실수익 계산기
              </Link>
              <Link
                href={`/session/new?brand=${encodeURIComponent(brand.brandName)}&hq=${encodeURIComponent(brand.hqName)}`}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#F59E0B] hover:bg-[#FBBF24] text-[#0B0C10] text-xs font-extrabold transition-colors"
              >
                <ShieldCheck size={14} />
                계약조건 무료 검증
                <ArrowRight size={13} />
              </Link>
            </div>
          </div>

          {/* 핵심 4개 KPI */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-6">
            <div className="bg-[#0B0C10] border border-white/12 rounded-xl p-4">
              <p className="text-xs text-[#9CA3AF] flex items-center gap-1 mb-1">
                <Store size={13} className="text-[#F59E0B] shrink-0" />
                전국 가맹점 수
              </p>
              <p className="text-xl font-extrabold text-white tabular-nums">
                {brand.storeCount.toLocaleString()}개
              </p>
              <p className="text-xs text-[#9CA3AF] mt-1 tabular-nums break-keep">
                {typeof brand.directStoreCount === 'number'
                  ? `직영 ${brand.directStoreCount.toLocaleString()}개 · 신규 +${brand.newCount.toLocaleString()}`
                  : `신규 개점 +${brand.newCount.toLocaleString()}개`}
              </p>
            </div>

            <div className="bg-[#0B0C10] border border-white/12 rounded-xl p-4">
              <p className="text-xs text-[#9CA3AF] flex items-center gap-1 mb-1">
                <TrendingUp size={13} className="text-[#F59E0B] shrink-0" />
                공식 월평균 매출
              </p>
              <p className="text-xl font-extrabold text-[#F59E0B] tabular-nums">{salesTxt}</p>
              <p className="text-xs text-[#9CA3AF] mt-1 tabular-nums break-keep">
                {bench && bench.avgMonthlySalesWon > 0
                  ? `${categoryLabel} 평균 ${formatKRW(bench.avgMonthlySalesWon)}${
                      salesDiffPct !== null ? ` (${salesDiffPct >= 0 ? `+${salesDiffPct}` : salesDiffPct}%)` : ''
                    }`
                  : '연매출 12개월 환산'}
              </p>
            </div>

            <div className="bg-[#0B0C10] border border-white/12 rounded-xl p-4">
              <p className="text-xs text-[#9CA3AF] flex items-center gap-1 mb-1">
                <Wallet size={13} className="text-[#F59E0B] shrink-0" />
                공식 초기 창업비
              </p>
              <p className="text-xl font-extrabold text-white tabular-nums">{costTxt}</p>
              <p className="text-xs text-[#9CA3AF] mt-1 tabular-nums break-keep">
                가맹·교육·보증·인테리어·기타
              </p>
            </div>

            <div className="bg-[#0B0C10] border border-white/12 rounded-xl p-4">
              <p className="text-xs text-[#9CA3AF] flex items-center gap-1 mb-1">
                <AlertTriangle size={13} className="text-[#F59E0B] shrink-0" />
                해지 · 종료율
              </p>
              <p
                className={`text-xl font-extrabold tabular-nums ${
                  brand.closureRatePct >= 12
                    ? 'text-rose-400'
                    : brand.closureRatePct >= 6
                    ? 'text-[#F59E0B]'
                    : 'text-emerald-400'
                }`}
              >
                {brand.closureRatePct}%
              </p>
              <p className="text-xs text-[#9CA3AF] mt-1 tabular-nums">
                {bench ? `업종 평균 ${bench.avgClosureRatePct}%` : `해지·종료 ${brand.closureCount}개`}
              </p>
            </div>
          </div>
        </header>

        {/* 공정위 심층 지표 (3개년 추세 · 평당 시뮬레이터 · 시/도 분포 · 인테리어 · 본사 재무 · 법 위반) */}
        <section className="bg-[#13151C] border border-white/10 rounded-2xl p-5 sm:p-7">
          <FtcDeepInsights
            brandName={brand.brandName}
            businessStartDate={brand.businessStartDate}
            hqRepName={brand.hqRepName}
            majorProducts={brand.majorProducts}
            storeCount={brand.storeCount}
            directStoreCount={brand.directStoreCount}
            newCount={brand.newCount}
            closureCount={brand.closureCount}
            transferCount={brand.transferCount}
            turnoverCount={brand.turnoverCount}
            turnoverRatePct={brand.turnoverRatePct}
            monthlyAvgSalesWon={brand.monthlyAvgSalesWon}
            areaMonthlySalesWon={brand.areaMonthlySalesWon}
            estimatedAvgPyeong={brand.estimatedAvgPyeong}
            history={brand.history}
            regionalStores={brand.regionalStores}
            interiorCost={brand.interiorCost}
            hqFinancial={brand.hqFinancial}
            lawViolation={brand.lawViolation}
          />
        </section>

        {/* 동종 업종 인기 브랜드 내부 링크 */}
        {peers.length > 0 && (
          <section className="bg-[#13151C] border border-white/10 rounded-2xl p-5 sm:p-6">
            <div className="flex items-center justify-between gap-2 mb-4">
              <h2 className="text-sm sm:text-base font-bold text-white">
                같은 {categoryLabel} 업종 다른 브랜드 정보공개서 보기
              </h2>
              <Link
                href={`/compare?brands=${encodeURIComponent(brand.brandName)}&peers=1`}
                className="text-xs font-semibold text-[#F59E0B] hover:text-[#FBBF24]"
              >
                한 표로 비교 →
              </Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {peers.map((p) => (
                <Link
                  key={p.brandName}
                  href={`/brand/${encodeURIComponent(p.brandName)}`}
                  className="bg-[#0B0C10] border border-white/8 hover:border-[#F59E0B]/45 rounded-xl p-3.5 transition-colors group"
                >
                  <p className="text-sm font-bold text-white group-hover:text-[#F59E0B] truncate transition-colors">
                    {p.brandName}
                  </p>
                  <p className="text-[11px] text-[#8E95A2] mt-1 tabular-nums">
                    매장 {p.storeCount.toLocaleString()}개 · 월평균{' '}
                    {p.monthlyAvgSalesWon > 0 ? formatKRW(p.monthlyAvgSalesWon) : '미공시'} · 해지율{' '}
                    {p.closureRatePct}%
                  </p>
                </Link>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  )
}
