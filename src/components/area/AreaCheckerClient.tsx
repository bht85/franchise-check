'use client'

import { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import {
  MapPin,
  Store,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Layers,
  Calculator,
  ArrowRight,
  Building2,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react'
import { SDSC_CATEGORIES, type DongCompetitionAnalysis, type RegionOption } from '@/lib/sdsc-api'
import type { PersonalizedMatchContext } from '@/lib/user-matching'
import { useClientPersonalization } from '@/lib/use-client-personalization'
import PersonalizationNotice from '@/components/ui/PersonalizationNotice'

interface AreaCheckerClientProps {
  isLoggedIn?: boolean
  hasCustomProfileOrSession?: boolean
  matchContext?: PersonalizedMatchContext | null
}

const POPULAR_AREAS = [
  {
    label: '마포 서교동 · 카페',
    sidoCd: '11',
    sidoNm: '서울특별시',
    signguCd: '11440',
    signguNm: '마포구',
    adongCd: '11440660',
    adongNm: '서교동',
    categoryId: 'cafe',
  },
  {
    label: '강남 역삼1동 · 치킨',
    sidoCd: '11',
    sidoNm: '서울특별시',
    signguCd: '11680',
    signguNm: '강남구',
    adongCd: '11680640',
    adongNm: '역삼1동',
    categoryId: 'chicken',
  },
  {
    label: '성동 성수1가2동 · 카페',
    sidoCd: '11',
    sidoNm: '서울특별시',
    signguCd: '11200',
    signguNm: '성동구',
    adongCd: '11200660',
    adongNm: '성수1가2동',
    categoryId: 'cafe',
  },
  {
    label: '분당 정자1동 · 분식',
    sidoCd: '41',
    sidoNm: '경기도',
    signguCd: '41135',
    signguNm: '성남시 분당구',
    adongCd: '41135550',
    adongNm: '정자1동',
    categoryId: 'bunsik',
  },
] as const

export default function AreaCheckerClient({
  isLoggedIn: initialLoggedIn,
  hasCustomProfileOrSession: initialHasCustom = false,
  matchContext: initialMatchContext = null,
}: AreaCheckerClientProps) {
  const searchParams = useSearchParams()
  const rawSidoParam = searchParams.get('sido')?.trim() ?? ''
  const rawGuParam = searchParams.get('gu')?.trim() ?? ''
  const rawCatParam = searchParams.get('category')?.trim() ?? ''
  const hasExplicitQuery = Boolean(rawSidoParam || rawGuParam || rawCatParam)

  const initialAuto =
    !hasExplicitQuery &&
    Boolean(
      initialMatchContext &&
        initialHasCustom &&
        (initialMatchContext.hasRegionPreference || initialMatchContext.areaCategoryId !== 'cafe')
    )
  const effSidoParam = rawSidoParam || (initialAuto ? initialMatchContext?.areaSidoCode ?? '' : '')
  const effGuParam = rawGuParam || (initialAuto ? initialMatchContext?.sigunguHint ?? '' : '')
  const effCatParam = rawCatParam || (initialAuto ? initialMatchContext?.areaCategoryId ?? '' : '')

  const hasCustomRegionParam =
    (/^\d{2}$/.test(effSidoParam) && effSidoParam !== '11') || Boolean(effGuParam)
  const initialSidoCode = /^\d{2}$/.test(effSidoParam) ? effSidoParam : '11'

  const [sidoList, setSidoList] = useState<RegionOption[]>([{ code: '11', name: '서울특별시' }])
  const [sigunguList, setSigunguList] = useState<RegionOption[]>(() =>
    hasCustomRegionParam ? [] : [{ code: '11440', name: '마포구' }]
  )
  const [dongList, setDongList] = useState<RegionOption[]>(() =>
    hasCustomRegionParam ? [] : [{ code: '11440660', name: '서교동' }]
  )

  const [sigunguParent, setSigunguParent] = useState(() => (hasCustomRegionParam ? '' : '11'))
  const [dongParent, setDongParent] = useState(() => (hasCustomRegionParam ? '' : '11440'))

  const [selectedSido, setSelectedSido] = useState(initialSidoCode)
  const [selectedSigungu, setSelectedSigungu] = useState(() => (hasCustomRegionParam ? '' : '11440'))
  const [selectedDong, setSelectedDong] = useState(() => (hasCustomRegionParam ? '' : '11440660'))
  const [selectedCategory, setSelectedCategory] = useState(() =>
    effCatParam && SDSC_CATEGORIES.some((c) => c.id === effCatParam) ? effCatParam : 'cafe'
  )
  const [isPersonalizedActive, setIsPersonalizedActive] = useState(initialAuto)
  const pendingGuHintRef = useRef(effGuParam)
  const sigunguListRef = useRef<RegionOption[]>(sigunguList)
  const selectedSidoRef = useRef(selectedSido)

  const [analysis, setAnalysis] = useState<DongCompetitionAnalysis | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [storePage, setStorePage] = useState(1)
  const STORES_PER_PAGE = 10
  const regionCacheRef = useRef<Map<string, RegionOption[]>>(new Map())
  const analysisCacheRef = useRef<Map<string, DongCompetitionAnalysis>>(new Map())

  const clientPersonal = useClientPersonalization(initialLoggedIn !== undefined, (loaded) => {
    if (hasExplicitQuery) return
    const ctx = loaded.matchContext
    const shouldAuto = Boolean(
      ctx &&
        loaded.hasCustomProfileOrSession &&
        (ctx.hasRegionPreference || ctx.areaCategoryId !== 'cafe')
    )
    if (!shouldAuto || !ctx) return
    setIsPersonalizedActive(true)
    if (ctx.areaCategoryId && SDSC_CATEGORIES.some((c) => c.id === ctx.areaCategoryId)) {
      setSelectedCategory(ctx.areaCategoryId)
    }
    const nextSido = /^\d{2}$/.test(ctx.areaSidoCode ?? '') ? ctx.areaSidoCode! : ''
    const guHint = ctx.sigunguHint ?? ''
    pendingGuHintRef.current = guHint
    if (nextSido && nextSido !== selectedSidoRef.current) {
      setSelectedSido(nextSido)
    } else if (guHint && sigunguListRef.current.length > 0) {
      const guNorm = guHint.replace(/(시|군|구)$/, '').trim()
      const matched =
        guNorm.length >= 2
          ? sigunguListRef.current.find((x) => x.name.includes(guHint) || x.name.includes(guNorm))
          : undefined
      if (matched) {
        pendingGuHintRef.current = ''
        setSelectedSigungu(matched.code)
      }
    }
  })

  const isLoggedIn = initialLoggedIn ?? Boolean(clientPersonal?.isLoggedIn)
  const matchContext = initialMatchContext ?? clientPersonal?.matchContext ?? null

  useEffect(() => {
    selectedSidoRef.current = selectedSido
  }, [selectedSido])

  useEffect(() => {
    sigunguListRef.current = sigunguList
  }, [sigunguList])

  // 1) 시·도 목록 최초 로드
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const res = await fetch('/api/area/regions?level=sido')
        if (!res.ok || cancelled) return
        const data = (await res.json()) as { items?: RegionOption[] }
        if (!cancelled && data.items && data.items.length > 0) setSidoList(data.items)
      } catch {
        // 무시
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  // 2) 선택 시·도 → 시·군·구 목록 로드 (클라이언트 캐시 우선)
  useEffect(() => {
    if (!selectedSido) return
    let cancelled = false
    const applyItems = (items: RegionOption[]) => {
      if (cancelled) return
      setSigunguList(items)
      setSigunguParent(selectedSido)
      if (items.length === 0) {
        setSelectedSigungu('')
        setDongList([])
        setDongParent('')
        setSelectedDong('')
        setIsLoading(false)
      } else {
        const guHint = pendingGuHintRef.current
        pendingGuHintRef.current = ''
        const guNorm = guHint.replace(/(시|군|구)$/, '').trim()
        const matchedByHint =
          guNorm.length >= 2
            ? items.find((x) => x.name.includes(guHint) || x.name.includes(guNorm))
            : undefined
        setSelectedSigungu((prev) =>
          matchedByHint
            ? matchedByHint.code
            : items.some((x) => x.code === prev)
            ? prev
            : items[0].code
        )
      }
    }

    const cacheKey = `sigungu:${selectedSido}`
    const cached = regionCacheRef.current.get(cacheKey)
    if (cached) {
      Promise.resolve().then(() => applyItems(cached))
      return () => {
        cancelled = true
      }
    }

    ;(async () => {
      try {
        const res = await fetch(`/api/area/regions?level=sigungu&parent=${encodeURIComponent(selectedSido)}`)
        if (!res.ok || cancelled) return
        const data = (await res.json()) as { items?: RegionOption[] }
        const items = data.items ?? []
        if (items.length > 0) regionCacheRef.current.set(cacheKey, items)
        applyItems(items)
      } catch {
        // 무시
      }
    })()
    return () => {
      cancelled = true
    }
  }, [selectedSido])

  // 3) 선택 시·군·구 → 행정동 목록 로드 (클라이언트 캐시 우선)
  useEffect(() => {
    if (!selectedSigungu) return
    let cancelled = false
    const applyItems = (items: RegionOption[]) => {
      if (cancelled) return
      setDongList(items)
      setDongParent(selectedSigungu)
      if (items.length === 0) {
        setSelectedDong('')
        setIsLoading(false)
      } else {
        setSelectedDong((prev) =>
          items.some((x) => x.code === prev) ? prev : items[0].code
        )
      }
    }

    const cacheKey = `dong:${selectedSigungu}`
    const cached = regionCacheRef.current.get(cacheKey)
    if (cached) {
      Promise.resolve().then(() => applyItems(cached))
      return () => {
        cancelled = true
      }
    }

    ;(async () => {
      try {
        const res = await fetch(`/api/area/regions?level=dong&parent=${encodeURIComponent(selectedSigungu)}`)
        if (!res.ok || cancelled) return
        const data = (await res.json()) as { items?: RegionOption[] }
        const items = data.items ?? []
        if (items.length > 0) regionCacheRef.current.set(cacheKey, items)
        applyItems(items)
      } catch {
        // 무시
      }
    })()
    return () => {
      cancelled = true
    }
  }, [selectedSigungu])

  // 4) 시·도 / 시·군·구 / 행정동 정합성이 확인된 뒤에만 상권 분석 호출 (클라이언트 캐시 우선)
  useEffect(() => {
    if (!selectedSigungu || !selectedDong || !selectedCategory) return
    if (sigunguParent !== selectedSido || dongParent !== selectedSigungu) return
    let cancelled = false
    const params = new URLSearchParams({
      signguCd: selectedSigungu,
      adongCd: selectedDong,
      category: selectedCategory,
    })
    const cacheKey = params.toString()
    const cached = analysisCacheRef.current.get(cacheKey)
    if (cached) {
      Promise.resolve().then(() => {
        if (cancelled) return
        setError(null)
        setAnalysis(cached)
        setStorePage(1)
        setIsLoading(false)
      })
      return () => {
        cancelled = true
      }
    }

    ;(async () => {
      try {
        const res = await fetch(`/api/area/analyze?${cacheKey}`)
        const data = (await res.json()) as {
          analysis?: DongCompetitionAnalysis | null
          error?: string
        }
        if (!cancelled) {
          if (!res.ok || !data.analysis) {
            setError(data.error ?? '상권 데이터를 불러오지 못했습니다.')
            setAnalysis(null)
          } else {
            analysisCacheRef.current.set(cacheKey, data.analysis)
            setError(null)
            setAnalysis(data.analysis)
            setStorePage(1)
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
  }, [selectedSido, selectedSigungu, selectedDong, selectedCategory, sigunguParent, dongParent])

  const handleSelectPreset = (p: (typeof POPULAR_AREAS)[number]) => {
    setIsLoading(true)
    setSelectedSido(p.sidoCd)
    setSelectedSigungu(p.signguCd)
    setSelectedDong(p.adongCd)
    setSelectedCategory(p.categoryId)
  }

  const currentSidoName =
    sidoList.find((x) => x.code === selectedSido)?.name ??
    POPULAR_AREAS.find((p) => p.sidoCd === selectedSido)?.sidoNm ??
    ''
  const currentGuName =
    sigunguList.find((x) => x.code === selectedSigungu)?.name ??
    POPULAR_AREAS.find((p) => p.signguCd === selectedSigungu)?.signguNm ??
    ''
  const currentDongName =
    dongList.find((x) => x.code === selectedDong)?.name ??
    POPULAR_AREAS.find((p) => p.adongCd === selectedDong)?.adongNm ??
    ''

  const gradeTone =
    analysis?.densityGrade === 'crowded'
      ? {
          badge: 'bg-rose-500/15 text-rose-300 border-rose-500/35',
          text: 'text-rose-400',
          icon: AlertTriangle,
        }
      : analysis?.densityGrade === 'calm'
      ? {
          badge: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35',
          text: 'text-emerald-400',
          icon: CheckCircle2,
        }
      : {
          badge: 'bg-[#F59E0B]/15 text-[#FBBF24] border-[#F59E0B]/35',
          text: 'text-[#F59E0B]',
          icon: MapPin,
        }

  const GradeIcon = gradeTone.icon

  const handleResetToDefault = () => {
    setIsLoading(true)
    setIsPersonalizedActive(false)
    pendingGuHintRef.current = ''
    setSelectedSido('11')
    setSelectedSigungu('11440')
    setSelectedDong('11440660')
    setSelectedCategory('cafe')
  }

  const noticeSummaryParts = [
    matchContext?.hasRegionPreference
      ? `${matchContext.grantRegion}${matchContext.sigunguHint ? ` ${matchContext.sigunguHint}` : ''}`
      : null,
    matchContext?.industryLabel ?? null,
  ].filter(Boolean)

  return (
    <div className="space-y-6">
      <PersonalizationNotice
        mode="area"
        isLoggedIn={isLoggedIn}
        isPersonalizedActive={isPersonalizedActive}
        summaryLabel={noticeSummaryParts.join(' · ') || '맞춤 조건'}
        loginRedirectPath="/area"
        onResetToDefault={handleResetToDefault}
      />

      {/* 컨트롤 카드: 인기 상권 1탭 + 시/도·구·동 선택 + 업종 칩 */}
      <div className="bg-[#13151C] border border-white/10 rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <span className="text-xs font-bold text-[#717784] shrink-0 mr-1">인기 상권 빠른 보기:</span>
          {POPULAR_AREAS.map((p) => {
            const active = selectedDong === p.adongCd && selectedCategory === p.categoryId
            return (
              <button
                key={p.label}
                type="button"
                onClick={() => handleSelectPreset(p)}
                className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap border transition-all cursor-pointer ${
                  active
                    ? 'bg-[#F59E0B] text-[#0B0C10] border-[#F59E0B]'
                    : 'bg-[#0B0C10] text-[#CBD5E1] border-white/10 hover:border-[#F59E0B]/40 hover:text-white'
                }`}
              >
                {p.label}
              </button>
            )
          })}
        </div>

        {/* 시/도 · 시/군/구 · 행정동 선택 */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label htmlFor="area-sido" className="block text-xs font-semibold text-[#9CA3AF] mb-1.5">
              1. 시 · 도
            </label>
            <select
              id="area-sido"
              value={selectedSido}
              onChange={(e) => {
                setIsLoading(true)
                setSelectedSido(e.target.value)
                setSelectedSigungu('')
                setSelectedDong('')
              }}
              className="w-full bg-[#0B0C10] border border-white/15 focus:border-[#F59E0B] rounded-xl px-3.5 py-2.5 text-sm text-white outline-none"
            >
              {sidoList.length === 0 ? (
                <option value="11">서울특별시</option>
              ) : (
                sidoList.map((s) => (
                  <option key={s.code} value={s.code}>
                    {s.name}
                  </option>
                ))
              )}
            </select>
          </div>

          <div>
            <label htmlFor="area-sigungu" className="block text-xs font-semibold text-[#9CA3AF] mb-1.5">
              2. 시 · 군 · 구
            </label>
            <select
              id="area-sigungu"
              value={selectedSigungu}
              onChange={(e) => {
                setIsLoading(true)
                setSelectedSigungu(e.target.value)
                setSelectedDong('')
              }}
              className="w-full bg-[#0B0C10] border border-white/15 focus:border-[#F59E0B] rounded-xl px-3.5 py-2.5 text-sm text-white outline-none"
            >
              {sigunguList.length === 0 ? (
                <option value="11440">마포구</option>
              ) : (
                sigunguList.map((g) => (
                  <option key={g.code} value={g.code}>
                    {g.name}
                  </option>
                ))
              )}
            </select>
          </div>

          <div>
            <label htmlFor="area-dong" className="block text-xs font-semibold text-[#9CA3AF] mb-1.5">
              3. 행정동
            </label>
            <select
              id="area-dong"
              value={selectedDong}
              onChange={(e) => {
                setIsLoading(true)
                setSelectedDong(e.target.value)
              }}
              className="w-full bg-[#0B0C10] border border-white/15 focus:border-[#F59E0B] rounded-xl px-3.5 py-2.5 text-sm text-white outline-none"
            >
              {dongList.length === 0 ? (
                <option value="11440660">서교동</option>
              ) : (
                dongList.map((d) => (
                  <option key={d.code} value={d.code}>
                    {d.name}
                  </option>
                ))
              )}
            </select>
          </div>
        </div>

        {/* 업종 선택 칩 */}
        <div>
          <p className="text-xs font-semibold text-[#9CA3AF] mb-2">4. 창업 검토 업종 선택</p>
          <div className="flex flex-wrap gap-1.5">
            {SDSC_CATEGORIES.map((c) => {
              const active = selectedCategory === c.id
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setIsLoading(true)
                    setSelectedCategory(c.id)
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                    active
                      ? 'bg-[#F59E0B] text-[#0B0C10] border-[#F59E0B]'
                      : 'bg-[#0B0C10] text-[#CBD5E1] border-white/10 hover:border-[#F59E0B]/40 hover:text-white'
                  }`}
                >
                  {c.label}
                </button>
              )
            })}
          </div>
        </div>
      </div>

      {/* 분석 결과 */}
      {isLoading && !analysis ? (
        <div className="bg-[#13151C] border border-white/10 rounded-2xl py-16 flex flex-col items-center justify-center gap-3 text-sm text-[#9CA3AF]">
          <Loader2 size={22} className="animate-spin text-[#F59E0B]" />
          소상공인시장진흥공단 실제 영업 점포 데이터를 조회하고 있습니다...
        </div>
      ) : error ? (
        <div className="bg-[#13151C] border border-rose-500/30 rounded-2xl p-6 text-center text-sm text-rose-300">
          {error}
        </div>
      ) : analysis ? (
        <div className="space-y-5">
          {/* 상단 판정 헤더 */}
          <div className="bg-[#13151C] border border-white/10 rounded-2xl p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-5 pb-4 border-b border-white/10">
              <div>
                <p className="text-xs text-[#9CA3AF]">
                  {currentSidoName} {currentGuName} · 소상공인시장진흥공단 공식 영업 업소 기준
                </p>
                <h2 className="text-xl sm:text-2xl font-extrabold text-white mt-0.5 break-keep">
                  {currentDongName} <span className="text-[#F59E0B]">{analysis.categoryLabel}</span> 상권 경쟁 진단
                </h2>
              </div>
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-extrabold border ${gradeTone.badge}`}
              >
                <GradeIcon size={14} />
                {analysis.densityLabel}
              </span>
            </div>

            {/* 4대 핵심 지표 */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="bg-[#0B0C10] border border-white/12 rounded-2xl p-4">
                <p className="text-xs text-[#9CA3AF] mb-1">현재 이 동네 동종 매장</p>
                <p className="text-2xl font-extrabold text-[#F59E0B] tabular-nums">
                  {analysis.dongStoreCount.toLocaleString()}개
                </p>
                <p className="text-xs text-[#9CA3AF] mt-1">실제 영업 중 점포</p>
              </div>

              <div className="bg-[#0B0C10] border border-white/12 rounded-2xl p-4">
                <p className="text-xs text-[#9CA3AF] mb-1">{currentGuName || '시·군·구'} 동 평균 대비</p>
                <p className={`text-2xl font-extrabold tabular-nums ${gradeTone.text}`}>
                  {analysis.densityRatio !== null ? `${analysis.densityRatio}배` : '-'}
                </p>
                <p className="text-xs text-[#9CA3AF] mt-1 tabular-nums break-keep">
                  구 평균 {analysis.sigunguAvgPerDong}개 / 동 ({analysis.sigunguDongCount}개 동)
                </p>
              </div>

              <div className="bg-[#0B0C10] border border-white/12 rounded-2xl p-4">
                <p className="text-xs text-[#9CA3AF] mb-1">동네 업종 내 비중</p>
                <p className="text-2xl font-extrabold text-white tabular-nums">
                  {analysis.categorySharePct}%
                </p>
                <p className="text-xs text-[#9CA3AF] mt-1 tabular-nums break-keep">
                  전체 관련 업소 {analysis.dongParentTotalCount.toLocaleString()}개 중
                </p>
              </div>

              <div className="bg-[#0B0C10] border border-white/12 rounded-2xl p-4">
                <p className="text-xs text-[#9CA3AF] mb-1">{currentGuName || '시·군·구'} 전체 동종 매장</p>
                <p className="text-2xl font-extrabold text-white tabular-nums">
                  {analysis.sigunguStoreCount.toLocaleString()}개
                </p>
                <p className="text-xs text-[#9CA3AF] mt-1">광역 경쟁 풀 규모</p>
              </div>
            </div>

            {/* 주요 프랜차이즈 출점 감지 배지 */}
            {analysis.brandHits.length > 0 && (
              <div className="mt-4 pt-4 border-t border-white/10">
                <p className="text-xs font-bold text-[#CBD5E1] mb-2 flex items-center gap-1.5">
                  <Building2 size={13} className="text-[#F59E0B]" />
                  이 동네 점포 표본(최대 60개) 내 확인된 주요 프랜차이즈 출점 현황
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {analysis.brandHits.map((bh) => (
                    <span
                      key={bh.brand}
                      className="px-2.5 py-1 rounded-lg bg-[#0B0C10] border border-white/12 text-xs text-white font-semibold tabular-nums"
                    >
                      {bh.brand} <span className="text-[#F59E0B]">{bh.count}개+</span>
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* 실제 영업 중인 점포 샘플 리스트 (10개씩 페이지 구분) */}
          {(() => {
            const totalSamples = analysis.sampleStores.length
            const totalStorePages = Math.max(1, Math.ceil(totalSamples / STORES_PER_PAGE))
            const currentStorePage = Math.min(storePage, totalStorePages)
            const pagedStores = analysis.sampleStores.slice(
              (currentStorePage - 1) * STORES_PER_PAGE,
              currentStorePage * STORES_PER_PAGE
            )
            return (
              <div className="bg-[#13151C] border border-white/10 rounded-2xl p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                  <div>
                    <h3 className="text-sm sm:text-base font-bold text-white flex items-center gap-1.5">
                      <Store size={15} className="text-[#F59E0B]" />
                      {currentDongName} 실제 영업 중인 {analysis.categoryLabel} 매장 목록
                    </h3>
                    <p className="text-xs text-[#8E95A2] mt-0.5 break-keep">
                      본사 말만 듣지 말고, 아래 실제 영업 매장 중 2~3곳을 점심·저녁 피크타임에 직접 방문해 손님 회전율을 확인해 보세요.
                    </p>
                  </div>
                  <span className="text-[11px] text-[#717784] tabular-nums">
                    총 {analysis.dongStoreCount.toLocaleString()}개 중 표본 {totalSamples}개 (페이지{' '}
                    {currentStorePage}/{totalStorePages})
                  </span>
                </div>

                {pagedStores.length > 0 ? (
                  <>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {pagedStores.map((st, idx) => (
                        <div
                          key={`${st.name}-${currentStorePage}-${idx}`}
                          className="bg-[#0B0C10] border border-white/10 rounded-xl p-3.5 flex items-start justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <p className="text-[13px] sm:text-sm font-bold text-white break-keep leading-snug">
                              {st.name}
                              {st.branch ? ` (${st.branch})` : ''}
                            </p>
                            <p className="text-xs text-[#9CA3AF] break-keep leading-snug mt-1">
                              {st.roadAddress || '주소 미등록'}
                              {st.floor ? ` · ${st.floor}층` : ''}
                            </p>
                          </div>
                          <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-white/8 text-[#CBD5E1] shrink-0">
                            {st.categoryName}
                          </span>
                        </div>
                      ))}
                    </div>

                    {totalStorePages > 1 && (
                      <div className="flex items-center justify-center gap-1.5 mt-4 pt-4 border-t border-white/8">
                        <button
                          type="button"
                          disabled={currentStorePage <= 1}
                          onClick={() => setStorePage((p) => Math.max(1, p - 1))}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0B0C10] border border-white/10 text-xs font-semibold text-[#CBD5E1] hover:border-[#F59E0B]/45 hover:text-white disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                        >
                          <ChevronLeft size={13} />
                          이전
                        </button>
                        {Array.from({ length: totalStorePages }, (_, i) => i + 1).map((p) => (
                          <button
                            key={p}
                            type="button"
                            onClick={() => setStorePage(p)}
                            className={`min-w-8 h-8 px-2 rounded-lg text-xs font-bold border transition-colors tabular-nums cursor-pointer ${
                              p === currentStorePage
                                ? 'bg-[#F59E0B] text-[#0B0C10] border-[#F59E0B]'
                                : 'bg-[#0B0C10] text-[#CBD5E1] border-white/10 hover:border-[#F59E0B]/45 hover:text-white'
                            }`}
                          >
                            {p}
                          </button>
                        ))}
                        <button
                          type="button"
                          disabled={currentStorePage >= totalStorePages}
                          onClick={() => setStorePage((p) => Math.min(totalStorePages, p + 1))}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0B0C10] border border-white/10 text-xs font-semibold text-[#CBD5E1] hover:border-[#F59E0B]/45 hover:text-white disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                        >
                          다음
                          <ChevronRight size={13} />
                        </button>
                      </div>
                    )}
                  </>
                  ) : (
                    <p className="text-xs text-[#717784] py-4">
                      해당 조건으로 등록된 영업 점포가 없습니다.
                    </p>
                  )}
                </div>
              )
            })()}

          {/* 다음 행동 CTA */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Link
              href="/compare"
              className="rounded-xl bg-[#13151C] hover:bg-[#161923] border border-white/12 p-4 flex items-center justify-between gap-3 transition-colors"
            >
              <div>
                <p className="text-xs font-bold text-[#F59E0B] mb-0.5">STEP 1</p>
                <p className="text-sm font-bold text-white">경쟁 브랜드 표로 비교</p>
              </div>
              <Layers size={18} className="text-[#F59E0B] shrink-0" />
            </Link>
            <Link
              href="/tools"
              className="rounded-xl bg-[#13151C] hover:bg-[#161923] border border-white/12 p-4 flex items-center justify-between gap-3 transition-colors"
            >
              <div>
                <p className="text-xs font-bold text-[#F59E0B] mb-0.5">STEP 2</p>
                <p className="text-sm font-bold text-white">이 동네 월세로 실수익 계산</p>
              </div>
              <Calculator size={18} className="text-[#F59E0B] shrink-0" />
            </Link>
            <Link
              href="/session/new"
              className="rounded-xl bg-[#F59E0B] hover:bg-[#FBBF24] text-[#0B0C10] p-4 flex items-center justify-between gap-3 transition-colors"
            >
              <div>
                <p className="text-xs font-extrabold opacity-80 mb-0.5">STEP 3</p>
                <p className="text-sm font-extrabold">본사 상담 조건 계약 검증</p>
              </div>
              <ArrowRight size={18} className="shrink-0" />
            </Link>
          </div>
        </div>
      ) : null}
    </div>
  )
}
