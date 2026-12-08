'use client'

import { useSyncExternalStore } from 'react'

const emptySubscribe = () => () => {}

/**
 * 현재 URL(경로 + 쿼리 파라미터)을 보존한 /login?redirect_to=... 링크를 반환합니다.
 * SSR/하이드레이션 불일치 없이 클라이언트 현재 경로·쿼리를 그대로 유지합니다.
 */
export function useLoginHref(fallbackPath = '/dashboard'): string {
  const initial =
    fallbackPath && fallbackPath !== '/' && fallbackPath !== '/login'
      ? `/login?redirect_to=${encodeURIComponent(fallbackPath)}`
      : '/login'

  const clientHref = useSyncExternalStore(
    emptySubscribe,
    () => {
      const full = `${window.location.pathname}${window.location.search}`
      if (
        full &&
        full !== '/' &&
        !full.startsWith('/login') &&
        !full.startsWith('/signup')
      ) {
        return `/login?redirect_to=${encodeURIComponent(full)}`
      }
      return initial
    },
    () => initial
  )

  return clientHref
}
