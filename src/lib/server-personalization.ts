import { cookies } from 'next/headers'
import { createSupabaseServerClient } from '@/lib/supabase/server'
import {
  buildPersonalizedMatchContext,
  type PersonalizedMatchContext,
  type UserPreferencesShape,
} from '@/lib/user-matching'

export interface ServerPersonalizationResult {
  isLoggedIn: boolean
  hasCustomProfileOrSession: boolean
  matchContext: PersonalizedMatchContext | null
}

/**
 * 비로그인 방문자는 sb- 인증 쿠키 확인만으로 DB 호출을 0회로 건너뛰고,
 * 로그인 사용자에게만 저장된 희망 지역·업종·대출 조건 + 검토 브랜드 정보를 반환합니다.
 */
export async function getServerPersonalization(): Promise<ServerPersonalizationResult> {
  const cookieStore = await cookies()
  const hasAuthCookie = cookieStore.getAll().some((c) => c.name.startsWith('sb-'))
  if (!hasAuthCookie) {
    return {
      isLoggedIn: false,
      hasCustomProfileOrSession: false,
      matchContext: null,
    }
  }

  try {
    const supabase = await createSupabaseServerClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return {
        isLoggedIn: false,
        hasCustomProfileOrSession: false,
        matchContext: null,
      }
    }

    const [{ data: profile }, { data: sessions }] = await Promise.all([
      supabase
        .from('user_profiles')
        .select('preferences')
        .eq('user_id', user.id)
        .maybeSingle(),
      supabase
        .from('brand_sessions')
        .select('brand:brands(brand_name, expected_location), reports(report_data)')
        .eq('user_id', user.id)
        .order('updated_at', { ascending: false })
        .limit(5),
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

    const matchContext = buildPersonalizedMatchContext(mergedPrefs, brandIndustryHints)
    const hasCustomProfileOrSession =
      matchContext.hasRegionPreference ||
      matchContext.hasLoanPreference ||
      Boolean(String(rawPrefs.target_industry ?? '').trim()) ||
      Boolean(String(rawPrefs.open_timeline ?? '').trim()) ||
      brandIndustryHints.length > 0

    return {
      isLoggedIn: true,
      hasCustomProfileOrSession,
      matchContext,
    }
  } catch {
    return {
      isLoggedIn: false,
      hasCustomProfileOrSession: false,
      matchContext: null,
    }
  }
}
