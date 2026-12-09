'use client'

import { useEffect, useRef } from 'react'
import * as maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import { Plus, Minus, LocateFixed } from 'lucide-react'
import type { StoreMapPoint } from '@/lib/sdsc-api'

export interface MapCanvasPoint extends StoreMapPoint {
  key: string
}

interface AreaMapLibreCanvasProps {
  points: MapCanvasPoint[]
  filterMode: 'all' | 'chain'
  focusedRoad: string | null
  selectedPointKey: string | null
  onSelectPoint: (key: string) => void
  onFallback: () => void
}

const STYLE_URL = 'https://tiles.openfreemap.org/styles/fiord'
const SOURCE_ID = 'stores-source'

function buildGeoJson(points: MapCanvasPoint[]): GeoJSON.FeatureCollection<GeoJSON.Point> {
  return {
    type: 'FeatureCollection',
    features: points.map((pt) => ({
      type: 'Feature',
      geometry: {
        type: 'Point',
        coordinates: [pt.lon, pt.lat],
      },
      properties: {
        key: pt.key,
        name: pt.name,
        isChain: pt.isChain ? 1 : 0,
        roadStem: pt.roadStem,
      },
    })),
  }
}

function getBounds(points: MapCanvasPoint[]): maplibregl.LngLatBoundsLike {
  let minLon = Infinity
  let maxLon = -Infinity
  let minLat = Infinity
  let maxLat = -Infinity
  for (const p of points) {
    if (p.lon < minLon) minLon = p.lon
    if (p.lon > maxLon) maxLon = p.lon
    if (p.lat < minLat) minLat = p.lat
    if (p.lat > maxLat) maxLat = p.lat
  }
  const lonPad = Math.max((maxLon - minLon) * 0.08, 0.0012)
  const latPad = Math.max((maxLat - minLat) * 0.08, 0.001)
  return [
    [minLon - lonPad, minLat - latPad],
    [maxLon + lonPad, maxLat + latPad],
  ]
}

function buildFilterExpr(
  baseFilter: maplibregl.FilterSpecification | null,
  filterMode: 'all' | 'chain'
): maplibregl.FilterSpecification | undefined {
  const parts: maplibregl.FilterSpecification[] = []
  if (baseFilter) parts.push(baseFilter)
  if (filterMode === 'chain') parts.push(['==', ['get', 'isChain'], 1])
  if (parts.length === 0) return undefined
  if (parts.length === 1) return parts[0]
  return ['all', ...parts] as maplibregl.FilterSpecification
}

