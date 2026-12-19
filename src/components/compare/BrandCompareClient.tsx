'use client'

import { useState, useEffect, useRef, useMemo } from 'react'
import Link from 'next/link'
import {
  Search,
  Plus,
  X,
  Loader2,
  Share2,
  Check,
  Copy,
  Calculator,
  ArrowRight,
  Trophy,
  AlertTriangle,
  ShieldAlert,
  CheckCircle2,
  TrendingUp,
  TrendingDown,
  RotateCcw,
  Bookmark,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react'
import { formatKRW } from '@/types'
import type { FtcBrandSummary } from '@/lib/ftc-api'
import type { SavedCompareEntry } from '@/lib/user-matching'
import { useClientPersonalizationState } from '@/lib/use-client-personalization'
import PersonalizationNotice from '@/components/ui/PersonalizationNotice'
import MetricCard from '@/components/ui/MetricCard'
import { useLoginHref } from '@/lib/use-login-href'
import { trackFunnelEvent } from '@/lib/analytics'

interface BrandCompareClientProps {
  isLoggedIn?: boolean
  savedCompares?: SavedCompareEntry[]
  sessionBrands?: string[]
  initialDefaultBrands?: FtcBrandSummary[]
}

const BATTLE_PRESETS: Array<{ label: string; brands: string[] }> = [
  { label: '저가커피 4대장', brands: ['메가커피', '컴포즈커피', '빽다방', '더벤티'] },
  { label: '치킨 BIG 4', brands: ['교촌치킨', '비에이치씨', '비비큐', '푸라닭'] },
  { label: '떡볶이 3대장', brands: ['엽떡', '신전떡볶이', '응떡'] },
  { label: '버거 · 샌드위치', brands: ['맘스터치', '프랭크버거', '써브웨이'] },
  { label: '디저트 · 아이스크림', brands: ['요아정', '설빙', '배스킨라빈스'] },
]

function formatLaunchYears(raw?: string): string {
  if (!raw) return '미상'
  const digits = raw.replace(/[^0-9]/g, '')
  if (digits.length < 4) return '미상'
  const yr = Number(digits.slice(0, 4))
  if (!Number.isFinite(yr) || yr < 1950) return '미상'
  const years = Math.max(1, new Date().getFullYear() - yr + 1)
  return `${yr}년 (${years}년차)`
}

function getSalesGrowthPct(b: FtcBrandSummary): { pct: number; span: string } | null {
  const pts = (b.history ?? [])
    .filter((h) => h.monthlyAvgSalesWon > 0)
    .sort((x, y) => Number(x.year) - Number(y.year))
  if (pts.length < 2) return null
  const first = pts[0]
  const last = pts[pts.length - 1]
  const pct = Math.round(
    ((last.monthlyAvgSalesWon - first.monthlyAvgSalesWon) / first.monthlyAvgSalesWon) * 100
  )
  return { pct, span: `${first.year}→${last.year}` }
}

function getSalesToCostRatio(b: FtcBrandSummary): number | null {
  if (b.annualAvgSalesWon <= 0 || b.totalStartupCostWon <= 0) return null
  return Math.round((b.annualAvgSalesWon / b.totalStartupCostWon) * 10) / 10
}

export default function BrandCompareClient({
  isLoggedIn: initialLoggedIn,
  savedCompares: initialSavedCompares = [],
  sessionBrands: initialSessionBrands = [],
  initialDefaultBrands = [],
}: BrandCompareClientProps) {
  const [brands, setBrands] = useState<FtcBrandSummary[]>(initialDefaultBrands)
  const [isLoading, setIsLoading] = useState(initialDefaultBrands.length === 0)
  const [activePreset, setActivePreset] = useState<string>('저가커피 4대장')
  const [savedCompares, setSavedCompares] = useState<SavedCompareEntry[]>(initialSavedCompares)
  const [isSavingCompare, setIsSavingCompare] = useState(false)
  const [saveFeedback, setSaveFeedback] = useState<'saved' | 'error' | null>(null)
  const [personalNoticeLabel, setPersonalNoticeLabel] = useState<string>('')
  const userInteractedRef = useRef(false)
  const presetCacheRef = useRef<Map<string, FtcBrandSummary[]>>(new Map())
  const brandCacheRef = useRef<Map<string, FtcBrandSummary>>(new Map())
  const searchCacheRef = useRef<Map<string, FtcBrandSummary[]>>(new Map())

  const cacheBrandList = (list: FtcBrandSummary[], presetKey?: string) => {
    for (const b of list) {
      brandCacheRef.current.set(`${b.brandName}::${b.hqName}`, b)
      brandCacheRef.current.set(b.brandName, b)
    }
    if (presetKey) {
      presetCacheRef.current.set(presetKey, list)
    }
  }

  useEffect(() => {
    if (initialDefaultBrands.length > 0) {
      cacheBrandList(initialDefaultBrands, BATTLE_PRESETS[0].brands.join(','))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const syncUrl = (nextBrands: FtcBrandSummary[]) => {
    if (typeof window === 'undefined') return
    const url = new URL(window.location.href)
    if (nextBrands.length > 0) {
      url.searchParams.set(
        'brands',
        nextBrands.map((b) => b.brandName).join(',')
      )
    } else {
      url.searchParams.delete('brands')
    }
    url.searchParams.delete('peers')
    window.history.replaceState({}, '', url.toString())
  }

  const loadPreset = async (label: string, presetBrands: string[]) => {
    userInteractedRef.current = true
    setActivePreset(label)
    if (!label.startsWith('saved:') && label !== 'session-brands') {
      setPersonalNoticeLabel('')
    }

    const cacheKey = presetBrands.map((b) => b.trim()).join(',')
    const cached = presetCacheRef.current.get(cacheKey)
    if (cached && cached.length > 0) {
      setBrands(cached)
      syncUrl(cached)
      setIsLoading(false)
      return
    }

    setIsLoading(true)
    try {
      const res = await fetch(
        `/api/ftc/brands/compare?brands=${encodeURIComponent(cacheKey)}`
      )
      if (res.ok) {
        const data = (await res.json()) as { brands?: FtcBrandSummary[] }
        const loaded = data.brands ?? []
        if (loaded.length > 0) cacheBrandList(loaded, cacheKey)
        setBrands(loaded)
        syncUrl(loaded)
      }
    } catch {
      // 무시
    } finally {
      setIsLoading(false)
    }
  }

  const { data: clientPersonal, isAuthChecking } = useClientPersonalizationState(
    initialLoggedIn !== undefined,
    (loaded) => {
    if (initialSavedCompares.length > 0) return
    if (loaded.savedCompares.length > 0) {
      setSavedCompares(loaded.savedCompares)
    }
    const rawBrands = new URLSearchParams(window.location.search).get('brands')?.trim() ?? ''
    if (rawBrands || userInteractedRef.current) return

    const firstSaved = loaded.savedCompares[0]
    if (firstSaved && firstSaved.brands.length > 0) {
      setPersonalNoticeLabel(`저장한 비교 조합 「${firstSaved.name}」`)
      void loadPreset(`saved:${firstSaved.id}`, firstSaved.brands)
    } else if (loaded.sessionBrands.length > 0) {
      setPersonalNoticeLabel(`내 가맹검증 후보 ${loaded.sessionBrands.length}개`)
      void loadPreset('session-brands', loaded.sessionBrands)
    }
  })

  const isLoggedIn = initialLoggedIn ?? Boolean(clientPersonal?.isLoggedIn)
  const sessionBrands =
    initialSessionBrands.length > 0 ? initialSessionBrands : (clientPersonal?.sessionBrands ?? [])

  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState<FtcBrandSummary[]>([])
  const [isSearching, setIsSearching] = useState(false)
  const [showDropdown, setShowDropdown] = useState(false)
  const [copiedLink, setCopiedLink] = useState(false)
  const [copiedText, setCopiedText] = useState(false)
  const [mobileView, setMobileView] = useState<'cards' | 'table'>('cards')
  const searchBoxRef = useRef<HTMLDivElement | null>(null)
  const tableScrollRef = useRef<HTMLDivElement | null>(null)
  const loginHref = useLoginHref('/compare')

  // 최초 진입 시 URL ?brands=... → 저장 비교함 → 기본 프리셋 (SSR 초기값이 있으면 중복 API 호출 생략)
  useEffect(() => {
    let cancelled = false
    const params = new URLSearchParams(window.location.search)
    const rawBrands = params.get('brands')?.trim() ?? ''
    const fillPeers = params.get('peers') === '1'
    const firstSaved = initialSavedCompares[0]

    // SSR 기본 프리셋이 이미 있고 URL 쿼리나 개인화 오버라이드가 없다면 추가 fetch 불필요
    if (!rawBrands && !firstSaved && initialSessionBrands.length === 0 && initialDefaultBrands.length > 0) {
      return
    }

    const initialList = rawBrands
      ? rawBrands
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
          .slice(0, 4)
      : firstSaved && firstSaved.brands.length > 0
      ? firstSaved.brands
      : initialSessionBrands.length > 0
      ? initialSessionBrands
      : BATTLE_PRESETS[0].brands

    ;(async () => {
      try {
        if (rawBrands) {
          setActivePreset('')
        } else if (firstSaved && firstSaved.brands.length > 0) {
          setActivePreset(`saved:${firstSaved.id}`)
          setPersonalNoticeLabel(`저장한 비교 조합 「${firstSaved.name}」`)
        } else if (initialSessionBrands.length > 0) {
          setActivePreset('session-brands')
          setPersonalNoticeLabel(`내 가맹검증 후보 ${initialSessionBrands.length}개`)
        }
        const cacheKey = `${initialList.join(',')}:${fillPeers || initialList.length === 1 ? '1' : '0'}`
        const cached = presetCacheRef.current.get(cacheKey)
        if (cached && !cancelled) {
          setBrands(cached)
          if (rawBrands) syncUrl(cached)
          setIsLoading(false)
          return
        }

        const qs = new URLSearchParams({ brands: initialList.join(',') })
        if (fillPeers || initialList.length === 1) qs.set('peers', '1')
        const res = await fetch(`/api/ftc/brands/compare?${qs.toString()}`)
        if (!res.ok || cancelled) return
        const data = (await res.json()) as { brands?: FtcBrandSummary[] }
        if (!cancelled && data.brands) {
          cacheBrandList(data.brands, cacheKey)
          setBrands(data.brands)
          if (rawBrands) syncUrl(data.brands)
        }
      } catch {
        // 무시
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    })()

    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // 브랜드 추가 검색 자동완성 (클라이언트 캐시 우선)
  useEffect(() => {
    const q = searchQuery.trim()
    if (!q) return
    const cached = searchCacheRef.current.get(q.toLowerCase())
    if (cached) {
      Promise.resolve().then(() => {
        setSearchResults(cached)
        setShowDropdown(true)
      })
      return
    }
    let cancelled = false
    const timer = setTimeout(async () => {
      setIsSearching(true)
      try {
        const res = await fetch(`/api/ftc/brands/search?q=${encodeURIComponent(q)}&limit=7`)
        if (res.ok && !cancelled) {
          const data = (await res.json()) as { brands?: FtcBrandSummary[] }
          const items = data.brands ?? []
          searchCacheRef.current.set(q.toLowerCase(), items)
          setSearchResults(items)
          setShowDropdown(true)
        }
      } catch {
        if (!cancelled) setSearchResults([])
      } finally {
        if (!cancelled) setIsSearching(false)
      }
    }, 220)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [searchQuery])

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setShowDropdown(false)
      }
    }
    document.addEventListener('mousedown', onOutside)
    return () => document.removeEventListener('mousedown', onOutside)
  }, [])

  const handleAddBrand = async (candidate: FtcBrandSummary) => {
    setShowDropdown(false)
    setSearchQuery('')
    setSearchResults([])
    if (brands.some((b) => b.brandName === candidate.brandName && b.hqName === candidate.hqName)) {
      return
    }
    userInteractedRef.current = true
    setActivePreset('')
    const baseNext = [...brands.slice(0, 3), candidate]
    setBrands(baseNext)
    syncUrl(baseNext)
    trackFunnelEvent('compare_add', {
      brand_name: candidate.brandName,
      category: candidate.categoryMedium || candidate.categoryLarge,
      count: baseNext.length,
    })

    // 상세 시·도 분포 보강 (캐시 히트 시 재요청 생략)
    const detailKey = `${candidate.brandName}::${candidate.hqName}`
    const cachedDetail = brandCacheRef.current.get(detailKey)
    if (cachedDetail && cachedDetail.regionalStores !== undefined) {
      setBrands((prev) =>
        prev.map((b) =>
          b.brandName === candidate.brandName && b.hqName === candidate.hqName
            ? { ...b, ...cachedDetail }
            : b
        )
      )
      return
    }

    try {
      const params = new URLSearchParams({ brand: candidate.brandName })
      if (candidate.hqName) params.set('hq', candidate.hqName)
      const res = await fetch(`/api/ftc/brands/detail?${params.toString()}`)
      if (res.ok) {
        const data = (await res.json()) as { brand?: FtcBrandSummary | null }
        if (data.brand) {
          brandCacheRef.current.set(detailKey, data.brand)
          setBrands((prev) =>
            prev.map((b) =>
              b.brandName === candidate.brandName && b.hqName === candidate.hqName
                ? {
                    ...b,
                    directStoreCount: data.brand?.directStoreCount ?? b.directStoreCount,
                    regionalStores: data.brand?.regionalStores ?? b.regionalStores,
                    interiorCost: data.brand?.interiorCost ?? b.interiorCost,
                    hqFinancial: data.brand?.hqFinancial ?? b.hqFinancial,
                    lawViolation: data.brand?.lawViolation ?? b.lawViolation,
                  }
                : b
            )
          )
        }
      }
    } catch {
      // 무시
    }
  }

  const handleRemoveBrand = (idx: number) => {
    setActivePreset('')
    const next = brands.filter((_, i) => i !== idx)
    setBrands(next)
    syncUrl(next)
  }

  // 비교 우위 항목 자동 계산 (2개 이상 비교 시)
  const winners = useMemo(() => {
    if (brands.length < 2) {
      return {
        bestSalesIdx: -1,
        bestAreaSalesIdx: -1,
        lowestCostIdx: -1,
        lowestInteriorIdx: -1,
        bestRatioIdx: -1,
        lowestClosureIdx: -1,
        lowestTurnoverIdx: -1,
      }
    }

    const maxIdx = (getter: (b: FtcBrandSummary) => number | null) => {
      let best = -1
      let bestVal = -Infinity
      brands.forEach((b, i) => {
        const v = getter(b)
        if (v !== null && v > 0 && v > bestVal) {
          bestVal = v
          best = i
        }
      })
      return best
    }

    const minIdx = (getter: (b: FtcBrandSummary) => number | null) => {
      let best = -1
      let bestVal = Infinity
      brands.forEach((b, i) => {
        const v = getter(b)
        if (v !== null && v < bestVal) {
          bestVal = v
          best = i
        }
      })
      return best
    }

    return {
      bestSalesIdx: maxIdx((b) => (b.monthlyAvgSalesWon > 0 ? b.monthlyAvgSalesWon : null)),
      bestAreaSalesIdx: maxIdx((b) => (b.areaMonthlySalesWon > 0 ? b.areaMonthlySalesWon : null)),
      lowestCostIdx: minIdx((b) => (b.totalStartupCostWon > 0 ? b.totalStartupCostWon : null)),
      lowestInteriorIdx: minIdx((b) =>
        b.interiorCost && b.interiorCost.unitAreaCostAvgWon > 0
          ? b.interiorCost.unitAreaCostAvgWon
          : null
      ),
      bestRatioIdx: maxIdx((b) => getSalesToCostRatio(b)),
      lowestClosureIdx: minIdx((b) => (b.storeCount >= 5 ? b.closureRatePct : null)),
      lowestTurnoverIdx: minIdx((b) => (b.storeCount >= 5 ? b.turnoverRatePct : null)),
    }
  }, [brands])

  const handleCopyShareLink = async () => {
    syncUrl(brands)
    try {
      await navigator.clipboard.writeText(window.location.href)
      setCopiedLink(true)
      setTimeout(() => setCopiedLink(false), 2200)
    } catch {
      // 무시
    }
  }

  const handleCopyTextSummary = async () => {
    if (brands.length === 0) return
    const lines = [
      `[가맹검증] 프랜차이즈 공정위 공식 데이터 비교 (${brands.map((b) => b.brandName).join(' vs ')})`,
      ...brands.map((b) => {
        const sales = b.monthlyAvgSalesWon > 0 ? formatKRW(b.monthlyAvgSalesWon) : '미공시'
        const pyeongSales = b.areaMonthlySalesWon > 0 ? formatKRW(b.areaMonthlySalesWon) : '미공시'
        const cost = b.totalStartupCostWon > 0 ? formatKRW(b.totalStartupCostWon) : '미공시'
        return `• ${b.brandName}: 매장 ${b.storeCount.toLocaleString()}개 | 월평균 ${sales}(평당 ${pyeongSales}) | 초기창업비 ${cost} | 폐점률 ${b.closureRatePct}%(손바뀜포함 ${b.turnoverRatePct}%)`
      }),
      `상세 표 보기: ${typeof window !== 'undefined' ? window.location.href : 'https://www.fc-check.shop/compare'}`,
    ]
    try {
      await navigator.clipboard.writeText(lines.join('\n'))
      setCopiedText(true)
      setTimeout(() => setCopiedText(false), 2200)
    } catch {
      // 무시
    }
  }

  const persistSavedCompares = async (nextList: SavedCompareEntry[]) => {
    const res = await fetch('/api/profile', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ preferences: { saved_compares: nextList } }),
    })
    if (!res.ok) throw new Error('저장 실패')
  }

  const handleSaveCurrentCompare = async () => {
    if (!isLoggedIn || brands.length === 0 || isSavingCompare) return
    setIsSavingCompare(true)
    setSaveFeedback(null)
    try {
      const names = brands.map((b) => b.brandName)
      const label = names.length === 1 ? names[0] : `${names[0]} 외 ${names.length - 1}개`
      const id = `cmp-${Date.now()}`
      const nextEntry: SavedCompareEntry = {
        id,
        name: label,
        brands: names,
        savedAt: new Date().toISOString(),
      }
      // 동일 브랜드 조합이 이미 있으면 최신으로 교체
      const filtered = savedCompares.filter(
        (c) => c.brands.join('|') !== names.join('|')
      )
      const nextList = [nextEntry, ...filtered].slice(0, 10)
      await persistSavedCompares(nextList)
      setSavedCompares(nextList)
      setActivePreset(`saved:${id}`)
      setSaveFeedback('saved')
      setTimeout(() => setSaveFeedback(null), 2200)
    } catch {
      setSaveFeedback('error')
    } finally {
      setIsSavingCompare(false)
    }
  }

  const handleDeleteSavedCompare = async (id: string) => {
    const nextList = savedCompares.filter((c) => c.id !== id)
    setSavedCompares(nextList)
    if (activePreset === `saved:${id}`) setActivePreset('')
    try {
      await persistSavedCompares(nextList)
    } catch {
      // 무시
    }
  }

  return (
    <div className="space-y-6">
      <PersonalizationNotice
        mode="compare"
        isLoggedIn={isLoggedIn}
        isAuthLoading={isAuthChecking}
        isPersonalizedActive={Boolean(personalNoticeLabel)}
        summaryLabel={personalNoticeLabel}
        loginRedirectPath="/compare"
        hideProfileLink
        onResetToDefault={() => {
          setPersonalNoticeLabel('')
          loadPreset(BATTLE_PRESETS[0].label, BATTLE_PRESETS[0].brands)
        }}
      />

      {/* 상단 컨트롤 바: 원탭 라이벌 프리셋 + 브랜드 추가 검색 */}
      <div className="bg-[#13151C] border border-white/10 rounded-2xl p-4 sm:p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* 라이벌 프리셋 칩 */}
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
            <span className="text-xs font-bold text-[#9CA3AF] shrink-0 mr-1">인기 맞대결:</span>
            {BATTLE_PRESETS.map((p) => {
              const active = activePreset === p.label
              return (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => loadPreset(p.label, p.brands)}
                  className={`px-3.5 py-2 min-h-[44px] rounded-full text-xs sm:text-[13px] font-bold whitespace-nowrap border transition-all cursor-pointer ${
                    active
                      ? 'bg-[#F59E0B] text-[#0B0C10] border-[#F59E0B]'
                      : 'bg-[#0B0C10] text-[#CBD5E1] border-white/12 hover:border-[#F59E0B]/45 hover:text-white'
                  }`}
                >
                  {p.label}
                </button>
              )
            })}
          </div>

          {/* 브랜드 검색해 비교표에 추가 (최대 4개) */}
          <div ref={searchBoxRef} className="relative w-full lg:w-80 shrink-0">
            <div className="relative flex items-center">
              <Search size={15} className="absolute left-3.5 text-[#F59E0B] pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                disabled={brands.length >= 4}
                onFocus={() => searchResults.length > 0 && setShowDropdown(true)}
                onChange={(e) => {
                  const v = e.target.value
                  setSearchQuery(v)
                  if (!v.trim()) {
                    setSearchResults([])
                    setShowDropdown(false)
                  }
                }}
                placeholder={
                  brands.length >= 4
                    ? '최대 4개 비교 중 (기존 항목 X 후 추가)'
                    : '+ 비교할 브랜드 검색해 추가 (최대 4개)'
                }
                className="w-full bg-[#0B0C10] border border-white/15 focus:border-[#F59E0B] rounded-xl pl-9 pr-9 py-2.5 text-xs sm:text-sm text-white outline-none placeholder:text-[#6B7280] disabled:opacity-60"
              />
              {isSearching ? (
                <Loader2 size={14} className="animate-spin text-[#F59E0B] absolute right-3" />
              ) : searchQuery ? (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('')
                    setSearchResults([])
                    setShowDropdown(false)
                  }}
                  className="absolute right-3 text-[#6B7280] hover:text-white cursor-pointer"
                >
                  <X size={14} />
                </button>
              ) : null}
            </div>

            {showDropdown && searchResults.length > 0 && (
              <div className="absolute left-0 right-0 z-30 mt-1.5 bg-[#161820] border border-white/15 rounded-xl shadow-2xl divide-y divide-white/8 max-h-64 overflow-y-auto">
                {searchResults.map((item, idx) => {
                  const alreadyAdded = brands.some(
                    (b) => b.brandName === item.brandName && b.hqName === item.hqName
                  )
                  return (
                    <button
                      key={`${item.brandName}-${item.hqName}-${idx}`}
                      type="button"
                      disabled={alreadyAdded}
                      onClick={() => handleAddBrand(item)}
                      className="w-full text-left px-3.5 py-2.5 hover:bg-white/8 transition-colors flex items-center justify-between gap-2 disabled:opacity-45 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="text-xs sm:text-sm font-bold text-white truncate">
                          {item.brandName}
                        </p>
                        <p className="text-[11px] text-[#8E95A2] truncate">
                          {item.hqName} · {item.categoryMedium || item.categoryLarge}
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#F59E0B] shrink-0">
                        {alreadyAdded ? (
                          '선택됨'
                        ) : (
                          <>
                            <Plus size={13} /> 추가
                          </>
                        )}
                      </span>
                    </button>
                  )
                })}
              </div>
            )}
          </div>
        </div>

        {/* 내 저장 비교함 / 내 가맹검증 후보 빠른 불러오기 (로그인 시) */}
        {isLoggedIn && (savedCompares.length > 0 || sessionBrands.length > 0) && (
          <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-white/8">
            <span className="text-xs font-bold text-[#F59E0B] shrink-0 mr-1 flex items-center gap-1">
              <Bookmark size={12} /> 내 비교함:
            </span>
            {sessionBrands.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setPersonalNoticeLabel(`내 가맹검증 후보 ${sessionBrands.length}개`)
                  loadPreset('session-brands', sessionBrands)
                }}
                className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                  activePreset === 'session-brands'
                    ? 'bg-[#F59E0B]/20 text-[#FBBF24] border-[#F59E0B]/50'
                    : 'bg-[#0B0C10] text-[#CBD5E1] border-white/12 hover:border-[#F59E0B]/40 hover:text-white'
                }`}
              >
                내 가맹검증 후보 ({sessionBrands.length})
              </button>
            )}
            {savedCompares.map((entry) => {
              const active = activePreset === `saved:${entry.id}`
              return (
                <div
                  key={entry.id}
                  className={`inline-flex items-center gap-1.5 min-h-[44px] pl-3 pr-2 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                    active
                      ? 'bg-[#F59E0B]/20 text-[#FBBF24] border-[#F59E0B]/50'
                      : 'bg-[#0B0C10] text-[#CBD5E1] border-white/12 hover:border-[#F59E0B]/40'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setPersonalNoticeLabel(`저장한 비교 조합 「${entry.name}」`)
                      loadPreset(`saved:${entry.id}`, entry.brands)
                    }}
                    className="hover:text-white cursor-pointer py-1"
                  >
                    {entry.name}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteSavedCompare(entry.id)}
                    aria-label={`${entry.name} 삭제`}
                    className="text-[#9CA3AF] hover:text-rose-400 p-1.5 cursor-pointer"
                  >
                    <X size={13} />
                  </button>
                </div>
              )
            })}
          </div>
        )}

        {/* 현재 담긴 브랜드 칩 + 저장 / 카톡 링크 복사 / 초기화 */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-3 border-t border-white/8">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-[#A8B0BE] mr-1">
              비교 중 ({brands.length}/4):
            </span>
            {brands.map((b, idx) => (
              <span
                key={`${b.brandName}-${idx}`}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-3 py-1.5 rounded-xl bg-[#0B0C10] border border-[#F59E0B]/35 text-xs font-bold text-white"
              >
                {b.brandName}
                <button
                  type="button"
                  onClick={() => handleRemoveBrand(idx)}
                  aria-label={`${b.brandName} 제외`}
                  className="text-[#9CA3AF] hover:text-rose-400 p-1 cursor-pointer"
                >
                  <X size={14} />
                </button>
              </span>
            ))}
            {brands.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setActivePreset('')
                  setBrands([])
                  syncUrl([])
                }}
                className="inline-flex items-center gap-1 min-h-[44px] text-xs text-[#A8B0BE] hover:text-white px-2.5 py-1.5 cursor-pointer"
              >
                <RotateCcw size={12} /> 전체 비우기
              </button>
            )}
          </div>

          {brands.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              {isAuthChecking ? (
                <div className="w-28 h-11 rounded-xl bg-white/8 animate-pulse" aria-hidden="true" />
              ) : isLoggedIn ? (
                <button
                  type="button"
                  onClick={handleSaveCurrentCompare}
                  disabled={isSavingCompare}
                  className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl bg-[#0B0C10] hover:bg-white/8 border border-[#F59E0B]/35 text-xs font-bold text-[#FBBF24] transition-colors cursor-pointer disabled:opacity-60"
                >
                  {isSavingCompare ? (
                    <Loader2 size={13} className="animate-spin" />
                  ) : saveFeedback === 'saved' ? (
                    <Check size={13} className="text-emerald-400" />
                  ) : (
                    <Bookmark size={13} />
                  )}
                  {saveFeedback === 'saved'
                    ? '내 비교함에 저장됨!'
                    : saveFeedback === 'error'
                    ? '저장 오류'
                    : '내 비교함에 저장'}
                </button>
              ) : (
                <Link
                  href={loginHref}
                  className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl bg-[#0B0C10] hover:bg-white/8 border border-white/12 text-xs font-semibold text-[#CBD5E1] transition-colors"
                >
                  <Bookmark size={13} className="text-[#F59E0B]" />
                  로그인 후 저장
                </Link>
              )}
              <button
                type="button"
                onClick={handleCopyTextSummary}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl bg-[#0B0C10] hover:bg-white/8 border border-white/12 text-xs font-semibold text-[#CBD5E1] transition-colors cursor-pointer"
              >
                {copiedText ? <Check size={13} className="text-emerald-400" /> : <Copy size={13} />}
                {copiedText ? '요약 복사됨' : '요약 텍스트 복사'}
              </button>
              <button
                type="button"
                onClick={handleCopyShareLink}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl bg-[#F59E0B]/15 hover:bg-[#F59E0B]/25 border border-[#F59E0B]/40 text-xs font-bold text-[#FBBF24] transition-colors cursor-pointer"
              >
                {copiedLink ? <Check size={13} /> : <Share2 size={13} />}
                {copiedLink ? '비교 링크 복사됨!' : '카톡 공유용 링크 복사'}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* 로딩 및 빈 상태 */}
      {isLoading ? (
        <div className="bg-[#13151C] border border-white/10 rounded-2xl py-16 flex flex-col items-center justify-center gap-3 text-sm text-[#9CA3AF]">
          <Loader2 size={22} className="animate-spin text-[#F59E0B]" />
          공정거래위원회 공식 정보공개서 데이터를 나란히 대조하고 있습니다...
        </div>
      ) : brands.length === 0 ? (
        <div className="bg-[#13151C] border border-white/10 rounded-2xl py-14 px-6 text-center space-y-3">
          <p className="text-base font-bold text-white">
            위 검색창에서 비교하고 싶은 프랜차이즈를 추가하거나 인기 맞대결 버튼을 눌러보세요
          </p>
          <p className="text-xs text-[#9CA3AF]">
            최대 4개 브랜드의 공식 매출·평당 효율·3년 추세·창업비·손바뀜률을 한 표로 비교해 드립니다.
          </p>
        </div>
      ) : (
        <>
          {/* 3초 핵심 판정 요약 카드 (공통 MetricCard 컴포넌트 사용) */}
          {brands.length >= 2 && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {winners.bestAreaSalesIdx >= 0 && (
                <MetricCard
                  label="평당(3.3㎡) 매출 효율 1위"
                  icon={<Trophy size={13} className="text-emerald-400 shrink-0" />}
                  value={brands[winners.bestAreaSalesIdx].brandName}
                  tone="positive"
                  statusBadge={{ level: 'safe', label: '효율 1위' }}
                  subtext={`평당 월 ${formatKRW(brands[winners.bestAreaSalesIdx].areaMonthlySalesWon)} (전체 월 ${formatKRW(brands[winners.bestAreaSalesIdx].monthlyAvgSalesWon)})`}
                  source={`공정위 ${brands[winners.bestAreaSalesIdx].year} 공시`}
                  criteriaLink={{ label: '상세', href: `/brand/${encodeURIComponent(brands[winners.bestAreaSalesIdx].brandName)}` }}
                  className="bg-[#13151C] border-emerald-500/30"
                />
              )}

              {winners.bestRatioIdx >= 0 && (
                <MetricCard
                  label="초기 창업비 대비 매출 효율 1위"
                  icon={<Trophy size={13} className="text-[#F59E0B] shrink-0" />}
                  value={brands[winners.bestRatioIdx].brandName}
                  tone="accent"
                  statusBadge={{ level: 'safe', label: '회수 유리' }}
                  subtext={`초기비 ${formatKRW(brands[winners.bestRatioIdx].totalStartupCostWon)} 대비 연매출 ${getSalesToCostRatio(brands[winners.bestRatioIdx])}배`}
                  source={`공정위 ${brands[winners.bestRatioIdx].year} 공시`}
                  criteriaLink={{ label: '계산기', href: `/tools?brand=${encodeURIComponent(brands[winners.bestRatioIdx].brandName)}` }}
                  className="bg-[#13151C] border-[#F59E0B]/30"
                />
              )}

              {winners.lowestTurnoverIdx >= 0 && (
                <MetricCard
                  label="점주 유지 안정성 1위 (최저 이탈)"
                  icon={<Trophy size={13} className="text-sky-300 shrink-0" />}
                  value={brands[winners.lowestTurnoverIdx].brandName}
                  statusBadge={{
                    level:
                      brands[winners.lowestTurnoverIdx].closureRatePct >= 12
                        ? 'danger'
                        : brands[winners.lowestTurnoverIdx].closureRatePct >= 6
                        ? 'caution'
                        : 'safe',
                    label:
                      brands[winners.lowestTurnoverIdx].closureRatePct >= 12
                        ? '위험'
                        : brands[winners.lowestTurnoverIdx].closureRatePct >= 6
                        ? '주의'
                        : '안정',
                  }}
                  subtext={`폐점 ${brands[winners.lowestTurnoverIdx].closureRatePct}% · 손바뀜 포함 ${brands[winners.lowestTurnoverIdx].turnoverRatePct}%`}
                  source={`공정위 ${brands[winners.lowestTurnoverIdx].year} 공시`}
                  criteriaLink={{ label: '상세', href: `/brand/${encodeURIComponent(brands[winners.lowestTurnoverIdx].brandName)}` }}
                  className="bg-[#13151C] border-sky-500/30"
                />
              )}
            </div>
          )}

          {/* 모바일 전용 보기 방식 전환 (가로 스크롤 없는 카드 비교 기본) */}
          <div className="flex md:hidden items-center justify-between gap-2 bg-[#13151C] border border-white/12 rounded-xl p-1.5">
            <button
              type="button"
              onClick={() => setMobileView('cards')}
              className={`flex-1 min-h-[44px] py-2 px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                mobileView === 'cards'
                  ? 'bg-[#F59E0B] text-[#0B0C10]'
                  : 'text-[#CBD5E1] hover:text-white'
              }`}
            >
              카드 비교 (모바일 추천)
            </button>
            <button
              type="button"
              onClick={() => setMobileView('table')}
              className={`flex-1 min-h-[44px] py-2 px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                mobileView === 'table'
                  ? 'bg-[#F59E0B] text-[#0B0C10]'
                  : 'text-[#CBD5E1] hover:text-white'
              }`}
            >
              가로 표 전체 보기
            </button>
          </div>

          {/* 모바일 전용 항목별 세로 카드 비교 뷰 */}
          {mobileView === 'cards' && (
            <div className="md:hidden space-y-4">
              {/* 0. 비교 대상 빠른 실행 카드 */}
              <div className="grid grid-cols-1 gap-2.5">
                {brands.map((b, idx) => (
                  <div
                    key={`m-head-${b.brandName}-${idx}`}
                    className="bg-[#13151C] border border-white/12 rounded-2xl p-4 flex flex-col gap-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <span className="inline-block text-[11px] font-bold px-2 py-0.5 rounded bg-white/8 text-[#CBD5E1] mb-1">
                          {b.categoryMedium || b.categoryLarge || '프랜차이즈'}
                        </span>
                        <p className="text-base font-extrabold text-white break-keep leading-snug">
                          {b.brandName}
                        </p>
                        <p className="text-xs text-[#9CA3AF] mt-0.5">
                          {b.hqName} · {formatLaunchYears(b.businessStartDate)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveBrand(idx)}
                        className="text-[#9CA3AF] hover:text-rose-400 p-1.5 cursor-pointer shrink-0"
                        aria-label={`${b.brandName} 비교에서 제외`}
                      >
                        <X size={16} />
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <Link
                        href={`/tools?brand=${encodeURIComponent(b.brandName)}`}
                        className="py-2.5 px-3 rounded-xl bg-[#0B0C10] border border-white/15 text-xs font-bold text-white flex items-center justify-center gap-1.5"
                      >
                        <Calculator size={13} className="text-[#F59E0B]" />
                        실수익 계산
                      </Link>
                      <Link
                        href={`/session/new?brand=${encodeURIComponent(b.brandName)}&hq=${encodeURIComponent(b.hqName)}`}
                        className="py-2.5 px-3 rounded-xl bg-[#F59E0B] text-[#0B0C10] text-xs font-extrabold flex items-center justify-center gap-1"
                      >
                        계약조건 검증
                        <ArrowRight size={13} />
                      </Link>
                    </div>
                  </div>
                ))}
              </div>

              {/* 1. 월평균 매출 & 평당 매출 비교 카드 */}
              {(() => {
                const maxSales = Math.max(1, ...brands.map((x) => x.monthlyAvgSalesWon))
                return (
                  <div className="bg-[#13151C] border border-white/12 rounded-2xl p-4 space-y-3">
                    <h3 className="text-sm font-extrabold text-white">1. 공식 월평균 매출 · 평당 효율</h3>
                    <div className="space-y-3 divide-y divide-white/8">
                      {brands.map((b, i) => {
                        const pct =
                          b.monthlyAvgSalesWon > 0
                            ? Math.max(8, Math.round((b.monthlyAvgSalesWon / maxSales) * 100))
                            : 0
                        const isBest = winners.bestSalesIdx === i
                        const isBestArea = winners.bestAreaSalesIdx === i
                        return (
                          <div key={`m-sales-${i}`} className="pt-3 first:pt-0 space-y-1.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[13px] font-bold text-[#F8FAFC] break-keep">
                                {b.brandName}
                              </span>
                              <div className="flex items-center gap-1 shrink-0">
                                {isBest && (
                                  <span className="text-[11px] font-extrabold px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300">
                                    매출 1위
                                  </span>
                                )}
                                {isBestArea && (
                                  <span className="text-[11px] font-extrabold px-2 py-0.5 rounded bg-[#F59E0B]/20 text-[#FBBF24]">
                                    평당 1위
                                  </span>
                                )}
                              </div>
                            </div>
                            <div className="flex items-baseline justify-between gap-2 tabular-nums">
                              <span className="text-base font-extrabold text-[#F59E0B]">
                                {b.monthlyAvgSalesWon > 0 ? `월 ${formatKRW(b.monthlyAvgSalesWon)}` : '미공시'}
                              </span>
                              <span className="text-xs text-[#CBD5E1]">
                                평당 {b.areaMonthlySalesWon > 0 ? formatKRW(b.areaMonthlySalesWon) : '미공시'}
                              </span>
                            </div>
                            {pct > 0 && (
                              <div className="h-2 rounded-full bg-white/8 overflow-hidden">
                                <div
                                  className={`h-full rounded-full ${isBest ? 'bg-emerald-400' : 'bg-[#F59E0B]'}`}
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            )}
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )
              })()}

              {/* 2. 초기 창업비용 & 평당 인테리어 */}
              {(() => {
                const maxCost = Math.max(1, ...brands.map((x) => x.totalStartupCostWon))
                return (
                  <div className="bg-[#13151C] border border-white/12 rounded-2xl p-4 space-y-3">
                    <div>
                      <h3 className="text-sm font-extrabold text-white">2. 공식 초기 창업비 · 인테리어</h3>
                      <p className="text-xs text-[#9CA3AF] mt-0.5">점포 보증금·권리금·별도공사 제외</p>
                    </div>
                    <div className="space-y-3 divide-y divide-white/8">
                      {brands.map((b, i) => {
                        const pct =
                          b.totalStartupCostWon > 0
                            ? Math.max(8, Math.round((b.totalStartupCostWon / maxCost) * 100))
                            : 0
                        const isCheapest = winners.lowestCostIdx === i
                        const ratio = getSalesToCostRatio(b)
                        const ic = b.interiorCost
                        return (
                          <div key={`m-cost-${i}`} className="pt-3 first:pt-0 space-y-1.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[13px] font-bold text-[#F8FAFC] break-keep">
                                {b.brandName}
                              </span>
                              <div className="flex items-center gap-1 shrink-0">
                                {isCheapest && (
                                  <span className="text-[11px] font-extrabold px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300">
                                    저비용
                                  </span>
                                )}
                                {ratio !== null && (
                                  <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-white/8 text-[#FBBF24] tabular-nums">
                                    연매출 {ratio}배
                                  </span>
                                )}
                              </div>
                            </div>
                            <div className="flex items-baseline justify-between gap-2 tabular-nums">
                              <span className="text-base font-extrabold text-white">
                                {b.totalStartupCostWon > 0 ? formatKRW(b.totalStartupCostWon) : '미공시'}
                              </span>
                              <span className="text-xs text-[#CBD5E1]">
                                {ic ? `평당 ${ic.unitAreaCostRangeText}` : '인테리어 미공시'}
                              </span>
                            </div>
                            {pct > 0 && (
                              <div className="h-2 rounded-full bg-white/8 overflow-hidden">
                                <div
                                  className={`h-full rounded-full ${isCheapest ? 'bg-emerald-400' : 'bg-white/40'}`}
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            )}
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )
              })()}

              {/* 3. 매장 규모 · 개/폐점 · 손바뀜률 */}
              <div className="bg-[#13151C] border border-white/12 rounded-2xl p-4 space-y-3">
                <h3 className="text-sm font-extrabold text-white">3. 매장 규모 · 폐점 및 손바뀜률</h3>
                <div className="space-y-3 divide-y divide-white/8">
                  {brands.map((b, i) => {
                    const isSafest = winners.lowestTurnoverIdx === i
                    const net = b.newCount - b.closureCount
                    return (
                      <div key={`m-churn-${i}`} className="pt-3 first:pt-0 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[13px] font-bold text-[#F8FAFC] break-keep">
                            {b.brandName}
                          </span>
                          {isSafest && (
                            <span className="text-[11px] font-extrabold px-2 py-0.5 rounded bg-sky-500/20 text-sky-300">
                              안정 1위
                            </span>
                          )}
                        </div>
                        <div className="grid grid-cols-2 gap-2 text-xs tabular-nums">
                          <div className="bg-[#0B0C10] border border-white/8 rounded-xl p-2.5">
                            <span className="text-[#9CA3AF] block">매장 · 순증감</span>
                            <span className="font-extrabold text-white">
                              {b.storeCount.toLocaleString()}개{' '}
                              <span className={net < 0 ? 'text-rose-400' : 'text-emerald-400'}>
                                ({net >= 0 ? `+${net}` : net})
                              </span>
                            </span>
                          </div>
                          <div className="bg-[#0B0C10] border border-white/8 rounded-xl p-2.5">
                            <span className="text-[#9CA3AF] block">폐점 · 손바뀜</span>
                            <span
                              className={`font-extrabold ${
                                b.closureRatePct >= 10 || b.turnoverRatePct >= 15
                                  ? 'text-rose-400'
                                  : 'text-white'
                              }`}
                            >
                              폐점 {b.closureRatePct}% / 연 {b.turnoverRatePct}%
                            </span>
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>

              {/* 4. 최근 3개년 추세 & 본사 재무 · 법 위반 */}
              <div className="bg-[#13151C] border border-white/12 rounded-2xl p-4 space-y-3">
                <h3 className="text-sm font-extrabold text-white">4. 3개년 매출 추세 · 본사 재무 · 법 위반</h3>
                <div className="space-y-3 divide-y divide-white/8">
                  {brands.map((b, i) => {
                    const growth = getSalesGrowthPct(b)
                    const fin = b.hqFinancial
                    const lv = b.lawViolation
                    return (
                      <div key={`m-hq-${i}`} className="pt-3 first:pt-0 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[13px] font-bold text-[#F8FAFC] break-keep">
                            {b.brandName}
                          </span>
                          {growth && (
                            <span
                              className={`text-xs font-extrabold tabular-nums ${
                                growth.pct < 0 ? 'text-rose-400' : 'text-emerald-300'
                              }`}
                            >
                              {growth.span}: {growth.pct > 0 ? `+${growth.pct}%` : `${growth.pct}%`}
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap gap-1.5 text-xs">
                          <span className="px-2.5 py-1 rounded-lg bg-[#0B0C10] border border-white/10 text-[#CBD5E1]">
                            본사 재무: <strong className="text-white">{fin ? fin.healthLabel : '미공시'}</strong>
                          </span>
                          <span
                            className={`px-2.5 py-1 rounded-lg border font-semibold ${
                              lv?.hasViolation
                                ? 'bg-rose-500/15 border-rose-500/35 text-rose-300'
                                : 'bg-[#0B0C10] border-white/10 text-emerald-300'
                            }`}
                          >
                            법 위반: {lv ? (lv.hasViolation ? `${lv.totalCount}건 확인` : '0건') : '공시 없음'}
                          </span>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            </div>
          )}

          {/* 메인 한눈에 비교 분석 표 (데스크톱 기본 표시, 모바일에서는 선택 시에만 표시) */}
          <div
            className={`${
              mobileView === 'table' ? 'block' : 'hidden md:block'
            } bg-[#13151C] border border-white/10 rounded-2xl overflow-hidden shadow-2xl relative`}
          >
            <div className="px-3.5 sm:px-4 py-2.5 bg-white/[0.03] border-b border-white/8 text-xs text-[#CBD5E1] flex items-center justify-between gap-2">
              <span className="font-semibold">첫 열(항목명) 고정 · 가로로 스크롤해 비교하세요</span>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => tableScrollRef.current?.scrollBy({ left: -220, behavior: 'smooth' })}
                  aria-label="표 왼쪽으로 스크롤"
                  className="w-8 h-8 rounded-lg bg-[#0B0C10] border border-white/15 hover:border-[#F59E0B] text-[#CBD5E1] hover:text-[#F59E0B] inline-flex items-center justify-center cursor-pointer"
                >
                  <ChevronLeft size={15} />
                </button>
                <span className="text-[#F59E0B] font-bold hidden sm:inline">좌우 이동</span>
                <button
                  type="button"
                  onClick={() => tableScrollRef.current?.scrollBy({ left: 220, behavior: 'smooth' })}
                  aria-label="표 오른쪽으로 스크롤"
                  className="w-8 h-8 rounded-lg bg-[#0B0C10] border border-white/15 hover:border-[#F59E0B] text-[#CBD5E1] hover:text-[#F59E0B] inline-flex items-center justify-center cursor-pointer"
                >
                  <ChevronRight size={15} />
                </button>
              </div>
            </div>
            <div ref={tableScrollRef} className="overflow-x-auto relative">
              <table
                className="w-full table-fixed text-left border-collapse"
                style={{ minWidth: `${168 + Math.max(brands.length, 1) * 195}px` }}
              >
                <thead>
                  <tr className="border-b border-white/12 bg-[#161923]">
                    <th className="sticky left-0 z-20 bg-[#161923] w-36 sm:w-44 p-3.5 sm:p-4 text-xs font-bold text-[#CBD5E1] border-r border-white/15 shadow-[6px_0_12px_-6px_rgba(0,0,0,0.85)]">
                      비교 항목
                      <span className="block text-xs font-normal text-[#9CA3AF] mt-0.5">
                        2025 공정위 공시 기준
                      </span>
                    </th>
                    {brands.map((b, idx) => (
                      <th
                        key={`${b.brandName}-${idx}`}
                        className="p-3.5 sm:p-4 align-top border-r border-white/6 last:border-r-0"
                      >
                        <div className="flex flex-col justify-between min-h-[118px]">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <span className="inline-block text-[10px] font-bold px-2 py-0.5 rounded bg-white/8 text-[#CBD5E1] mb-1">
                                {b.categoryMedium || b.categoryLarge || '프랜차이즈'}
                              </span>
                              <p
                                className="text-sm sm:text-base font-extrabold text-white break-keep leading-snug line-clamp-2"
                                title={b.brandName}
                              >
                                {b.brandName}
                              </p>
                              <p className="text-[11px] text-[#717784] truncate mt-0.5">
                                {b.hqName}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleRemoveBrand(idx)}
                              className="text-[#6B7280] hover:text-rose-400 p-1 cursor-pointer shrink-0"
                              title="비교에서 제외"
                            >
                              <X size={14} />
                            </button>
                          </div>

                          <div className="grid grid-cols-2 gap-1.5 mt-3">
                            <Link
                              href={`/tools?brand=${encodeURIComponent(b.brandName)}`}
                              className="py-1.5 px-2 rounded-lg bg-[#0B0C10] hover:bg-white/10 border border-white/12 text-[11px] font-semibold text-white flex items-center justify-center gap-1 transition-colors whitespace-nowrap"
                            >
                              <Calculator size={11} className="text-[#F59E0B] shrink-0" />
                              실수익
                            </Link>
                            <Link
                              href={`/session/new?brand=${encodeURIComponent(b.brandName)}&hq=${encodeURIComponent(b.hqName)}`}
                              className="py-1.5 px-2 rounded-lg bg-[#F59E0B] hover:bg-[#FBBF24] text-[#0B0C10] text-[11px] font-extrabold flex items-center justify-center gap-0.5 transition-colors whitespace-nowrap"
                            >
                              계약검증
                              <ArrowRight size={11} className="shrink-0" />
                            </Link>
                          </div>
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody className="divide-y divide-white/8 text-xs sm:text-sm tabular-nums">
                  {/* 1. 가맹사업 업력 */}
                  <tr>
                    <td className="sticky left-0 z-10 bg-[#13151C] p-3.5 sm:p-4 font-semibold text-[#CBD5E1] border-r border-white/15 shadow-[6px_0_12px_-6px_rgba(0,0,0,0.85)]">
                      본사 업력 · 대표
                    </td>
                    {brands.map((b, i) => (
                      <td key={i} className="p-3.5 sm:p-4 border-r border-white/6 last:border-r-0">
                        <p className="font-bold text-white">{formatLaunchYears(b.businessStartDate)}</p>
                        <p className="text-[11px] text-[#717784] mt-0.5">
                          {b.hqRepName ? `대표 ${b.hqRepName}` : b.majorProducts || '-'}
                        </p>
                      </td>
                    ))}
                  </tr>

                  {/* 2. 전국 가맹점 & 직영점 */}
                  <tr>
                    <td className="sticky left-0 z-10 bg-[#13151C] p-3.5 sm:p-4 font-semibold text-[#CBD5E1] border-r border-white/15 shadow-[6px_0_12px_-6px_rgba(0,0,0,0.85)]">
                      전국 매장 규모
                    </td>
                    {brands.map((b, i) => (
                      <td key={i} className="p-3.5 sm:p-4 border-r border-white/6 last:border-r-0">
                        <p className="font-extrabold text-white text-sm sm:text-base">
                          가맹 {b.storeCount.toLocaleString()}개
                        </p>
                        <p className="text-[11px] mt-0.5">
                          {typeof b.directStoreCount === 'number' ? (
                            b.directStoreCount === 0 ? (
                              <span className="text-amber-300 font-semibold">직영점 0개 (확인 필요)</span>
                            ) : (
                              <span className="text-[#8E95A2]">직영점 {b.directStoreCount}개 운영</span>
                            )
                          ) : (
                            <span className="text-[#717784]">신규 +{b.newCount}개</span>
                          )}
                        </p>
                      </td>
                    ))}
                  </tr>

                  {/* 3. 공식 월평균 매출 */}
                  <tr className="bg-[#161924]/50">
                    <td className="sticky left-0 z-10 bg-[#151822] p-3.5 sm:p-4 font-bold text-[#F8FAFC] border-r border-white/15 shadow-[6px_0_12px_-6px_rgba(0,0,0,0.85)]">
                      공식 월평균 매출
                    </td>
                    {brands.map((b, i) => {
                      const isBest = winners.bestSalesIdx === i
                      const benchAvg = b.industryBenchmark?.avgMonthlySalesWon ?? 0
                      const vsBenchPct =
                        b.monthlyAvgSalesWon > 0 && benchAvg > 0
                          ? Math.round(((b.monthlyAvgSalesWon - benchAvg) / benchAvg) * 100)
                          : null
                      return (
                        <td key={i} className="p-3.5 sm:p-4 border-r border-white/6 last:border-r-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-extrabold text-[#F59E0B] text-sm sm:text-base">
                              {b.monthlyAvgSalesWon > 0 ? formatKRW(b.monthlyAvgSalesWon) : '미공시'}
                            </span>
                            {isBest && (
                              <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300">
                                매출 우위
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-[#8E95A2] mt-0.5">
                            {vsBenchPct !== null
                              ? `업종 평균 대비 ${vsBenchPct >= 0 ? `+${vsBenchPct}%` : `${vsBenchPct}%`}`
                              : b.estimatedAvgPyeong
                              ? `약 ${b.estimatedAvgPyeong}평 매장 평균`
                              : '5개점 미만 미공시'}
                          </p>
                        </td>
                      )
                    })}
                  </tr>

                  {/* 4. 3.3㎡(1평)당 월매출 */}
                  <tr>
                    <td className="sticky left-0 z-10 bg-[#13151C] p-3.5 sm:p-4 font-semibold text-[#CBD5E1] border-r border-white/15 shadow-[6px_0_12px_-6px_rgba(0,0,0,0.85)]">
                      평당(3.3㎡) 월매출
                    </td>
                    {brands.map((b, i) => {
                      const isBest = winners.bestAreaSalesIdx === i
                      return (
                        <td key={i} className="p-3.5 sm:p-4 border-r border-white/6 last:border-r-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-extrabold text-white">
                              {b.areaMonthlySalesWon > 0 ? formatKRW(b.areaMonthlySalesWon) : '미공시'}
                            </span>
                            {isBest && (
                              <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300">
                                평당효율 1위
                              </span>
                            )}
                          </div>
                          {b.estimatedAvgPyeong && (
                            <p className="text-[11px] text-[#717784] mt-0.5">
                              평균 약 {b.estimatedAvgPyeong}평 기준 산출
                            </p>
                          )}
                        </td>
                      )
                    })}
                  </tr>

                  {/* 5. 최근 3개년 매출 추세 */}
                  <tr>
                    <td className="sticky left-0 z-10 bg-[#13151C] p-3.5 sm:p-4 font-semibold text-[#CBD5E1] border-r border-white/15 shadow-[6px_0_12px_-6px_rgba(0,0,0,0.85)]">
                      공시 매출 추세
                      <span className="block text-[10px] font-normal text-[#717784] mt-0.5">
                        등록된 직전 연도 비교
                      </span>
                    </td>
                    {brands.map((b, i) => {
                      const growth = getSalesGrowthPct(b)
                      return (
                        <td key={i} className="p-3.5 sm:p-4 border-r border-white/6 last:border-r-0">
                          {growth ? (
                            <>
                              <div className="inline-flex items-center gap-1 font-bold">
                                {growth.pct < 0 ? (
                                  <TrendingDown
                                    size={14}
                                    className={growth.pct <= -10 ? 'text-rose-400' : 'text-amber-300'}
                                  />
                                ) : (
                                  <TrendingUp size={14} className="text-emerald-400" />
                                )}
                                <span
                                  className={
                                    growth.pct <= -10
                                      ? 'text-rose-400'
                                      : growth.pct > 0
                                      ? 'text-emerald-300'
                                      : 'text-white'
                                  }
                                >
                                  {growth.pct > 0 ? `+${growth.pct}%` : `${growth.pct}%`}
                                </span>
                                <span className="text-[11px] text-[#717784] font-normal">
                                  ({growth.span})
                                </span>
                              </div>
                              <div className="mt-1 space-y-0.5 text-[11px] text-[#717784]">
                                {(b.history ?? []).map((h) => (
                                  <div key={h.year}>
                                    {h.year.slice(2)}년:{' '}
                                    {h.monthlyAvgSalesWon > 0 ? formatKRW(h.monthlyAvgSalesWon) : '-'}
                                  </div>
                                ))}
                              </div>
                            </>
                          ) : (
                            <span className="text-xs text-[#717784]">단일 연도 공시</span>
                          )}
                        </td>
                      )
                    })}
                  </tr>

                  {/* 6. 최근 1년 신규 출점 vs 폐점 */}
                  <tr>
                    <td className="sticky left-0 z-10 bg-[#13151C] p-3.5 sm:p-4 font-semibold text-[#CBD5E1] border-r border-white/15 shadow-[6px_0_12px_-6px_rgba(0,0,0,0.85)]">
                      신규 개점 vs 폐점
                    </td>
                    {brands.map((b, i) => {
                      const net = b.newCount - b.closureCount
                      return (
                        <td key={i} className="p-3.5 sm:p-4 border-r border-white/6 last:border-r-0">
                          <p className="font-bold text-white">
                            신규 +{b.newCount.toLocaleString()} / 폐점 {b.closureCount.toLocaleString()}
                          </p>
                          <p
                            className={`text-[11px] font-semibold mt-0.5 ${
                              net < 0 ? 'text-rose-400' : 'text-emerald-400'
                            }`}
                          >
                            {net >= 0 ? `순증 +${net.toLocaleString()}개` : `순감 ${net.toLocaleString()}개 주의`}
                          </p>
                        </td>
                      )
                    })}
                  </tr>

                  {/* 7. 해지·종료율 & 손바뀜(명의변경)률 */}
                  <tr>
                    <td className="sticky left-0 z-10 bg-[#13151C] p-3.5 sm:p-4 font-semibold text-[#CBD5E1] border-r border-white/15 shadow-[6px_0_12px_-6px_rgba(0,0,0,0.85)]">
                      폐점률 · 손바뀜률
                    </td>
                    {brands.map((b, i) => {
                      const isSafest = winners.lowestTurnoverIdx === i
                      const highRisk = b.closureRatePct >= 10 || b.turnoverRatePct >= 15
                      return (
                        <td key={i} className="p-3.5 sm:p-4 border-r border-white/6 last:border-r-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`font-extrabold ${
                                b.closureRatePct >= 10 ? 'text-rose-400' : 'text-white'
                              }`}
                            >
                              폐점 {b.closureRatePct}%
                            </span>
                            {isSafest && (
                              <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-300">
                                안정 우위
                              </span>
                            )}
                            {highRisk && (
                              <span className="inline-flex items-center gap-0.5 text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-300">
                                <AlertTriangle size={10} /> 주의
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-[#8E95A2] mt-0.5">
                            양도양수({b.transferCount}건) 포함{' '}
                            <strong
                              className={b.turnoverRatePct >= 15 ? 'text-rose-300' : 'text-[#CBD5E1]'}
                            >
                              연 {b.turnoverRatePct}% 변동
                            </strong>
                          </p>
                        </td>
                      )
                    })}
                  </tr>

                  {/* 8. 공식 초기 창업비 합계 + 세부 구성 */}
                  <tr className="bg-[#161924]/50">
                    <td className="sticky left-0 z-10 bg-[#151822] p-3.5 sm:p-4 font-bold text-[#F8FAFC] border-r border-white/15 shadow-[6px_0_12px_-6px_rgba(0,0,0,0.85)]">
                      공식 초기 창업비
                      <span className="block text-[10px] font-normal text-[#717784] mt-0.5">
                        보증금·별도공사 제외
                      </span>
                    </td>
                    {brands.map((b, i) => {
                      const isCheapest = winners.lowestCostIdx === i
                      return (
                        <td key={i} className="p-3.5 sm:p-4 border-r border-white/6 last:border-r-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-extrabold text-white text-sm sm:text-base">
                              {b.totalStartupCostWon > 0 ? formatKRW(b.totalStartupCostWon) : '미공시'}
                            </span>
                            {isCheapest && (
                              <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300">
                                저비용 우위
                              </span>
                            )}
                          </div>
                          {b.totalStartupCostWon > 0 && (
                            <div className="mt-1.5 space-y-0.5 text-[11px] text-[#8E95A2]">
                              <div>가맹비 {formatKRW(b.franchiseFeeWon)}</div>
                              <div>교육·보증 {formatKRW(b.educationFeeWon + b.depositWon)}</div>
                              <div>인테리어·설비 {formatKRW(b.otherStartupFeeWon)}</div>
                            </div>
                          )}
                        </td>
                      )
                    })}
                  </tr>

                  {/* 8-2. 공식 평당 인테리어 비용 */}
                  <tr>
                    <td className="sticky left-0 z-10 bg-[#13151C] p-3.5 sm:p-4 font-semibold text-[#CBD5E1] border-r border-white/15 shadow-[6px_0_12px_-6px_rgba(0,0,0,0.85)]">
                      공식 평당 인테리어
                    </td>
                    {brands.map((b, i) => {
                      const ic = b.interiorCost
                      const isCheapest = winners.lowestInteriorIdx === i
                      return (
                        <td key={i} className="p-3.5 sm:p-4 border-r border-white/6 last:border-r-0">
                          {ic ? (
                            <>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-extrabold text-white">
                                  평당 {ic.unitAreaCostRangeText}
                                </span>
                                {isCheapest && (
                                  <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300">
                                    단가 우위
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-[#8E95A2] mt-0.5">
                                {ic.standardAreaPyeong > 0
                                  ? `기준 ${ic.standardAreaPyeong}평 · 총 ${ic.totalCostRangeText}`
                                  : `총 ${ic.totalCostRangeText}`}
                              </p>
                            </>
                          ) : (
                            <span className="text-xs text-[#717784]">별도 미공시</span>
                          )}
                        </td>
                      )
                    })}
                  </tr>

                  {/* 9. 창업비 대비 연매출 배수 */}
                  <tr>
                    <td className="sticky left-0 z-10 bg-[#13151C] p-3.5 sm:p-4 font-semibold text-[#CBD5E1] border-r border-white/15 shadow-[6px_0_12px_-6px_rgba(0,0,0,0.85)]">
                      창업비 대비 연매출
                    </td>
                    {brands.map((b, i) => {
                      const ratio = getSalesToCostRatio(b)
                      const isBest = winners.bestRatioIdx === i
                      return (
                        <td key={i} className="p-3.5 sm:p-4 border-r border-white/6 last:border-r-0">
                          {ratio !== null ? (
                            <>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-extrabold text-[#F59E0B]">{ratio}배</span>
                                {isBest && (
                                  <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-[#F59E0B]/20 text-[#FBBF24]">
                                    투자효율 1위
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-[#717784] mt-0.5">
                                배수가 높을수록 초기비 대비 매출 큼
                              </p>
                            </>
                          ) : (
                            <span className="text-xs text-[#717784]">산출 불가</span>
                          )}
                        </td>
                      )
                    })}
                  </tr>

                  {/* 10. 주력 출점 지역 TOP 3 */}
                  <tr>
                    <td className="sticky left-0 z-10 bg-[#13151C] p-3.5 sm:p-4 font-semibold text-[#CBD5E1] border-r border-white/15 shadow-[6px_0_12px_-6px_rgba(0,0,0,0.85)]">
                      주력 출점 지역
                      <span className="block text-[10px] font-normal text-[#717784] mt-0.5">
                        가맹+직영 합계 기준
                      </span>
                    </td>
                    {brands.map((b, i) => {
                      const top3 = (b.regionalStores ?? []).filter((r) => r.totalCount > 0).slice(0, 3)
                      return (
                        <td key={i} className="p-3.5 sm:p-4 border-r border-white/6 last:border-r-0">
                          {top3.length > 0 ? (
                            <div className="space-y-0.5 text-xs text-[#CBD5E1]">
                              {top3.map((r, rIdx) => (
                                <div key={r.area}>
                                  <span className="text-[#717784] mr-1">{rIdx + 1}.</span>
                                  {r.area}{' '}
                                  <strong className="text-white">{r.totalCount.toLocaleString()}개</strong>
                                  <span className="text-[10px] text-[#717784] ml-1">
                                    (가맹 {r.franchiseCount.toLocaleString()}
                                    {r.directCount > 0 ? `·직영 ${r.directCount}` : ''})
                                  </span>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <span className="text-xs text-[#717784]">지역 상세 미등록</span>
                          )}
                        </td>
                      )
                    })}
                  </tr>

                  {/* 10-2. 가맹본부 재무 건전성 */}
                  <tr>
                    <td className="sticky left-0 z-10 bg-[#13151C] p-3.5 sm:p-4 font-semibold text-[#CBD5E1] border-r border-white/15 shadow-[6px_0_12px_-6px_rgba(0,0,0,0.85)]">
                      본사 재무 건전성
                      <span className="block text-[10px] font-normal text-[#717784] mt-0.5">
                        공시 구간값·부채&lt;200% 흑자=안정
                      </span>
                    </td>
                    {brands.map((b, i) => {
                      const fin = b.hqFinancial
                      return (
                        <td key={i} className="p-3.5 sm:p-4 border-r border-white/6 last:border-r-0">
                          {fin ? (
                            <>
                              <span
                                className={`inline-flex items-center gap-1 text-[10px] font-extrabold px-2 py-0.5 rounded-full border mb-1 ${
                                  fin.healthGrade === 'danger'
                                    ? 'bg-rose-500/15 text-rose-300 border-rose-500/35'
                                    : fin.healthGrade === 'caution'
                                    ? 'bg-amber-500/15 text-amber-300 border-amber-500/35'
                                    : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                                }`}
                              >
                                {fin.healthGrade === 'danger' ? (
                                  <ShieldAlert size={11} />
                                ) : fin.healthGrade === 'caution' ? (
                                  <AlertTriangle size={11} />
                                ) : (
                                  <CheckCircle2 size={11} />
                                )}
                                {fin.healthLabel}
                              </span>
                              <div className="space-y-0.5 text-[11px] text-[#9CA3AF]">
                                <div>
                                  매출 <strong className="text-white">{fin.salesText}</strong>
                                </div>
                                <div>
                                  영업이익{' '}
                                  <strong
                                    className={fin.isOperatingLoss ? 'text-rose-400' : 'text-[#F59E0B]'}
                                  >
                                    {fin.operatingProfitText}
                                  </strong>
                                </div>
                                <div>
                                  부채비율{' '}
                                  <strong
                                    className={
                                      fin.isCapitalImpaired ||
                                      (fin.debtRatioPct !== null && fin.debtRatioPct >= 200)
                                        ? 'text-rose-300'
                                        : 'text-emerald-300'
                                    }
                                  >
                                    {fin.isCapitalImpaired
                                      ? '자본잠식'
                                      : fin.debtRatioPct !== null
                                      ? `${fin.debtRatioPct}%`
                                      : '-'}
                                  </strong>
                                </div>
                              </div>
                            </>
                          ) : (
                            <span className="text-xs text-[#717784]">재무 미공시</span>
                          )}
                        </td>
                      )
                    })}
                  </tr>

                  {/* 10-3. 가맹본부 법 위반 · 제재 이력 */}
                  <tr>
                    <td className="sticky left-0 z-10 bg-[#13151C] p-3.5 sm:p-4 font-semibold text-[#CBD5E1] border-r border-white/15 shadow-[6px_0_12px_-6px_rgba(0,0,0,0.85)]">
                      법 위반 · 제재 이력
                    </td>
                    {brands.map((b, i) => {
                      const lv = b.lawViolation
                      return (
                        <td key={i} className="p-3.5 sm:p-4 border-r border-white/6 last:border-r-0">
                          {lv ? (
                            lv.hasViolation ? (
                              <>
                                <span className="inline-flex items-center gap-1 text-[10px] font-extrabold px-2 py-0.5 rounded-full border bg-rose-500/15 text-rose-300 border-rose-500/35 mb-1">
                                  <AlertTriangle size={10} /> 총 {lv.totalCount}건 확인
                                </span>
                                <p className="text-[11px] text-[#CBD5E1]">
                                  시정조치 {lv.ftcCorrectionCount} · 패소 {lv.civilLossCount} · 형벌{' '}
                                  {lv.criminalPenaltyCount}
                                </p>
                              </>
                            ) : (
                              <span className="inline-block text-[11px] font-bold px-2 py-0.5 rounded-full border bg-emerald-500/15 text-emerald-300 border-emerald-500/35">
                                이력 없음 (0건)
                              </span>
                            )
                          ) : (
                            <span className="text-xs text-[#717784]">공시 내역 없음</span>
                          )}
                        </td>
                      )
                    })}
                  </tr>

                  {/* 11. 브랜드별 즉시 실행 버튼 */}
                  <tr className="bg-[#0E1016]">
                    <td className="sticky left-0 z-10 bg-[#0E1016] p-3.5 sm:p-4 font-bold text-[#CBD5E1] border-r border-white/15 shadow-[6px_0_12px_-6px_rgba(0,0,0,0.85)]">
                      내 조건 대입 검증
                    </td>
                    {brands.map((b, i) => (
                      <td key={i} className="p-3.5 sm:p-4 border-r border-white/6 last:border-r-0">
                        <div className="space-y-2">
                          <Link
                            href={`/tools?brand=${encodeURIComponent(b.brandName)}`}
                            className="w-full py-2 px-3 rounded-lg bg-[#161820] hover:bg-white/10 border border-white/12 text-xs font-semibold text-white flex items-center justify-center gap-1.5 transition-colors"
                          >
                            <Calculator size={13} className="text-[#F59E0B]" />
                            실수익 계산
                          </Link>
                          <Link
                            href={`/session/new?brand=${encodeURIComponent(b.brandName)}&hq=${encodeURIComponent(b.hqName)}`}
                            className="w-full py-2 px-3 rounded-lg bg-[#F59E0B] hover:bg-[#FBBF24] text-[#0B0C10] text-xs font-extrabold flex items-center justify-center gap-1 transition-colors"
                          >
                            계약조건 검증
                            <ArrowRight size={12} />
                          </Link>
                        </div>
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <p className="text-xs text-[#A8B0BE] leading-relaxed break-keep">
            * 모든 수치는 공정거래위원회 가맹사업 정보공개서 공식 등록 데이터를 기반으로 자동 산출됩니다. 점포 임차보증금·권리금·별도공사(전기증설·냉난방·철거 등)는 정보공개서 초기 창업비에서 제외되어 있으므로, 후보 압축 후 반드시 무료 계산기와 계약 체크리스트로 본사 구두 설명과 대조해 보세요.
          </p>
        </>
      )}
    </div>
  )
}
