// ============================================================
// 공정거래위원회 가맹사업 정보공개서 Open API 연동 + L1(메모리)/L2(Supabase Storage) 이중 캐시
// - 한국 소비자 약칭·별칭·다중 토큰 퍼지 검색 ("메가커피" → "메가엠지씨커피", "엽떡" → "동대문엽기떡볶이" 등)
// - 동종 업종(중분류) 평균 매출·폐점률·창업비용 벤치마크 자동 산출
// ============================================================

import { unstable_cache } from 'next/cache'
import { createSupabaseAdminClient } from '@/lib/supabase/admin'
import { getBrandCanonicalSlug } from '@/lib/brand-slug'

export interface FtcIndustryBenchmark {
  categoryName: string
  brandCount: number
  avgMonthlySalesWon: number
  avgClosureRatePct: number
  avgStartupCostWon: number
}

export interface FtcYearPoint {
  year: string
  storeCount: number
  newCount: number
  endCount: number
  cancelCount: number
  closureCount: number
  transferCount: number
  closureRatePct: number
  monthlyAvgSalesWon: number
  areaAvgSalesWon: number
}

export interface FtcRegionStoreItem {
  area: string
  franchiseCount: number
  directCount: number
  totalCount: number
}

export interface FtcInteriorCost {
  standardAreaPyeong: number
  unitAreaCostRangeText: string
  totalCostRangeText: string
  unitAreaCostAvgWon: number
  totalCostAvgWon: number
}

export interface FtcHqFinancial {
  accountingYear: string
  assetsText: string
  capitalText: string
  debtText: string
  salesText: string
  operatingProfitText: string
  netIncomeText: string
  assetsAvgWon: number
  capitalAvgWon: number
  debtAvgWon: number
  salesAvgWon: number
  operatingProfitAvgWon: number
  netIncomeAvgWon: number
  debtRatioPct: number | null
  operatingMarginPct: number | null
  isCapitalImpaired: boolean
  isOperatingLoss: boolean
  healthGrade: 'healthy' | 'caution' | 'danger'
  healthLabel: string
}

export interface FtcLawViolation {
  year: string
  ftcCorrectionCount: number
  civilLossCount: number
  criminalPenaltyCount: number
  totalCount: number
  hasViolation: boolean
}

export interface FtcBrandSummary {
  year: string
  brandMnno?: string
  hqMnno?: string
  brandName: string
  hqName: string
  hqRepName?: string
  categoryLarge: string
  categoryMedium: string
  majorProducts?: string
  businessStartDate?: string
  storeCount: number
  directStoreCount?: number | null
  newCount: number
  endCount: number
  cancelCount: number
  transferCount: number
  closureCount: number
  closureRatePct: number
  turnoverCount: number
  turnoverRatePct: number
  annualAvgSalesWon: number
  monthlyAvgSalesWon: number
  areaAvgSalesWon: number
  areaMonthlySalesWon: number
  estimatedAvgPyeong?: number | null
  franchiseFeeWon: number
  educationFeeWon: number
  depositWon: number
  otherStartupFeeWon: number
  totalStartupCostWon: number
  history?: FtcYearPoint[]
  regionalStores?: FtcRegionStoreItem[]
  interiorCost?: FtcInteriorCost | null
  hqFinancial?: FtcHqFinancial | null
  lawViolation?: FtcLawViolation | null
  industryBenchmark?: FtcIndustryBenchmark | null
}

interface RawFrcsItem {
  yr?: string
  indutyLclasNm?: string
  indutyMlsfcNm?: string
  corpNm?: string
  brandNm?: string
  frcsCnt?: number
  newFrcsRgsCnt?: number
  ctrtEndCnt?: number
  ctrtCncltnCnt?: number
  nmChgCnt?: number
  avrgSlsAmt?: number
  arUnitAvrgSlsAmt?: number
}

interface RawFntnItem {
  yr?: string
  indutyLclasNm?: string
  indutyMlsfcNm?: string
  corpNm?: string
  brandNm?: string
  jngBzmnJngAmt?: number
  jngBzmnEduAmt?: number
  jngBzmnAssrncAmt?: number
  jngBzmnEtcAmt?: number
  smtnAmt?: number
}

interface RawRlsBrandItem {
  jngBizCrtraYr?: string
  brandMnno?: string
  jnghdqrtrsMnno?: string
  jnghdqrtrsRprsvNm?: string
  brandNm?: string
  corpNm?: string
  majrGdsNm?: string
  jngBizStrtDate?: string
}

interface FtcCatalogBundle {
  generatedAt: number
  records: FtcBrandSummary[]
  benchmarks: Record<string, FtcIndustryBenchmark>
}

const CACHE_TTL_MS = 24 * 60 * 60 * 1000
export const FTC_TARGET_YEAR = '2025'
export const FTC_DATA_SOURCE_LABEL = '공정거래위원회 가맹사업거래 정보공개서'
const STORAGE_BUCKET = 'documents'
const STORAGE_CACHE_PATH = '_system/ftc_catalog_2025_v6.json'

// 한국 소비자들이 자주 검색하는 프랜차이즈 약칭·오타 → 공정위 공식 등록명 매핑
const KOREAN_BRAND_ALIASES: Record<string, string[]> = {
  메가커피: ['메가엠지씨커피', 'megamgccoffee'],
  메가: ['메가엠지씨커피'],
  엽떡: ['동대문엽기떡볶이', '엽기떡볶이'],
  엽기떡볶이: ['동대문엽기떡볶이'],
  응떡: ['응급실국물떡볶이'],
  신전: ['신전떡볶이'],
  할맥: ['역전할머니맥주'],
  역전할맥: ['역전할머니맥주'],
  맘터: ['맘스터치'],
  싸이버거: ['맘스터치'],
  프랭크: ['프랭크버거'],
  파리바게트: ['파리바게뜨'],
  빠리바게트: ['파리바게뜨'],
  파바: ['파리바게뜨'],
  베스킨라빈스: ['배스킨라빈스'],
  베라: ['배스킨라빈스'],
  배라: ['배스킨라빈스'],
  뚜레주르: ['뚜레쥬르'],
  서브웨이: ['써브웨이'],
  요아정: ['요거트아이스크림의정석', '요아정'],
  설빙: ['설빙'],
  빽다방: ['빽다방'],
  컴포즈: ['컴포즈커피'],
  이디야: ['이디야커피', '이디야'],
  투썸: ['투썸플레이스'],
  텐퍼센트: ['텐퍼센트스페셜티커피', '텐퍼센트커피'],
  하삼동: ['하삼동커피'],
  더벤티: ['더벤티'],
  매머드커피: ['매머드익스프레스', '매머드커피'],
  매머드: ['매머드익스프레스', '매머드커피'],
  비에이치씨: ['비에이치씨', 'bhc'],
  bhc: ['비에이치씨', 'bhc'],
  비비큐: ['비비큐', 'bbq'],
  bbq: ['비비큐', 'bbq'],
  교촌: ['교촌치킨'],
  굽네: ['굽네치킨'],
  푸라닭: ['푸라닭'],
  처갓집: ['처갓집양념치킨'],
  자담: ['자담치킨'],
  네네: ['네네치킨'],
  호식이: ['호식이두마리치킨'],
  지코바: ['지코바양념치킨', '지코바'],
  육십계: ['60계'],
  '60계치킨': ['60계'],
  도미노: ['도미노피자'],
  파파존스: ['파파존스피자', '파파존스'],
  명륜진사: ['명륜진사갈비'],
  하남돼지: ['하남돼지집'],
  원할머니: ['원할머니보쌈족발', '원할머니'],
  두찜: ['두마리찜닭두찜', '두찜'],
  탕화쿵푸: ['탕화쿵푸마라탕'],
  홍콩반점: ['홍콩반점0410', '홍콩반점'],
  역전우동: ['역전우동0410', '역전우동'],
  고봉민: ['고봉민김밥인'],
  얌샘: ['얌샘김밥'],
  본죽: ['본죽'],
  한솥: ['한솥도시락', '한솥'],
  cu: ['cu', '씨유'],
  씨유: ['cu', '씨유'],
  gs25: ['gs25', '지에스25'],
  지에스25: ['gs25', '지에스25'],
  세븐일레븐: ['세븐일레븐', '7eleven'],
  올리브영: ['올리브영'],
  크린토피아: ['크린토피아'],
}

