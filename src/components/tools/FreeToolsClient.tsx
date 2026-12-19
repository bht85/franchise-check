'use client'

import { useState, useMemo, useEffect, useRef } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import {
  Calculator,
  Hammer,
  Bike,
  ArrowRight,
  Copy,
  Check,
  AlertTriangle,
  RotateCcw,
  Search,
  Loader2,
  Building2,
  Save,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import type { FtcBrandSummary } from '@/lib/ftc-api'
import type { ToolCalculatorPrefs } from '@/lib/user-matching'
import { useClientPersonalizationState } from '@/lib/use-client-personalization'
import PersonalizationNotice from '@/components/ui/PersonalizationNotice'
import MetricCard from '@/components/ui/MetricCard'
import { useLoginHref } from '@/lib/use-login-href'
import { trackFunnelEvent } from '@/lib/analytics'
import { formatKRW } from '@/types'

interface FreeToolsClientProps {
  isLoggedIn?: boolean
  savedCalculator?: ToolCalculatorPrefs | null
  ownCapitalMan?: number | null
}

type ToolTab = 'bep' | 'startup' | 'delivery'

interface BepPreset {
  label: string
  monthlySales: number
  cogsPct: number
  rent: number
  labor: number
  etcPct: number
  deliverySharePct: number
  initialInvest: number
}

const BEP_PRESETS: BepPreset[] = [
  {
    label: '저가커피 (테이크아웃)',
    monthlySales: 2800,
    cogsPct: 36,
    rent: 220,
    labor: 420,
    etcPct: 8,
    deliverySharePct: 20,
    initialInvest: 7500,
  },
  {
    label: '치킨 · 호프',
    monthlySales: 3500,
    cogsPct: 42,
    rent: 180,
    labor: 380,
    etcPct: 9,
    deliverySharePct: 65,
    initialInvest: 6800,
  },
  {
    label: '일반 한식 · 분식',
    monthlySales: 4200,
    cogsPct: 38,
    rent: 260,
    labor: 680,
    etcPct: 8,
    deliverySharePct: 30,
    initialInvest: 9500,
  },
  {
    label: '소형 무인매장',
    monthlySales: 1100,
    cogsPct: 48,
    rent: 130,
    labor: 40,
    etcPct: 10,
    deliverySharePct: 0,
    initialInvest: 4500,
  },
]

interface ExtraWorkItem {
  key: string
  label: string
  defaultCost: number
  desc: string
}

const EXTRA_WORK_ITEMS: ExtraWorkItem[] = [
  { key: 'demolition', label: '철거 및 폐기물 처리', defaultCost: 350, desc: '기존 매장 철거·바닥 정리' },
  { key: 'electric', label: '전기 증설 · 한전 불입금', defaultCost: 300, desc: '커피머신·튀김기·에어컨 용량 확보' },
  { key: 'hvac', label: '천장형 냉난방기', defaultCost: 420, desc: '본사 기본 견적에서 가장 자주 제외됨' },
  { key: 'signage', label: '전면 · 돌출 간판 및 어닝', defaultCost: 450, desc: '건물 규격별 추가 비용 발생' },
  { key: 'gas_duct', label: '도시가스 배관 · 주방 덕트 · 소방', defaultCost: 380, desc: '배기 입상관 및 완비증명 설비' },
  { key: 'reserve', label: '초도물류 · 오픈홍보 · 예비운영비', defaultCost: 800, desc: '초기 3개월 버티기용 필수 현금' },
]

function NumberSliderField({
  label,
  value,
  min,
  max,
  step,
  unit,
  hint,
  onChange,
}: {
  label: string
  value: number
  min: number
  max: number
  step: number
  unit: string
  hint?: string
  onChange: (val: number) => void
}) {
  const [editingText, setEditingText] = useState<string | null>(null)
  const safeVal = Number.isFinite(value) ? value : min
  const effectiveMin = Math.min(min, safeVal)
  const effectiveMax = Math.max(max, safeVal)
  const sliderStep =
    step > 1 && Math.abs((safeVal - effectiveMin) % step) > 0.001 ? 1 : step
  const clampedValue = Math.min(effectiveMax, Math.max(effectiveMin, safeVal))
  const pct =
    effectiveMax > effectiveMin
      ? Math.max(0, Math.min(100, ((clampedValue - effectiveMin) / (effectiveMax - effectiveMin)) * 100))
      : 0

  return (
    <div className="bg-[#161820] border border-white/10 rounded-xl p-3.5 sm:p-4">
      <div className="flex items-center justify-between gap-2 mb-2">
        <label className="text-xs sm:text-sm font-semibold text-[#F8FAFC] break-keep">
          {label}
        </label>
        <div className="flex items-center gap-1 bg-[#0B0C10] border border-white/12 focus-within:border-[#F59E0B] rounded-lg px-2.5 py-1">
          <input
            type="number"
            inputMode="decimal"
            value={editingText !== null ? editingText : String(safeVal)}
            onFocus={() => setEditingText(String(safeVal))}
            onChange={(e) => {
              const raw = e.target.value
              setEditingText(raw)
              if (raw.trim() === '') return
              const next = Number(raw)
              if (Number.isFinite(next)) {
                onChange(Math.max(0, next))
              }
            }}
            onBlur={() => {
              if (editingText !== null && editingText.trim() === '') {
                onChange(min)
              }
              setEditingText(null)
            }}
            className="w-20 text-right text-sm font-bold text-[#F59E0B] bg-transparent outline-none tabular-nums"
          />
          <span className="text-xs text-[#9CA3AF] shrink-0">{unit}</span>
        </div>
      </div>
      <input
        type="range"
        min={effectiveMin}
        max={effectiveMax}
        step={sliderStep}
        value={clampedValue}
        onChange={(e) => {
          setEditingText(null)
          onChange(Number(e.target.value))
        }}
        style={{
          background: `linear-gradient(to right, #F59E0B 0%, #F59E0B ${pct}%, rgba(255,255,255,0.12) ${pct}%, rgba(255,255,255,0.12) 100%)`,
        }}
        className="w-full accent-[#F59E0B] cursor-pointer h-1.5 rounded-lg"
      />
      {hint && <p className="text-[11px] text-[#717784] mt-1.5 break-keep">{hint}</p>}
    </div>
  )
}

export default function FreeToolsClient({
  isLoggedIn: initialLoggedIn,
  savedCalculator = null,
  ownCapitalMan = null,
}: FreeToolsClientProps) {
  const hydratedClientCalcRef = useRef(Boolean(savedCalculator))
  const [activeTab, setActiveTab] = useState<ToolTab>('bep')
  const [copied, setCopied] = useState(false)
  const [isRestoredNotice, setIsRestoredNotice] = useState(Boolean(savedCalculator))
  const searchParams = useSearchParams()
  const urlBrandParam = searchParams.get('brand')?.trim() ?? ''
  const [isSaving, setIsSaving] = useState(false)
  const [saveStatus, setSaveStatus] = useState<'saved' | 'error' | null>(null)
  const [isBrandHydrating, setIsBrandHydrating] = useState(() => Boolean(urlBrandParam))
  const [hasActiveCalc, setHasActiveCalc] = useState<boolean>(() =>
    Boolean(urlBrandParam || savedCalculator)
  )
  const [hydratedOwnCapitalMan, setHydratedOwnCapitalMan] = useState<number | null>(
    ownCapitalMan ?? null
  )
  const loginHref = useLoginHref('/tools')

  // 공정위 공식 브랜드 수치 불러오기 상태
  const [ftcQuery, setFtcQuery] = useState('')
  const [ftcResults, setFtcResults] = useState<FtcBrandSummary[]>([])
  const [ftcSearching, setFtcSearching] = useState(false)
  const [showFtcDropdown, setShowFtcDropdown] = useState(false)
  const [appliedFtcBrand, setAppliedFtcBrand] = useState<FtcBrandSummary | null>(null)
  const ftcBoxRef = useRef<HTMLDivElement | null>(null)
  const skipNextFtcSearchRef = useRef(false)

  useEffect(() => {
    if (skipNextFtcSearchRef.current) {
      skipNextFtcSearchRef.current = false
      return
    }
    const q = ftcQuery.trim()
    if (!q) {
      return
    }
    const timer = setTimeout(async () => {
      setFtcSearching(true)
      try {
        const res = await fetch(`/api/ftc/brands/search?q=${encodeURIComponent(q)}&limit=7`)
        if (res.ok) {
          const data = (await res.json()) as { brands?: FtcBrandSummary[] }
          setFtcResults(data.brands ?? [])
          setShowFtcDropdown(true)
        }
      } catch {
        setFtcResults([])
      } finally {
        setFtcSearching(false)
      }
    }, 260)
    return () => clearTimeout(timer)
  }, [ftcQuery])

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (ftcBoxRef.current && !ftcBoxRef.current.contains(e.target as Node)) {
        setShowFtcDropdown(false)
      }
    }
    document.addEventListener('mousedown', onOutside)
    return () => document.removeEventListener('mousedown', onOutside)
  }, [])

  // ── 1) 실수익 · 원금회수(BEP) 상태 (초기 일반값 노출 방지: saved/brand/ownCapital 우선 반영) ──
  const [monthlySales, setMonthlySales] = useState(savedCalculator?.monthlySales ?? 2800)
  const [cogsPct, setCogsPct] = useState(savedCalculator?.cogsPct ?? 36)
  const [rent, setRent] = useState(savedCalculator?.rent ?? 220)
  const [labor, setLabor] = useState(savedCalculator?.labor ?? 420)
  const [etcPct, setEtcPct] = useState(savedCalculator?.etcPct ?? 8)
  const [deliverySharePct, setDeliverySharePct] = useState(savedCalculator?.deliverySharePct ?? 20)
  const [initialInvest, setInitialInvest] = useState(
    savedCalculator?.initialInvest ?? (ownCapitalMan && ownCapitalMan > 0 ? ownCapitalMan : 7500)
  )

  const bepResult = useMemo(() => {
    const cogsCost = Math.round((monthlySales * cogsPct) / 100)
    const etcCost = Math.round((monthlySales * etcPct) / 100)
    // 배달 매출분에는 중개수수료+배달비 체감 20% 추가 비용 반영
    const deliveryExtraFee = Math.round(((monthlySales * deliverySharePct) / 100) * 0.2)
    const fixedCost = rent + labor
    const variableRate = (cogsPct + etcPct + deliverySharePct * 0.2) / 100
    const netProfit = monthlySales - cogsCost - etcCost - deliveryExtraFee - fixedCost
    const profitMargin = monthlySales > 0 ? (netProfit / monthlySales) * 100 : 0
    const contributionRatio = Math.max(0.05, 1 - variableRate)
    const breakEvenSales = Math.round(fixedCost / contributionRatio)
    const paybackMonths =
      netProfit > 0 && initialInvest > 0 ? Number((initialInvest / netProfit).toFixed(1)) : null

    // 매출이 본사 말보다 20% 낮을 때 스트레스 테스트
    const stressedSales = Math.round(monthlySales * 0.8)
    const stressedProfit = Math.round(stressedSales * (1 - variableRate) - fixedCost)

    return {
      cogsCost,
      etcCost,
      deliveryExtraFee,
      fixedCost,
      netProfit,
      profitMargin,
      breakEvenSales,
      paybackMonths,
      stressedSales,
      stressedProfit,
    }
  }, [monthlySales, cogsPct, rent, labor, etcPct, deliverySharePct, initialInvest])

  // ── 2) 인테리어 · 숨은 별도공사 총창업비 상태 (단위: 평, 만원) ──
  const [storePyeong, setStorePyeong] = useState(savedCalculator?.storePyeong ?? 15)
  const [interiorPerPyeong, setInteriorPerPyeong] = useState(savedCalculator?.interiorPerPyeong ?? 180)
  const [hqBaseFees, setHqBaseFees] = useState(savedCalculator?.hqBaseFees ?? 1500) // 가맹비+교육비+보증금
  const [equipmentCost, setEquipmentCost] = useState(savedCalculator?.equipmentCost ?? 2500) // 기기+집기
  const [propertyCost, setPropertyCost] = useState(savedCalculator?.propertyCost ?? 3000) // 임대보증금+권리금
  const [selectedExtras, setSelectedExtras] = useState<string[]>(
    savedCalculator?.selectedExtras ?? [
      'demolition',
      'electric',
      'hvac',
      'signage',
      'reserve',
    ]
  )

  const startupResult = useMemo(() => {
    const baseInterior = storePyeong * interiorPerPyeong
    const hqQuotedTotal = baseInterior + hqBaseFees + equipmentCost
    const extraSum = EXTRA_WORK_ITEMS.filter((i) => selectedExtras.includes(i.key)).reduce(
      (acc, cur) => acc + cur.defaultCost,
      0
    )
    // 보증금 제외 과세 항목의 부가세(VAT 10%) 추정
    const vatEstimate = Math.round((baseInterior + equipmentCost + extraSum * 0.7) * 0.1)
    const realCashNeeded = hqQuotedTotal + extraSum + propertyCost + vatEstimate
    return {
      baseInterior,
      hqQuotedTotal,
      extraSum,
      vatEstimate,
      realCashNeeded,
      gapAmount: realCashNeeded - hqQuotedTotal,
    }
  }, [storePyeong, interiorPerPyeong, hqBaseFees, equipmentCost, propertyCost, selectedExtras])

  // ── 3) 배달앱 수수료 · 메뉴 건당 실마진 상태 (단위: 원, %, 만원) ──
  const [menuPrice, setMenuPrice] = useState(savedCalculator?.menuPrice ?? 22000)
  const [foodAndPackCost, setFoodAndPackCost] = useState(savedCalculator?.foodAndPackCost ?? 7500)
  const [platformFeePct, setPlatformFeePct] = useState(savedCalculator?.platformFeePct ?? 12.8)
  const [ownerDeliveryFee, setOwnerDeliveryFee] = useState(savedCalculator?.ownerDeliveryFee ?? 3200)
  const [couponAdCost, setCouponAdCost] = useState(savedCalculator?.couponAdCost ?? 1000)
  const [monthlyFixedForDelivery, setMonthlyFixedForDelivery] = useState(
    savedCalculator?.monthlyFixedForDelivery ?? 400
  ) // 만원

  const { data: clientPersonal, isAuthChecking } = useClientPersonalizationState(
    initialLoggedIn !== undefined,
    (loaded) => {
    if (hydratedClientCalcRef.current) return
    if (typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('brand')) {
      return
    }
    hydratedClientCalcRef.current = true
    const calc = loaded.savedCalculator
    if (loaded.ownCapitalMan && loaded.ownCapitalMan > 0) {
      setHydratedOwnCapitalMan(loaded.ownCapitalMan)
    }
    if (calc) {
      setHasActiveCalc(true)
      setIsRestoredNotice(true)
      setMonthlySales(calc.monthlySales)
      setCogsPct(calc.cogsPct)
      setRent(calc.rent)
      setLabor(calc.labor)
      setEtcPct(calc.etcPct)
      setDeliverySharePct(calc.deliverySharePct)
      setInitialInvest(calc.initialInvest)
      setStorePyeong(calc.storePyeong)
      setInteriorPerPyeong(calc.interiorPerPyeong)
      setHqBaseFees(calc.hqBaseFees)
      setEquipmentCost(calc.equipmentCost)
      setPropertyCost(calc.propertyCost)
      if (Array.isArray(calc.selectedExtras)) setSelectedExtras(calc.selectedExtras)
      setMenuPrice(calc.menuPrice)
      setFoodAndPackCost(calc.foodAndPackCost)
      setPlatformFeePct(calc.platformFeePct)
      setOwnerDeliveryFee(calc.ownerDeliveryFee)
      setCouponAdCost(calc.couponAdCost)
      setMonthlyFixedForDelivery(calc.monthlyFixedForDelivery)
    } else if (loaded.ownCapitalMan && loaded.ownCapitalMan > 0) {
      setInitialInvest(loaded.ownCapitalMan)
    }
  })
  const isLoggedIn = initialLoggedIn ?? Boolean(clientPersonal?.isLoggedIn)

  const deliveryResult = useMemo(() => {
    const platformFeeWon = Math.round((menuPrice * platformFeePct) / 100)
    // 수수료 및 배달대행비 부가세 10% 감안
    const feeVat = Math.round((platformFeeWon + ownerDeliveryFee) * 0.1)
    const unitMargin =
      menuPrice - foodAndPackCost - platformFeeWon - ownerDeliveryFee - couponAdCost - feeVat
    const unitMarginPct = menuPrice > 0 ? (unitMargin / menuPrice) * 100 : 0
    const fixedWon = monthlyFixedForDelivery * 10000
    const monthlyOrdersForBep = unitMargin > 0 ? Math.ceil(fixedWon / unitMargin) : null
    const dailyOrdersForBep = monthlyOrdersForBep ? Math.ceil(monthlyOrdersForBep / 30) : null
    return {
      platformFeeWon,
      feeVat,
      unitMargin,
      unitMarginPct,
      monthlyOrdersForBep,
      dailyOrdersForBep,
    }
  }, [
    menuPrice,
    foodAndPackCost,
    platformFeePct,
    ownerDeliveryFee,
    couponAdCost,
    monthlyFixedForDelivery,
  ])

  const handleCopySummary = () => {
    let text = ''
    if (activeTab === 'bep') {
      text = `[가맹검증 실수익·원금회수 계산 결과]\n• 월 예상 매출: ${monthlySales.toLocaleString()}만원\n• 예상 월 실수익: ${bepResult.netProfit.toLocaleString()}만원 (${bepResult.profitMargin.toFixed(1)}%)\n• 손익분기 매출: 월 ${bepResult.breakEvenSales.toLocaleString()}만원\n• 원금 회수 기간: ${bepResult.paybackMonths ? `약 ${bepResult.paybackMonths}개월` : '회수 불가(적자)'}\n• 매출 20% 하락 시 월 수익: ${bepResult.stressedProfit.toLocaleString()}만원\n▶ 내 브랜드 계약 검증: https://www.fc-check.shop/tools`
    } else if (activeTab === 'startup') {
      text = `[가맹검증 총창업비 계산 결과 (${storePyeong}평 기준)]\n• 본사 기본 안내 합계: ${startupResult.hqQuotedTotal.toLocaleString()}만원\n• 별도공사 추가분: +${startupResult.extraSum.toLocaleString()}만원\n• 점포 보증금·권리금: +${propertyCost.toLocaleString()}만원\n• 예상 부가세(VAT): +${startupResult.vatEstimate.toLocaleString()}만원\n• 실제 필요 총현금: 약 ${startupResult.realCashNeeded.toLocaleString()}만원\n▶ 무료 계산기: https://www.fc-check.shop/tools`
    } else {
      text = `[가맹검증 배달 건당 실마진 결과]\n• 판매가: ${menuPrice.toLocaleString()}원 / 원가·포장: ${foodAndPackCost.toLocaleString()}원\n• 수수료·배달비·할인 합계: ${(menuPrice - foodAndPackCost - deliveryResult.unitMargin).toLocaleString()}원\n• 주문 1건당 실마진: ${deliveryResult.unitMargin.toLocaleString()}원 (${deliveryResult.unitMarginPct.toFixed(1)}%)\n• 월 고정비(${monthlyFixedForDelivery}만원) 충당 최소 주문: ${deliveryResult.dailyOrdersForBep ? `일 ${deliveryResult.dailyOrdersForBep}건 (월 ${deliveryResult.monthlyOrdersForBep?.toLocaleString()}건)` : '역마진 주의'}\n▶ 무료 계산기: https://www.fc-check.shop/tools`
    }
    navigator.clipboard.writeText(text)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
    trackFunnelEvent('calculator_complete', {
      tool_tab: activeTab,
      brand_name: appliedFtcBrand?.brandName,
      channel: 'copy_summary',
    })
  }

  const toggleExtra = (key: string) => {
    setHasActiveCalc(true)
    setSelectedExtras((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    )
  }

  const withDirty =
    <T,>(setter: (val: T) => void) =>
    (val: T) => {
      setHasActiveCalc(true)
      setter(val)
    }

  const applyBrandValues = (item: FtcBrandSummary) => {
    setHasActiveCalc(true)
    skipNextFtcSearchRef.current = true
    setAppliedFtcBrand(item)
    setFtcQuery(item.brandName)
    setShowFtcDropdown(false)
    trackFunnelEvent('calculator_complete', {
      tool_tab: activeTab,
      brand_name: item.brandName,
      channel: 'apply_brand',
    })

    if (item.monthlyAvgSalesWon > 0) {
      setMonthlySales(Math.round(item.monthlyAvgSalesWon / 10000))
    }

    const ic = item.interiorCost
    const nextPyeong = ic && ic.standardAreaPyeong > 0 ? ic.standardAreaPyeong : storePyeong
    const nextPerPyeong =
      ic && ic.unitAreaCostAvgWon > 0
        ? Math.max(50, Math.round(ic.unitAreaCostAvgWon / 10000))
        : interiorPerPyeong

    if (ic && ic.standardAreaPyeong > 0) setStorePyeong(ic.standardAreaPyeong)
    if (ic && ic.unitAreaCostAvgWon > 0) setInteriorPerPyeong(nextPerPyeong)

    if (item.totalStartupCostWon > 0) {
      const totalMan = Math.round(item.totalStartupCostWon / 10000)
      setInitialInvest(totalMan)
      const baseFeeMan = Math.round(
        (item.franchiseFeeWon + item.educationFeeWon + item.depositWon) / 10000
      )
      setHqBaseFees(baseFeeMan)
      const etcFacilityMan = Math.max(500, totalMan - baseFeeMan - nextPyeong * nextPerPyeong)
      setEquipmentCost(etcFacilityMan)
    }
  }

  const applyFtcToCalculators = (item: FtcBrandSummary) => {
    applyBrandValues(item)
    // 공정위 공식 평당 인테리어 비용(기준 면적·평당 단가)도 상세 API에서 비동기 자동 반영
    const params = new URLSearchParams({ brand: item.brandName })
    if (item.hqName) params.set('hq', item.hqName)
    fetch(`/api/ftc/brands/detail?${params.toString()}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { brand?: FtcBrandSummary | null } | null) => {
        if (d?.brand?.interiorCost) {
          applyBrandValues(d.brand)
        }
      })
      .catch(() => null)
  }

  // URL ?brand=... 진입 시 해당 브랜드 공정위 수치(인테리어 단가 포함) 자동 반영 (로딩 중 잘못된 초기 수치 숨김)
  useEffect(() => {
    if (!urlBrandParam) return
    let cancelled = false
    ;(async () => {
      try {
        const res = await fetch(`/api/ftc/brands/detail?brand=${encodeURIComponent(urlBrandParam)}`)
        if (!res.ok || cancelled) return
        const data = (await res.json()) as { brand?: FtcBrandSummary | null }
        const top = data.brand
        if (!cancelled && top) {
          setHasActiveCalc(true)
          skipNextFtcSearchRef.current = true
          setAppliedFtcBrand(top)
          setFtcQuery(top.brandName)
          setShowFtcDropdown(false)
          if (top.monthlyAvgSalesWon > 0) {
            setMonthlySales(Math.round(top.monthlyAvgSalesWon / 10000))
          }
          const ic = top.interiorCost
          const pyeong = ic && ic.standardAreaPyeong > 0 ? ic.standardAreaPyeong : 15
          const perPyeong =
            ic && ic.unitAreaCostAvgWon > 0
              ? Math.max(50, Math.round(ic.unitAreaCostAvgWon / 10000))
              : 180
          if (ic && ic.standardAreaPyeong > 0) setStorePyeong(pyeong)
          if (ic && ic.unitAreaCostAvgWon > 0) setInteriorPerPyeong(perPyeong)
          if (top.totalStartupCostWon > 0) {
            const totalMan = Math.round(top.totalStartupCostWon / 10000)
            setInitialInvest(totalMan)
            const baseFeeMan = Math.round(
              (top.franchiseFeeWon + top.educationFeeWon + top.depositWon) / 10000
            )
            setHqBaseFees(baseFeeMan)
            setEquipmentCost(Math.max(500, totalMan - baseFeeMan - pyeong * perPyeong))
          }
        }
      } catch {
        // 무시
      } finally {
        if (!cancelled) setIsBrandHydrating(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [urlBrandParam])

  const handleSaveCalculator = async () => {
    if (!isLoggedIn || isSaving) return
    setIsSaving(true)
    setSaveStatus(null)
    try {
      const payload: ToolCalculatorPrefs = {
        monthlySales,
        cogsPct,
        rent,
        labor,
        etcPct,
        deliverySharePct,
        initialInvest,
        storePyeong,
        interiorPerPyeong,
        hqBaseFees,
        equipmentCost,
        propertyCost,
        selectedExtras,
        menuPrice,
        foodAndPackCost,
        platformFeePct,
        ownerDeliveryFee,
        couponAdCost,
        monthlyFixedForDelivery,
        ...(appliedFtcBrand?.brandName ? { lastBrandName: appliedFtcBrand.brandName } : {}),
      }
      const res = await fetch('/api/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ preferences: { tool_calculator: payload } }),
      })
      if (!res.ok) throw new Error('저장 실패')
      setSaveStatus('saved')
      setIsRestoredNotice(true)
      trackFunnelEvent('calculator_complete', {
        tool_tab: activeTab,
        brand_name: appliedFtcBrand?.brandName,
        channel: 'save_profile',
      })
      setTimeout(() => setSaveStatus(null), 2500)
    } catch {
      setSaveStatus('error')
    } finally {
      setIsSaving(false)
    }
  }

  const handleResetAllDefaults = () => {
    setHasActiveCalc(false)
    setIsRestoredNotice(false)
    setAppliedFtcBrand(null)
    setFtcQuery('')
    setMonthlySales(2800)
    setCogsPct(36)
    setRent(220)
    setLabor(420)
    setEtcPct(8)
    setDeliverySharePct(20)
    setInitialInvest(hydratedOwnCapitalMan && hydratedOwnCapitalMan > 0 ? hydratedOwnCapitalMan : 7500)
    setStorePyeong(15)
    setInteriorPerPyeong(180)
    setHqBaseFees(1500)
    setEquipmentCost(2500)
    setPropertyCost(3000)
    setSelectedExtras(['demolition', 'electric', 'hvac', 'signage', 'reserve'])
    setMenuPrice(22000)
    setFoodAndPackCost(7500)
    setPlatformFeePct(12.8)
    setOwnerDeliveryFee(3200)
    setCouponAdCost(1000)
    setMonthlyFixedForDelivery(400)
  }

  const renderSaveButton = () =>
    isAuthChecking ? (
      <div className="w-full h-10 rounded-xl bg-white/8 animate-pulse" aria-hidden="true" />
    ) : isLoggedIn ? (
      <button
        type="button"
        onClick={handleSaveCalculator}
        disabled={isSaving}
        className="w-full py-2.5 rounded-xl bg-[#F59E0B]/15 hover:bg-[#F59E0B]/25 border border-[#F59E0B]/40 text-xs sm:text-sm font-bold text-[#FBBF24] flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
      >
        {isSaving ? (
          <Loader2 size={14} className="animate-spin" />
        ) : saveStatus === 'saved' ? (
          <Check size={14} className="text-emerald-400" />
        ) : (
          <Save size={14} />
        )}
        {saveStatus === 'saved'
          ? '내 점포 조건 저장 완료!'
          : saveStatus === 'error'
          ? '저장 오류 · 다시 시도'
          : '내 점포 계산 조건 저장하기'}
      </button>
    ) : (
      <Link
        href={loginHref}
        className="w-full py-2.5 rounded-xl bg-white/6 hover:bg-white/10 border border-white/12 text-xs font-semibold text-[#CBD5E1] flex items-center justify-center gap-1.5 transition-colors"
      >
        <Save size={13} className="text-[#F59E0B]" />
        로그인하고 내 계산 조건 저장하기
      </Link>
    )

  const isLoadingCalcArea = isBrandHydrating || isAuthChecking
  const effectiveSourceLabel = appliedFtcBrand
    ? `공정위 ${appliedFtcBrand.year} 공시 + 사용자 가정`
    : isRestoredNotice
    ? '저장된 내 점포 조건 기준'
    : '사용자 입력 조건 기준'

  const renderPromptPanel = (tab: ToolTab) => (
    <div className="lg:col-span-5 bg-[#13151C] border border-white/12 rounded-2xl p-5 sm:p-6 space-y-5 lg:sticky lg:top-24">
      <MetricCard
        size="large"
        label={
          tab === 'bep'
            ? '예상 월 순수익'
            : tab === 'startup'
            ? '실제 필요 총현금'
            : '배달 1건당 실마진'
        }
        value="입력 대기"
        subtext="브랜드 선택·업종 예시 또는 슬라이더를 조절하면 즉시 계산됩니다."
        source="입력값 기준 실시간 계산"
      />

      <div className="bg-[#161820] border border-white/10 rounded-xl p-4 space-y-2.5 text-xs text-[#CBD5E1] break-keep">
        <p className="font-bold text-white">잘못된 기본 예시 대신 내 조건으로 시작하세요</p>
        <ul className="space-y-1.5 text-[#9CA3AF]">
          <li>1. 상단 검색창에서 관심 프랜차이즈 공정위 수치 불러오기</li>
          <li>2. 왼쪽 업종 예시 버튼 클릭 또는 슬라이더 1회 조정</li>
          {hydratedOwnCapitalMan && hydratedOwnCapitalMan > 0 && (
            <li className="text-emerald-300 font-semibold">
              • 등록된 자기자본({hydratedOwnCapitalMan.toLocaleString()}만원)은 투자금에 자동 반영되어 있습니다.
            </li>
          )}
        </ul>
      </div>

      <div className="space-y-2">
        {tab === 'bep' && (
          <button
            type="button"
            onClick={() => {
              const p = BEP_PRESETS[0]
              setMonthlySales(p.monthlySales)
              setCogsPct(p.cogsPct)
              setRent(p.rent)
              setLabor(p.labor)
              setEtcPct(p.etcPct)
              setDeliverySharePct(p.deliverySharePct)
              if (!hydratedOwnCapitalMan) setInitialInvest(p.initialInvest)
              setHasActiveCalc(true)
            }}
            className="w-full min-h-[44px] py-3 px-4 rounded-xl bg-[#F59E0B] hover:bg-[#FBBF24] text-[#0B0C10] font-bold text-sm flex items-center justify-center gap-1.5 transition-all cursor-pointer"
          >
            {BEP_PRESETS[0].label} 예시로 계산 시작
            <ArrowRight size={15} />
          </button>
        )}
        <button
          type="button"
          onClick={() => setHasActiveCalc(true)}
          className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-white/8 hover:bg-white/14 border border-white/12 text-xs sm:text-sm font-bold text-white transition-colors cursor-pointer"
        >
          현재 설정된 입력값으로 바로 계산하기
        </button>
      </div>
    </div>
  )

  const verifyBrandHref = appliedFtcBrand
    ? `/session/new?brand=${encodeURIComponent(appliedFtcBrand.brandName)}&hq=${encodeURIComponent(appliedFtcBrand.hqName)}`
    : '/session/new'

  return (
    <div className="space-y-6">
      <PersonalizationNotice
        mode="tools"
        isLoggedIn={isLoggedIn}
        isAuthLoading={isAuthChecking}
        isPersonalizedActive={isRestoredNotice}
        summaryLabel={`월세 ${rent.toLocaleString()}만 · 인건비 ${labor.toLocaleString()}만 · 보증금/권리금 ${propertyCost.toLocaleString()}만`}
        loginRedirectPath="/tools"
        hideProfileLink
        onResetToDefault={handleResetAllDefaults}
      />

      {/* 공정위 공식 브랜드 수치 즉시 불러오기 바 */}
      <div
        ref={ftcBoxRef}
        className="relative bg-[#13151C] border border-[#F59E0B]/35 rounded-2xl p-4 sm:p-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-bold text-[#F59E0B] flex items-center gap-1.5 mb-0.5">
              <Building2 size={14} />
              공정거래위원회 {appliedFtcBrand?.year ?? '2025'}년 공식 브랜드 데이터 불러오기
            </p>
            <p className="text-xs text-[#9CA3AF] break-keep">
              실제 프랜차이즈를 검색해 선택하면 공식 월평균 매출과 창업비가 계산기에 바로 입력됩니다.
            </p>
          </div>
          <div className="relative w-full sm:w-80 shrink-0">
            <Search
              size={15}
              className="text-[#9CA3AF] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            />
            <input
              type="text"
              placeholder="브랜드명 검색 (예: 컴포즈, 교촌)"
              value={ftcQuery}
              onFocus={() => ftcResults.length > 0 && setShowFtcDropdown(true)}
              onChange={(e) => {
                const next = e.target.value
                setFtcQuery(next)
                if (!next.trim()) {
                  setFtcResults([])
                  setShowFtcDropdown(false)
                }
              }}
              className="w-full bg-[#0B0C10] border border-white/15 focus:border-[#F59E0B] rounded-xl pl-9 pr-9 py-2.5 text-sm text-white outline-none placeholder:text-[#6B7280]"
            />
            {ftcSearching && (
              <Loader2
                size={15}
                className="animate-spin text-[#F59E0B] absolute right-3 top-1/2 -translate-y-1/2"
              />
            )}
          </div>
        </div>

        {showFtcDropdown && ftcResults.length > 0 && (
          <div className="absolute right-4 sm:right-5 left-4 sm:left-auto sm:w-[420px] top-[calc(100%-6px)] z-30 bg-[#161820] border border-white/15 rounded-xl shadow-2xl divide-y divide-white/8 max-h-72 overflow-y-auto">
            {ftcResults.map((item, idx) => (
              <button
                key={`${item.brandName}-${item.hqName}-${idx}`}
                type="button"
                onClick={() => applyFtcToCalculators(item)}
                className="w-full text-left px-4 py-3 hover:bg-white/6 transition-colors flex items-center justify-between gap-3 cursor-pointer"
              >
                <div className="min-w-0">
                  <p className="text-sm font-bold text-white truncate">{item.brandName}</p>
                  <p className="text-xs text-[#9CA3AF] truncate">
                    {item.hqName} · 매장 {item.storeCount.toLocaleString()}개
                  </p>
                </div>
                <div className="text-right shrink-0 tabular-nums">
                  <p className="text-xs font-bold text-[#F59E0B]">
                    {item.monthlyAvgSalesWon > 0
                      ? `월 ${formatKRW(item.monthlyAvgSalesWon)}`
                      : '매출 미공개'}
                  </p>
                  <p className="text-[11px] text-[#9CA3AF]">
                    {item.totalStartupCostWon > 0
                      ? `창업 ${formatKRW(item.totalStartupCostWon)}`
                      : ''}
                  </p>
                </div>
              </button>
            ))}
          </div>
        )}

        {appliedFtcBrand && (
          <div className="mt-3 pt-3 border-t border-white/10 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs tabular-nums">
            <span className="font-bold text-white">{appliedFtcBrand.brandName} 적용됨</span>
            <span className="text-[#9CA3AF]">
              매장 <strong className="text-white">{appliedFtcBrand.storeCount.toLocaleString()}개</strong> (해지·종료 {appliedFtcBrand.closureRatePct}%)
            </span>
            {appliedFtcBrand.monthlyAvgSalesWon > 0 && (
              <span className="text-[#9CA3AF]">
                공식 월평균 <strong className="text-[#F59E0B]">{formatKRW(appliedFtcBrand.monthlyAvgSalesWon)}</strong>
              </span>
            )}
            {appliedFtcBrand.totalStartupCostWon > 0 && (
              <span className="text-[#9CA3AF]">
                공식 창업비 합계 <strong className="text-white">{formatKRW(appliedFtcBrand.totalStartupCostWon)}</strong>
              </span>
            )}
          </div>
        )}
      </div>

      {/* 상단 3종 탭 선택기 */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        {[
          {
            id: 'bep' as const,
            num: '01',
            title: '실수익 · 원금회수 계산기',
            sub: '월 순수익 & 매출 하락 시뮬레이션',
            icon: Calculator,
          },
          {
            id: 'startup' as const,
            num: '02',
            title: '숨은 별도공사 창업비 계산기',
            sub: '견적서 외 실제 필요 총현금',
            icon: Hammer,
          },
          {
            id: 'delivery' as const,
            num: '03',
            title: '배달 건당 실마진 계산기',
            sub: '수수료·배달비 제외 남는 돈',
            icon: Bike,
          },
        ].map((tab) => {
          const Icon = tab.icon
          const selected = activeTab === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                'text-left p-4 rounded-2xl border transition-all cursor-pointer flex items-start gap-3',
                selected
                  ? 'bg-[#171A24] border-[#F59E0B] shadow-[0_16px_40px_-20px_rgba(245,158,11,0.3)]'
                  : 'bg-[#13151C] border-white/10 hover:border-white/25'
              )}
            >
              <div
                className={cn(
                  'w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5',
                  selected ? 'bg-[#F59E0B] text-[#0B0C10]' : 'bg-[#161820] text-[#9CA3AF]'
                )}
              >
                <Icon size={18} />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 mb-0.5">
                  <span className="text-[11px] font-black text-[#F59E0B] tabular-nums">
                    {tab.num}
                  </span>
                  <span className="text-sm font-bold text-white truncate">{tab.title}</span>
                </div>
                <p className="text-xs text-[#9CA3AF] truncate">{tab.sub}</p>
              </div>
            </button>
          )
        })}
      </div>

      {isLoadingCalcArea && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 bg-[#13151C] border border-white/10 rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-2 text-sm font-bold text-[#F59E0B]">
              <Loader2 size={16} className="animate-spin" />
              <span>
                {isBrandHydrating
                  ? '공정위 브랜드 수치를 불러와 계산 중입니다...'
                  : '저장된 창업 조건을 확인하고 있습니다...'}
              </span>
            </div>
            <div className="h-16 rounded-xl bg-white/6 animate-pulse" />
            <div className="h-16 rounded-xl bg-white/6 animate-pulse" />
            <div className="grid grid-cols-2 gap-3">
              <div className="h-16 rounded-xl bg-white/6 animate-pulse" />
              <div className="h-16 rounded-xl bg-white/6 animate-pulse" />
            </div>
          </div>
          <div className="lg:col-span-5 bg-[#13151C] border border-white/10 rounded-2xl p-6 space-y-4">
            <MetricCard isLoading label="예상 결과" value="" size="large" />
            <div className="h-24 rounded-xl bg-white/6 animate-pulse" />
            <div className="h-11 rounded-xl bg-white/6 animate-pulse" />
          </div>
        </div>
      )}

      {/* ──────────────────────────────────────────────────────
          TAB 1: 프랜차이즈 실수익 · 원금회수(BEP) 계산기
      ────────────────────────────────────────────────────── */}
      {!isLoadingCalcArea && activeTab === 'bep' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 bg-[#13151C] border border-white/10 rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/10">
              <div>
                <p className="text-xs font-bold text-[#F59E0B] mb-0.5">업종별 빠른 예시 불러오기</p>
                <p className="text-xs text-[#9CA3AF]">업종 버튼을 누른 뒤 내 상담 조건에 맞게 조절해 보세요.</p>
              </div>
              <button
                type="button"
                onClick={handleResetAllDefaults}
                className="text-xs text-[#9CA3AF] hover:text-white inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw size={12} /> 초기화
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              {BEP_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    setHasActiveCalc(true)
                    setMonthlySales(preset.monthlySales)
                    setCogsPct(preset.cogsPct)
                    setRent(preset.rent)
                    setLabor(preset.labor)
                    setEtcPct(preset.etcPct)
                    setDeliverySharePct(preset.deliverySharePct)
                    setInitialInvest(
                      hydratedOwnCapitalMan && hydratedOwnCapitalMan > 0
                        ? hydratedOwnCapitalMan
                        : preset.initialInvest
                    )
                  }}
                  className="min-h-[38px] text-xs font-semibold px-3 py-1.5 rounded-full bg-[#161820] border border-white/12 text-[#CBD5E1] hover:border-[#F59E0B]/50 hover:text-[#F59E0B] transition-colors cursor-pointer"
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <div className="space-y-3 pt-1">
              <NumberSliderField
                label="본사가 말한 월 예상 매출"
                value={monthlySales}
                min={500}
                max={12000}
                step={100}
                unit="만원"
                onChange={withDirty(setMonthlySales)}
              />
              <NumberSliderField
                label="원재료 · 본사 물류 원가율"
                value={cogsPct}
                min={15}
                max={65}
                step={1}
                unit="%"
                hint="외식업 평균 35~45% (필수품목 마진 포함 시 상승)"
                onChange={withDirty(setCogsPct)}
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <NumberSliderField
                  label="월 임대료 + 관리비"
                  value={rent}
                  min={50}
                  max={1500}
                  step={10}
                  unit="만원"
                  onChange={withDirty(setRent)}
                />
                <NumberSliderField
                  label="월 인건비 합계 (알바·직원)"
                  value={labor}
                  min={0}
                  max={2500}
                  step={20}
                  unit="만원"
                  onChange={withDirty(setLabor)}
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <NumberSliderField
                  label="배달 매출 비중"
                  value={deliverySharePct}
                  min={0}
                  max={100}
                  step={5}
                  unit="%"
                  hint="배달 매출분에는 수수료·배달비 약 20% 추가 반영"
                  onChange={withDirty(setDeliverySharePct)}
                />
                <NumberSliderField
                  label="로열티 · 공과금 · 카드수수료율"
                  value={etcPct}
                  min={3}
                  max={20}
                  step={1}
                  unit="%"
                  onChange={withDirty(setEtcPct)}
                />
              </div>
              <NumberSliderField
                label="회수해야 할 초기 시설 · 가맹 투자금"
                value={initialInvest}
                min={1000}
                max={30000}
                step={500}
                unit="만원"
                hint="나중에 돌려받는 임대 보증금은 제외하고 입력해 주세요"
                onChange={withDirty(setInitialInvest)}
              />
            </div>
          </div>

          {/* 우측 실시간 결과 패널 (입력 유도 vs 실시간 MetricCard) */}
          {!hasActiveCalc ? (
            renderPromptPanel('bep')
          ) : (
            <div className="lg:col-span-5 bg-[#13151C] border border-[#F59E0B]/35 rounded-2xl p-5 sm:p-6 space-y-5 lg:sticky lg:top-24">
              <MetricCard
                size="large"
                label="예상 월 순수익 (세전)"
                value={`${bepResult.netProfit > 0 ? '+' : ''}${bepResult.netProfit.toLocaleString()}`}
                unit="만원 / 월"
                tone={bepResult.netProfit > 0 ? 'accent' : 'danger'}
                statusBadge={{
                  level:
                    bepResult.netProfit <= 0
                      ? 'danger'
                      : bepResult.profitMargin < 15
                      ? 'caution'
                      : 'safe',
                  label:
                    bepResult.netProfit <= 0
                      ? '적자 위험'
                      : bepResult.profitMargin < 15
                      ? '수익성 주의'
                      : '수익 양호',
                }}
                subtext={`순수익률 ${bepResult.profitMargin.toFixed(1)}% · 손익분기 매출 월 ${bepResult.breakEvenSales.toLocaleString()}만원`}
                source={effectiveSourceLabel}
                criteriaLink={
                  appliedFtcBrand
                    ? {
                        label: '브랜드 상세',
                        href: `/brand/${encodeURIComponent(appliedFtcBrand.brandName)}`,
                      }
                    : undefined
                }
              />

            {/* 원금 회수 기간 박스 */}
            <div className="bg-[#161820] border border-white/10 rounded-xl p-4">
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs text-[#9CA3AF]">초기 투자금({initialInvest.toLocaleString()}만원) 회수 기간</span>
                <span className="text-base font-extrabold text-white tabular-nums">
                  {bepResult.paybackMonths ? `약 ${bepResult.paybackMonths}개월` : '회수 불가 (적자)'}
                </span>
              </div>
              {bepResult.paybackMonths && bepResult.paybackMonths > 30 && (
                <p className="text-xs text-rose-300 mt-2 flex items-start gap-1.5 leading-relaxed break-keep">
                  <AlertTriangle size={14} className="shrink-0 mt-0.5 text-rose-400" />
                  최초 계약기간(보통 24~36개월) 안에 투자금 회수가 빠듯하거나 리뉴얼 시기와 겹칠 수 있습니다.
                </p>
              )}
            </div>

            {/* 지출 내역 요약 */}
            <div className="divide-y divide-white/8 text-xs sm:text-sm tabular-nums border-t border-b border-white/10">
              <div className="py-2 flex justify-between">
                <span className="text-[#9CA3AF]">원재료 · 물류비 ({cogsPct}%)</span>
                <span className="text-white font-semibold">-{bepResult.cogsCost.toLocaleString()}만원</span>
              </div>
              <div className="py-2 flex justify-between">
                <span className="text-[#9CA3AF]">임대료 + 인건비 고정지출</span>
                <span className="text-white font-semibold">-{bepResult.fixedCost.toLocaleString()}만원</span>
              </div>
              <div className="py-2 flex justify-between">
                <span className="text-[#9CA3AF]">배달앱 수수료 · 배달비 부담</span>
                <span className="text-white font-semibold">-{bepResult.deliveryExtraFee.toLocaleString()}만원</span>
              </div>
              <div className="py-2 flex justify-between">
                <span className="text-[#9CA3AF]">로열티 · 카드 · 공과금 ({etcPct}%)</span>
                <span className="text-white font-semibold">-{bepResult.etcCost.toLocaleString()}만원</span>
              </div>
            </div>

            {/* 매출 20% 하락 스트레스 테스트 */}
            <div className="bg-[#0B0C10] border-l-2 border-[#F59E0B] rounded-r-xl p-3.5">
              <p className="text-xs font-bold text-[#F59E0B] mb-1">
                현실 점검: 만약 매출이 본사 말보다 20% 적게 나오면?
              </p>
              <p className="text-xs text-[#CBD5E1] leading-relaxed break-keep tabular-nums">
                월 매출이 <strong>{bepResult.stressedSales.toLocaleString()}만원</strong>이 될 경우, 실제 남는 순수익은{' '}
                <strong className={bepResult.stressedProfit > 0 ? 'text-[#F59E0B]' : 'text-rose-400'}>
                  월 {bepResult.stressedProfit.toLocaleString()}만원
                </strong>
                으로 줄어듭니다.
              </p>
            </div>

            <div className="space-y-2.5 pt-1">
              {renderSaveButton()}
              <button
                type="button"
                onClick={handleCopySummary}
                className="w-full py-3 rounded-xl bg-[#161820] hover:bg-white/10 border border-white/12 text-xs sm:text-sm font-semibold text-white flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                {copied ? <Check size={15} className="text-[#F59E0B]" /> : <Copy size={15} />}
                {copied ? '계산 요약 복사됨 (카톡 붙여넣기 가능)' : '계산 결과 카톡·메모용 복사'}
              </button>

              <Link
                href={verifyBrandHref}
                className="w-full py-3.5 rounded-xl bg-[#F59E0B] hover:bg-[#FBBF24] text-[#0B0C10] font-bold text-sm flex items-center justify-center gap-1.5 transition-all active:scale-[0.98]"
              >
                본사 예상 매출이 진짜인지 무료 검증하기
                <ArrowRight size={16} />
              </Link>
            </div>
            </div>
          )}
        </div>
      )}

      {/* ──────────────────────────────────────────────────────
          TAB 2: 인테리어 · 숨은 별도공사 총창업비 계산기
      ────────────────────────────────────────────────────── */}
      {!isLoadingCalcArea && activeTab === 'startup' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 bg-[#13151C] border border-white/10 rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <NumberSliderField
                label="점포 전용 면적"
                value={storePyeong}
                min={5}
                max={60}
                step={1}
                unit="평"
                onChange={withDirty(setStorePyeong)}
              />
              <NumberSliderField
                label="본사 안내 평당 인테리어비"
                value={interiorPerPyeong}
                min={80}
                max={400}
                step={10}
                unit="만원"
                onChange={withDirty(setInteriorPerPyeong)}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <NumberSliderField
                label="가맹비 + 교육비 + 계약보증금"
                value={hqBaseFees}
                min={0}
                max={6000}
                step={100}
                unit="만원"
                onChange={withDirty(setHqBaseFees)}
              />
              <NumberSliderField
                label="주방기기 · 가구 · 포스/키오스크"
                value={equipmentCost}
                min={500}
                max={10000}
                step={100}
                unit="만원"
                onChange={withDirty(setEquipmentCost)}
              />
            </div>

            <NumberSliderField
              label="상가 임대 보증금 + 바닥 권리금"
              value={propertyCost}
              min={0}
              max={20000}
              step={500}
              unit="만원"
              hint="본사 창업비 홍보물에는 점포 보증금·권리금이 빠져 있는 경우가 대부분입니다"
              onChange={withDirty(setPropertyCost)}
            />

            <div className="pt-2">
              <p className="text-xs font-bold text-[#F59E0B] mb-1">
                견적서에서 자주 빠지는 별도 공사 체크 (해당 항목 선택)
              </p>
              <p className="text-xs text-[#9CA3AF] mb-3">
                &ldquo;5천만원 창업&rdquo; 홍보 문구에서 제외되기 쉬운 실제 현장 비용들입니다.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {EXTRA_WORK_ITEMS.map((item) => {
                  const checked = selectedExtras.includes(item.key)
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => toggleExtra(item.key)}
                      className={cn(
                        'text-left p-3.5 rounded-xl border transition-all cursor-pointer',
                        checked
                          ? 'bg-[#F59E0B]/12 border-[#F59E0B]/60'
                          : 'bg-[#161820] border-white/10 hover:border-white/25'
                      )}
                    >
                      <div className="flex items-center justify-between gap-2 mb-0.5">
                        <span className="text-xs font-bold text-white">{item.label}</span>
                        <span className="text-xs font-extrabold text-[#F59E0B] tabular-nums">
                          +{item.defaultCost}만
                        </span>
                      </div>
                      <p className="text-[11px] text-[#9CA3AF] break-keep">{item.desc}</p>
                    </button>
                  )
                })}
              </div>
            </div>
          </div>

          {!hasActiveCalc ? (
            renderPromptPanel('startup')
          ) : (
            <div className="lg:col-span-5 bg-[#13151C] border border-[#F59E0B]/35 rounded-2xl p-5 sm:p-6 space-y-5 lg:sticky lg:top-24">
              <MetricCard
                size="large"
                label="오픈까지 실제 필요 총현금"
                value={startupResult.realCashNeeded.toLocaleString()}
                unit="만원"
                tone="accent"
                statusBadge={{
                  level:
                    hydratedOwnCapitalMan && startupResult.realCashNeeded > hydratedOwnCapitalMan
                      ? 'caution'
                      : 'safe',
                  label:
                    hydratedOwnCapitalMan && startupResult.realCashNeeded > hydratedOwnCapitalMan
                      ? '추가 자금 필요'
                      : '예산 확인됨',
                }}
                subtext={`본사 기본 안내(${startupResult.hqQuotedTotal.toLocaleString()}만원)보다 +${startupResult.gapAmount.toLocaleString()}만원 더 필요`}
                source={effectiveSourceLabel}
              />

            <div className="divide-y divide-white/8 text-xs sm:text-sm tabular-nums border-t border-b border-white/10">
              <div className="py-2.5 flex justify-between">
                <span className="text-[#9CA3AF]">본사 기본 견적 합계 ({storePyeong}평 인테리어 포함)</span>
                <span className="text-white font-semibold">{startupResult.hqQuotedTotal.toLocaleString()}만원</span>
              </div>
              <div className="py-2.5 flex justify-between">
                <span className="text-[#9CA3AF]">선택한 별도 공사 · 초도 운영비</span>
                <span className="text-[#F59E0B] font-bold">+{startupResult.extraSum.toLocaleString()}만원</span>
              </div>
              <div className="py-2.5 flex justify-between">
                <span className="text-[#9CA3AF]">점포 보증금 · 권리금</span>
                <span className="text-white font-semibold">+{propertyCost.toLocaleString()}만원</span>
              </div>
              <div className="py-2.5 flex justify-between">
                <span className="text-[#9CA3AF]">예상 부가세(VAT 10% 별도분)</span>
                <span className="text-rose-300 font-semibold">+{startupResult.vatEstimate.toLocaleString()}만원</span>
              </div>
            </div>

            <div className="bg-[#0B0C10] border-l-2 border-[#F59E0B] rounded-r-xl p-3.5 text-xs text-[#CBD5E1] leading-relaxed break-keep">
              본사 견적서는 대부분 <strong className="text-white">부가세(VAT 10%) 별도</strong> 금액으로 적혀 있습니다. 부가세 환급 전까지는 내 현금으로 먼저 치러야 하므로 자금 계획에 꼭 포함하세요.
            </div>

            <div className="space-y-2.5">
              {renderSaveButton()}
              <button
                type="button"
                onClick={handleCopySummary}
                className="w-full py-3 rounded-xl bg-[#161820] hover:bg-white/10 border border-white/12 text-xs sm:text-sm font-semibold text-white flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                {copied ? <Check size={15} className="text-[#F59E0B]" /> : <Copy size={15} />}
                {copied ? '창업비 내역 복사됨' : '창업비 계산 내역 복사'}
              </button>

              <Link
                href={verifyBrandHref}
                className="w-full py-3.5 rounded-xl bg-[#F59E0B] hover:bg-[#FBBF24] text-[#0B0C10] font-bold text-sm flex items-center justify-center gap-1.5 transition-all active:scale-[0.98]"
              >
                내 자본금으로 안전한지 계약 검증하기
                <ArrowRight size={16} />
              </Link>
            </div>
            </div>
          )}
        </div>
      )}

      {/* ──────────────────────────────────────────────────────
          TAB 3: 배달앱 수수료 · 건당 실마진 계산기
      ────────────────────────────────────────────────────── */}
      {!isLoadingCalcArea && activeTab === 'delivery' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 bg-[#13151C] border border-white/10 rounded-2xl p-5 sm:p-6 space-y-3.5">
            <NumberSliderField
              label="배달앱 메뉴 판매가 (1건 평균 주문금액)"
              value={menuPrice}
              min={8000}
              max={60000}
              step={500}
              unit="원"
              onChange={withDirty(setMenuPrice)}
            />
            <NumberSliderField
              label="식재료 원가 + 포장용기·일회용품 비용"
              value={foodAndPackCost}
              min={1500}
              max={35000}
              step={500}
              unit="원"
              hint="소스·음료·봉투·젓가락·보온팩 비용까지 모두 포함해 주세요"
              onChange={withDirty(setFoodAndPackCost)}
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <NumberSliderField
                label="배달앱 중개 + 결제수수료율"
                value={platformFeePct}
                min={5}
                max={22}
                step={0.2}
                unit="%"
                hint="중개수수료(약 7.8~9.8%) + 결제수수료(약 3%)"
                onChange={withDirty(setPlatformFeePct)}
              />
              <NumberSliderField
                label="점주 부담 배달비 (건당)"
                value={ownerDeliveryFee}
                min={0}
                max={6000}
                step={100}
                unit="원"
                onChange={withDirty(setOwnerDeliveryFee)}
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <NumberSliderField
                label="할인쿠폰 · 광고비 건당 부담액"
                value={couponAdCost}
                min={0}
                max={5000}
                step={200}
                unit="원"
                onChange={withDirty(setCouponAdCost)}
              />
              <NumberSliderField
                label="매장 월 고정비 (월세+인건비+공과금)"
                value={monthlyFixedForDelivery}
                min={50}
                max={2000}
                step={20}
                unit="만원"
                onChange={withDirty(setMonthlyFixedForDelivery)}
              />
            </div>
          </div>

          {!hasActiveCalc ? (
            renderPromptPanel('delivery')
          ) : (
            <div className="lg:col-span-5 bg-[#13151C] border border-[#F59E0B]/35 rounded-2xl p-5 sm:p-6 space-y-5 lg:sticky lg:top-24">
              <MetricCard
                size="large"
                label="배달 1건 팔았을 때 실제 남는 돈"
                value={deliveryResult.unitMargin.toLocaleString()}
                unit="원 / 건"
                tone={deliveryResult.unitMargin > 0 ? 'accent' : 'danger'}
                statusBadge={{
                  level:
                    deliveryResult.unitMargin <= 0
                      ? 'danger'
                      : deliveryResult.unitMarginPct < 15
                      ? 'caution'
                      : 'safe',
                  label:
                    deliveryResult.unitMargin <= 0
                      ? '역마진'
                      : deliveryResult.unitMarginPct < 15
                      ? '마진 낮음'
                      : '마진 양호',
                }}
                subtext={`건당 실마진율 ${deliveryResult.unitMarginPct.toFixed(1)}%`}
                source={effectiveSourceLabel}
              />

            <div className="bg-[#161820] border border-white/10 rounded-xl p-4">
              <p className="text-xs text-[#9CA3AF] mb-1">
                월 고정비({monthlyFixedForDelivery.toLocaleString()}만원)를 메꾸기 위한 최소 주문 수
              </p>
              <p className="text-lg font-extrabold text-white tabular-nums">
                {deliveryResult.dailyOrdersForBep
                  ? `하루 최소 ${deliveryResult.dailyOrdersForBep}건 (월 ${deliveryResult.monthlyOrdersForBep?.toLocaleString()}건)`
                  : '건당 역마진 상태 (팔수록 손해)'}
              </p>
              <p className="text-[11px] text-[#717784] mt-1 break-keep">
                이 건수를 넘긴 주문부터 사장님 순수익으로 쌓입니다.
              </p>
            </div>

            <div className="divide-y divide-white/8 text-xs sm:text-sm tabular-nums border-t border-b border-white/10">
              <div className="py-2 flex justify-between">
                <span className="text-[#9CA3AF]">원재료 · 포장비</span>
                <span className="text-white font-semibold">-{foodAndPackCost.toLocaleString()}원</span>
              </div>
              <div className="py-2 flex justify-between">
                <span className="text-[#9CA3AF]">플랫폼 중개·결제수수료 ({platformFeePct}%)</span>
                <span className="text-white font-semibold">-{deliveryResult.platformFeeWon.toLocaleString()}원</span>
              </div>
              <div className="py-2 flex justify-between">
                <span className="text-[#9CA3AF]">점주 부담 배달비 + 수수료 부가세</span>
                <span className="text-white font-semibold">
                  -{(ownerDeliveryFee + deliveryResult.feeVat).toLocaleString()}원
                </span>
              </div>
              <div className="py-2 flex justify-between">
                <span className="text-[#9CA3AF]">쿠폰 · 광고비</span>
                <span className="text-white font-semibold">-{couponAdCost.toLocaleString()}원</span>
              </div>
            </div>

            <div className="space-y-2.5">
              {renderSaveButton()}
              <button
                type="button"
                onClick={handleCopySummary}
                className="w-full py-3 rounded-xl bg-[#161820] hover:bg-white/10 border border-white/12 text-xs sm:text-sm font-semibold text-white flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                {copied ? <Check size={15} className="text-[#F59E0B]" /> : <Copy size={15} />}
                {copied ? '배달 마진 요약 복사됨' : '배달 마진 결과 복사'}
              </button>

              <Link
                href={verifyBrandHref}
                className="w-full py-3.5 rounded-xl bg-[#F59E0B] hover:bg-[#FBBF24] text-[#0B0C10] font-bold text-sm flex items-center justify-center gap-1.5 transition-all active:scale-[0.98]"
              >
                프랜차이즈 물류 마진·계약조건 점검하기
                <ArrowRight size={16} />
              </Link>
            </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
