'use client'

import { useEffect, useRef, useState } from 'react'
import type { ServerPersonalizationResult } from '@/lib/server-personalization'

/**
 * 정적/ISR 공개 페이지에서 비로그인 방문자 및 검색엔진 크롤러에게는 네트워크 요청 0회를 유지하고,
 * Supabase 인증 쿠키(sb-)가 존재하는 로그인 사용자에게만 개인화 프로필/비교 기록을 비동기 로드합니다.
 */
export function useClientPersonalizationState(
  alreadyHydrated = false,
  onHydrate?: (data: ServerPersonalizationResult) => void
): { data: ServerPersonalizationResult | null; isAuthChecking: boolean } {
  const [data, setData] = useState<ServerPersonalizationResult | null>(null)
  const [isAuthChecking, setIsAuthChecking] = useState(!alreadyHydrated)
  const onHydrateRef = useRef(onHydrate)

  useEffect(() => {
    onHydrateRef.current = onHydrate
  })

  useEffect(() => {
    if (alreadyHydrated) {
      Promise.resolve().then(() => setIsAuthChecking(false))
      return
    }
    if (typeof document === 'undefined') return
    const hasAuthCookie = document.cookie
      .split(';')
      .some((part) => part.trim().startsWith('sb-'))
    if (!hasAuthCookie) {
      Promise.resolve().then(() => setIsAuthChecking(false))
      return
    }

    let cancelled = false
    fetch('/api/profile?full=1', { credentials: 'same-origin' })
      .then((res) => (res.ok ? (res.json() as Promise<ServerPersonalizationResult>) : null))
      .then((json) => {
        if (!cancelled && json?.isLoggedIn) {
          setData(json)
          onHydrateRef.current?.(json)
        }
      })
      .catch(() => null)
      .finally(() => {
        if (!cancelled) setIsAuthChecking(false)
      })

    return () => {
      cancelled = true
    }
  }, [alreadyHydrated])

  return { data, isAuthChecking }
}

export function useClientPersonalization(
  alreadyHydrated = false,
  onHydrate?: (data: ServerPersonalizationResult) => void
): ServerPersonalizationResult | null {
  return useClientPersonalizationState(alreadyHydrated, onHydrate).data
}