interface IndexedFtcRecord {
  normBrand: string
  normCore: string
  normHq: string
  item: FtcBrandSummary
}

interface RegionalCacheEntry {
  directStoreCount: number | null
  regionalStores: FtcRegionStoreItem[]
  expiresAt: number
}

interface InteriorCacheEntry {
  interiorCost: FtcInteriorCost | null
  expiresAt: number
}

interface HqFinancialCacheEntry {
  hqFinancial: FtcHqFinancial | null
  expiresAt: number
}

interface LawViolationCacheEntry {
  lawViolation: FtcLawViolation | null
  expiresAt: number
}

const REGIONAL_CACHE_MAX_SIZE = 500

const globalForFtc = globalThis as typeof globalThis & {
  __ftcBundleCache?: {
    bundle: FtcCatalogBundle
    indexed: IndexedFtcRecord[]
    expiresAt: number
  }
  __ftcBundleInFlight?: Promise<{ bundle: FtcCatalogBundle; indexed: IndexedFtcRecord[] }>
  __ftcRegionalCache?: Map<string, RegionalCacheEntry>
  __ftcInteriorCache?: Map<string, InteriorCacheEntry>
  __ftcHqFinancialCache?: Map<string, HqFinancialCacheEntry>
  __ftcLawViolationCache?: Map<string, LawViolationCacheEntry>
}

function getBoundedCache<T extends { expiresAt: number }>(
  cache: Map<string, T> | undefined,
  key: string,
  now: number
): T | undefined {
  if (!cache) return undefined
  const hit = cache.get(key)
  if (!hit) return undefined
  if (hit.expiresAt > now) return hit
  cache.delete(key)
  return undefined
}

function setBoundedCache<T extends { expiresAt: number }>(
  cache: Map<string, T>,
  key: string,
  entry: T
): void {
  if (cache.size >= REGIONAL_CACHE_MAX_SIZE) {
    const oldestKey = cache.keys().next().value
    if (oldestKey) cache.delete(oldestKey)
  }
  cache.set(key, entry)
}

function decodeHtmlEntities(value: string): string {
  return value
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim()
}

function toYearPoint(item: RawFrcsItem, fallbackYear: string): FtcYearPoint {
  const storeCount = Number(item.frcsCnt ?? 0)
  const newCount = Number(item.newFrcsRgsCnt ?? 0)
  const endCount = Number(item.ctrtEndCnt ?? 0)
  const cancelCount = Number(item.ctrtCncltnCnt ?? 0)
  const transferCount = Number(item.nmChgCnt ?? 0)
  const closureCount = endCount + cancelCount
  const denom = storeCount + closureCount
  const closureRatePct = denom > 0 ? Math.round((closureCount / denom) * 1000) / 10 : 0
  const annualAvgSalesWon = Math.round(Number(item.avrgSlsAmt ?? 0) * 1000)
  const monthlyAvgSalesWon = Math.round(annualAvgSalesWon / 12)
  const areaAvgSalesWon = Math.round(Number(item.arUnitAvrgSlsAmt ?? 0) * 1000)
  return {
    year: String(item.yr ?? fallbackYear),
    storeCount,
    newCount,
    endCount,
    cancelCount,
    closureCount,
    transferCount,
    closureRatePct,
    monthlyAvgSalesWon,
    areaAvgSalesWon,
  }
}

function hasMeaningfulFrcsPoint(pt: Pick<FtcYearPoint, 'storeCount' | 'monthlyAvgSalesWon' | 'newCount' | 'closureCount' | 'transferCount'>): boolean {
  return (
    pt.storeCount > 0 ||
    pt.monthlyAvgSalesWon > 0 ||
    pt.newCount > 0 ||
    pt.closureCount > 0 ||
    pt.transferCount > 0
  )
}

function isNonZeroRawFrcs(item: RawFrcsItem): boolean {
  return (
    Number(item.frcsCnt ?? 0) > 0 ||
    Number(item.avrgSlsAmt ?? 0) > 0 ||
    Number(item.newFrcsRgsCnt ?? 0) > 0 ||
    Number(item.ctrtEndCnt ?? 0) > 0 ||
    Number(item.ctrtCncltnCnt ?? 0) > 0 ||
    Number(item.nmChgCnt ?? 0) > 0
  )
}

function indexFrcsByBrand(items: RawFrcsItem[]): {
  byBoth: Map<string, RawFrcsItem>
  byBrand: Map<string, RawFrcsItem>
} {
  const byBoth = new Map<string, RawFrcsItem>()
  const byBrand = new Map<string, RawFrcsItem>()
  for (const item of items) {
    const b = normalizeText(decodeHtmlEntities(item.brandNm ?? ''))
    const c = normalizeText(decodeHtmlEntities(item.corpNm ?? ''))
    if (!b) continue
    const bothKey = `${b}::${c}`
    const prevBoth = byBoth.get(bothKey)
    if (!prevBoth || (!isNonZeroRawFrcs(prevBoth) && isNonZeroRawFrcs(item))) {
      byBoth.set(bothKey, item)
    }
    const prevBrand = byBrand.get(b)
    if (!prevBrand || (!isNonZeroRawFrcs(prevBrand) && isNonZeroRawFrcs(item))) {
      byBrand.set(b, item)
    }
  }
  return { byBoth, byBrand }
}

function getEncodedServiceKey(): string | null {
  const raw = process.env.DATA_GO_KR_API_KEY?.trim()
  if (!raw) return null
  return raw.includes('%') ? raw : encodeURIComponent(raw)
}

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .replace(/\(주\)|주식회사|유한회사/g, '')
    .replace(/[^\p{L}\p{N}]/gu, '')
    .trim()
}

function stripParentheses(value: string): string {
  return value.replace(/\([^)]*\)/g, '').trim()
}

