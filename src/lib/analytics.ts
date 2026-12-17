'use client'

export type FunnelEventName =
  | 'brand_search'
  | 'brand_view'
  | 'compare_add'
  | 'calculator_complete'
  | 'login_click'
  | 'login_complete'
  | 'condition_complete'
  | 'verification_start'
  | 'verification_complete'
  | 'report_generated'
  | 'lead_apply'

export interface FunnelEventParams {
  brand_name?: string
  channel?: string
  lead_type?: string
  query?: string
  category?: string
  tool_tab?: string
  session_id?: string
  count?: number
  score?: number
  verdict?: string
}

const UTM_STORAGE_KEY = 'fc_utm_params_v1'

interface UtmContext {
  utm_source?: string
  utm_medium?: string
  utm_campaign?: string
  utm_content?: string
  utm_term?: string
}

function getUtmContext(): UtmContext {
  if (typeof window === 'undefined') return {}
  try {
    const sp = new URLSearchParams(window.location.search)
    const keys: Array<keyof UtmContext> = [
      'utm_source',
      'utm_medium',
      'utm_campaign',
      'utm_content',
      'utm_term',
    ]
    const fromUrl: UtmContext = {}
    let hasUrlUtm = false
    for (const k of keys) {
      const val = sp.get(k)?.trim()
      if (val) {
        fromUrl[k] = val.slice(0, 100)
        hasUrlUtm = true
      }
    }
    if (hasUrlUtm) {
      window.sessionStorage.setItem(UTM_STORAGE_KEY, JSON.stringify(fromUrl))
      return fromUrl
    }
    const cached = window.sessionStorage.getItem(UTM_STORAGE_KEY)
    if (cached) {
      return JSON.parse(cached) as UtmContext
    }
  } catch {
    // ignore storage errors
  }
  return {}
}

/**
 * 퍼널 전환 측정 이벤트 전송
 * - Google Analytics (gtag / dataLayer)가 연결된 경우 즉시 전달
 * - /api/events 엔드포인트로 비동기 전송 (keepalive)하여 UTM·전환 퍼널 집계
 */
export function trackFunnelEvent(eventName: FunnelEventName, params: FunnelEventParams = {}) {
  if (typeof window === 'undefined') return

  const utm = getUtmContext()
  const path = window.location.pathname
  const payload = {
    event: eventName,
    path,
    ...params,
    ...utm,
  }

  try {
    const win = window as Window & {
      gtag?: (...args: unknown[]) => void
      dataLayer?: Array<Record<string, unknown>>
    }
    if (typeof win.gtag === 'function') {
      win.gtag('event', eventName, { ...params, ...utm, page_path: path })
    } else if (Array.isArray(win.dataLayer)) {
      win.dataLayer.push({ event: eventName, ...params, ...utm, page_path: path })
    }
  } catch {
    // ignore analytics client error
  }

  try {
    const body = JSON.stringify(payload)
    if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      const blob = new Blob([body], { type: 'application/json' })
      navigator.sendBeacon('/api/events', blob)
    } else {
      fetch('/api/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
        keepalive: true,
      }).catch(() => null)
    }
  } catch {
    // ignore transport errors
  }
}
