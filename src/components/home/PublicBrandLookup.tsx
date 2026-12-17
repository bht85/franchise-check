'use client'

import { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import {
  Search,
  Building2,
  Loader2,
  ArrowRight,
  Calculator,
  ShieldCheck,
  TrendingUp,
  Store,
  AlertTriangle,
  Layers,
  ChevronDown,
  X,
} from 'lucide-react'
import { formatKRW } from '@/types'
import type { FtcBrandSummary } from '@/lib/ftc-api'
import { buildBrandDetailHref, getBrandCanonicalSlug } from '@/lib/brand-slug'
import { trackFunnelEvent } from '@/lib/analytics'
import FtcDeepInsights from '@/components/ftc/FtcDeepInsights'

const POPULAR_BRANDS = [
  '메가커피',
  '컴포즈커피',
  '빽다방',
  '교촌치킨',
  '비비큐',
  '엽떡',
  '맘스터치',
  '요아정',
] as const

function CompareBarRow({
  label,
  brandValueText,
  avgValueText,
  brandRaw,
  avgRaw,
  lowerIsBetter = false,
  categoryName,
}: {
  label: string
  brandValueText: string
  avgValueText: string
  brandRaw: number
  avgRaw: number
  lowerIsBetter?: boolean
  categoryName: string
}) {
  const maxVal = Math.max(brandRaw, avgRaw, 1)
  const brandPct = Math.max(6, Math.min(100, Math.round((brandRaw / maxVal) * 100)))
  const avgPct = Math.max(6, Math.min(100, Math.round((avgRaw / maxVal) * 100)))

  let badgeText = `${categoryName} 평균 수준`
  let badgeCls = 'bg-white/8 text-[#CBD5E1] border-white/12'

  if (avgRaw > 0 && brandRaw >= 0) {
    const diffPct = Math.round(((brandRaw - avgRaw) / avgRaw) * 100)
    if (Math.abs(diffPct) >= 5) {
      const isFavorable = lowerIsBetter ? diffPct < 0 : diffPct > 0
      const sign = diffPct > 0 ? `+${diffPct}%` : `${diffPct}%`
      badgeText = `업종 평균 대비 ${sign}`
      badgeCls = isFavorable
        ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
        : 'bg-[#F59E0B]/15 text-[#FBBF24] border-[#F59E0B]/30'
    }
  }

  return (
    <div className="bg-[#0B0C10]/80 border border-white/8 rounded-xl p-3.5 sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
        <span className="text-xs sm:text-sm font-bold text-[#F8FAFC]">{label}</span>
        <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border tabular-nums ${badgeCls}`}>
          {badgeText}
        </span>
      </div>

      <div className="space-y-2">
        <div>
          <div className="flex justify-between text-xs mb-1">
            <span className="font-semibold text-[#F59E0B]">선택 브랜드</span>
            <span className="font-extrabold text-white tabular-nums">{brandValueText}</span>
          </div>
          <div className="h-2 rounded-full bg-white/8 overflow-hidden">
            <div
              className="h-full rounded-full bg-[#F59E0B] transition-all duration-300"
              style={{ width: `${brandPct}%` }}
            />
          </div>
        </div>

        <div>
          <div className="flex justify-between text-xs mb-1">
            <span className="text-[#8E95A2]">{categoryName} 업종 평균</span>
            <span className="font-semibold text-[#9CA3AF] tabular-nums">{avgValueText}</span>
          </div>
          <div className="h-2 rounded-full bg-white/8 overflow-hidden">
            <div
              className="h-full rounded-full bg-white/30 transition-all duration-300"
              style={{ width: `${avgPct}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  )
}

interface PublicBrandLookupProps {
  initialBrand?: FtcBrandSummary | null
}

export default function PublicBrandLookup({ initialBrand = null }: PublicBrandLookupProps) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<FtcBrandSummary[]>([])
  const [isSearching, setIsSearching] = useState(false)
  const [showDropdown, setShowDropdown] = useState(false)
  const [selected, setSelected] = useState<FtcBrandSummary | null>(initialBrand)
  const [detailFailedKey, setDetailFailedKey] = useState<string | null>(null)
  const [activeChip, setActiveChip] = useState<string>('메가커피')
  const [showMobileDetails, setShowMobileDetails] = useState(false)
  const [isChipLoading, setIsChipLoading] = useState(!initialBrand)
  const boxRef = useRef<HTMLDivElement | null>(null)
  const skipNextSearchRef = useRef(false)
  const detailCacheRef = useRef<Map<string, FtcBrandSummary>>(new Map())
  const searchCacheRef = useRef<Map<string, FtcBrandSummary[]>>(new Map())

  useEffect(() => {
    if (initialBrand) {
      detailCacheRef.current.set('메가커피', initialBrand)
      detailCacheRef.current.set(`${initialBrand.brandName}::${initialBrand.hqName}`, initialBrand)
      detailCacheRef.current.set(initialBrand.brandName, initialBrand)
    }
  }, [initialBrand])

  const selectedKey = selected ? `${selected.brandName}::${selected.hqName}` : null
  const loadingDetail = Boolean(
    selected && selected.regionalStores === undefined && detailFailedKey !== selectedKey
  )

  // 선택된 브랜드의 지역별 매장·직영점 분포를 상세 API로 비동기 보강 (클라이언트 캐시 우선)
  useEffect(() => {
    if (!selected || selected.regionalStores !== undefined || !selectedKey) {
      return
    }
    const cachedDetail =
      detailCacheRef.current.get(selectedKey) ?? detailCacheRef.current.get(selected.brandName)
    if (cachedDetail && cachedDetail.regionalStores !== undefined) {
      Promise.resolve().then(() => setSelected(cachedDetail))
      return
    }
    let cancelled = false
    const targetKey = selectedKey
    const targetBrand = selected.brandName
    const targetHq = selected.hqName
    ;(async () => {
      try {
        const params = new URLSearchParams({ brand: targetBrand })
        if (targetHq) params.set('hq', targetHq)
        const res = await fetch(`/api/ftc/brands/detail?${params.toString()}`)
        if (!res.ok || cancelled) {
          if (!cancelled) setDetailFailedKey(targetKey)
          return
        }
        const data = (await res.json()) as { brand?: FtcBrandSummary | null }
        if (!cancelled) {
          if (data.brand) {
            const enriched = data.brand
            detailCacheRef.current.set(targetKey, enriched)
            detailCacheRef.current.set(enriched.brandName, enriched)
            setSelected((prev) =>
              prev && `${prev.brandName}::${prev.hqName}` === targetKey
                ? {
                    ...enriched,
                    regionalStores: enriched.regionalStores ?? [],
                    interiorCost: enriched.interiorCost ?? null,
                    hqFinancial: enriched.hqFinancial ?? null,
                    lawViolation: enriched.lawViolation ?? null,
                  }
                : prev
            )
          } else {
            setDetailFailedKey(targetKey)
          }
        }
      } catch {
        if (!cancelled) setDetailFailedKey(targetKey)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [selected, selectedKey])

  // SSR 초기 브랜드가 없을 때만 1건 로드 (단일 /detail 호출로 2단계 왕복 제거)
  useEffect(() => {
    if (initialBrand) return
    let cancelled = false
    ;(async () => {
      try {
        const res = await fetch(`/api/ftc/brands/detail?brand=${encodeURIComponent('메가커피')}`)
        if (!res.ok || cancelled) return
        const data = (await res.json()) as { brand?: FtcBrandSummary | null }
        if (!cancelled && data.brand) {
          detailCacheRef.current.set('메가커피', data.brand)
          detailCacheRef.current.set(data.brand.brandName, data.brand)
          setSelected(data.brand)
        }
      } catch {
        // 무시
      } finally {
        if (!cancelled) setIsChipLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [initialBrand])

  useEffect(() => {
    if (skipNextSearchRef.current) {
      skipNextSearchRef.current = false
      return
    }
    const q = query.trim()
    if (!q) return
    const cachedSearch = searchCacheRef.current.get(q.toLowerCase())
    if (cachedSearch) {
      Promise.resolve().then(() => {
        setResults(cachedSearch)
        setShowDropdown(true)
      })
      return
    }
    const timer = setTimeout(async () => {
      setIsSearching(true)
      try {
        const res = await fetch(`/api/ftc/brands/search?q=${encodeURIComponent(q)}&limit=7`)
        if (res.ok) {
          const data = (await res.json()) as { brands?: FtcBrandSummary[] }
          const items = data.brands ?? []
          searchCacheRef.current.set(q.toLowerCase(), items)
          setResults(items)
          setShowDropdown(true)
          trackFunnelEvent('brand_search', { query: q, count: items.length, channel: 'home' })
        }
      } catch {
        setResults([])
      } finally {
        setIsSearching(false)
      }
    }, 240)
    return () => clearTimeout(timer)
  }, [query])

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) {
        setShowDropdown(false)
      }
    }
    document.addEventListener('mousedown', onOutside)
    return () => document.removeEventListener('mousedown', onOutside)
  }, [])

  const handleQuickChip = async (keyword: string) => {
    setActiveChip(keyword)
    skipNextSearchRef.current = true
    setQuery(keyword)
    setShowDropdown(false)
    trackFunnelEvent('brand_search', { query: keyword, channel: 'home_chip' })

    const cached = detailCacheRef.current.get(keyword)
    if (cached) {
      setSelected(cached)
      trackFunnelEvent('brand_view', { brand_name: cached.brandName, channel: 'home_chip' })
      return
    }

    setIsChipLoading(true)
    try {
      const res = await fetch(`/api/ftc/brands/detail?brand=${encodeURIComponent(keyword)}`)
      if (res.ok) {
        const data = (await res.json()) as { brand?: FtcBrandSummary | null }
        if (data.brand) {
          detailCacheRef.current.set(keyword, data.brand)
          detailCacheRef.current.set(data.brand.brandName, data.brand)
          detailCacheRef.current.set(`${data.brand.brandName}::${data.brand.hqName}`, data.brand)
          setSelected(data.brand)
          trackFunnelEvent('brand_view', { brand_name: data.brand.brandName, channel: 'home_chip' })
        }
      }
    } catch {
      // 무시
    } finally {
      setIsChipLoading(false)
    }
  }

  const handleSelect = (item: FtcBrandSummary) => {
    skipNextSearchRef.current = true
    setSelected(item)
    setQuery(item.brandName)
    setActiveChip('')
    setShowDropdown(false)
    trackFunnelEvent('brand_view', { brand_name: item.brandName, channel: 'home_search' })
  }

  const bench = selected?.industryBenchmark

  return (
    <div
      id="brand-lookup"
      ref={boxRef}
      className="mt-4 sm:mt-6 rounded-2xl sm:rounded-3xl bg-[#13151C] border border-[#F59E0B]/30 p-4 sm:p-8 shadow-[0_24px_60px_-24px_rgba(0,0,0,0.85)]"
    >
      {/* 상단 타이틀 & 검색창 */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3 sm:gap-4 mb-4 sm:mb-5">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 sm:py-1 rounded-full bg-[#F59E0B]/15 border border-[#F59E0B]/30 text-[11px] font-bold text-[#F59E0B] mb-2">
            <Building2 size={12} />
            <span>공정위 2025 공식 정보공개서</span>
            <span className="hidden sm:inline">· 로그인 없이 11,724개 브랜드 즉시 조회</span>
          </div>
          <h2 className="text-lg sm:text-2xl font-extrabold text-white tracking-tight break-keep">
            관심 브랜드의 <span className="text-[#F59E0B]">공식 매출·폐점률</span>을 바로 확인해 보세요
          </h2>
        </div>

        {/* 검색 입력창 */}
        <div className="relative w-full lg:w-[360px] shrink-0">
          <div className="relative flex items-center">
            <Search size={16} className="absolute left-3.5 text-[#F59E0B] pointer-events-none" />
            <input
              type="text"
              value={query}
              onFocus={() => {
                if (results.length > 0) setShowDropdown(true)
              }}
              onChange={(e) => {
                const v = e.target.value
                setQuery(v)
                setActiveChip('')
                if (!v.trim()) {
                  setResults([])
                  setShowDropdown(false)
                }
              }}
              placeholder="브랜드명 검색 (예: 메가커피, 엽떡, 요아정)"
              className="w-full bg-[#0B0C10] border border-white/15 rounded-xl pl-10 pr-9 py-3 text-sm font-medium text-[#F8FAFC] focus:border-[#F59E0B] focus:ring-2 focus:ring-[#F59E0B]/20 focus:outline-none placeholder:text-[#6B7280]"
            />
            {isSearching ? (
              <Loader2 size={15} className="absolute right-3.5 text-[#F59E0B] animate-spin" />
            ) : query ? (
              <button
                type="button"
                aria-label="검색어 지우기"
                onClick={() => {
                  setQuery('')
                  setResults([])
                  setShowDropdown(false)
                }}
                className="absolute right-3 text-[#6B7280] hover:text-white cursor-pointer"
              >
                <X size={15} />
              </button>
            ) : null}
          </div>

          {/* 자동완성 드롭다운 */}
          {showDropdown && results.length > 0 && (
            <div className="absolute left-0 right-0 z-30 mt-1.5 bg-[#161820] border border-white/15 rounded-xl shadow-2xl overflow-hidden max-h-72 overflow-y-auto divide-y divide-white/8">
              {results.map((item, idx) => (
                <button
                  key={`${item.brandName}-${item.hqName}-${idx}`}
                  type="button"
                  onClick={() => handleSelect(item)}
                  className="w-full text-left px-3.5 py-2.5 hover:bg-white/8 transition-colors flex items-center justify-between gap-3 cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs sm:text-sm font-bold text-[#F8FAFC] truncate">
                        {item.brandName}
                      </span>
                      {item.categoryMedium && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/8 text-[#9CA3AF] shrink-0">
                          {item.categoryMedium}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-[#717784] truncate">{item.hqName}</p>
                  </div>
                  <div className="text-right shrink-0 text-[11px] tabular-nums">
                    <p className="font-semibold text-[#CBD5E1]">{item.storeCount.toLocaleString()}개점</p>
                    {item.monthlyAvgSalesWon > 0 && (
                      <p className="text-[#F59E0B]">월 {formatKRW(item.monthlyAvgSalesWon)}</p>
                    )}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 인기 브랜드 원탭 칩 */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-2 mb-4">
        <span className="text-xs font-semibold text-[#9CA3AF] shrink-0 mr-1">자주 찾는 브랜드:</span>
        {POPULAR_BRANDS.map((chip) => {
          const isActive = activeChip === chip
          return (
            <button
              key={chip}
              type="button"
              onClick={() => handleQuickChip(chip)}
              className={`px-3.5 py-1.5 min-h-[34px] rounded-full text-xs sm:text-[13px] font-semibold whitespace-nowrap transition-all cursor-pointer border ${
                isActive
                  ? 'bg-[#F59E0B] text-[#0B0C10] border-[#F59E0B] font-bold'
                  : 'bg-[#0B0C10] text-[#CBD5E1] border-white/12 hover:border-[#F59E0B]/40 hover:text-white'
              }`}
            >
              {chip}
            </button>
          )
        })}
      </div>

      {/* 선택된 브랜드 스코어카드 + 동종 업종 평균 비교 */}
      {isChipLoading && !selected ? (
        <div className="py-12 flex items-center justify-center gap-2 text-sm text-[#9CA3AF]">
          <Loader2 size={18} className="text-[#F59E0B] animate-spin" />
          공정거래위원회 공식 데이터를 불러오는 중입니다...
        </div>
      ) : selected ? (
        <div className="space-y-4">
          {/* 브랜드 헤더 바 */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-white/10">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href={buildBrandDetailHref(selected.brandName)}
                  className="group inline-flex items-center gap-1.5"
                >
                  <h3 className="text-lg sm:text-xl font-extrabold text-white group-hover:text-[#F59E0B] transition-colors">
                    {selected.brandName}
                  </h3>
                  <ArrowRight size={15} className="text-[#F59E0B] group-hover:translate-x-0.5 transition-transform" />
                </Link>
                {(selected.categoryMedium || selected.categoryLarge) && (
                  <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-white/8 text-[#CBD5E1] border border-white/10">
                    {selected.categoryMedium || selected.categoryLarge}
                    {bench ? ` (${bench.brandCount.toLocaleString()}개 브랜드 비교)` : ''}
                  </span>
                )}
              </div>
              <p className="text-xs text-[#8E95A2] mt-0.5">
                가맹본부: {selected.hqName} · 출처: 공정거래위원회 정보공개서 ({selected.year}년 공시 기준 · 직영 별도)
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {selected.closureRatePct >= 10 && (
                <span className="inline-flex items-center gap-1 text-xs font-bold text-rose-300 bg-rose-500/15 border border-rose-500/30 px-3 py-1 rounded-full">
                  <AlertTriangle size={13} />
                  연간 해지·종료율 {selected.closureRatePct}% 주의
                </span>
              )}
              <Link
                href={buildBrandDetailHref(selected.brandName)}
                className="text-xs font-bold text-[#F59E0B] hover:text-[#FBBF24] bg-[#F59E0B]/10 border border-[#F59E0B]/30 px-2.5 py-1 rounded-lg transition-colors"
              >
                상세 보기 →
              </Link>
              <Link
                href={`/compare?brands=${encodeURIComponent(selected.brandName)}&peers=1`}
                className="text-xs font-bold text-[#CBD5E1] hover:text-white bg-white/6 border border-white/12 px-2.5 py-1 rounded-lg transition-colors"
              >
                비교표 →
              </Link>
            </div>
          </div>

          {/* 4대 공식 지표 요약 (클릭 시 상세·비교표 즉시 이동) */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
            <Link
              href={buildBrandDetailHref(selected.brandName)}
              className="group bg-[#0B0C10] border border-white/12 hover:border-[#F59E0B]/50 rounded-xl sm:rounded-2xl p-3 sm:p-4 transition-colors block"
            >
              <div className="flex items-center justify-between gap-1 text-[11px] sm:text-xs text-[#9CA3AF] mb-1">
                <span className="flex items-center gap-1.5">
                  <Store size={13} className="text-[#F59E0B] shrink-0" />
                  전국 가맹점 수
                </span>
                <span className="text-[10px] text-[#717784] group-hover:text-[#F59E0B]">상세 →</span>
              </div>
              <p className="text-base sm:text-xl font-extrabold text-white tabular-nums">
                {selected.storeCount.toLocaleString()}개
              </p>
              <p className="hidden sm:block text-xs text-[#9CA3AF] mt-1 tabular-nums leading-snug break-keep">
                신규 +{selected.newCount.toLocaleString()} · 명의변경 {selected.transferCount.toLocaleString()}
              </p>
            </Link>

            <Link
              href={buildBrandDetailHref(selected.brandName)}
              className="group bg-[#0B0C10] border border-white/12 hover:border-[#F59E0B]/50 rounded-xl sm:rounded-2xl p-3 sm:p-4 transition-colors block"
            >
              <div className="flex items-center justify-between gap-1 text-[11px] sm:text-xs text-[#9CA3AF] mb-1">
                <span className="flex items-center gap-1.5">
                  <AlertTriangle size={13} className="text-[#F59E0B] shrink-0" />
                  연간 해지·종료율
                </span>
                <span className="text-[10px] text-[#717784] group-hover:text-[#F59E0B]">상세 →</span>
              </div>
              <p
                className={`text-base sm:text-xl font-extrabold tabular-nums ${
                  selected.closureRatePct >= 12
                    ? 'text-rose-400'
                    : selected.closureRatePct >= 6
                    ? 'text-[#F59E0B]'
                    : 'text-emerald-400'
                }`}
              >
                {selected.closureRatePct}%
              </p>
              <p className="hidden sm:block text-xs text-[#9CA3AF] mt-1 tabular-nums leading-snug">
                해지 {selected.cancelCount} · 종료 {selected.endCount}개
              </p>
            </Link>

            <Link
              href={buildBrandDetailHref(selected.brandName)}
              className="group bg-[#0B0C10] border border-white/12 hover:border-[#F59E0B]/50 rounded-xl sm:rounded-2xl p-3 sm:p-4 transition-colors block"
            >
              <div className="flex items-center justify-between gap-1 text-[11px] sm:text-xs text-[#9CA3AF] mb-1">
                <span className="flex items-center gap-1.5">
                  <TrendingUp size={13} className="text-[#F59E0B] shrink-0" />
                  공식 월평균 매출
                </span>
                <span className="text-[10px] text-[#717784] group-hover:text-[#F59E0B]">상세 →</span>
              </div>
              <p className="text-base sm:text-xl font-extrabold text-[#F59E0B] tabular-nums">
                {selected.monthlyAvgSalesWon > 0 ? formatKRW(selected.monthlyAvgSalesWon) : '미공시'}
              </p>
              <p className="hidden sm:block text-xs text-[#9CA3AF] mt-1 tabular-nums leading-snug">
                {selected.annualAvgSalesWon > 0
                  ? `연평균 ${formatKRW(selected.annualAvgSalesWon)}`
                  : '직영 또는 5개점 미만'}
              </p>
            </Link>

            <Link
              href={`/compare?brands=${encodeURIComponent(selected.brandName)}&peers=1`}
              className="group bg-[#0B0C10] border border-white/12 hover:border-[#F59E0B]/50 rounded-xl sm:rounded-2xl p-3 sm:p-4 transition-colors block"
            >
              <div className="flex items-center justify-between gap-1 text-[11px] sm:text-xs text-[#9CA3AF] mb-1">
                <span className="flex items-center gap-1.5">
                  <ShieldCheck size={13} className="text-[#F59E0B] shrink-0" />
                  공식 초기 창업비
                </span>
                <span className="text-[10px] text-[#717784] group-hover:text-[#F59E0B]">비교 →</span>
              </div>
              <p className="text-base sm:text-xl font-extrabold text-white tabular-nums">
                {selected.totalStartupCostWon > 0 ? formatKRW(selected.totalStartupCostWon) : '미공시'}
              </p>
              <p className="hidden sm:block text-xs text-[#9CA3AF] mt-1 leading-snug break-keep">
                업종 브랜드 나란히 비교하기
              </p>
            </Link>
          </div>

          {/* 모바일 전용: 상세 비교 그래프·재무·지역 분포 접기/펼치기 (PC에서는 항상 노출) */}
          <button
            type="button"
            onClick={() => setShowMobileDetails((prev) => !prev)}
            className="md:hidden w-full py-2.5 px-3.5 rounded-xl bg-[#0B0C10] border border-white/12 text-xs font-bold text-[#CBD5E1] hover:text-white flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <span>
              {showMobileDetails
                ? '업종 평균 · 재무 · 지역 분포 접기'
                : '업종 평균 비교 · 본사 재무 · 지역 분포 더보기'}
            </span>
            <ChevronDown
              size={14}
              className={`text-[#F59E0B] transition-transform ${showMobileDetails ? 'rotate-180' : ''}`}
            />
          </button>

          <div className={showMobileDetails ? 'space-y-4' : 'hidden md:block space-y-4'}>
            {/* 동종 업종 평균 대비 3대 비교 그래프 */}
            {bench && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 sm:gap-3">
                {selected.monthlyAvgSalesWon > 0 && bench.avgMonthlySalesWon > 0 && (
                  <CompareBarRow
                    label="월평균 매출 비교"
                    brandValueText={formatKRW(selected.monthlyAvgSalesWon)}
                    avgValueText={formatKRW(bench.avgMonthlySalesWon)}
                    brandRaw={selected.monthlyAvgSalesWon}
                    avgRaw={bench.avgMonthlySalesWon}
                    categoryName={bench.categoryName}
                  />
                )}
                <CompareBarRow
                  label="해지·종료(폐점)율 비교"
                  brandValueText={`${selected.closureRatePct}%`}
                  avgValueText={`${bench.avgClosureRatePct}%`}
                  brandRaw={selected.closureRatePct}
                  avgRaw={bench.avgClosureRatePct}
                  lowerIsBetter
                  categoryName={bench.categoryName}
                />
                {selected.totalStartupCostWon > 0 && bench.avgStartupCostWon > 0 && (
                  <CompareBarRow
                    label="초기 창업비용 비교"
                    brandValueText={formatKRW(selected.totalStartupCostWon)}
                    avgValueText={formatKRW(bench.avgStartupCostWon)}
                    brandRaw={selected.totalStartupCostWon}
                    avgRaw={bench.avgStartupCostWon}
                    lowerIsBetter
                    categoryName={bench.categoryName}
                  />
                )}
              </div>
            )}

            {/* 3개년 추세 · 평당 매출 내 평수 환산 · 시/도별 가맹/직영 분포 */}
            <FtcDeepInsights
              key={`${selected.brandName}::${selected.hqName}`}
              brandName={selected.brandName}
              businessStartDate={selected.businessStartDate}
              hqRepName={selected.hqRepName}
              majorProducts={selected.majorProducts}
              storeCount={selected.storeCount}
              directStoreCount={selected.directStoreCount}
              newCount={selected.newCount}
              closureCount={selected.closureCount}
              transferCount={selected.transferCount}
              turnoverCount={selected.turnoverCount}
              turnoverRatePct={selected.turnoverRatePct}
              monthlyAvgSalesWon={selected.monthlyAvgSalesWon}
              areaMonthlySalesWon={selected.areaMonthlySalesWon}
              estimatedAvgPyeong={selected.estimatedAvgPyeong}
              history={selected.history}
              regionalStores={selected.regionalStores}
              interiorCost={selected.interiorCost}
              hqFinancial={selected.hqFinancial}
              lawViolation={selected.lawViolation}
              loadingRegional={loadingDetail}
            />
          </div>

          {/* 세부 창업비 구성 안내 + 원탭 다음 행동 CTA 2종 */}
          <div className="pt-1 sm:pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="hidden sm:block text-xs text-[#8E95A2] tabular-nums break-keep">
              {selected.totalStartupCostWon > 0 ? (
                <>
                  세부 등록비: 가맹비 {formatKRW(selected.franchiseFeeWon)} · 교육비{' '}
                  {formatKRW(selected.educationFeeWon)} · 보증금 {formatKRW(selected.depositWon)} · 기타(인테리어·장비){' '}
                  {formatKRW(selected.otherStartupFeeWon)}
                </>
              ) : (
                '정보공개서 평균 수치와 본사 상담 시 제시받은 예상 조건이 일치하는지 계약 전 반드시 교차 검증하세요.'
              )}
            </p>

            <div className="flex flex-col sm:flex-row gap-2 sm:gap-2.5 shrink-0">
              <Link
                href={buildBrandDetailHref(selected.brandName)}
                className="sm:order-1 inline-flex items-center justify-center gap-1.5 px-4 py-3 sm:py-2.5 rounded-xl bg-[#F59E0B] text-[#0B0C10] text-xs sm:text-sm font-extrabold hover:bg-[#FBBF24] transition-all whitespace-nowrap"
              >
                {getBrandCanonicalSlug(selected.brandName)} 공개 상세 보기 (무료)
                <ArrowRight size={15} />
              </Link>
              <div className="grid grid-cols-2 sm:flex gap-2 sm:gap-2.5 sm:order-2">
                <Link
                  href={`/compare?brands=${encodeURIComponent(selected.brandName)}&peers=1`}
                  className="inline-flex items-center justify-center gap-1.5 px-3 sm:px-4 py-2.5 rounded-xl bg-[#0B0C10] border border-white/18 text-xs sm:text-sm font-bold text-[#F8FAFC] hover:border-[#F59E0B] hover:text-[#F59E0B] transition-all whitespace-nowrap"
                >
                  <Layers size={14} className="text-[#F59E0B]" />
                  경쟁사 비교
                </Link>
                <Link
                  href={`/tools?brand=${encodeURIComponent(selected.brandName)}`}
                  className="inline-flex items-center justify-center gap-1.5 px-3 sm:px-4 py-2.5 rounded-xl bg-[#0B0C10] border border-[#F59E0B]/40 text-xs sm:text-sm font-bold text-[#F8FAFC] hover:border-[#F59E0B] hover:text-[#F59E0B] transition-all whitespace-nowrap"
                >
                  <Calculator size={14} className="text-[#F59E0B]" />
                  실수익 계산
                </Link>
              </div>
              <Link
                href={`/session/new?brand=${encodeURIComponent(selected.brandName)}&hq=${encodeURIComponent(selected.hqName)}`}
                className="sm:order-3 inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/6 border border-white/12 text-xs font-bold text-[#CBD5E1] hover:border-[#F59E0B] hover:text-[#F59E0B] transition-all whitespace-nowrap"
              >
                맞춤 계약 검증 (로그인)
              </Link>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}
