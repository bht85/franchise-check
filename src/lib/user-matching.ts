import type { GrantCategoryFilter } from '@/lib/bizinfo-api'

export interface ToolCalculatorPrefs {
  monthlySales: number
  cogsPct: number
  rent: number
  labor: number
  etcPct: number
  deliverySharePct: number
  initialInvest: number
  storePyeong: number
  interiorPerPyeong: number
  hqBaseFees: number
  equipmentCost: number
  propertyCost: number
  selectedExtras: string[]
  menuPrice: number
  foodAndPackCost: number
  platformFeePct: number
  ownerDeliveryFee: number
  couponAdCost: number
  monthlyFixedForDelivery: number
  lastBrandName?: string
  updatedAt?: string
}

export interface SavedCompareEntry {
  id: string
  name: string
  brands: string[]
  savedAt: string
}

export const STORE_PYEONG_OPTIONS = [
  { value: 'under_10', label: '10평 미만 (테이크아웃·소형)' },
  { value: '10_to_20', label: '10~20평 (일반 매장)' },
  { value: '20_to_30', label: '20~30평 (중형 홀)' },
  { value: 'over_30', label: '30평 이상 (대형 매장)' },
] as const

export const STORE_STATUS_OPTIONS = [
  { value: 'brand_only', label: '브랜드 탐색 중' },
  { value: 'searching_spot', label: '점포·자리 찾는 중' },
  { value: 'spot_secured', label: '점포 가계약·임대 완료' },
  { value: 'operating', label: '기존 매장 운영·전환' },
] as const

export const STORE_PYEONG_LABELS: Record<string, string> = Object.fromEntries(
  STORE_PYEONG_OPTIONS.map((o) => [o.value, o.label])
)

export const STORE_STATUS_LABELS: Record<string, string> = Object.fromEntries(
  STORE_STATUS_OPTIONS.map((o) => [o.value, o.label])
)

export interface UserPreferencesShape {
  target_region?: unknown
  target_regions?: unknown
  target_industry?: unknown
  target_industries?: unknown
  open_timeline?: unknown
  use_loan?: unknown
  own_capital?: unknown
  store_pyeong_band?: unknown
  store_status?: unknown
  tool_calculator?: unknown
  saved_compares?: unknown
}

export interface PersonalizedMatchContext {
  grantRegion: string
  grantRegions: string[]
  sigunguHint: string
  grantCategory: GrantCategoryFilter
  industryKeywords: string[]
  industryLabel: string
  areaSidoCode: string
  areaCategoryId: string
  hasRegionPreference: boolean
  hasLoanPreference: boolean
}

const REGION_MATCHERS: Array<{ grantRegion: string; sidoCode: string; patterns: string[] }> = [
  { grantRegion: '서울', sidoCode: '11', patterns: ['서울특별시', '서울시', '서울'] },
  { grantRegion: '경기', sidoCode: '41', patterns: ['경기도', '경기'] },
  { grantRegion: '인천', sidoCode: '28', patterns: ['인천광역시', '인천시', '인천'] },
  { grantRegion: '부산', sidoCode: '26', patterns: ['부산광역시', '부산시', '부산'] },
  { grantRegion: '대구', sidoCode: '27', patterns: ['대구광역시', '대구시', '대구'] },
  { grantRegion: '대전', sidoCode: '30', patterns: ['대전광역시', '대전시', '대전'] },
  { grantRegion: '광주', sidoCode: '12', patterns: ['광주광역시', '광주시', '광주'] },
  { grantRegion: '울산', sidoCode: '31', patterns: ['울산광역시', '울산시', '울산'] },
  { grantRegion: '세종', sidoCode: '36', patterns: ['세종특별자치시', '세종시', '세종'] },
  { grantRegion: '강원', sidoCode: '51', patterns: ['강원특별자치도', '강원도', '강원'] },
  { grantRegion: '충북', sidoCode: '43', patterns: ['충청북도', '충북'] },
  { grantRegion: '충남', sidoCode: '44', patterns: ['충청남도', '충남'] },
  { grantRegion: '전북', sidoCode: '52', patterns: ['전북특별자치도', '전라북도', '전북'] },
  { grantRegion: '전남', sidoCode: '12', patterns: ['전라남도', '전남'] },
  { grantRegion: '경북', sidoCode: '47', patterns: ['경상북도', '경북'] },
  { grantRegion: '경남', sidoCode: '48', patterns: ['경상남도', '경남'] },
  { grantRegion: '제주', sidoCode: '50', patterns: ['제주특별자치도', '제주도', '제주'] },
]

// 경기 광주시와 광주광역시 구분을 위한 시·군·구 추출 보조
const GYEONGGI_CITIES = ['수원', '성남', '용인', '고양', '부천', '안산', '안양', '남양주', '화성', '평택', '의정부', '시흥', '파주', '김포', '광명', '군포', '하남', '오산', '이천', '안성', '의왕', '양주', '구리', '포천', '동두천', '과천', '여주']

function extractSigunguToken(rawRegion: string): string {
  const guMatch = rawRegion.match(/([가-힣]{1,6}(?:시|군|구))/g)
  if (!guMatch) return ''
  // 시·도명 자체("서울시", "경기도", "부산광역시") 제외하고 가장 구체적인 시/군/구 선택
  const filtered = guMatch.filter(
    (tok) =>
      !/(특별시|광역시|특별자치시|특별자치도|도)$/.test(tok) &&
      !['서울시', '부산시', '대구시', '인천시', '광주시', '대전시', '울산시', '세종시'].includes(tok)
  )
  return filtered[filtered.length - 1] ?? ''
}

