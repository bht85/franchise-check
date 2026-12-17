'use client'

import { useEffect, useRef } from 'react'
import { trackFunnelEvent, type FunnelEventName, type FunnelEventParams } from '@/lib/analytics'

interface Props {
  event: FunnelEventName
  params?: FunnelEventParams
}

export default function FunnelTracker({ event, params }: Props) {
  const firedRef = useRef(false)

  useEffect(() => {
    if (firedRef.current) return
    firedRef.current = true
    trackFunnelEvent(event, params)
  }, [event, params])

  return null
}