export default function AreaMapLibreCanvas({
  points,
  filterMode,
  focusedRoad,
  selectedPointKey,
  onSelectPoint,
  onFallback,
}: AreaMapLibreCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const mapRef = useRef<maplibregl.Map | null>(null)
  const loadedRef = useRef(false)
  const initialPointsRef = useRef(points)
  const onSelectRef = useRef(onSelectPoint)
  const onFallbackRef = useRef(onFallback)

  useEffect(() => {
    onSelectRef.current = onSelectPoint
  }, [onSelectPoint])

  useEffect(() => {
    onFallbackRef.current = onFallback
  }, [onFallback])

  useEffect(() => {
    const container = containerRef.current
    if (!container || initialPointsRef.current.length === 0) return

    // WebGL 지원 여부 확인 (미지원 기기는 SVG 분포도로 폴백)
    try {
      const testCanvas = document.createElement('canvas')
      const gl = testCanvas.getContext('webgl2') || testCanvas.getContext('webgl')
      if (!gl) {
        onFallbackRef.current()
        return
      }
    } catch {
      onFallbackRef.current()
      return
    }

    let map: maplibregl.Map
    try {
      // Turbopack이 import.meta.url 기반 워커 경로를 잘못 변환하는 문제를 피하기 위해 정적 워커 URL 직접 지정
      maplibregl.setWorkerUrl(`${window.location.origin}/workers/maplibre-gl-worker.js`)
      map = new maplibregl.Map({
        container,
        style: STYLE_URL,
        bounds: getBounds(initialPointsRef.current),
        fitBoundsOptions: { padding: 36, maxZoom: 16 },
        attributionControl: false,
        dragRotate: false,
        pitchWithRotate: false,
        cooperativeGestures: true,
        locale: {
          'CooperativeGesturesHandler.WindowsHelpText': 'Ctrl + 스크롤로 지도를 확대·축소하세요',
          'CooperativeGesturesHandler.MacHelpText': '⌘ + 스크롤로 지도를 확대·축소하세요',
          'CooperativeGesturesHandler.MobileHelpText': '두 손가락으로 지도를 이동할 수 있습니다',
        },
      })
    } catch {
      onFallbackRef.current()
      return
    }

    mapRef.current = map
    loadedRef.current = false

    const fallbackTimer = window.setTimeout(() => {
      if (!loadedRef.current) {
        onFallbackRef.current()
      }
    }, 12000)

    map.on('error', (ev: maplibregl.ErrorEvent) => {
      const msg = ev?.error?.message ?? ''
      if (msg) {
        console.warn('[AreaMapLibreCanvas] map error:', msg)
      }
      if (!loadedRef.current && (msg.includes('Worker') || msg.includes('Failed to fetch'))) {
        window.clearTimeout(fallbackTimer)
        onFallbackRef.current()
      }
    })

    map.once('style.load', () => {
      if (loadedRef.current) return
      window.clearTimeout(fallbackTimer)
      loadedRef.current = true

      map.addSource(SOURCE_ID, {
        type: 'geojson',
        data: buildGeoJson(initialPointsRef.current),
      })

      // 1) 밀집 구역 히트맵
      map.addLayer({
        id: 'stores-heat',
        type: 'heatmap',
        source: SOURCE_ID,
        maxzoom: 17,
        paint: {
          'heatmap-weight': ['case', ['==', ['get', 'isChain'], 1], 1.2, 0.9],
          'heatmap-intensity': ['interpolate', ['linear'], ['zoom'], 11, 0.5, 16, 1.3],
          'heatmap-radius': ['interpolate', ['linear'], ['zoom'], 12, 18, 15, 32, 17, 44],
          'heatmap-opacity': 0.55,
          'heatmap-color': [
            'interpolate',
            ['linear'],
            ['heatmap-density'],
            0,
            'rgba(0, 0, 0, 0)',
            0.25,
            'rgba(245, 158, 11, 0.25)',
            0.6,
            'rgba(245, 158, 11, 0.55)',
            0.9,
            'rgba(244, 63, 94, 0.72)',
          ],
        },
      })

      // 2) 일반 · 개인 매장
      map.addLayer({
        id: 'stores-other',
        type: 'circle',
        source: SOURCE_ID,
        filter: ['==', ['get', 'isChain'], 0],
        paint: {
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 12, 3.8, 15, 5.5, 17, 7],
          'circle-color': '#E2E8F0',
          'circle-stroke-color': '#0B0C10',
          'circle-stroke-width': 1.5,
          'circle-opacity': 0.92,
          'circle-stroke-opacity': 0.92,
        },
      })

      // 3) 프랜차이즈 매장 (가독성을 위해 상단 레이어)
      map.addLayer({
        id: 'stores-chain',
        type: 'circle',
        source: SOURCE_ID,
        filter: ['==', ['get', 'isChain'], 1],
        paint: {
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 12, 4.8, 15, 7, 17, 8.5],
          'circle-color': '#F59E0B',
          'circle-stroke-color': '#0B0C10',
          'circle-stroke-width': 1.8,
          'circle-opacity': 0.98,
          'circle-stroke-opacity': 0.98,
        },
      })

      // 4) 선택된 매장 강조 링
      map.addLayer({
        id: 'stores-selected',
        type: 'circle',
        source: SOURCE_ID,
        filter: ['==', ['get', 'key'], ''],
        paint: {
          'circle-radius': 13,
          'circle-color': 'rgba(245, 158, 11, 0.28)',
          'circle-stroke-color': '#FFFFFF',
          'circle-stroke-width': 2.2,
        },
      })

      // 5) 모바일 터치 영역 확대용 투명 히트 레이어
      map.addLayer({
        id: 'stores-hit',
        type: 'circle',
        source: SOURCE_ID,
        paint: {
          'circle-radius': 14,
          'circle-opacity': 0,
        },
      })

      map.on('click', 'stores-hit', (e: maplibregl.MapLayerMouseEvent) => {
        const key = e.features?.[0]?.properties?.key
        if (typeof key === 'string' && key) {
          onSelectRef.current(key)
        }
      })

      map.on('mouseenter', 'stores-hit', () => {
        map.getCanvas().style.cursor = 'pointer'
      })
      map.on('mouseleave', 'stores-hit', () => {
        map.getCanvas().style.cursor = ''
      })
    })

    return () => {
      window.clearTimeout(fallbackTimer)
      loadedRef.current = false
      mapRef.current = null
      map.remove()
    }
  }, [])

  // 점포 데이터 변경 시 소스 및 영역 갱신
  useEffect(() => {
    const map = mapRef.current
    if (!map || !loadedRef.current || points.length === 0) return
    const src = map.getSource(SOURCE_ID) as maplibregl.GeoJSONSource | undefined
    if (src) {
      src.setData(buildGeoJson(points))
      map.fitBounds(getBounds(points), { padding: 36, maxZoom: 16, duration: 450 })
    }
  }, [points])

  // 필터 / 도로 강조 / 선택 점포 동기화
  useEffect(() => {
    const map = mapRef.current
    if (!map || !loadedRef.current) return

    const opacityExpr: maplibregl.DataDrivenPropertyValueSpecification<number> = focusedRoad
      ? ['case', ['==', ['get', 'roadStem'], focusedRoad], 1, 0.2]
      : 0.94

    if (map.getLayer('stores-heat')) {
      map.setFilter('stores-heat', buildFilterExpr(null, filterMode))
    }
    if (map.getLayer('stores-other')) {
      map.setFilter('stores-other', buildFilterExpr(['==', ['get', 'isChain'], 0], filterMode))
      map.setPaintProperty('stores-other', 'circle-opacity', opacityExpr)
      map.setPaintProperty('stores-other', 'circle-stroke-opacity', opacityExpr)
    }
    if (map.getLayer('stores-chain')) {
      map.setFilter('stores-chain', buildFilterExpr(['==', ['get', 'isChain'], 1], filterMode))
      map.setPaintProperty('stores-chain', 'circle-opacity', opacityExpr)
      map.setPaintProperty('stores-chain', 'circle-stroke-opacity', opacityExpr)
    }
    if (map.getLayer('stores-hit')) {
      map.setFilter('stores-hit', buildFilterExpr(null, filterMode))
    }
    if (map.getLayer('stores-selected')) {
      map.setFilter('stores-selected', ['==', ['get', 'key'], selectedPointKey ?? ''])
    }
  }, [filterMode, focusedRoad, selectedPointKey])

  const handleResetBounds = () => {
    const map = mapRef.current
    if (!map || points.length === 0) return
    map.fitBounds(getBounds(points), { padding: 36, maxZoom: 16, duration: 400 })
  }

  return (
    <div className="relative w-full h-[320px] sm:h-[380px] bg-[#141923]">
      <div ref={containerRef} className="w-full h-full" />

      {/* 우측 상단 줌 · 전체보기 컨트롤 */}
      <div className="absolute top-3 right-3 flex flex-col gap-1.5 z-10">
        <button
          type="button"
          onClick={() => mapRef.current?.zoomIn({ duration: 220 })}
          aria-label="지도 확대"
          className="w-8 h-8 rounded-lg bg-[#0B0C10]/90 hover:bg-[#161820] border border-white/15 text-white flex items-center justify-center shadow-md cursor-pointer"
        >
          <Plus size={15} />
        </button>
        <button
          type="button"
          onClick={() => mapRef.current?.zoomOut({ duration: 220 })}
          aria-label="지도 축소"
          className="w-8 h-8 rounded-lg bg-[#0B0C10]/90 hover:bg-[#161820] border border-white/15 text-white flex items-center justify-center shadow-md cursor-pointer"
        >
          <Minus size={15} />
        </button>
        <button
          type="button"
          onClick={handleResetBounds}
          aria-label="전체 구역 보기"
          className="w-8 h-8 rounded-lg bg-[#0B0C10]/90 hover:bg-[#161820] border border-white/15 text-[#F59E0B] flex items-center justify-center shadow-md cursor-pointer"
        >
          <LocateFixed size={14} />
        </button>
      </div>

      {/* 오픈 지도 저작권 표기 */}
      <div className="absolute bottom-2 right-2.5 z-10 px-2 py-0.5 rounded bg-[#0B0C10]/75 text-[10px] text-[#CBD5E1] pointer-events-none">
        © OpenFreeMap · OpenStreetMap
      </div>
    </div>
  )
}
