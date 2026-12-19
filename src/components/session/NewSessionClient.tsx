'use client'

import { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  Search,
  Building2,
  Loader2,
  X,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { formatKRW } from '@/types'
import type { FtcBrandSummary } from '@/lib/ftc-api'
import FounderConditionForm, {
  type FounderConditionInitial,
} from '@/components/profile/FounderConditionForm'
import { trackFunnelEvent } from '@/lib/analytics'
import { getPublishedPromoEndDate } from '@/lib/operator-info'

interface NewSessionClientProps {
  isAdmin?: boolean
  sessionCount?: number
  profileComplete?: boolean
  initialPrefs?: FounderConditionInitial | null
}

const FREE_BETA_SESSION_CAP = 30

export default function NewSessionClient({
  isAdmin = false,
  sessionCount = 0,
  profileComplete = true,
  initialPrefs = null,
}: NewSessionClientProps) {
  const [profileUnlocked, setProfileUnlocked] = useState(profileComplete)
  const isQuotaBlocked = !isAdmin && sessionCount >= FREE_BETA_SESSION_CAP
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [form, setForm] = useState({
    brand_name: '',
    hq_name: '',
    consultation_date: '',
    consultant_name: '',
  })

  const [ftcQuery, setFtcQuery] = useState('')
  const [ftcResults, setFtcResults] = useState<FtcBrandSummary[]>([])
  const [isSearching, setIsSearching] = useState(false)
  const [showDropdown, setShowDropdown] = useState(false)
  const [selectedFtc, setSelectedFtc] = useState<FtcBrandSummary | null>(null)
  const searchBoxRef = useRef<HTMLDivElement | null>(null)
  const skipNextSearchRef = useRef(false)

  // 랜딩 페이지나 무료 계산기에서 ?brand=...&hq=... 로 넘어온 경우 자동 세팅
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const brandParam = params.get('brand')?.trim()
    const hqParam = params.get('hq')?.trim()
    if (!brandParam) return
    let cancelled = false
    ;(async () => {
      try {
        const res = await fetch(`/api/ftc/brands/search?q=${encodeURIComponent(brandParam)}&limit=1`)
        if (!res.ok || cancelled) return
        const data = (await res.json()) as { brands?: FtcBrandSummary[] }
        const top = data.brands?.[0]
        if (!cancelled) {
          if (top) {
            skipNextSearchRef.current = true
            setSelectedFtc(top)
            setFtcQuery(top.brandName)
            setForm((prev) => ({
              ...prev,
              brand_name: top.brandName,
              hq_name: top.hqName || hqParam || prev.hq_name,
            }))
          } else {
            setForm((prev) => ({
              ...prev,
              brand_name: brandParam,
              hq_name: hqParam || prev.hq_name,
            }))
          }
        }
      } catch {
        if (!cancelled) {
          setForm((prev) => ({
            ...prev,
            brand_name: brandParam,
            hq_name: hqParam || prev.hq_name,
          }))
        }
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (skipNextSearchRef.current) {
      skipNextSearchRef.current = false
      return
    }
    const trimmed = ftcQuery.trim()
    if (trimmed.length < 1) {
      return
    }
    const timer = setTimeout(async () => {
      setIsSearching(true)
      try {
        const res = await fetch(`/api/ftc/brands/search?q=${encodeURIComponent(trimmed)}&limit=8`)
        if (res.ok) {
          const data = (await res.json()) as { brands?: FtcBrandSummary[] }
          setFtcResults(data.brands ?? [])
          setShowDropdown(true)
        }
      } catch {
        setFtcResults([])
      } finally {
        setIsSearching(false)
      }
    }, 260)
    return () => clearTimeout(timer)
  }, [ftcQuery])

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setShowDropdown(false)
      }
    }
    document.addEventListener('mousedown', handleOutside)
    return () => document.removeEventListener('mousedown', handleOutside)
  }, [])

  const handleSelectFtcBrand = (item: FtcBrandSummary) => {
    skipNextSearchRef.current = true
    setSelectedFtc(item)
    setForm((prev) => ({
      ...prev,
      brand_name: item.brandName,
      hq_name: item.hqName || prev.hq_name,
    }))
    setFtcQuery(item.brandName)
    setShowDropdown(false)
    setError(null)
  }

  const handleChange = (key: keyof typeof form, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  const handleCreate = async () => {
    if (!form.brand_name.trim() || !form.hq_name.trim()) {
      setError('브랜드명과 본사명은 필수입니다.')
      return
    }

    setIsLoading(true)
    setError(null)

    try {
      const res = await fetch('/api/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      })

      const data = (await res.json()) as {
        error?: string
        needsProfile?: boolean
        session?: { id: string }
      }

      if (!res.ok) {
        if (data.needsProfile) {
          setProfileUnlocked(false)
          setIsLoading(false)
          return
        }
        throw new Error(data.error ?? '세션 생성 실패')
      }

      if (!data.session?.id) throw new Error('세션 정보를 받지 못했습니다.')
      trackFunnelEvent('verification_start', {
        brand_name: form.brand_name.trim(),
        session_id: data.session.id,
      })
      router.push(`/session/${data.session.id}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : '오류가 발생했습니다.')
      setIsLoading(false)
    }
  }

  const fieldClass =
    'w-full bg-[#161820] border border-white/12 rounded-xl px-4 py-3.5 text-base font-medium text-[#F8FAFC] focus:border-[#F59E0B] focus:ring-2 focus:ring-[#F59E0B]/20 focus:outline-none transition-all placeholder:text-[#6B7280]'
  const labelClass = 'block text-sm font-semibold text-[#F8FAFC] mb-2'

  const canSubmit = !isLoading && Boolean(form.brand_name.trim()) && Boolean(form.hq_name.trim())

  return (
    <div className="min-h-[100dvh] bg-[#0B0C10] text-[#F8FAFC] flex flex-col">
      {/* 상단 바 */}
      <header className="sticky top-0 z-30 h-16 bg-[#0B0C10]/90 backdrop-blur-md border-b border-white/10">
        <div className="max-w-2xl h-full mx-auto px-4 sm:px-6 flex items-center justify-between">
          <button
            onClick={() => router.back()}
            className="min-h-[40px] px-2 -ml-2 inline-flex items-center gap-1.5 text-sm font-medium text-[#9CA3AF] hover:text-[#F8FAFC] transition-colors cursor-pointer"
          >
            <ArrowLeft size={16} />
            뒤로
          </button>
          <span className="font-bold text-sm text-[#F8FAFC]">새 브랜드 검증</span>
          <div className="w-12" />
        </div>
      </header>

      {/* 메인 */}
      <main className="flex-1 flex items-start justify-center px-4 py-8 sm:py-12">
        <div className="w-full max-w-2xl space-y-6">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <div className="flex items-baseline gap-2">
                <span className="text-sm font-black tracking-wider text-[#F59E0B] tabular-nums">
                  NEW CHECK
                </span>
                <span className="text-xs text-[#717784]">공정위 공식 데이터 자동 조회</span>
              </div>
              {isAdmin ? (
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                  관리자 테스트 · 무제한 무료
                </span>
              ) : (
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 tabular-nums">
                  한시적 전 기능 무료 · {sessionCount}개 검증 중
                </span>
              )}
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#F8FAFC] tracking-tight mb-2 break-keep">
              어떤 프랜차이즈를{' '}
              <span className="text-[#F59E0B]">계약 검토</span> 중이신가요?
            </h1>
            <p className="text-sm sm:text-base text-[#9CA3AF] break-keep">
              브랜드 이름을 검색하면 공정거래위원회 정보공개서 본사명·가맹점 수·평균 매출이 자동으로 불러와집니다.
            </p>
          </div>

          {isQuotaBlocked ? (
            <div className="bg-[#13151C] border border-[#F59E0B]/40 rounded-2xl p-6 sm:p-8 space-y-5">
              <div>
                <span className="inline-block text-[11px] font-extrabold px-2.5 py-0.5 rounded-full bg-[#F59E0B]/15 text-[#FBBF24] border border-[#F59E0B]/30 mb-3">
                  시스템 안정화 상한 도달 ({FREE_BETA_SESSION_CAP}개)
                </span>
                <h2 className="text-xl font-extrabold text-white break-keep">
                  계정당 무료 검증 최대 보관 개수({FREE_BETA_SESSION_CAP}개)에 도달했습니다
                </h2>
                <p className="text-sm text-[#9CA3AF] mt-2 leading-relaxed break-keep">
                  이미 등록한 브랜드 점검과 리포트 수정·열람은 계속 무료로 이용하실 수 있습니다. 추가 비교는 무료 비교표(/compare)를 활용해 주세요.
                </p>
              </div>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <Link
                  href="/compare"
                  className="flex-1 py-3.5 px-4 rounded-xl bg-[#F59E0B] hover:bg-[#FBBF24] text-[#0B0C10] font-bold text-sm text-center transition-colors"
                >
                  무료 브랜드 비교표로 비교하기
                </Link>
                <Link
                  href="/dashboard"
                  className="flex-1 py-3.5 px-4 rounded-xl bg-white/8 hover:bg-white/14 border border-white/12 text-white font-semibold text-sm text-center transition-colors"
                >
                  내 가맹검증 목록으로 돌아가기
                </Link>
              </div>
            </div>
          ) : !profileUnlocked ? (
            <div className="bg-[#13151C] border border-[#F59E0B]/40 rounded-2xl p-5 sm:p-7 space-y-4">
              <div>
                <span className="inline-block text-[11px] font-extrabold px-2.5 py-0.5 rounded-full bg-[#F59E0B]/15 text-[#FBBF24] border border-[#F59E0B]/30 mb-2">
                  기간 한정 무료{getPublishedPromoEndDate() ? ` (${getPublishedPromoEndDate()})` : ''} · 10초 조건 입력
                </span>
                <h2 className="text-lg sm:text-xl font-extrabold text-white break-keep">
                  창업 기본 조건을 입력하면 브랜드 검증과 AI 스캔이 기간 한정 무료로 열립니다
                </h2>
                <p className="text-xs sm:text-sm text-[#9CA3AF] mt-1 leading-relaxed break-keep">
                  입력하신 지역·업종·자본금은 내 리포트의 재무 위험 계산과 맞춤 지원금·상권 매칭에만 사용되며 가맹본부에는 절대 제공되지 않습니다.
                </p>
              </div>
              <FounderConditionForm
                initialValues={initialPrefs}
                submitLabel="입력 완료하고 무료 브랜드 검증 시작"
                onSaved={() => {
                  if (typeof window !== 'undefined') {
                    window.sessionStorage.setItem('fc_just_unlocked_toast', '1')
                  }
                  setProfileUnlocked(true)
                  router.refresh()
                }}
              />
            </div>
          ) : (
          <>
          {/* 공정위 공식 브랜드 검색 카드 */}
          <div
            ref={searchBoxRef}
            className="relative bg-[#13151C] rounded-2xl border border-[#F59E0B]/35 p-5 sm:p-6"
          >
            <div className="flex items-center justify-between gap-2 mb-2">
              <label htmlFor="ftc_search" className="text-xs font-bold text-[#F59E0B] flex items-center gap-1.5">
                <Search size={14} />
                공정거래위원회 등록 브랜드 검색 (2025년 공식 데이터)
              </label>
              {selectedFtc && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedFtc(null)
                    setFtcQuery('')
                  }}
                  className="text-xs text-[#9CA3AF] hover:text-white inline-flex items-center gap-1 cursor-pointer"
                >
                  <X size={13} /> 선택 해제
                </button>
              )}
            </div>

            <div className="relative">
              <input
                id="ftc_search"
                type="text"
                placeholder="예: 컴포즈, 메가엠지씨, 교촌, 비에이치씨..."
                value={ftcQuery}
                onFocus={() => ftcResults.length > 0 && setShowDropdown(true)}
                onChange={(e) => {
                  const next = e.target.value
                  setFtcQuery(next)
                  if (!next.trim()) {
                    setFtcResults([])
                    setShowDropdown(false)
                  }
                }}
                className="w-full bg-[#0B0C10] border border-white/15 focus:border-[#F59E0B] rounded-xl pl-4 pr-10 py-3 text-sm sm:text-base text-white outline-none placeholder:text-[#6B7280]"
              />
              {isSearching && (
                <Loader2
                  size={16}
                  className="animate-spin text-[#F59E0B] absolute right-3.5 top-1/2 -translate-y-1/2"
                />
              )}
            </div>

            {/* 자동완성 드롭다운 */}
            {showDropdown && ftcResults.length > 0 && (
              <div className="absolute left-5 right-5 top-[calc(100%-8px)] z-30 bg-[#161820] border border-white/15 rounded-xl shadow-2xl divide-y divide-white/8 max-h-72 overflow-y-auto">
                {ftcResults.map((item, idx) => (
                  <button
                    key={`${item.brandName}-${item.hqName}-${idx}`}
                    type="button"
                    onClick={() => handleSelectFtcBrand(item)}
                    className="w-full text-left px-4 py-3 hover:bg-white/6 transition-colors flex items-center justify-between gap-3 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-white truncate">{item.brandName}</p>
                      <p className="text-xs text-[#9CA3AF] truncate mt-0.5">
                        {item.hqName} · {item.categoryMedium || item.categoryLarge}
                      </p>
                    </div>
                    <div className="text-right shrink-0 tabular-nums">
                      <p className="text-xs font-bold text-[#F59E0B]">
                        매장 {item.storeCount.toLocaleString()}개
                      </p>
                      <p className="text-[11px] text-[#9CA3AF]">
                        {item.monthlyAvgSalesWon > 0
                          ? `월평균 ${formatKRW(item.monthlyAvgSalesWon)}`
                          : '매출 미공개'}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            )}

            {/* 선택된 공정위 공식 지표 미리보기 */}
            {selectedFtc && (
              <div className="mt-4 bg-[#0B0C10]/80 border border-white/10 rounded-xl p-4">
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className="text-xs font-bold text-[#F59E0B] flex items-center gap-1.5">
                    <Building2 size={13} />
                    공정위 {selectedFtc.year}년 공식 등록 요약
                  </span>
                  <span className="text-[11px] text-[#9CA3AF]">
                    {selectedFtc.categoryLarge} / {selectedFtc.categoryMedium}
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs tabular-nums">
                  <div className="bg-[#161820] rounded-lg p-2.5 border border-white/8">
                    <p className="text-[#9CA3AF] mb-0.5">가맹점 수</p>
                    <p className="font-bold text-white">{selectedFtc.storeCount.toLocaleString()}개</p>
                  </div>
                  <div className="bg-[#161820] rounded-lg p-2.5 border border-white/8">
                    <p className="text-[#9CA3AF] mb-0.5">해지·종료(이탈)</p>
                    <p className="font-bold text-white">
                      {selectedFtc.closureCount}개 ({selectedFtc.closureRatePct}%)
                    </p>
                  </div>
                  <div className="bg-[#161820] rounded-lg p-2.5 border border-white/8">
                    <p className="text-[#9CA3AF] mb-0.5">공식 월평균 매출</p>
                    <p className="font-bold text-[#F59E0B]">
                      {selectedFtc.monthlyAvgSalesWon > 0
                        ? formatKRW(selectedFtc.monthlyAvgSalesWon)
                        : '미공개'}
                    </p>
                  </div>
                  <div className="bg-[#161820] rounded-lg p-2.5 border border-white/8">
                    <p className="text-[#9CA3AF] mb-0.5">공식 창업비 합계</p>
                    <p className="font-bold text-white">
                      {selectedFtc.totalStartupCostWon > 0
                        ? formatKRW(selectedFtc.totalStartupCostWon)
                        : '미공개'}
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="bg-[#13151C] rounded-2xl border border-white/10 p-6 sm:p-8 space-y-5">
            <div>
              <label htmlFor="brand_name" className={labelClass}>
                브랜드 이름 <span className="text-[#F59E0B]">*</span>
              </label>
              <input
                id="brand_name"
                type="text"
                placeholder="검색 목록에 없는 신규 브랜드는 직접 입력해 주세요"
                value={form.brand_name}
                onChange={(e) => handleChange('brand_name', e.target.value)}
                className={fieldClass}
              />
            </div>

            <div>
              <label htmlFor="hq_name" className={labelClass}>
                본사(가맹본부) 이름 <span className="text-[#F59E0B]">*</span>
              </label>
              <input
                id="hq_name"
                type="text"
                placeholder="예: (주)제이엠커피컴퍼니"
                value={form.hq_name}
                onChange={(e) => handleChange('hq_name', e.target.value)}
                className={fieldClass}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              <div>
                <label htmlFor="consultation_date" className={labelClass}>
                  본사 상담일 <span className="text-xs font-normal text-[#717784]">(선택)</span>
                </label>
                <input
                  id="consultation_date"
                  type="date"
                  value={form.consultation_date}
                  onChange={(e) => handleChange('consultation_date', e.target.value)}
                  className={fieldClass}
                />
              </div>

              <div>
                <label htmlFor="consultant_name" className={labelClass}>
                  상담 담당자 <span className="text-xs font-normal text-[#717784]">(선택)</span>
                </label>
                <input
                  id="consultant_name"
                  type="text"
                  placeholder="예: 김민수 팀장"
                  value={form.consultant_name}
                  onChange={(e) => handleChange('consultant_name', e.target.value)}
                  className={fieldClass}
                />
              </div>
            </div>
          </div>

          {/* 진행 안내 */}
          <div className="bg-[#13151C] rounded-2xl p-5 sm:p-6 border border-white/10">
            <div className="border-l-2 border-[#F59E0B] pl-3.5 mb-4">
              <p className="text-sm font-bold text-[#F8FAFC]">진단 진행 안내</p>
            </div>
            <ul className="space-y-3 text-sm text-[#9CA3AF]">
              <li className="flex items-start gap-2.5">
                <CheckCircle2 size={16} className="text-[#F59E0B] shrink-0 mt-0.5" />
                <span className="break-keep">
                  <strong className="text-[#F8FAFC] font-semibold">공정위 자동 대조:</strong>{' '}
                  공식 정보공개서 매출·창업비와 본사 상담사의 설명 차이를 자동으로 계산해 드립니다.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 size={16} className="text-[#F59E0B] shrink-0 mt-0.5" />
                <span className="break-keep">
                  <strong className="text-[#F8FAFC] font-semibold">카드뉴스형 간편 진단:</strong>{' '}
                  카드를 좌우로 스와이프해 3분 만에 빠르게 점검하고 모르는 항목은 비워둘 수 있습니다.
                </span>
              </li>
            </ul>
          </div>

          {error && (
            <div className="bg-rose-500/10 border border-rose-500/30 rounded-xl px-4 py-3.5 text-sm text-rose-300 flex items-center gap-2">
              <AlertCircle size={16} className="shrink-0" />
              {error}
            </div>
          )}

          <button
            onClick={handleCreate}
            disabled={!canSubmit}
            className={cn(
              'w-full font-bold py-4 rounded-xl transition-all text-base flex items-center justify-center gap-2',
              canSubmit
                ? 'bg-[#F59E0B] text-[#0B0C10] hover:bg-[#FBBF24] active:scale-[0.98] cursor-pointer'
                : 'bg-[#1E222D] text-[#6B7280] cursor-not-allowed'
            )}
          >
            {isLoading ? (
              '세션 만드는 중...'
            ) : (
              <>
                빠른 진단 시작하기
                <ArrowRight size={18} />
              </>
            )}
          </button>
          </>
          )}
        </div>
      </main>
    </div>
  )
}
