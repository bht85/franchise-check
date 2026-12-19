import { cache } from 'react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound, permanentRedirect } from 'next/navigation'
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
  FileCheck2,
} from 'lucide-react'
import DashboardHeader from '@/components/layout/DashboardHeader'
import SiteFooter from '@/components/layout/SiteFooter'
import MetricCard from '@/components/ui/MetricCard'
import FtcDeepInsights from '@/components/ftc/FtcDeepInsights'
import ConsultationLeadCard from '@/components/report/ConsultationLeadCard'
import FunnelTracker from '@/components/analytics/FunnelTracker'
import {
  FTC_DATA_SOURCE_LABEL,
  findFtcBrandRecord,
  getFtcPeerBrands,
  getTopFtcBrandsForSeo,
  type FtcBrandSummary,
} from '@/lib/ftc-api'
import { buildBrandDetailHref, getBrandCanonicalSlug } from '@/lib/brand-slug'
import { OPERATOR_INFO } from '@/lib/operator-info'
import { safeJsonLd } from '@/lib/security'
import { formatKRW } from '@/types'

export const revalidate = 3600
export const dynamicParams = true

const getCachedBrandRecord = cache(async (query: string) =>
  findFtcBrandRecord(query).catch(() => null)
)

export async function generateStaticParams(): Promise<Array<{ slug: string }>> {
  try {
    const topBrands = await getTopFtcBrandsForSeo(20)
    const seen = new Set<string>()
    const params: Array<{ slug: string }> = []
    for (const b of topBrands) {
      const slug = getBrandCanonicalSlug(b.brandName)
      if (!slug || slug.includes('/') || seen.has(slug)) continue
      seen.add(slug)
      params.push({ slug })
    }
    return params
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

function buildBrandAnalysisNarrative(brand: FtcBrandSummary): {
  storeTrendText: string
  salesTrendText: string
  stabilityText: string
} {
  const bench = brand.industryBenchmark
  const catName = bench?.categoryName || brand.categoryMedium || brand.categoryLarge || '동종 업종'
  const sortedHist = [...(brand.history ?? [])].sort((a, b) => Number(a.year) - Number(b.year))
  const firstHist = sortedHist[0]
  const lastHist = sortedHist[sortedHist.length - 1]

  // 1) 매장 증감 및 폐점·손바뀜 추세 해석
  let storeTrendPart = `${brand.year}년 공정위 등록 기준 ${brand.brandName}의 전국 가맹점은 ${brand.storeCount.toLocaleString()}개`
  if (typeof brand.directStoreCount === 'number') {
    storeTrendPart += `(직영점 ${brand.directStoreCount.toLocaleString()}개 별도)`
  }
  storeTrendPart += `입니다. 최근 1년간 신규 개점은 ${brand.newCount.toLocaleString()}개, 계약 해지·종료는 ${brand.closureCount.toLocaleString()}개(해지 ${brand.cancelCount}·종료 ${brand.endCount})로 가맹점 순증감은 ${brand.newCount - brand.closureCount >= 0 ? '+' : ''}${(brand.newCount - brand.closureCount).toLocaleString()}개입니다.`

  if (sortedHist.length >= 2 && firstHist && lastHist && firstHist.storeCount > 0) {
    const storeDelta = lastHist.storeCount - firstHist.storeCount
    const storePct = Math.round((storeDelta / firstHist.storeCount) * 1000) / 10
    storeTrendPart += ` ${firstHist.year}~${lastHist.year}년 기간 전체 가맹점 수는 ${storeDelta >= 0 ? '+' : ''}${storeDelta.toLocaleString()}개(${storePct >= 0 ? '+' : ''}${storePct}%) 변동했고, 명의변경을 포함한 실질 손바뀜률은 ${brand.turnoverRatePct}% 수준입니다.`
  }
  if (bench && bench.avgClosureRatePct > 0) {
    const diffP = Math.round((brand.closureRatePct - bench.avgClosureRatePct) * 10) / 10
    storeTrendPart += ` 해지·종료율(${brand.closureRatePct}%)은 ${catName} 평균(${bench.avgClosureRatePct}%)보다 ${Math.abs(diffP)}%p ${diffP > 0 ? '높은 편이므로 출점 상권의 생존 경쟁력을 꼼꼼히 봐야 합니다.' : diffP < 0 ? '낮아 상대적으로 안정적인 점포 유지 흐름을 보입니다.' : '비슷한 수준입니다.'}`
  }

  // 2) 매출 변동 및 매장 규모 해석
  const salesHist = sortedHist.filter((h) => h.monthlyAvgSalesWon > 0)
  let salesTrendPart = ''
  if (brand.monthlyAvgSalesWon > 0) {
    salesTrendPart = `공식 가맹점 월평균 매출은 ${formatKRW(brand.monthlyAvgSalesWon)}(연평균 ${formatKRW(brand.annualAvgSalesWon)})입니다.`
    if (salesHist.length >= 2) {
      const sFirst = salesHist[0]
      const sLast = salesHist[salesHist.length - 1]
      const sPct = Math.round(((sLast.monthlyAvgSalesWon - sFirst.monthlyAvgSalesWon) / sFirst.monthlyAvgSalesWon) * 1000) / 10
      salesTrendPart += ` ${sFirst.year}년(${formatKRW(sFirst.monthlyAvgSalesWon)}) 대비 ${sLast.year}년(${formatKRW(sLast.monthlyAvgSalesWon)}) 기준 월평균 매출은 ${sPct >= 0 ? '+' : ''}${sPct}% 변동했습니다.`
    }
    if (bench && bench.avgMonthlySalesWon > 0) {
      const bPct = Math.round(((brand.monthlyAvgSalesWon - bench.avgMonthlySalesWon) / bench.avgMonthlySalesWon) * 100)
      salesTrendPart += ` 동일 ${catName} 업종 평균(${formatKRW(bench.avgMonthlySalesWon)})과 비교하면 ${Math.abs(bPct)}% ${bPct >= 0 ? '높은' : '낮은'} 수준입니다.`
    }
    if (brand.areaMonthlySalesWon > 0) {
      salesTrendPart += ` 3.3㎡(1평)당 월평균 매출은 ${formatKRW(brand.areaMonthlySalesWon)}${brand.estimatedAvgPyeong ? `(평균 약 ${brand.estimatedAvgPyeong}평 추정)` : ''}이므로 계약 전 내 매장의 실평수에 대입해 손익분기점을 계산해야 합니다.`
    }
  } else {
    salesTrendPart = `${brand.brandName}은 가맹점 수 5개 미만이거나 공정위 공시 기준 월평균 매출이 미공시된 상태입니다. 본사로부터 인근 실제 가맹점 5곳 이상의 매출 현황과 서면 예상매출액 산정서를 반드시 확인하세요.`
  }

  // 3) 초기 창업비 및 본사 재무·제재 해석
  let stabilityPart =
    brand.totalStartupCostWon > 0
      ? `공식 초기 창업비(가맹비 ${formatKRW(brand.franchiseFeeWon)} · 교육비 ${formatKRW(brand.educationFeeWon)} · 보증금 ${formatKRW(brand.depositWon)} · 인테리어/기타 ${formatKRW(brand.otherStartupFeeWon)}) 합계는 ${formatKRW(brand.totalStartupCostWon)}입니다.`
      : `초기 가맹금·인테리어 세부 비용이 정보공개서 표에서 일부 미공시되어 있어 견적서 내 별도 공사 내역을 확인해야 합니다.`
  if (bench && bench.avgStartupCostWon > 0 && brand.totalStartupCostWon > 0) {
    const costDiff = Math.round(((brand.totalStartupCostWon - bench.avgStartupCostWon) / bench.avgStartupCostWon) * 100)
    stabilityPart += ` 이는 ${catName} 평균 초기비용(${formatKRW(bench.avgStartupCostWon)}) 대비 ${Math.abs(costDiff)}% ${costDiff >= 0 ? '높은' : '낮은'} 수준이며 점포 임대 보증금·권리금·철거·전기증설은 포함되지 않은 수치입니다.`
  }
  if (brand.hqFinancial) {
    stabilityPart += ` 가맹본부(${brand.hqName})의 최근 회계연도(${brand.hqFinancial.accountingYear}년) 재무 상태는 ${brand.hqFinancial.healthLabel}(매출 ${brand.hqFinancial.salesText}, 영업이익 ${brand.hqFinancial.operatingProfitText}${brand.hqFinancial.debtRatioPct !== null ? `, 부채비율 ${brand.hqFinancial.debtRatioPct}%` : ''})입니다.`
  }
  if (brand.lawViolation) {
    stabilityPart += ` 공정위 공시 법 위반·시정조치 이력은 ${brand.lawViolation.totalCount}건입니다.`
  }

  return {
    storeTrendText: storeTrendPart,
    salesTrendText: salesTrendPart,
    stabilityText: stabilityPart,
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

  const canonicalSlug = getBrandCanonicalSlug(brand.brandName)
  const salesTxt = brand.monthlyAvgSalesWon > 0 ? formatKRW(brand.monthlyAvgSalesWon) : '미공시'
  const costTxt = brand.totalStartupCostWon > 0 ? formatKRW(brand.totalStartupCostWon) : '미공시'
  const canonicalPath = `/brand/${encodeURIComponent(canonicalSlug)}`

  return {
    title: `${canonicalSlug} 창업비용·월평균 매출·폐점률·정보공개서 (${brand.year} 공정위) | 가맹검증`,
    description: `${brand.brandName}(${brand.hqName}) ${brand.year}년 공정위 공식 정보공개서: 전국 가맹점 ${brand.storeCount.toLocaleString()}개, 월평균 매출 ${salesTxt}, 초기 창업비 ${costTxt}, 해지·종료율 ${brand.closureRatePct}%. 로그인 없이 무료 확인.`,
    keywords: [
      `${canonicalSlug} 창업비용`,
      `${canonicalSlug} 매출`,
      `${canonicalSlug} 폐점률`,
      `${canonicalSlug} 정보공개서`,
      `${canonicalSlug} 인테리어`,
      brand.hqName,
    ],
    alternates: {
      canonical: canonicalPath,
    },
    openGraph: {
      title: `${canonicalSlug} 창업비용·매출·폐점률 (${brand.year} 공정위 공식)`,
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

  const canonicalSlug = getBrandCanonicalSlug(brand.brandName)
  // 괄호·영문 병기가 포함된 구 URL이나 별칭(/brand/메가커피)은 짧은 한글 정규 슬러그로 영구 리다이렉트
  if (canonicalSlug && decoded !== canonicalSlug) {
    permanentRedirect(`/brand/${encodeURIComponent(canonicalSlug)}`)
  }

  const peers = await getFtcPeerBrands(brand, 6).catch(() => [])
  const bench = brand.industryBenchmark
  const categoryLabel = bench?.categoryName || brand.categoryMedium || brand.categoryLarge || '프랜차이즈'
  const salesTxt = brand.monthlyAvgSalesWon > 0 ? formatKRW(brand.monthlyAvgSalesWon) : '미공시'
  const costTxt = brand.totalStartupCostWon > 0 ? formatKRW(brand.totalStartupCostWon) : '미공시'
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://www.fc-check.shop'
  const canonicalUrl = `${baseUrl}/brand/${encodeURIComponent(canonicalSlug)}`
  const narrative = buildBrandAnalysisNarrative(brand)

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
          name: canonicalSlug,
          item: canonicalUrl,
        },
      ],
    },
    {
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: `${canonicalSlug} 창업비용·월평균 매출·폐점률 분석 (${brand.year} 공정위 정보공개서)`,
      description: `${brand.brandName}(${brand.hqName}) 전국 가맹점 ${brand.storeCount.toLocaleString()}개, 월평균 매출 ${salesTxt}, 초기 창업비 ${costTxt}, 해지·종료율 ${brand.closureRatePct}% 데이터 분석`,
      mainEntityOfPage: canonicalUrl,
      dateModified: `${brand.year}-12-31`,
      author: {
        '@type': 'Organization',
        name: OPERATOR_INFO.serviceName,
        url: baseUrl,
      },
      publisher: {
        '@type': 'Organization',
        name: OPERATOR_INFO.serviceName,
        url: baseUrl,
        logo: {
          '@type': 'ImageObject',
          url: `${baseUrl}/logo.jpg`,
        },
      },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: [
        {
          '@type': 'Question',
          name: `${canonicalSlug} 초기 창업비용은 얼마인가요?`,
          acceptedAnswer: {
            '@type': 'Answer',
            text: `${brand.year}년 공정거래위원회 정보공개서 기준 ${brand.brandName}의 공식 초기 창업비 합계(가맹비·교육비·보증금·인테리어·기타)는 ${costTxt}입니다. 점포 보증금·권리금과 철거·전기증설 등 별도 공사는 제외된 수치입니다.`,
          },
        },
        {
          '@type': 'Question',
          name: `${canonicalSlug} 가맹점 월평균 매출과 폐점률은 얼마인가요?`,
          acceptedAnswer: {
            '@type': 'Answer',
            text: `공시 기준 전국 가맹점 수는 ${brand.storeCount.toLocaleString()}개이며, 월평균 매출은 ${salesTxt}, 계약 해지·종료율은 ${brand.closureRatePct}%입니다.`,
          },
        },
        {
          '@type': 'Question',
          name: `${canonicalSlug} 본사(${brand.hqName})의 재무 및 법 위반 이력은 어떤가요?`,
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
          <span className="text-[#F59E0B] font-semibold">{canonicalSlug}</span>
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
              <p className="text-sm text-[#9CA3AF] mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="inline-flex items-center gap-1.5">
                  <Building2 size={14} className="text-[#F59E0B]" />
                  가맹본부: <strong className="text-white">{brand.hqName}</strong>
                </span>
                <span className="text-[#717784]">·</span>
                <span className="text-xs text-emerald-300 font-semibold">로그인 없이 무료 조회</span>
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

          {/* 핵심 4개 KPI (공통 MetricCard 컴포넌트 사용) */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-6">
            <MetricCard
              label="전국 가맹점 수"
              icon={<Store size={13} className="text-[#F59E0B] shrink-0" />}
              value={`${brand.storeCount.toLocaleString()}개`}
              subtext={
                typeof brand.directStoreCount === 'number'
                  ? `직영 ${brand.directStoreCount.toLocaleString()}개 · 신규 +${brand.newCount.toLocaleString()}`
                  : `신규 개점 +${brand.newCount.toLocaleString()}개`
              }
              source={`공정위 ${brand.year} 공시`}
              criteriaLink={{ label: '지역 분포', href: '#ftc-insights' }}
            />

            <MetricCard
              label="공식 월평균 매출"
              icon={<TrendingUp size={13} className="text-[#F59E0B] shrink-0" />}
              value={salesTxt}
              tone="accent"
              statusBadge={
                salesDiffPct !== null
                  ? {
                      level: salesDiffPct >= 0 ? 'safe' : salesDiffPct <= -20 ? 'danger' : 'caution',
                      label: `업종 ${salesDiffPct >= 0 ? `+${salesDiffPct}` : salesDiffPct}%`,
                    }
                  : undefined
              }
              subtext={
                bench && bench.avgMonthlySalesWon > 0
                  ? `${categoryLabel} 평균 ${formatKRW(bench.avgMonthlySalesWon)}`
                  : '연매출 12개월 환산'
              }
              source={`공정위 ${brand.year} 공시`}
              criteriaLink={{ label: '매출 추세', href: '#ftc-insights' }}
            />

            <MetricCard
              label="공식 초기 창업비"
              icon={<Wallet size={13} className="text-[#F59E0B] shrink-0" />}
              value={costTxt}
              subtext="가맹·교육·보증·인테리어·기타"
              source={`공정위 ${brand.year} 공시`}
              criteriaLink={{ label: '평당 비용', href: '#ftc-insights' }}
            />

            <MetricCard
              label="해지 · 종료율"
              icon={<AlertTriangle size={13} className="text-[#F59E0B] shrink-0" />}
              value={`${brand.closureRatePct}%`}
              tone={
                brand.closureRatePct >= 12
                  ? 'danger'
                  : brand.closureRatePct >= 6
                  ? 'caution'
                  : 'positive'
              }
              statusBadge={{
                level:
                  brand.closureRatePct >= 12
                    ? 'danger'
                    : brand.closureRatePct >= 6
                    ? 'caution'
                    : 'safe',
                label:
                  brand.closureRatePct >= 12
                    ? '위험'
                    : brand.closureRatePct >= 6
                    ? '주의'
                    : '안정',
              }}
              subtext={bench ? `업종 평균 ${bench.avgClosureRatePct}%` : `해지·종료 ${brand.closureCount}개`}
              source={`공정위 ${brand.year} 공시`}
              criteriaLink={{ label: '해석 보기', href: '#brand-interpretation' }}
            />
          </div>
          {/* 데이터 출처 및 기준연도 명시 */}
          <div className="mt-4 pt-3 border-t border-white/8 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#9CA3AF]">
            <span className="inline-flex items-center gap-1.5">
              <FileCheck2 size={13} className="text-[#F59E0B]" />
              출처: <strong className="text-[#CBD5E1]">{FTC_DATA_SOURCE_LABEL}</strong> ({brand.year}년 사업기준 공시)
            </span>
            <span>
              ※ 전국 가맹점 수({brand.storeCount.toLocaleString()}개)는 직영점을 제외한 가맹계약 매장 수 기준입니다.
            </span>
          </div>
        </header>

        {/* 브랜드별 수치 기반 고유 해석 리포트 */}
        <section id="brand-interpretation" className="bg-[#13151C] border border-white/10 rounded-2xl p-5 sm:p-7 space-y-4">
          <div>
            <p className="text-[11px] font-black tracking-wider text-[#F59E0B] uppercase mb-1">
              DATA INTERPRETATION
            </p>
            <h2 className="text-base sm:text-lg font-extrabold text-white">
              {canonicalSlug} 공정위 공시 수치 핵심 해석
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 text-xs sm:text-[13px] text-[#CBD5E1] leading-relaxed break-keep">
            <div className="bg-[#0B0C10] border border-white/8 rounded-xl p-4 space-y-1.5">
              <p className="text-xs font-bold text-[#F59E0B]">1. 매장 증감 · 폐점률 추세</p>
              <p>{narrative.storeTrendText}</p>
            </div>
            <div className="bg-[#0B0C10] border border-white/8 rounded-xl p-4 space-y-1.5">
              <p className="text-xs font-bold text-[#F59E0B]">2. 매출 변동 · 평당 효율</p>
              <p>{narrative.salesTrendText}</p>
            </div>
            <div className="bg-[#0B0C10] border border-white/8 rounded-xl p-4 space-y-1.5">
              <p className="text-xs font-bold text-[#F59E0B]">3. 초기 투자 · 본사 안정성</p>
              <p>{narrative.stabilityText}</p>
            </div>
          </div>
        </section>

        {/* 공정위 심층 지표 (3개년 추세 · 평당 시뮬레이터 · 시/도 분포 · 인테리어 · 본사 재무 · 법 위반) */}
        <section id="ftc-insights" className="bg-[#13151C] border border-white/10 rounded-2xl p-5 sm:p-7">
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

        {/* 브랜드별 무료 창업 조건 · 정책자금 · 계약 검토 신청 */}
        <ConsultationLeadCard
          sourceChannel="brand"
          brandName={brand.brandName}
          compact
        />

        <FunnelTracker
          event="brand_view"
          params={{
            brand_name: brand.brandName,
            category: categoryLabel,
            channel: 'brand_detail',
          }}
        />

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
                  href={buildBrandDetailHref(p.brandName)}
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
      <SiteFooter />
    </div>
  )
}