async function fetchAllFtcPages<T>(
  baseUrl: string,
  year: string,
  encodedKey: string,
  yearParamName: 'yr' | 'jngBizCrtraYr' = 'yr'
): Promise<T[]> {
  const pageSize = 5000
  const buildUrl = (pageNo: number) =>
    `${baseUrl}?serviceKey=${encodedKey}&pageNo=${pageNo}&numOfRows=${pageSize}&resultType=json&${yearParamName}=${year}`

  const firstRes = await fetch(buildUrl(1), {
    cache: 'no-store',
    signal: AbortSignal.timeout(12000),
  })
  if (!firstRes.ok) {
    throw new Error(`FTC API HTTP ${firstRes.status}`)
  }

  const firstJson = (await firstRes.json()) as {
    resultCode?: string
    totalCount?: number
    items?: T[]
  }
  if (firstJson.resultCode !== '00' || !Array.isArray(firstJson.items)) {
    throw new Error(`FTC API error code: ${firstJson.resultCode ?? 'unknown'}`)
  }

  const totalCount = Number(firstJson.totalCount ?? firstJson.items.length)
  const totalPages = Math.min(Math.ceil(totalCount / pageSize), 5)

  if (totalPages <= 1) return firstJson.items

  const remaining = await Promise.all(
    Array.from({ length: totalPages - 1 }, (_, i) =>
      fetch(buildUrl(i + 2), {
        cache: 'no-store',
        signal: AbortSignal.timeout(12000),
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((json: { resultCode?: string; items?: T[] } | null) =>
          json?.resultCode === '00' && Array.isArray(json.items) ? json.items : []
        )
        .catch(() => [] as T[])
    )
  )

  return [...firstJson.items, ...remaining.flat()]
}

function computeBenchmarks(records: FtcBrandSummary[]): Record<string, FtcIndustryBenchmark> {
  const groups = new Map<
    string,
    {
      count: number
      salesSum: number
      salesCount: number
      closureRateSum: number
      closureRateCount: number
      startupSum: number
      startupCount: number
    }
  >()

  for (const r of records) {
    const key = r.categoryMedium || r.categoryLarge
    if (!key) continue
    const g = groups.get(key) ?? {
      count: 0,
      salesSum: 0,
      salesCount: 0,
      closureRateSum: 0,
      closureRateCount: 0,
      startupSum: 0,
      startupCount: 0,
    }
    g.count++
    // 매장 5개 이상인 실질 운영 브랜드 기준으로 평균 왜곡 방지
    if (r.monthlyAvgSalesWon > 0 && r.storeCount >= 5) {
      g.salesSum += r.monthlyAvgSalesWon
      g.salesCount++
    }
    if (r.storeCount + r.closureCount >= 5) {
      g.closureRateSum += r.closureRatePct
      g.closureRateCount++
    }
    if (r.totalStartupCostWon > 0) {
      g.startupSum += r.totalStartupCostWon
      g.startupCount++
    }
    groups.set(key, g)
  }

  const out: Record<string, FtcIndustryBenchmark> = {}
  for (const [categoryName, g] of groups.entries()) {
    out[categoryName] = {
      categoryName,
      brandCount: g.count,
      avgMonthlySalesWon: g.salesCount > 0 ? Math.round(g.salesSum / g.salesCount) : 0,
      avgClosureRatePct:
        g.closureRateCount > 0
          ? Math.round((g.closureRateSum / g.closureRateCount) * 10) / 10
          : 0,
      avgStartupCostWon: g.startupCount > 0 ? Math.round(g.startupSum / g.startupCount) : 0,
    }
  }
  return out
}

async function readStorageSnapshot(): Promise<FtcCatalogBundle | null> {
  try {
    const admin = createSupabaseAdminClient()
    const { data, error } = await admin.storage.from(STORAGE_BUCKET).download(STORAGE_CACHE_PATH)
    if (error || !data) return null
    const parsed = JSON.parse(await data.text()) as FtcCatalogBundle
    if (!parsed?.records?.length) return null
    return parsed
  } catch {
    return null
  }
}

async function writeStorageSnapshot(bundle: FtcCatalogBundle): Promise<void> {
  try {
    const admin = createSupabaseAdminClient()
    const payload = Buffer.from(JSON.stringify(bundle), 'utf-8')
    await admin.storage.from(STORAGE_BUCKET).upload(STORAGE_CACHE_PATH, payload, {
      contentType: 'application/json',
      upsert: true,
    })
  } catch (err) {
    console.warn('[FTC API] Storage L2 cache save skipped:', err)
  }
}

async function fetchFreshFtcBundle(): Promise<FtcCatalogBundle> {
  const encodedKey = getEncodedServiceKey()
  if (!encodedKey) {
    return { generatedAt: Date.now(), records: [], benchmarks: {} }
  }

  const frcsBase = 'https://apis.data.go.kr/1130000/FftcBrandFrcsStatsService/getBrandFrcsStats'
  const [frcsItems, frcs2024Items, frcs2023Items, fntnItems, rlsItems] = await Promise.all([
    fetchAllFtcPages<RawFrcsItem>(frcsBase, FTC_TARGET_YEAR, encodedKey, 'yr'),
    fetchAllFtcPages<RawFrcsItem>(frcsBase, '2024', encodedKey, 'yr').catch(
      () => [] as RawFrcsItem[]
    ),
    fetchAllFtcPages<RawFrcsItem>(frcsBase, '2023', encodedKey, 'yr').catch(
      () => [] as RawFrcsItem[]
    ),
    fetchAllFtcPages<RawFntnItem>(
      'https://apis.data.go.kr/1130000/FftcBrandFntnStatsService/getBrandFntnStats',
      FTC_TARGET_YEAR,
      encodedKey,
      'yr'
    ),
    fetchAllFtcPages<RawRlsBrandItem>(
      'https://apis.data.go.kr/1130000/FftcBrandRlsInfo2_Service/getBrandinfo',
      FTC_TARGET_YEAR,
      encodedKey,
      'jngBizCrtraYr'
    ).catch(() => [] as RawRlsBrandItem[]),
  ])

  const frcs2024Index = indexFrcsByBrand(frcs2024Items)
  const frcs2023Index = indexFrcsByBrand(frcs2023Items)

  const fntnMap = new Map<string, RawFntnItem>()
  const fntnByBrandMap = new Map<string, RawFntnItem>()
  for (const item of fntnItems) {
    const b = normalizeText(decodeHtmlEntities(item.brandNm ?? ''))
    const c = normalizeText(decodeHtmlEntities(item.corpNm ?? ''))
    if (b) {
      fntnMap.set(`${b}::${c}`, item)
      if (!fntnByBrandMap.has(b)) fntnByBrandMap.set(b, item)
    }
  }

  const rlsMap = new Map<string, RawRlsBrandItem>()
  const rlsByBrandMap = new Map<string, RawRlsBrandItem>()
  for (const item of rlsItems) {
    const b = normalizeText(decodeHtmlEntities(item.brandNm ?? ''))
    const c = normalizeText(decodeHtmlEntities(item.corpNm ?? ''))
    if (b) {
      rlsMap.set(`${b}::${c}`, item)
      if (!rlsByBrandMap.has(b)) rlsByBrandMap.set(b, item)
    }
  }

  const records: FtcBrandSummary[] = []
  for (const item of frcsItems) {
    const brandName = decodeHtmlEntities(item.brandNm ?? '')
    const hqName = decodeHtmlEntities(item.corpNm ?? '')
    if (!brandName) continue

    const bKey = normalizeText(brandName)
    const cKey = normalizeText(hqName)
    const fntn = fntnMap.get(`${bKey}::${cKey}`) ?? fntnByBrandMap.get(bKey)
    const rls = rlsMap.get(`${bKey}::${cKey}`) ?? rlsByBrandMap.get(bKey)
    const raw2024 =
      frcs2024Index.byBoth.get(`${bKey}::${cKey}`) ?? frcs2024Index.byBrand.get(bKey)
    const raw2023 =
      frcs2023Index.byBoth.get(`${bKey}::${cKey}`) ?? frcs2023Index.byBrand.get(bKey)

    const pt2025 = toYearPoint(item, FTC_TARGET_YEAR)
    const history: FtcYearPoint[] = []
    if (raw2023) {
      const pt2023 = toYearPoint(raw2023, '2023')
      if (hasMeaningfulFrcsPoint(pt2023)) history.push(pt2023)
    }
    if (raw2024) {
      const pt2024 = toYearPoint(raw2024, '2024')
      if (hasMeaningfulFrcsPoint(pt2024)) history.push(pt2024)
    }
    history.push(pt2025)

    const annualAvgSalesWon = Math.round(Number(item.avrgSlsAmt ?? 0) * 1000)
    const areaAvgSalesWon = pt2025.areaAvgSalesWon
    const areaMonthlySalesWon = Math.round(areaAvgSalesWon / 12)
    const estimatedAvgPyeong =
      annualAvgSalesWon > 0 && areaAvgSalesWon > 0
        ? Math.max(1, Math.round(annualAvgSalesWon / areaAvgSalesWon))
        : null

    const turnoverCount = pt2025.closureCount + pt2025.transferCount
    const denom = pt2025.storeCount + pt2025.closureCount
    const turnoverRatePct = denom > 0 ? Math.round((turnoverCount / denom) * 1000) / 10 : 0

    const franchiseFeeWon = Math.round(Number(fntn?.jngBzmnJngAmt ?? 0) * 1000)
    const educationFeeWon = Math.round(Number(fntn?.jngBzmnEduAmt ?? 0) * 1000)
    const depositWon = Math.round(Number(fntn?.jngBzmnAssrncAmt ?? 0) * 1000)
    const otherStartupFeeWon = Math.round(Number(fntn?.jngBzmnEtcAmt ?? 0) * 1000)
    const totalStartupCostWon = Math.round(Number(fntn?.smtnAmt ?? 0) * 1000)

    records.push({
      year: pt2025.year,
      brandMnno: rls?.brandMnno?.trim() || undefined,
      hqMnno: rls?.jnghdqrtrsMnno?.trim() || undefined,
      brandName,
      hqName,
      hqRepName: rls?.jnghdqrtrsRprsvNm ? decodeHtmlEntities(rls.jnghdqrtrsRprsvNm) : undefined,
      categoryLarge: decodeHtmlEntities(item.indutyLclasNm ?? ''),
      categoryMedium: decodeHtmlEntities(item.indutyMlsfcNm ?? ''),
      majorProducts: rls?.majrGdsNm ? decodeHtmlEntities(rls.majrGdsNm) : undefined,
      businessStartDate: rls?.jngBizStrtDate?.trim() || undefined,
      storeCount: pt2025.storeCount,
      newCount: pt2025.newCount,
      endCount: pt2025.endCount,
      cancelCount: pt2025.cancelCount,
      transferCount: pt2025.transferCount,
      closureCount: pt2025.closureCount,
      closureRatePct: pt2025.closureRatePct,
      turnoverCount,
      turnoverRatePct,
      annualAvgSalesWon,
      monthlyAvgSalesWon: pt2025.monthlyAvgSalesWon,
      areaAvgSalesWon,
      areaMonthlySalesWon,
      estimatedAvgPyeong,
      franchiseFeeWon,
      educationFeeWon,
      depositWon,
      otherStartupFeeWon,
      totalStartupCostWon,
      history,
    })
  }

  const benchmarks = computeBenchmarks(records)
  return { generatedAt: Date.now(), records, benchmarks }
}

function buildSearchIndex(records: FtcBrandSummary[]): IndexedFtcRecord[] {
  return records.map((item) => ({
    normBrand: normalizeText(item.brandName),
    normCore: normalizeText(stripParentheses(item.brandName)),
    normHq: normalizeText(item.hqName),
    item,
  }))
}

async function getFtcBundleWithIndex(): Promise<{
  bundle: FtcCatalogBundle
  indexed: IndexedFtcRecord[]
}> {
  const now = Date.now()
  if (globalForFtc.__ftcBundleCache && globalForFtc.__ftcBundleCache.expiresAt > now) {
    return {
      bundle: globalForFtc.__ftcBundleCache.bundle,
      indexed: globalForFtc.__ftcBundleCache.indexed,
    }
  }

  if (globalForFtc.__ftcBundleInFlight) {
    return globalForFtc.__ftcBundleInFlight
  }

  globalForFtc.__ftcBundleInFlight = (async () => {
    // 1) Supabase Storage L2 스냅샷 우선 확인 (콜드 스타트 100ms 이하 응답 & 정부 서버 점검 무중단)
    const snapshot = await readStorageSnapshot()
    if (snapshot && now - snapshot.generatedAt < CACHE_TTL_MS) {
      const indexed = buildSearchIndex(snapshot.records)
      globalForFtc.__ftcBundleCache = {
        bundle: snapshot,
        indexed,
        expiresAt: snapshot.generatedAt + CACHE_TTL_MS,
      }
      return { bundle: snapshot, indexed }
    }

    // 2) 스냅샷이 없거나 24시간 경과 시 공공데이터포털에서 새로 받아 L2 스냅샷 갱신
    try {
      const fresh = await fetchFreshFtcBundle()
      if (fresh.records.length > 0) {
        const indexed = buildSearchIndex(fresh.records)
        globalForFtc.__ftcBundleCache = {
          bundle: fresh,
          indexed,
          expiresAt: now + CACHE_TTL_MS,
        }
        await writeStorageSnapshot(fresh)
        return { bundle: fresh, indexed }
      }
    } catch (err) {
      console.error('[FTC API] Fresh fetch failed, falling back to stale snapshot:', err)
    }

    // 3) 공공데이터포털 장애 시 만료된 스냅샷이라도 반환해 서비스 무중단 유지
    if (snapshot) {
      const indexed = buildSearchIndex(snapshot.records)
      globalForFtc.__ftcBundleCache = {
        bundle: snapshot,
        indexed,
        expiresAt: now + 30 * 60 * 1000,
      }
      return { bundle: snapshot, indexed }
    }

    return {
      bundle: { generatedAt: now, records: [], benchmarks: {} },
      indexed: [],
    }
  })().finally(() => {
    globalForFtc.__ftcBundleInFlight = undefined
  })

  return globalForFtc.__ftcBundleInFlight
}

function attachBenchmark(
  item: FtcBrandSummary,
  benchmarks: Record<string, FtcIndustryBenchmark>
): FtcBrandSummary {
  const key = item.categoryMedium || item.categoryLarge
  return {
    ...item,
    industryBenchmark: key ? benchmarks[key] ?? null : null,
  }
}

const PRECOMPUTED_BRAND_ALIASES: Array<{ normKey: string; normTargets: string[] }> =
  Object.entries(KOREAN_BRAND_ALIASES).map(([aliasKey, targets]) => ({
    normKey: normalizeText(aliasKey),
    normTargets: targets.map(normalizeText),
  }))

/**
 * 검색어 확장: 약칭("메가커피", "엽떡", "맘터" 등) + 접미사 분리("메가" + "커피") 지원
 */
function expandQueryCandidates(rawQuery: string): {
  primary: string
  exactAliases: string[]
  partialAliases: string[]
  subTokens: string[]
} {
  const primary = normalizeText(rawQuery)
  const exactAliases = new Set<string>()
  const partialAliases = new Set<string>()

  for (const { normKey, normTargets } of PRECOMPUTED_BRAND_ALIASES) {
    if (normKey === primary) {
      for (const t of normTargets) exactAliases.add(t)
    } else if (normKey.length >= 3 && primary.includes(normKey)) {
      for (const t of normTargets) partialAliases.add(t)
    }
  }

  // 공백 분리 토큰 + 대표 업종 접미사("커피", "치킨", "떡볶이", "피자", "버거") 분리 매칭
  const spaceTokens = rawQuery
    .trim()
    .split(/\s+/)
    .map(normalizeText)
    .filter((t) => t.length >= 1)

  const suffixMatch = primary.match(/^(.{2,})(커피|치킨|떡볶이|피자|버거|김밥|국밥|맥주|족발|갈비)$/)
  const subTokens =
    spaceTokens.length >= 2
      ? spaceTokens
      : suffixMatch
      ? [suffixMatch[1], suffixMatch[2]]
      : []

  return {
    primary,
    exactAliases: Array.from(exactAliases),
    partialAliases: Array.from(partialAliases),
    subTokens,
  }
}

export async function searchFtcBrands(
  query: string,
  limit = 10
): Promise<FtcBrandSummary[]> {
  const { primary, exactAliases, partialAliases, subTokens } = expandQueryCandidates(query)
  if (!primary) return []

  const {
    bundle: { benchmarks },
    indexed,
  } = await getFtcBundleWithIndex()
  if (indexed.length === 0) return []

  const scored: Array<{ score: number; item: FtcBrandSummary }> = []

  for (const entry of indexed) {
    const { normBrand, normCore, normHq, item } = entry

    let matchScore = 0

    if (normCore === primary || normBrand === primary) {
      matchScore = 1000
    } else if (
      exactAliases.some((a) => normCore === a || normBrand === a || normCore.startsWith(a))
    ) {
      matchScore = 950
    } else if (normCore.startsWith(primary) || normBrand.startsWith(primary)) {
      matchScore = 600
    } else if (
      exactAliases.some((a) => normBrand.includes(a)) ||
      partialAliases.some((a) => normCore === a || normBrand.includes(a))
    ) {
      matchScore = 500
    } else if (
      subTokens.length >= 2 &&
      subTokens.every((tok) => normBrand.includes(tok))
    ) {
      // 예: "메가커피" → "메가"와 "커피"가 모두 들어있는 "메가엠지씨커피" 매칭
      matchScore = 450
    } else if (normBrand.includes(primary)) {
      matchScore = 300
    } else if (normHq.includes(primary)) {
      matchScore = 80
    }

    if (matchScore === 0) continue

    scored.push({
      score: matchScore * 100_000 + Math.min(item.storeCount, 99_999),
      item,
    })
  }

  scored.sort((a, b) => b.score - a.score)
  return scored.slice(0, limit).map((s) => attachBenchmark(s.item, benchmarks))
}

/**
 * 공정위 가맹점 및 직영점 현황 API(FftcBrandFrcsDropInfo3_Service)에서
 * 직영점 수(dmsCnt)와 17개 시·도별 가맹점·직영점 분포를 조회
 */
async function fetchFtcRegionalStoresRemote(brandMnno: string): Promise<{
  directStoreCount: number | null
  regionalStores: FtcRegionStoreItem[]
}> {
  const encodedKey = getEncodedServiceKey()
  if (!encodedKey) throw new Error('NO_FTC_KEY')

  const url = `https://apis.data.go.kr/1130000/FftcBrandFrcsDropInfo3_Service/getbrandFrcsDmsstus2?serviceKey=${encodedKey}&pageNo=1&numOfRows=30&resultType=json&jngBizCrtraYr=${FTC_TARGET_YEAR}&brandMnno=${encodeURIComponent(brandMnno)}`
  const res = await fetch(url, {
    cache: 'no-store',
    signal: AbortSignal.timeout(2800),
  })
  if (!res.ok) throw new Error(`HTTP_${res.status}`)
  const json = (await res.json()) as {
    resultCode?: string
    items?: Array<{ areaNm?: string; frcsCnt?: number; dmsCnt?: number }>
  }
  if (json.resultCode !== '00') {
    throw new Error(`FTC_${json.resultCode ?? 'ERR'}`)
  }
  if (!Array.isArray(json.items) || json.items.length === 0) {
    return { directStoreCount: null, regionalStores: [] }
  }

  const totalRow = json.items.find((x) => x.areaNm === '전체')
  const regionRows = json.items.filter((x) => x.areaNm && x.areaNm !== '전체')

  const regionalStores: FtcRegionStoreItem[] = regionRows
    .map((row) => {
      const franchiseCount = Number(row.frcsCnt ?? 0)
      const directCount = Number(row.dmsCnt ?? 0)
      return {
        area: String(row.areaNm).trim(),
        franchiseCount,
        directCount,
        totalCount: franchiseCount + directCount,
      }
    })
    .sort((a, b) => b.totalCount - a.totalCount)

  const directStoreCount = totalRow
    ? Number(totalRow.dmsCnt ?? 0)
    : regionalStores.reduce((sum, r) => sum + r.directCount, 0)

  return { directStoreCount, regionalStores }
}

const getCachedFtcRegionalStores = unstable_cache(
  async (brandMnno: string) => fetchFtcRegionalStoresRemote(brandMnno),
  ['ftc-regional-stores-v1'],
  { revalidate: 86400 }
)

export async function fetchFtcRegionalStores(brandMnno?: string): Promise<{
  directStoreCount: number | null
  regionalStores: FtcRegionStoreItem[]
}> {
  if (!brandMnno) return { directStoreCount: null, regionalStores: [] }
  const now = Date.now()
  const cache = (globalForFtc.__ftcRegionalCache ??= new Map())
  const cached = getBoundedCache(cache, brandMnno, now)
  if (cached !== undefined) {
    return {
      directStoreCount: cached.directStoreCount,
      regionalStores: cached.regionalStores,
    }
  }

  if (!getEncodedServiceKey()) return { directStoreCount: null, regionalStores: [] }

  try {
    const result = await getCachedFtcRegionalStores(brandMnno)
    setBoundedCache(cache, brandMnno, { ...result, expiresAt: now + CACHE_TTL_MS })
    return result
  } catch {
    return { directStoreCount: null, regionalStores: [] }
  }
}

export async function fetchFtcDirectStoreCount(brandMnno?: string): Promise<number | null> {
  const res = await fetchFtcRegionalStores(brandMnno)
  return res.directStoreCount
}

function parseThousandWonRange(raw?: string | number | null): {
  avgWon: number
  text: string
} | null {
  if (raw == null) return null
  const str = String(raw).trim()
  if (!str) return null
  const nums = str
    .split('~')
    .map((part) => Number(part.replace(/[^0-9.]/g, '')))
    .filter((n) => Number.isFinite(n) && n > 0)
  if (nums.length === 0) return null
  const minK = nums[0]
  const maxK = nums.length >= 2 ? nums[1] : nums[0]
  const avgWon = Math.round(((minK + maxK) / 2) * 1000)
  const minMan = Math.round(minK / 10)
  const maxMan = Math.round(maxK / 10)
  const text =
    minMan === maxMan
      ? `${minMan.toLocaleString()}만원`
      : `${minMan.toLocaleString()}~${maxMan.toLocaleString()}만원`
  return { avgWon, text }
}

async function fetchFtcInteriorCostRemote(brandMnno: string): Promise<FtcInteriorCost | null> {
  const encodedKey = getEncodedServiceKey()
  if (!encodedKey) throw new Error('NO_FTC_KEY')

  const url = `https://apis.data.go.kr/1130000/FftcBrandFrcsIntInfo2_Service/getbrandFrcsBzmnIntrrctinfo?serviceKey=${encodedKey}&pageNo=1&numOfRows=5&resultType=json&jngBizCrtraYr=${FTC_TARGET_YEAR}&brandMnno=${encodeURIComponent(brandMnno)}`
  const res = await fetch(url, {
    cache: 'no-store',
    signal: AbortSignal.timeout(2800),
  })
  if (!res.ok) throw new Error(`HTTP_${res.status}`)
  const json = (await res.json()) as {
    resultCode?: string
    items?: Array<{
      storCrtraAr?: number
      unitArIntrrAmtScopeVal?: string
      intrrAmtScopeVal?: string
    }>
  }
  if (json.resultCode !== '00') {
    throw new Error(`FTC_${json.resultCode ?? 'ERR'}`)
  }
  if (!Array.isArray(json.items) || json.items.length === 0) {
    return null
  }

  const row = json.items[0]
  const unitParsed = parseThousandWonRange(row.unitArIntrrAmtScopeVal)
  const totalParsed = parseThousandWonRange(row.intrrAmtScopeVal)
  const standardAreaPyeong = Math.max(0, Math.round(Number(row.storCrtraAr ?? 0)))

  return unitParsed || totalParsed
    ? {
        standardAreaPyeong,
        unitAreaCostRangeText: unitParsed?.text ?? '미공시',
        totalCostRangeText: totalParsed?.text ?? '미공시',
        unitAreaCostAvgWon: unitParsed?.avgWon ?? 0,
        totalCostAvgWon: totalParsed?.avgWon ?? 0,
      }
    : null
}

const getCachedFtcInteriorCost = unstable_cache(
  async (brandMnno: string) => fetchFtcInteriorCostRemote(brandMnno),
  ['ftc-interior-cost-v1'],
  { revalidate: 86400 }
)

/**
 * 공정위 브랜드 가맹점 인테리어 비용정보 API(FftcBrandFrcsIntInfo2_Service)에서
 * 기준 면적(평), 3.3㎡당 인테리어 단가, 총 인테리어 비용 범위 조회
 */
export async function fetchFtcInteriorCost(brandMnno?: string): Promise<FtcInteriorCost | null> {
  if (!brandMnno) return null
  const now = Date.now()
  const cache = (globalForFtc.__ftcInteriorCache ??= new Map())
  const cached = getBoundedCache(cache, brandMnno, now)
  if (cached !== undefined) return cached.interiorCost
  if (!getEncodedServiceKey()) return null

  try {
    const interiorCost = await getCachedFtcInteriorCost(brandMnno)
    setBoundedCache(cache, brandMnno, { interiorCost, expiresAt: now + CACHE_TTL_MS })
    return interiorCost
  } catch {
    return null
  }
}

function formatSignedLargeWon(won: number): string {
  const sign = won < 0 ? '-' : ''
  const abs = Math.abs(won)
  if (abs >= 1_000_000_000_000) {
    const jo = abs / 1_000_000_000_000
    const formatted = jo >= 10 ? Math.round(jo).toLocaleString() : jo.toFixed(1).replace(/\.0$/, '')
    return `${sign}${formatted}조`
  }
  if (abs >= 100_000_000) {
    const eok = abs / 100_000_000
    const formatted = eok >= 10 ? Math.round(eok).toLocaleString() : eok.toFixed(1).replace(/\.0$/, '')
    return `${sign}${formatted}억`
  }
  const man = Math.round(abs / 10_000)
  return `${sign}${man.toLocaleString()}만`
}

function parseSignedThousandWonRange(raw?: string | number | null): {
  avgWon: number
  text: string
} | null {
  if (raw == null) return null
  const str = String(raw).trim()
  if (!str) return null
  const parts = str
    .split('~')
    .map((p) => Number(p.replace(/[^0-9.-]/g, '')))
    .filter((n) => Number.isFinite(n))
  if (parts.length === 0) return null
  const minWon = Math.round(parts[0] * 1000)
  const maxWon = Math.round((parts.length >= 2 ? parts[1] : parts[0]) * 1000)
  const avgWon = Math.round((minWon + maxWon) / 2)
  const minTxt = formatSignedLargeWon(minWon)
  const maxTxt = formatSignedLargeWon(maxWon)
  const text = minTxt === maxTxt ? `${minTxt}원` : `${minTxt}~${maxTxt}원`
  return { avgWon, text }
}

async function fetchFtcHqFinancialRemote(hqMnno: string): Promise<FtcHqFinancial | null> {
  const encodedKey = getEncodedServiceKey()
  if (!encodedKey) throw new Error('NO_FTC_KEY')

  const url = `https://apis.data.go.kr/1130000/FftcjnghdqrtrsFnnrInfo3_Service/getjnghdqrtrsFnlttinfo2?serviceKey=${encodedKey}&pageNo=1&numOfRows=5&resultType=json&jngBizCrtraYr=${FTC_TARGET_YEAR}&jnghdqrtrsMnno=${encodeURIComponent(hqMnno)}`
  const res = await fetch(url, {
    cache: 'no-store',
    signal: AbortSignal.timeout(2800),
  })
  if (!res.ok) throw new Error(`HTTP_${res.status}`)
  const json = (await res.json()) as {
    resultCode?: string
    items?: Array<{
      acntgYr?: string
      assetsAmtScopeVal?: string
      caplAmtScopeVal?: string
      debtAmtScopeVal?: string
      slsAmtScopeVal?: string
      bsnProfitAmtScopeVal?: string
      thstrmNtpfAmtScopeVal?: string
      fnlttWrtYn?: string
    }>
  }
  if (json.resultCode !== '00') {
    throw new Error(`FTC_${json.resultCode ?? 'ERR'}`)
  }
  if (!Array.isArray(json.items) || json.items.length === 0) {
    return null
  }

  const row = json.items[0]
  if (row.fnlttWrtYn === 'N') {
    return null
  }

  const assets = parseSignedThousandWonRange(row.assetsAmtScopeVal)
  const capital = parseSignedThousandWonRange(row.caplAmtScopeVal)
  const debt = parseSignedThousandWonRange(row.debtAmtScopeVal)
  const sales = parseSignedThousandWonRange(row.slsAmtScopeVal)
  const opProfit = parseSignedThousandWonRange(row.bsnProfitAmtScopeVal)
  const netInc = parseSignedThousandWonRange(row.thstrmNtpfAmtScopeVal)

  if (!assets && !sales && !capital) {
    return null
  }

  const assetsAvgWon = assets?.avgWon ?? 0
  const capitalAvgWon = capital?.avgWon ?? 0
  const debtAvgWon = debt?.avgWon ?? 0
  const salesAvgWon = sales?.avgWon ?? 0
  const operatingProfitAvgWon = opProfit?.avgWon ?? 0
  const netIncomeAvgWon = netInc?.avgWon ?? 0

  const isCapitalImpaired = capital !== null && capitalAvgWon <= 0
  const isOperatingLoss = opProfit !== null && operatingProfitAvgWon < 0
  const debtRatioPct =
    capital && capitalAvgWon > 0 && debt
      ? Math.round((debtAvgWon / capitalAvgWon) * 100)
      : null
  const operatingMarginPct =
    sales && salesAvgWon > 0 && opProfit
      ? Math.round((operatingProfitAvgWon / salesAvgWon) * 1000) / 10
      : null

  let healthGrade: 'healthy' | 'caution' | 'danger' = 'healthy'
  let healthLabel = '재무 안정'

  if (isCapitalImpaired) {
    healthGrade = 'danger'
    healthLabel = '자본잠식 위험'
  } else if (
    (isOperatingLoss && netIncomeAvgWon < 0) ||
    (debtRatioPct !== null && debtRatioPct >= 300)
  ) {
    healthGrade = 'danger'
    healthLabel = isOperatingLoss ? '적자·재무 위험' : `고부채 위험 (${debtRatioPct}%)`
  } else if (isOperatingLoss || (debtRatioPct !== null && debtRatioPct >= 200)) {
    healthGrade = 'caution'
    healthLabel = isOperatingLoss ? '영업손실 주의' : `부채비율 주의 (${debtRatioPct}%)`
  }

  return {
    accountingYear: String(row.acntgYr ?? '2024'),
    assetsText: assets?.text ?? '미공시',
    capitalText: capital?.text ?? '미공시',
    debtText: debt?.text ?? '미공시',
    salesText: sales?.text ?? '미공시',
    operatingProfitText: opProfit?.text ?? '미공시',
    netIncomeText: netInc?.text ?? '미공시',
    assetsAvgWon,
    capitalAvgWon,
    debtAvgWon,
    salesAvgWon,
    operatingProfitAvgWon,
    netIncomeAvgWon,
    debtRatioPct,
    operatingMarginPct,
    isCapitalImpaired,
    isOperatingLoss,
    healthGrade,
    healthLabel,
  }
}

const getCachedFtcHqFinancial = unstable_cache(
  async (hqMnno: string) => fetchFtcHqFinancialRemote(hqMnno),
  ['ftc-hq-financial-v1'],
  { revalidate: 86400 }
)

/**
 * 공정위 가맹본부 재무정보 API(FftcjnghdqrtrsFnnrInfo3_Service/getjnghdqrtrsFnlttinfo2)에서
 * 본사 자산·자본·부채·매출·영업이익·당기순이익 및 부채비율·자본잠식·영업손실 건전성 조회
 */
export async function fetchFtcHqFinancial(hqMnno?: string): Promise<FtcHqFinancial | null> {
  if (!hqMnno) return null
  const now = Date.now()
  const cache = (globalForFtc.__ftcHqFinancialCache ??= new Map())
  const cached = getBoundedCache(cache, hqMnno, now)
  if (cached !== undefined) return cached.hqFinancial
  if (!getEncodedServiceKey()) return null

  try {
    const hqFinancial = await getCachedFtcHqFinancial(hqMnno)
    setBoundedCache(cache, hqMnno, { hqFinancial, expiresAt: now + CACHE_TTL_MS })
    return hqFinancial
  } catch {
    return null
  }
}

async function fetchFtcLawViolationRemote(hqMnno: string): Promise<FtcLawViolation | null> {
  const encodedKey = getEncodedServiceKey()
  if (!encodedKey) throw new Error('NO_FTC_KEY')

  const url = `https://apis.data.go.kr/1130000/FftcJnghdqrtrsExctvVioltInfo2_Service/getjnghdqrtrsLawVioltinfo?serviceKey=${encodedKey}&pageNo=1&numOfRows=5&resultType=json&jngBizCrtraYr=${FTC_TARGET_YEAR}&jnghdqrtrsMnno=${encodeURIComponent(hqMnno)}`
  const res = await fetch(url, {
    cache: 'no-store',
    signal: AbortSignal.timeout(2800),
  })
  if (!res.ok) throw new Error(`HTTP_${res.status}`)
  const json = (await res.json()) as {
    resultCode?: string
    items?: Array<{
      jngBizCrtraYr?: string
      ftcCorecActnCnt?: number
      cvlstFailrCnt?: number
      petyAdjuCnt?: number
    }>
  }
  if (json.resultCode !== '00') {
    throw new Error(`FTC_${json.resultCode ?? 'ERR'}`)
  }
  if (!Array.isArray(json.items) || json.items.length === 0) {
    return null
  }

  const row = json.items[0]
  const ftcCorrectionCount = Math.max(0, Number(row?.ftcCorecActnCnt ?? 0))
  const civilLossCount = Math.max(0, Number(row?.cvlstFailrCnt ?? 0))
  const criminalPenaltyCount = Math.max(0, Number(row?.petyAdjuCnt ?? 0))
  const totalCount = ftcCorrectionCount + civilLossCount + criminalPenaltyCount

  return {
    year: String(row?.jngBizCrtraYr ?? FTC_TARGET_YEAR),
    ftcCorrectionCount,
    civilLossCount,
    criminalPenaltyCount,
    totalCount,
    hasViolation: totalCount > 0,
  }
}

const getCachedFtcLawViolation = unstable_cache(
  async (hqMnno: string) => fetchFtcLawViolationRemote(hqMnno),
  ['ftc-law-violation-v1'],
  { revalidate: 86400 }
)

/**
 * 공정위 가맹본부 법 위반정보 API(FftcJnghdqrtrsExctvVioltInfo2_Service/getjnghdqrtrsLawVioltinfo)에서
 * 공정위 시정조치 수(ftcCorecActnCnt), 민사소송 패소 수(cvlstFailrCnt), 형벌 선고 수(petyAdjuCnt) 조회
 */
export async function fetchFtcLawViolation(hqMnno?: string): Promise<FtcLawViolation | null> {
  if (!hqMnno) return null
  const now = Date.now()
  const cache = (globalForFtc.__ftcLawViolationCache ??= new Map())
  const cached = getBoundedCache(cache, hqMnno, now)
  if (cached !== undefined) return cached.lawViolation
  if (!getEncodedServiceKey()) return null

  try {
    const lawViolation = await getCachedFtcLawViolation(hqMnno)
    setBoundedCache(cache, hqMnno, { lawViolation, expiresAt: now + CACHE_TTL_MS })
    return lawViolation
  } catch {
    return null
  }
}

export async function findFtcBrandRecord(
  brandName: string,
  hqName?: string | null
): Promise<FtcBrandSummary | null> {
  const targetBrand = normalizeText(brandName)
  const targetCore = normalizeText(stripParentheses(brandName))
  const targetHq = hqName ? normalizeText(hqName) : ''
  if (!targetBrand) return null

  const {
    bundle: { benchmarks },
    indexed,
  } = await getFtcBundleWithIndex()
  if (indexed.length === 0) return null

  let matched: FtcBrandSummary | null = null

  if (targetHq) {
    const exactBoth = indexed.find(
      ({ normBrand, normCore, normHq }) =>
        (normBrand === targetBrand || normCore === targetCore) &&
        (normHq === targetHq || normHq.includes(targetHq) || targetHq.includes(normHq))
    )
    if (exactBoth) matched = attachBenchmark(exactBoth.item, benchmarks)
  }

  if (!matched) {
    const exactMatches = indexed
      .filter(({ normBrand, normCore, item }) => {
        const canonical = normalizeText(getBrandCanonicalSlug(item.brandName))
        return (
          normBrand === targetBrand ||
          normCore === targetCore ||
          canonical === targetBrand ||
          canonical === targetCore
        )
      })
      .sort((a, b) => b.item.storeCount - a.item.storeCount)
    if (exactMatches[0]) matched = attachBenchmark(exactMatches[0].item, benchmarks)
  }

  if (!matched) {
    const fuzzy = await searchFtcBrands(brandName, 1)
    matched = fuzzy[0] ?? null
  }

  if (!matched) return null

  const [{ directStoreCount, regionalStores }, interiorCost, hqFinancial, lawViolation] =
    await Promise.all([
      fetchFtcRegionalStores(matched.brandMnno),
      fetchFtcInteriorCost(matched.brandMnno),
      fetchFtcHqFinancial(matched.hqMnno),
      fetchFtcLawViolation(matched.hqMnno),
    ])
  return {
    ...matched,
    directStoreCount,
    regionalStores,
    interiorCost,
    hqFinancial,
    lawViolation,
  }
}

/**
 * 최대 4개 브랜드를 병렬 조회·비교하며, 단일 브랜드만 전달된 경우(autoFillPeers=true)
 * 동일 중분류(또는 대분류) 내 대표 경쟁 브랜드 2개를 자동으로 함께 채워 반환
 */
export async function compareFtcBrands(
  brandQueries: string[],
  autoFillPeers = false
): Promise<FtcBrandSummary[]> {
  const uniqueQueries = Array.from(
    new Set(brandQueries.map((q) => q.trim()).filter((q) => q.length > 0))
  ).slice(0, 4)

  if (uniqueQueries.length === 0) return []

  const initialMatches = await Promise.all(
    uniqueQueries.map((q) => findFtcBrandRecord(q).catch(() => null))
  )

  const seenKeys = new Set<string>()
  const resolved: FtcBrandSummary[] = []
  for (const item of initialMatches) {
    if (!item) continue
    const dedupKey = `${normalizeText(item.brandName)}::${normalizeText(item.hqName)}`
    if (seenKeys.has(dedupKey)) continue
    seenKeys.add(dedupKey)
    resolved.push(item)
  }

  if (autoFillPeers && resolved.length === 1) {
    const base = resolved[0]
    const {
      bundle: { records, benchmarks },
    } = await getFtcBundleWithIndex()
    const targetCat = base.categoryMedium || base.categoryLarge

    if (targetCat && records.length > 0) {
      const peerCandidates = records
        .filter((r) => {
          const rCat = r.categoryMedium || r.categoryLarge
          if (rCat !== targetCat) return false
          const key = `${normalizeText(r.brandName)}::${normalizeText(r.hqName)}`
          return !seenKeys.has(key) && r.storeCount >= 10
        })
        // 기준 브랜드와 체급(매장 수)이 너무 동떨어지지 않으면서 공시 매출이 있는 대표 경쟁사 우선
        .sort((a, b) => {
          const aHasSales = a.monthlyAvgSalesWon > 0 ? 1 : 0
          const bHasSales = b.monthlyAvgSalesWon > 0 ? 1 : 0
          if (aHasSales !== bHasSales) return bHasSales - aHasSales
          return b.storeCount - a.storeCount
        })
        .slice(0, 2)

      const enrichedPeers = await Promise.all(
        peerCandidates.map(async (peer) => {
          const withBench = attachBenchmark(peer, benchmarks)
          const [{ directStoreCount, regionalStores }, interiorCost, hqFinancial, lawViolation] =
            await Promise.all([
              fetchFtcRegionalStores(peer.brandMnno),
              fetchFtcInteriorCost(peer.brandMnno),
              fetchFtcHqFinancial(peer.hqMnno),
              fetchFtcLawViolation(peer.hqMnno),
            ])
          return {
            ...withBench,
            directStoreCount,
            regionalStores,
            interiorCost,
            hqFinancial,
            lawViolation,
          }
        })
      )

      for (const p of enrichedPeers) {
        const key = `${normalizeText(p.brandName)}::${normalizeText(p.hqName)}`
        if (!seenKeys.has(key)) {
          seenKeys.add(key)
          resolved.push(p)
        }
      }
    }
  }

  return resolved.slice(0, 4)
}

/**
 * SEO 사이트맵 및 인기 브랜드 내부 링크용 상위 프랜차이즈 목록 반환
 */
export async function getTopFtcBrandsForSeo(limit = 1000): Promise<FtcBrandSummary[]> {
  const {
    bundle: { records, benchmarks },
  } = await getFtcBundleWithIndex()
  if (records.length === 0) return []

  const sorted = [...records]
    .filter((r) => r.brandName && r.storeCount > 0)
    .sort((a, b) => b.storeCount - a.storeCount)

  const seen = new Set<string>()
  const picked: FtcBrandSummary[] = []
  for (const r of sorted) {
    const key = normalizeText(r.brandName)
    if (!key || seen.has(key)) continue
    seen.add(key)
    picked.push(attachBenchmark(r, benchmarks))
    if (picked.length >= limit) break
  }
  return picked
}

/**
 * 동일 업종(중/대분류) 내 대표 경쟁 브랜드 목록 반환 (내부 링크용)
 */
export async function getFtcPeerBrands(
  brand: FtcBrandSummary,
  limit = 6
): Promise<FtcBrandSummary[]> {
  const {
    bundle: { records, benchmarks },
  } = await getFtcBundleWithIndex()
  const targetCat = brand.categoryMedium || brand.categoryLarge
  if (!targetCat || records.length === 0) return []

  const selfKey = normalizeText(brand.brandName)
  return records
    .filter((r) => {
      const cat = r.categoryMedium || r.categoryLarge
      return cat === targetCat && normalizeText(r.brandName) !== selfKey && r.storeCount >= 5
    })
    .sort((a, b) => b.storeCount - a.storeCount)
    .slice(0, limit)
    .map((r) => attachBenchmark(r, benchmarks))
}
