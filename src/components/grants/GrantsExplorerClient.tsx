'use client'

import { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import {
  Search,
  ExternalLink,
  Calendar,
  Building2,
  Phone,
  Loader2,
  X,
  Landmark,
  Calculator,
  ArrowRight,
  Clock,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react'
import type { BizGrantItem, GrantCategoryFilter } from '@/lib/bizinfo-api'
import type { PersonalizedMatchContext } from '@/lib/user-matching'
import { useClientPersonalizationState } from '@/lib/use-client-personalization'
import PersonalizationNotice from '@/components/ui/PersonalizationNotice'

interface GrantsExplorerClientProps {
  isLoggedIn?: boolean
  hasCustomProfileOrSession?: boolean
  matchContext?: PersonalizedMatchContext | null
}

const CATEGORY_TABS: Array<{ id: GrantCategoryFilter; label: string }> = [
  { id: 'founder', label: '외식 · 프랜차이즈 추천' },
  { id: 'finance', label: '초기자금 · 특례보증' },
  { id: 'startup', label: '간판 · 키오스크 · 위생설비' },
  { id: 'management', label: '고정비 · 고용 · 수수료' },
]

const REGION_CHIPS = [
  '서울',
  '전체',
  '경기',
  '인천',
  '부산',
  '대구',
  '대전',
  '광주',
  '울산',
  '세종',
  '강원',
  '충북',
  '충남',
  '전북',
  '전남',
  '경북',
  '경남',
  '제주',
] as const

const API_PAGE_SIZE = 10
const MOBILE_PAGE_SIZE = 5

const KEYWORD_SUGGESTIONS = [
  '음식점',
  '외식',
  '프랜차이즈',
  '창업자금',
  '특례보증',
  '간판',
  '위생',
  '키오스크',
] as const

export default function GrantsExplorerClient({
  isLoggedIn: initialLoggedIn,
  hasCustomProfileOrSession: initialHasCustom = false,
  matchContext: initialMatchContext = null,
}: GrantsExplorerClientProps) {
  const searchParams = useSearchParams()
  const initCat = searchParams.get('category') as GrantCategoryFilter | null
  const initRegion = searchParams.get('region')
  const initGu = searchParams.get('gu')?.trim() ?? ''
  const initQ = searchParams.get('q')?.trim() ?? ''

  const hasExplicitQuery = Boolean(initCat || initRegion || initGu || initQ)
  const usePersonalAuto =
    !hasExplicitQuery &&
    Boolean(
      initialMatchContext &&
        initialHasCustom &&
        (initialMatchContext.hasRegionPreference || initialMatchContext.grantCategory !== 'founder')
    )

  const [category, setCategory] = useState<GrantCategoryFilter>(() => {
    if (initCat && CATEGORY_TABS.some((t) => t.id === initCat)) return initCat
    if (usePersonalAuto && initialMatchContext && CATEGORY_TABS.some((t) => t.id === initialMatchContext.grantCategory)) {
      return initialMatchContext.grantCategory
    }
    return 'founder'
  })
  const [region, setRegion] = useState<string>(() => {
    if (initRegion && (REGION_CHIPS as readonly string[]).includes(initRegion)) return initRegion
    if (usePersonalAuto && initialMatchContext?.hasRegionPreference) return initialMatchContext.grantRegion
    return '서울'
  })
  const [sigunguHint, setSigunguHint] = useState<string>(
    initGu || (usePersonalAuto ? initialMatchContext?.sigunguHint ?? '' : '')
  )
  const [isPersonalizedActive, setIsPersonalizedActive] = useState(usePersonalAuto)
  const [query, setQuery] = useState<string>(initQ)
  const [debouncedQuery, setDebouncedQuery] = useState<string>(initQ)
  const [page, setPage] = useState<number>(1)
  const [isMobile, setIsMobile] = useState<boolean>(false)

  const [apiItems, setApiItems] = useState<BizGrantItem[]>([])
  const [totalMatched, setTotalMatched] = useState<number | null>(null)
  const [isLoading, setIsLoading] = useState<boolean>(true)
  const [error, setError] = useState<string | null>(null)
  const cacheRef = useRef<
    Map<string, { items: BizGrantItem[]; totalMatched: number }>
  >(new Map())
  const listTopRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const mq = window.matchMedia('(max-width: 767px)')
    const sync = () => setIsMobile(mq.matches)
    Promise.resolve().then(sync)
    mq.addEventListener('change', sync)
    return () => mq.removeEventListener('change', sync)
  }, [])

  const displayPageSize = isMobile ? MOBILE_PAGE_SIZE : API_PAGE_SIZE
  const safeTotalMatched = totalMatched ?? 0
  const displayTotalPages = Math.max(1, Math.ceil(safeTotalMatched / displayPageSize))
  const safePage = Math.min(page, displayTotalPages)
  const globalStart = (safePage - 1) * displayPageSize
  const apiPage = Math.floor(globalStart / API_PAGE_SIZE) + 1
  const localOffset = globalStart % API_PAGE_SIZE
  const visibleItems = apiItems.slice(localOffset, localOffset + displayPageSize)

  const { data: clientPersonal, isAuthChecking } = useClientPersonalizationState(
    initialLoggedIn !== undefined,
    (loaded) => {
      if (hasExplicitQuery) return
      const ctx = loaded.matchContext
      const shouldAuto = Boolean(
        ctx &&
          loaded.hasCustomProfileOrSession &&
          (ctx.hasRegionPreference || ctx.grantCategory !== 'founder')
      )
      if (!shouldAuto || !ctx) return
      setIsPersonalizedActive(true)
      setPage(1)
      if (ctx.grantCategory) setCategory(ctx.grantCategory)
      if (ctx.hasRegionPreference && ctx.grantRegion) setRegion(ctx.grantRegion)
      if (ctx.sigunguHint) setSigunguHint(ctx.sigunguHint)
    }
  )

  const isLoggedIn = initialLoggedIn ?? Boolean(clientPersonal?.isLoggedIn)
  const matchContext = initialMatchContext ?? clientPersonal?.matchContext ?? null

  useEffect(() => {
    const t = setTimeout(() => {
      const nextQ = query.trim()
      setDebouncedQuery((prev) => {
        if (prev !== nextQ) setPage(1)
        return nextQ
      })
    }, 260)
    return () => clearTimeout(t)
  }, [query])

  const buildApiKey = (
    cat: GrantCategoryFilter,
    reg: string,
    gu: string,
    qText: string,
    targetApiPage: number
  ) => {
    const params = new URLSearchParams({
      category: cat,
      region: reg,
      page: String(targetApiPage),
      limit: String(API_PAGE_SIZE),
    })
    if (qText) params.set('q', qText)
    if (gu) params.set('gu', gu)
    return params.toString()
  }

  useEffect(() => {
    let cancelled = false
    const cacheKey = buildApiKey(category, region, sigunguHint, debouncedQuery, apiPage)

    const cached = cacheRef.current.get(cacheKey)
    if (cached) {
      Promise.resolve().then(() => {
        if (cancelled) return
        setError(null)
        setApiItems(cached.items)
        setTotalMatched(cached.totalMatched)
        setIsLoading(false)
      })
      return () => {
        cancelled = true
      }
    }

    ;(async () => {
      try {
        setIsLoading(true)
        const res = await fetch(`/api/grants/search?${cacheKey}`)
        const data = (await res.json()) as {
          items?: BizGrantItem[]
          totalMatched?: number
          error?: string
        }
        if (!cancelled) {
          if (!res.ok) {
            setError(data.error ?? '공고 목록을 불러오지 못했습니다.')
            setApiItems([])
          } else {
            const nextItems = data.items ?? []
            const nextTotal = Number(data.totalMatched ?? 0)
            cacheRef.current.set(cacheKey, {
              items: nextItems,
              totalMatched: nextTotal,
            })
            setError(null)
            setApiItems(nextItems)
            setTotalMatched(nextTotal)
          }
        }
      } catch {
        if (!cancelled) setError('네트워크 오류가 발생했습니다.')
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [category, region, sigunguHint, debouncedQuery, apiPage])

  const handleResetToDefault = () => {
    const nextKey = buildApiKey('founder', '서울', '', '', 1)
    if (!cacheRef.current.has(nextKey)) setIsLoading(true)
    setIsPersonalizedActive(false)
    setCategory('founder')
    setRegion('서울')
    setSigunguHint('')
    setQuery('')
    setDebouncedQuery('')
    setPage(1)
  }

  const handlePageChange = (nextPage: number) => {
    if (nextPage === safePage || nextPage < 1 || nextPage > displayTotalPages) return
    const nextApiPage = Math.floor(((nextPage - 1) * displayPageSize) / API_PAGE_SIZE) + 1
    const nextKey = buildApiKey(category, region, sigunguHint, debouncedQuery, nextApiPage)
    // 모바일에서 같은 10건 묶음 내 이동(예: 1→2페이지)은 캐시 슬라이싱으로 즉시 전환
    if (nextApiPage !== apiPage && !cacheRef.current.has(nextKey)) {
      setIsLoading(true)
    }
    setPage(nextPage)
    listTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const noticeSummaryParts = [
    matchContext?.hasRegionPreference
      ? `${matchContext.grantRegion}${matchContext.sigunguHint ? ` ${matchContext.sigunguHint}` : ''}`
      : null,
    matchContext?.grantCategory === 'finance'
      ? '정책자금·보증 우선'
      : matchContext?.grantCategory === 'management'
      ? '경영·업종전환 우선'
      : null,
  ].filter(Boolean)

  return (
    <div className="space-y-6">
      <PersonalizationNotice
        mode="grants"
        isLoggedIn={isLoggedIn}
        isAuthLoading={isAuthChecking}
        isPersonalizedActive={isPersonalizedActive}
        summaryLabel={noticeSummaryParts.join(' · ') || '소상공인 맞춤'}
        loginRedirectPath="/grants"
        onResetToDefault={handleResetToDefault}
      />

      {/* 상단 필터 컨트롤 */}
      <div className="bg-[#13151C] border border-white/10 rounded-2xl p-5 sm:p-6 space-y-4">
        {/* 분야 탭 */}
        <div className="flex flex-wrap gap-2">
          {CATEGORY_TABS.map((t) => {
            const active = category === t.id
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  if (t.id === category) return
                  const nextKey = buildApiKey(t.id, region, sigunguHint, debouncedQuery, 1)
                  if (!cacheRef.current.has(nextKey)) setIsLoading(true)
                  setPage(1)
                  setCategory(t.id)
                }}
                className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold border transition-all cursor-pointer ${
                  active
                    ? 'bg-[#F59E0B] text-[#0B0C10] border-[#F59E0B]'
                    : 'bg-[#0B0C10] text-[#CBD5E1] border-white/10 hover:border-[#F59E0B]/40 hover:text-white'
                }`}
              >
                {t.label}
              </button>
            )
          })}
        </div>

        {/* 키워드 검색 + 추천 키워드 */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative w-full lg:w-96">
            <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#F59E0B]" />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setIsLoading(true)
                setQuery(e.target.value)
              }}
              placeholder="공고명·지원내용 검색 (예: 창업자금, 청년, 융자)"
              className="w-full bg-[#0B0C10] border border-white/15 focus:border-[#F59E0B] rounded-xl pl-10 pr-9 py-2.5 text-sm text-white outline-none placeholder:text-[#6B7280]"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setIsLoading(true)
                  setQuery('')
                }}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6B7280] hover:text-white cursor-pointer"
              >
                <X size={14} />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-[#A8B0BE] mr-1">추천 검색:</span>
            {KEYWORD_SUGGESTIONS.map((kw) => (
              <button
                key={kw}
                type="button"
                onClick={() => {
                  if (kw === query) return
                  const nextKey = buildApiKey(category, region, sigunguHint, kw, 1)
                  if (!cacheRef.current.has(nextKey)) setIsLoading(true)
                  setPage(1)
                  setQuery(kw)
                }}
                className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                  query === kw
                    ? 'bg-[#F59E0B]/20 text-[#FBBF24] border-[#F59E0B]/45'
                    : 'bg-[#0B0C10] text-[#CBD5E1] border-white/12 hover:text-white'
                }`}
              >
                #{kw}
              </button>
            ))}
          </div>
        </div>

        {/* 지역 필터 */}
        <div className="pt-3 border-t border-white/8 flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          <span className="text-xs font-semibold text-[#A8B0BE] shrink-0 mr-1">지역 선택:</span>
          {REGION_CHIPS.map((r) => {
            const active = region === r
            return (
              <button
                key={r}
                type="button"
                onClick={() => {
                  if (r === region) return
                  const nextKey = buildApiKey(category, r, sigunguHint, debouncedQuery, 1)
                  if (!cacheRef.current.has(nextKey)) setIsLoading(true)
                  setPage(1)
                  setRegion(r)
                }}
                className={`px-3.5 py-2 min-h-[44px] rounded-full text-xs sm:text-[13px] font-bold whitespace-nowrap border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#F59E0B] text-[#0B0C10] border-[#F59E0B]'
                    : 'bg-[#0B0C10] text-[#CBD5E1] border-white/12 hover:border-[#F59E0B]/40'
                }`}
              >
                {r}
              </button>
            )
          })}
        </div>
      </div>

      {/* 결과 카운트 (로딩 중 0건 오인 노출 방지) */}
      <div
        ref={listTopRef}
        className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#A8B0BE] scroll-mt-20"
      >
        {isLoading || totalMatched === null ? (
          <p className="inline-flex items-center gap-2 text-xs text-[#CBD5E1]">
            <span className="inline-block w-3 h-3 rounded-full bg-[#F59E0B]/60 animate-pulse" />
            지원금 공고 건수를 조회하고 있습니다...
          </p>
        ) : (
          <p>
            현재 접수 가능 공고{' '}
            <strong className="text-white tabular-nums">{safeTotalMatched.toLocaleString()}건</strong>
            {safeTotalMatched > 0
              ? ` (${(globalStart + 1).toLocaleString()}~${Math.min(
                  safePage * displayPageSize,
                  safeTotalMatched
                ).toLocaleString()}번째 · ${safePage}/${displayTotalPages}페이지)`
              : ''}
          </p>
        )}
        <p className="text-xs text-[#A8B0BE]">
          기간 종료·비관련 공고 제외 · 음식점·카페·프랜차이즈 창업자 실전 지원금만 선별
        </p>
      </div>

      {/* 공고 리스트 */}
      {isLoading ? (
        <div className="bg-[#13151C] border border-white/10 rounded-2xl py-16 flex flex-col items-center justify-center gap-3 text-sm text-[#9CA3AF]">
          <Loader2 size={22} className="animate-spin text-[#F59E0B]" />
          기업마당 최신 지원사업·정책자금 공고를 불러오고 있습니다...
        </div>
      ) : error ? (
        <div className="bg-[#13151C] border border-rose-500/30 rounded-2xl p-6 text-center text-sm text-rose-300">
          {error}
        </div>
      ) : visibleItems.length === 0 ? (
        <div className="bg-[#13151C] border border-white/10 rounded-2xl py-14 px-6 text-center space-y-2">
          <p className="text-base font-bold text-white">조건에 맞는 진행 중 공고가 없습니다</p>
          <p className="text-xs text-[#9CA3AF]">
            지역을 &lsquo;전체&rsquo;로 바꾸거나 &lsquo;외식 · 프랜차이즈 추천&rsquo; 탭을 선택해 보세요.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {visibleItems.map((item) => (
            <article
              key={item.id}
              className="bg-[#13151C] border border-white/10 hover:border-[#F59E0B]/40 rounded-2xl p-5 flex flex-col justify-between transition-colors"
            >
              <div>
                {/* 상단 배지 */}
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs font-bold px-2.5 py-0.5 rounded-md bg-[#F59E0B]/15 text-[#F59E0B] border border-[#F59E0B]/35">
                      {item.purposeTag || item.fieldName || '소상공인'}
                    </span>
                    {item.fieldName && (
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-white/8 text-[#CBD5E1]">
                        {item.fieldName}
                      </span>
                    )}
                  </div>

                  {item.dDay !== null ? (
                    <span
                      className={`inline-flex items-center gap-1 text-[11px] font-extrabold px-2.5 py-0.5 rounded-full border tabular-nums ${
                        item.isDeadlineSoon
                          ? 'bg-rose-500/15 text-rose-300 border-rose-500/35'
                          : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                      }`}
                    >
                      <Clock size={11} />
                      {item.dDay === 0 ? '오늘 마감' : `D-${item.dDay}`}
                    </span>
                  ) : item.isAlwaysOpen ? (
                    <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-sky-500/15 text-sky-300 border border-sky-500/30">
                      상시·소진시
                    </span>
                  ) : null}
                </div>

                {/* 공고 제목 */}
                <h2 className="text-base font-extrabold text-white leading-snug mb-2 break-keep">
                  {item.title}
                </h2>

                {/* 요약 */}
                {item.summaryText && (
                  <p className="text-[13px] text-[#CBD5E1] leading-relaxed line-clamp-3 mb-2.5 break-keep">
                    {item.summaryText}
                  </p>
                )}

                {item.purposeReason && (
                  <p className="text-xs font-semibold text-[#FBBF24] bg-[#F59E0B]/8 border border-[#F59E0B]/20 rounded-lg px-2.5 py-1.5 mb-3 break-keep">
                    ✓ {item.purposeReason}
                  </p>
                )}
              </div>

              <div className="space-y-3 pt-3 border-t border-white/8">
                <div className="space-y-1.5 text-xs text-[#9CA3AF]">
                  <p className="flex items-center gap-1.5 truncate">
                    <Building2 size={13} className="text-[#F59E0B] shrink-0" />
                    <span>
                      주관: <strong className="text-[#F8FAFC]">{item.orgName}</strong>
                      {item.execOrgName && item.execOrgName !== item.orgName
                        ? ` (${item.execOrgName})`
                        : ''}
                    </span>
                  </p>
                  <p className="flex items-center gap-1.5 tabular-nums">
                    <Calendar size={13} className="text-[#F59E0B] shrink-0" />
                    <span>신청기간: {item.applyPeriod}</span>
                  </p>
                  {item.contact && (
                    <p className="flex items-center gap-1.5 truncate">
                      <Phone size={13} className="text-[#F59E0B] shrink-0" />
                      <span className="truncate">문의: {item.contact}</span>
                    </p>
                  )}
                </div>

                {item.url && (
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full py-2.5 px-3 rounded-xl bg-[#161820] hover:bg-[#F59E0B] text-[#F8FAFC] hover:text-[#0B0C10] border border-white/12 hover:border-[#F59E0B] text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-all"
                  >
                    기업마당 공고 원문 · 신청방법 보기
                    <ExternalLink size={13} />
                  </a>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      {/* 페이지네이션 */}
      {!isLoading && !error && displayTotalPages > 1 && (
        <div className="flex items-center justify-center gap-1.5 pt-2">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => handlePageChange(safePage - 1)}
            className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-[#13151C] border border-white/10 text-xs font-bold text-[#CBD5E1] hover:border-[#F59E0B]/45 hover:text-white disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            <ChevronLeft size={14} />
            이전
          </button>
          {Array.from({ length: displayTotalPages }, (_, idx) => idx + 1)
            .filter((p) => p === 1 || p === displayTotalPages || Math.abs(p - safePage) <= 2)
            .map((p, idx, arr) => {
              const prevP = arr[idx - 1]
              const showEllipsis = prevP !== undefined && p - prevP > 1
              return (
                <span key={p} className="inline-flex items-center gap-1.5">
                  {showEllipsis && <span className="text-xs text-[#717784] px-1">…</span>}
                  <button
                    type="button"
                    onClick={() => handlePageChange(p)}
                    className={`min-w-9 h-9 px-2.5 rounded-xl text-xs font-bold border transition-colors tabular-nums cursor-pointer ${
                      p === safePage
                        ? 'bg-[#F59E0B] text-[#0B0C10] border-[#F59E0B]'
                        : 'bg-[#13151C] text-[#CBD5E1] border-white/10 hover:border-[#F59E0B]/45 hover:text-white'
                    }`}
                  >
                    {p}
                  </button>
                </span>
              )
            })}
          <button
            type="button"
            disabled={safePage >= displayTotalPages}
            onClick={() => handlePageChange(safePage + 1)}
            className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-[#13151C] border border-white/10 text-xs font-bold text-[#CBD5E1] hover:border-[#F59E0B]/45 hover:text-white disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            다음
            <ChevronRight size={14} />
          </button>
        </div>
      )}

      {/* 하단 맞춤 연계 CTA */}
      <div className="bg-[#13151C] border border-[#F59E0B]/30 rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-bold text-[#F59E0B] flex items-center gap-1.5">
            <Landmark size={14} />
            정책자금·지원금 받기 전 내 자본 계획 먼저 확인하세요
          </p>
          <p className="text-xs sm:text-sm text-[#CBD5E1] break-keep">
            대출 비율이 30%를 넘으면 원리금 상환 부담이 커집니다. 무료 계산기와 브랜드 계약 검증으로 실제 감당 가능한 투자금을 점검하세요.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          <Link
            href="/tools"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0B0C10] border border-white/15 hover:border-[#F59E0B] text-xs font-bold text-white transition-colors"
          >
            <Calculator size={14} className="text-[#F59E0B]" />
            실수익 계산기
          </Link>
          <Link
            href="/session/new"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#F59E0B] hover:bg-[#FBBF24] text-xs font-extrabold text-[#0B0C10] transition-colors"
          >
            가맹계약 검증하기
            <ArrowRight size={14} />
          </Link>
        </div>
      </div>
    </div>
  )
}
