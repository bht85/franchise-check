import { cookies } from 'next/headers'
import { createSupabaseAdminClient, createSupabaseServerClient } from '@/lib/supabase/server'
import {
  buildPersonalizedMatchContext,
  type PersonalizedMatchContext,
  type SavedCompareEntry,
  type ToolCalculatorPrefs,
  type UserPreferencesShape,
} from '@/lib/user-matching'

export interface ServerPersonalizationResult {
  isLoggedIn: boolean
  avatarUrl: string | null
  displayName: string | null
  hasCustomProfileOrSession: boolean
  matchContext: PersonalizedMatchContext | null
  savedCalculator: ToolCalculatorPrefs | null
  savedCompares: SavedCompareEntry[]
  sessionBrands: string[]
  ownCapitalMan: number | null
}

const EMPTY_PERSONALIZATION: ServerPersonalizationResult = {
  isLoggedIn: false,
  avatarUrl: null,
  displayName: null,
  hasCustomProfileOrSession: false,
  matchContext: null,
  savedCalculator: null,
  savedCompares: [],
  sessionBrands: [],
  ownCapitalMan: null,
}

export function extractAccountDisplayName(user: {
  email?: string | null
  user_metadata?: Record<string, unknown> | null
}): string | null {
  const metaName =
    (typeof user.user_metadata?.name === 'string' && user.user_metadata.name.trim()) ||
    (typeof user.user_metadata?.full_name === 'string' && user.user_metadata.full_name.trim()) ||
    ''
  if (metaName) return metaName
  const emailPrefix = user.email?.split('@')[0]?.trim()
  return emailPrefix || null
}

/**
 * user.id 기반 개인화 컨텍스트 조회 (SSR 및 /api/profile?full=1 공용 헬퍼)
 */
export async function fetchUserPersonalizationByUserId(
  userId: string,
  avatarUrl: string | null = null,
  displayName: string | null = null
): Promise<ServerPersonalizationResult> {
  try {
    const admin = createSupabaseAdminClient()
    const [{ data: profile }, { data: sessions }] = await Promise.all([
      admin
        .from('user_profiles')
        .select('preferences')
        .eq('user_id', userId)
        .maybeSingle(),
      admin
        .from('brand_sessions')
        .select('brand:brands(brand_name, expected_location), reports(report_data)')
        .eq('user_id', userId)
        .order('updated_at', { ascending: false })
        .limit(8),
    ])

    const rawPrefs = (profile?.preferences as UserPreferencesShape | null) ?? {}
    type SessionRow = {
      brand: { brand_name?: string | null; expected_location?: string | null } | null
      reports:
        | { report_data?: { ftc_summary?: { categoryMedium?: string; categoryLarge?: string } } }[]
        | { report_data?: { ftc_summary?: { categoryMedium?: string; categoryLarge?: string } } }
        | null
    }
    const typedSessions = (sessions ?? []) as SessionRow[]

    const sessionLocationFallback =
      typedSessions
        .map((s) => s.brand?.expected_location)
        .find((loc) => Boolean(loc?.trim())) ?? ''

    const mergedPrefs: UserPreferencesShape = {
      ...rawPrefs,
      target_region: rawPrefs.target_region || sessionLocationFallback,
    }

    const brandIndustryHints = typedSessions
      .flatMap((s) => {
        const rd = Array.isArray(s.reports) ? s.reports[0]?.report_data : s.reports?.report_data
        return [
          rd?.ftc_summary?.categoryMedium,
          rd?.ftc_summary?.categoryLarge,
          s.brand?.brand_name,
        ]
      })
      .filter((c): c is string => Boolean(c))

    const sessionBrands = Array.from(
      new Set(
        typedSessions
          .map((s) => s.brand?.brand_name?.trim())
          .filter((n): n is string => Boolean(n))
      )
    ).slice(0, 4)

    const savedCalculator =
      rawPrefs.tool_calculator &&
      typeof rawPrefs.tool_calculator === 'object' &&
      !Array.isArray(rawPrefs.tool_calculator)
        ? (rawPrefs.tool_calculator as ToolCalculatorPrefs)
        : null

    const savedCompares = Array.isArray(rawPrefs.saved_compares)
      ? (rawPrefs.saved_compares as SavedCompareEntry[]).filter(
          (c) => c && Array.isArray(c.brands) && c.brands.length > 0
        )
      : []

    const rawOwnCap = Number(rawPrefs.own_capital ?? 0)
    const ownCapitalMan =
      Number.isFinite(rawOwnCap) && rawOwnCap > 0 ? Math.round(rawOwnCap / 10000) : null

    const matchContext = buildPersonalizedMatchContext(mergedPrefs, brandIndustryHints)
    const hasCustomProfileOrSession =
      matchContext.hasRegionPreference ||
      matchContext.hasLoanPreference ||
      Boolean(String(rawPrefs.target_industry ?? '').trim()) ||
      Boolean(String(rawPrefs.open_timeline ?? '').trim()) ||
      brandIndustryHints.length > 0

    return {
      isLoggedIn: true,
      avatarUrl,
      displayName,
      hasCustomProfileOrSession,
      matchContext,
      savedCalculator,
      savedCompares,
      sessionBrands,
      ownCapitalMan,
    }
  } catch {
    return { ...EMPTY_PERSONALIZATION }
  }
}

/**
 * 비로그인 방문자는 sb- 인증 쿠키 확인만으로 DB 호출을 0회로 건너뛰고,
 * 로그인 사용자에게만 저장된 희망 지역·업종·대출 조건 + 계산기/비교함 기록을 반환합니다.
 */
export async function getServerPersonalization(): Promise<ServerPersonalizationResult> {
  const cookieStore = await cookies()
  const hasAuthCookie = cookieStore.getAll().some((c) => c.name.startsWith('sb-'))
  if (!hasAuthCookie) {
    return { ...EMPTY_PERSONALIZATION }
  }

  try {
    const supabase = await createSupabaseServerClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return { ...EMPTY_PERSONALIZATION }
    }

    const avatarUrl =
      (user.user_metadata?.avatar_url as string | undefined) ||
      (user.user_metadata?.picture as string | undefined) ||
      null
    const displayName = extractAccountDisplayName(user)
    return await fetchUserPersonalizationByUserId(user.id, avatarUrl, displayName)
  } catch {
    return { ...EMPTY_PERSONALIZATION }
  }
}

export async function getServerHeaderAuth(): Promise<{
  isLoggedIn: boolean
  avatarUrl: string | null
  displayName: string | null
}> {
  const cookieStore = await cookies()
  const hasAuthCookie = cookieStore.getAll().some((c) => c.name.startsWith('sb-'))
  if (!hasAuthCookie) {
    return { isLoggedIn: false, avatarUrl: null, displayName: null }
  }

  try {
    const supabase = await createSupabaseServerClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) return { isLoggedIn: false, avatarUrl: null, displayName: null }
    const avatarUrl =
      (user.user_metadata?.avatar_url as string | undefined) ||
      (user.user_metadata?.picture as string | undefined) ||
      null
    const displayName = extractAccountDisplayName(user)
    return { isLoggedIn: true, avatarUrl, displayName }
  } catch {
    return { isLoggedIn: false, avatarUrl: null, displayName: null }
  }
}