export function mapIndustryToSdscCategory(
  targetIndustry?: string | null,
  brandCategories?: string[]
): { categoryId: string; label: string; keywords: string[] } {
  const combined = `${targetIndustry ?? ''} ${(brandCategories ?? []).join(' ')}`.trim()

  if (/커피|카페|에스프레소|음료|티/i.test(combined)) {
    return { categoryId: 'cafe', label: '카페 · 커피', keywords: ['외식', '음식점', '카페', '소상공인'] }
  }
  if (/디저트|아이스크림|빙수|요거트/i.test(combined)) {
    return { categoryId: 'dessert', label: '아이스크림 · 디저트', keywords: ['외식', '음식점', '소상공인'] }
  }
  if (/베이커리|제과|제빵|도넛|빵/i.test(combined)) {
    return { categoryId: 'bakery', label: '빵 · 디저트', keywords: ['외식', '음식점', '소상공인'] }
  }
  if (/치킨|닭/i.test(combined)) {
    return { categoryId: 'chicken', label: '치킨', keywords: ['외식', '음식점', '소상공인'] }
  }
  if (/주점|호프|맥주|술/i.test(combined)) {
    return { categoryId: 'beer', label: '생맥주 · 호프', keywords: ['외식', '음식점', '소상공인'] }
  }
  if (/떡볶이|분식|김밥/i.test(combined)) {
    return { categoryId: 'bunsik', label: '김밥 · 분식', keywords: ['외식', '음식점', '소상공인'] }
  }
  if (/버거|패스트푸드/i.test(combined)) {
    return { categoryId: 'burger', label: '버거', keywords: ['외식', '음식점', '소상공인'] }
  }
  if (/피자/i.test(combined)) {
    return { categoryId: 'pizza', label: '피자', keywords: ['외식', '음식점', '소상공인'] }
  }
  if (/편의점|소매|마트/i.test(combined)) {
    return { categoryId: 'cvs', label: '편의점', keywords: ['소매', '골목', '점포', '소상공인'] }
  }
  if (/한식|돈까스|돈가스|국밥|고기|갈비|족발|보쌈|외식|식당/i.test(combined)) {
    return { categoryId: 'korean', label: '한식', keywords: ['외식', '음식점', '소상공인'] }
  }

  return { categoryId: 'cafe', label: '카페 · 커피', keywords: ['소상공인', '창업', '점포'] }
}

export function buildPersonalizedMatchContext(
  preferences: UserPreferencesShape | null | undefined,
  brandCategories: string[] = []
): PersonalizedMatchContext {
  const rawRegion = String(preferences?.target_region ?? '').trim()
  const rawRegionsArr = Array.isArray(preferences?.target_regions)
    ? preferences.target_regions.map((r) => String(r ?? '').trim()).filter(Boolean)
    : []
  const rawIndustriesArr = Array.isArray(preferences?.target_industries)
    ? preferences.target_industries.map((i) => String(i ?? '').trim()).filter(Boolean)
    : []
  const targetIndustry = String(
    preferences?.target_industry ?? rawIndustriesArr.join(', ')
  ).trim()
  const openTimeline = String(preferences?.open_timeline ?? '').trim()
  const useLoan = String(preferences?.use_loan ?? '').trim()

  const grantRegions: string[] = []
  let areaSidoCode = '11'
  const addRegionMatch = (grantReg: string, sidoCd: string) => {
    if (!grantRegions.includes(grantReg)) {
      if (grantRegions.length === 0) areaSidoCode = sidoCd
      grantRegions.push(grantReg)
    }
  }

  const combinedRegionInput = [rawRegion, ...rawRegionsArr].filter(Boolean).join(' ')
  if (combinedRegionInput) {
    if (GYEONGGI_CITIES.some((c) => combinedRegionInput.includes(c))) {
      addRegionMatch('경기', '41')
    }
    for (const m of REGION_MATCHERS) {
      if (m.patterns.some((p) => combinedRegionInput.includes(p))) {
        addRegionMatch(m.grantRegion, m.sidoCode)
      }
    }
  }

  const grantRegion = grantRegions[0] ?? '전체'
  const sigunguHint = rawRegion ? extractSigunguToken(rawRegion) : ''
  const hasLoanPreference = useLoan === 'partial' || useLoan === 'major' || useLoan === 'true'

  let grantCategory: GrantCategoryFilter = 'founder'
  if (hasLoanPreference) {
    grantCategory = 'finance'
  } else if (openTimeline === 'transfer') {
    grantCategory = 'management'
  }

  const mappedIndustry = mapIndustryToSdscCategory(targetIndustry, brandCategories)
  const extraKeywords = [...mappedIndustry.keywords]
  if (openTimeline === 'transfer') {
    extraKeywords.push('업종전환', '재창업', '폐업', '경영')
  } else if (openTimeline === 'within_2m' || openTimeline === 'within_6m') {
    extraKeywords.push('창업', '임대료', '인테리어')
  }

  return {
    grantRegion,
    grantRegions,
    sigunguHint,
    grantCategory,
    industryKeywords: Array.from(new Set(extraKeywords)),
    industryLabel: mappedIndustry.label,
    areaSidoCode,
    areaCategoryId: mappedIndustry.categoryId,
    hasRegionPreference: grantRegions.length > 0,
    hasLoanPreference,
  }
}

export function isFounderProfileComplete(
  prefs?: UserPreferencesShape | Record<string, unknown> | null
): boolean {
  if (!prefs || typeof prefs !== 'object') return false
  const hasRegion = Boolean(String(prefs.target_region ?? '').trim())
  const hasIndustry = Boolean(String(prefs.target_industry ?? '').trim())
  const hasCapital = Number(prefs.own_capital ?? 0) > 0
  const hasTimeline = Boolean(String(prefs.open_timeline ?? '').trim())
  return hasRegion && hasIndustry && hasCapital && hasTimeline
}
