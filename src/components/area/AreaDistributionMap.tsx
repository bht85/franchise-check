'use client'

import { useCallback, useMemo, useState } from 'react'
import dynamic from 'next/dynamic'
import { MapPin, ExternalLink, Compass, Layers, Navigation } from 'lucide-react'
import type { RoadClusterItem, StoreMapPoint } from '@/lib/sdsc-api'

const AreaMapLibreCanvas = dynamic(() => import('./AreaMapLibreCanvas'), {
  ssr: false,
  loading: () => (
    <div className="w-full h-[320px] sm:h-[380px] bg-[#141923] flex items-center justify-center text-xs text-[#9CA3AF]">
      지도 배경을 불러오는 중입니다...
    </div>
  ),
})

interface AreaDistributionMapProps {
  dongName: string
  categoryLabel: string
  totalCount: number
  mapPoints: StoreMapPoint[]
  roadClusters: RoadClusterItem[]
}

const SVG_W = 600
const SVG_H = 360
const PAD = 38

export default function AreaDistributionMap({
  dongName,
  categoryLabel,
  totalCount,
  mapPoints,
  roadClusters,
}: AreaDistributionMapProps) {
  const [filterMode, setFilterMode] = useState<'all' | 'chain'>('all')
  const [focusedRoad, setFocusedRoad] = useState<string | null>(null)
  const [selectedPointKey, setSelectedPointKey] = useState<string | null>(null)
  const [useSvgFallback, setUseSvgFallback] = useState(false)
  const handleFallback = useCallback(() => setUseSvgFallback(true), [])

  const chainCount = useMemo(
    () => mapPoints.filter((p) => p.isChain).length,
    [mapPoints]
  )

  const projected = useMemo(() => {
    if (mapPoints.length === 0) {
      return {
        points: [] as Array<StoreMapPoint & { x: number; y: number; key: string }>,
        heatCells: [] as Array<{ x: number; y: number; count: number; radius: number }>,
        roadLabels: [] as Array<{ road: string; x: number; y: number }>,
        scaleBarLabel: '',
        scaleBarPx: 80,
      }
    }

    const lats = mapPoints.map((p) => p.lat)
    const lons = mapPoints.map((p) => p.lon)
    const minLat = Math.min(...lats)
    const maxLat = Math.max(...lats)
    const minLon = Math.min(...lons)
    const maxLon = Math.max(...lons)
    const midLat = (minLat + maxLat) / 2
    const cosLat = Math.max(0.5, Math.cos((midLat * Math.PI) / 180))

    // 동서·남북 실제 거리 비율 보정 (한국 위도 ~37도 보정)
    const rawLonSpan = Math.max(maxLon - minLon, 0.0025) * cosLat
    const rawLatSpan = Math.max(maxLat - minLat, 0.002)

    const innerW = SVG_W - PAD * 2
    const innerH = SVG_H - PAD * 2
    const scale = Math.min(innerW / rawLonSpan, innerH / rawLatSpan)

    const usedH = rawLatSpan * scale
    const offsetY = PAD + (innerH - usedH) / 2
    const midLon = (minLon + maxLon) / 2

    const toXY = (lat: number, lon: number) => ({
      x: SVG_W / 2 + (lon - midLon) * cosLat * scale,
      y: offsetY + usedH / 2 - (lat - midLat) * scale,
    })

    const points = mapPoints.map((pt, idx) => {
      const { x, y } = toXY(pt.lat, pt.lon)
      return {
        ...pt,
        x,
        y,
        key: `${pt.name}-${idx}`,
      }
    })

    // 6x4 밀집 셀 히트존 계산
    const cols = 6
    const rows = 4
    const cellW = SVG_W / cols
    const cellH = SVG_H / rows
    const grid = new Map<string, { sumX: number; sumY: number; count: number }>()
    for (const pt of points) {
      const cx = Math.min(cols - 1, Math.max(0, Math.floor(pt.x / cellW)))
      const cy = Math.min(rows - 1, Math.max(0, Math.floor(pt.y / cellH)))
      const gk = `${cx}:${cy}`
      const cur = grid.get(gk) ?? { sumX: 0, sumY: 0, count: 0 }
      cur.sumX += pt.x
      cur.sumY += pt.y
      cur.count += 1
      grid.set(gk, cur)
    }

    const heatCells = Array.from(grid.values())
      .filter((c) => c.count >= 2)
      .map((c) => ({
        x: c.sumX / c.count,
        y: c.sumY / c.count,
        count: c.count,
        radius: Math.min(72, 26 + c.count * 5),
      }))

    // 주요 간선도로 TOP 3 중심 라벨
    const topRoadNames = roadClusters.slice(0, 3).map((r) => r.road)
    const roadLabels = topRoadNames
      .map((road) => {
        const matching = points.filter((p) => p.roadStem === road)
        if (matching.length === 0) return null
        const avgX = matching.reduce((s, p) => s + p.x, 0) / matching.length
        const avgY = matching.reduce((s, p) => s + p.y, 0) / matching.length
        return {
          road,
          x: Math.min(SVG_W - 60, Math.max(60, avgX)),
          y: Math.min(SVG_H - 20, Math.max(22, avgY - 12)),
        }
      })
      .filter((x): x is { road: string; x: number; y: number } => Boolean(x))

    // 실제 축척 막대 계산 (111,320m per degree)
    const metersPerPx = (111_320 / scale)
    const targetMeters = metersPerPx * 95
    const niceMeters =
      targetMeters >= 400
        ? 500
        : targetMeters >= 180
        ? 200
        : targetMeters >= 80
        ? 100
        : 50
    const scaleBarPx = Math.max(36, Math.min(130, Math.round(niceMeters / metersPerPx)))

    return {
      points,
      heatCells,
      roadLabels,
      scaleBarLabel: `약 ${niceMeters}m`,
      scaleBarPx,
    }
  }, [mapPoints, roadClusters])

  const activePoint = useMemo(() => {
    if (selectedPointKey) {
      const found = projected.points.find((p) => p.key === selectedPointKey)
      if (found) return found
    }
    return projected.points.find((p) => p.isChain) ?? projected.points[0] ?? null
  }, [projected.points, selectedPointKey])

  const maxRoadCount = Math.max(1, ...roadClusters.map((r) => r.count))

  if (projected.points.length === 0) {
    return (
      <div className="bg-[#13151C] border border-white/10 rounded-2xl p-6 text-center text-sm text-[#9CA3AF]">
        좌표가 등록된 영업 점포 표본이 없어 분포도를 표시할 수 없습니다.
      </div>
    )
  }

  return (
    <div className="bg-[#13151C] border border-white/12 rounded-2xl p-4 sm:p-6 space-y-5">
      {/* 상단 제목 + 필터 */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-sm sm:text-base font-bold text-white flex items-center gap-1.5">
            <Compass size={16} className="text-[#F59E0B] shrink-0" />
            {dongName} {categoryLabel} 상권 분포 · 밀집 구역
          </h3>
          <p className="text-xs text-[#9CA3AF] mt-1 break-keep leading-relaxed">
            전체 {totalCount.toLocaleString()}개 중 표본 {projected.points.length}개 좌표를 기반으로 밀집 골목과 프랜차이즈 위치를 표시합니다.
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setFilterMode('all')}
            className={`px-3 py-1.5 min-h-[34px] rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
              filterMode === 'all'
                ? 'bg-[#F59E0B] text-[#0B0C10] border-[#F59E0B]'
                : 'bg-[#0B0C10] text-[#CBD5E1] border-white/12 hover:text-white'
            }`}
          >
            전체 ({projected.points.length})
          </button>
          <button
            type="button"
            onClick={() => setFilterMode('chain')}
            className={`px-3 py-1.5 min-h-[34px] rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
              filterMode === 'chain'
                ? 'bg-[#F59E0B] text-[#0B0C10] border-[#F59E0B]'
                : 'bg-[#0B0C10] text-[#CBD5E1] border-white/12 hover:text-white'
            }`}
          >
            프랜차이즈 ({chainCount})
          </button>
        </div>
      </div>

      {/* 본문 2단: 좌측 SVG 분포도 / 우측 밀집 도로 TOP 5 */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* 실제 다크 지도 + 밀집 분포도 (WebGL 미지원 시 SVG 폴백) */}
        <div className="lg:col-span-7 space-y-2.5">
          <div className="relative bg-[#0B0C10] border border-white/12 rounded-2xl overflow-hidden">
            {!useSvgFallback ? (
              <AreaMapLibreCanvas
                points={projected.points}
                filterMode={filterMode}
                focusedRoad={focusedRoad}
                selectedPointKey={activePoint?.key ?? null}
                onSelectPoint={setSelectedPointKey}
                onFallback={handleFallback}
              />
            ) : (
            <svg
              viewBox={`0 0 ${SVG_W} ${SVG_H}`}
              className="w-full h-auto block select-none"
              role="img"
              aria-label={`${dongName} ${categoryLabel} 점포 분포 지도`}
            >
              {/* 배경 격자선 */}
              <g stroke="rgba(255,255,255,0.05)" strokeWidth="1">
                {[120, 240, 360, 480].map((gx) => (
                  <line key={`vx-${gx}`} x1={gx} y1={0} x2={gx} y2={SVG_H} />
                ))}
                {[90, 180, 270].map((gy) => (
                  <line key={`hy-${gy}`} x1={0} y1={gy} x2={SVG_W} y2={gy} />
                ))}
              </g>

              {/* 밀집 핫스팟 히트존 */}
              <g>
                {projected.heatCells.map((cell, idx) => (
                  <circle
                    key={`heat-${idx}`}
                    cx={cell.x}
                    cy={cell.y}
                    r={cell.radius}
                    fill={
                      cell.count >= 6
                        ? 'rgba(244, 63, 94, 0.18)'
                        : 'rgba(245, 158, 11, 0.14)'
                    }
                    stroke={
                      cell.count >= 6
                        ? 'rgba(244, 63, 94, 0.3)'
                        : 'rgba(245, 158, 11, 0.22)'
                    }
                    strokeDasharray="3 3"
                  />
                ))}
              </g>

              {/* 주요 간선도로 라벨 */}
              <g>
                {projected.roadLabels.map((rl) => (
                  <g key={`rl-${rl.road}`} transform={`translate(${rl.x}, ${rl.y})`}>
                    <rect
                      x={-36}
                      y={-11}
                      width={72}
                      height={18}
                      rx={6}
                      fill="rgba(19,21,28,0.88)"
                      stroke="rgba(255,255,255,0.14)"
                    />
                    <text
                      textAnchor="middle"
                      y={2}
                      fill="#CBD5E1"
                      fontSize="10"
                      fontWeight="700"
                    >
                      {rl.road}
                    </text>
                  </g>
                ))}
              </g>

              {/* 점포 핀 (일반 매장 먼저, 프랜차이즈 나중에 그려 가시성 확보) */}
              {projected.points
                .filter((p) => (filterMode === 'chain' ? p.isChain : true))
                .sort((a, b) => Number(a.isChain) - Number(b.isChain))
                .map((pt) => {
                  const isSelected = activePoint?.key === pt.key
                  const dimmed = Boolean(focusedRoad && pt.roadStem !== focusedRoad)
                  const fill = pt.isChain ? '#F59E0B' : '#94A3B8'
                  return (
                    <g
                      key={pt.key}
                      onClick={() => setSelectedPointKey(pt.key)}
                      className="cursor-pointer"
                      style={{ opacity: dimmed ? 0.22 : 1 }}
                    >
                      {/* 모바일 터치 영역 확대 */}
                      <circle cx={pt.x} cy={pt.y} r={14} fill="transparent" />
                      {isSelected && (
                        <circle
                          cx={pt.x}
                          cy={pt.y}
                          r={11}
                          fill="rgba(245, 158, 11, 0.25)"
                          stroke="#FBBF24"
                          strokeWidth="1.5"
                        />
                      )}
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={isSelected ? 6.5 : pt.isChain ? 5.5 : 4.2}
                        fill={fill}
                        stroke={isSelected ? '#FFFFFF' : '#0B0C10'}
                        strokeWidth={isSelected ? 2 : 1.3}
                      />
                    </g>
                  )
                })}

              {/* 방위 표시 (N) */}
              <g transform={`translate(${SVG_W - 26}, 24)`}>
                <circle r={12} fill="rgba(19,21,28,0.85)" stroke="rgba(255,255,255,0.16)" />
                <text textAnchor="middle" y={4} fill="#F59E0B" fontSize="10" fontWeight="800">
                  N
                </text>
              </g>

              {/* 실제 축척 바 */}
              <g transform={`translate(18, ${SVG_H - 18})`}>
                <line
                  x1={0}
                  y1={0}
                  x2={projected.scaleBarPx}
                  y2={0}
                  stroke="#CBD5E1"
                  strokeWidth="2"
                />
                <line x1={0} y1={-4} x2={0} y2={2} stroke="#CBD5E1" strokeWidth="1.5" />
                <line
                  x1={projected.scaleBarPx}
                  y1={-4}
                  x2={projected.scaleBarPx}
                  y2={2}
                  stroke="#CBD5E1"
                  strokeWidth="1.5"
                />
                <text x={0} y={-7} fill="#9CA3AF" fontSize="10" fontWeight="600">
                  {projected.scaleBarLabel}
                </text>
              </g>
            </svg>
            )}

            {/* 범례 바 */}
            <div className="px-3.5 py-2 border-t border-white/8 bg-[#101218] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#9CA3AF]">
              <div className="flex items-center gap-3">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#F59E0B] inline-block" />
                  프랜차이즈
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#94A3B8] inline-block" />
                  일반·개인 매장
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-500/40 border border-rose-400/60 inline-block" />
                  밀집 구역
                </span>
              </div>
              <span className="text-[#717784] hidden sm:inline">점 클릭 시 매장 정보 확인</span>
            </div>
          </div>

          {/* 선택된 점포 1줄 요약 카드 + 네이버 지도 바로가기 */}
          {activePoint && (
            <div className="bg-[#0B0C10] border border-white/12 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5 mb-0.5">
                  <MapPin size={13} className="text-[#F59E0B] shrink-0" />
                  <p className="text-[13px] sm:text-sm font-bold text-white break-keep">
                    {activePoint.name}
                  </p>
                  {activePoint.chainName && (
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-[#F59E0B]/15 text-[#FBBF24]">
                      {activePoint.chainName}
                    </span>
                  )}
                </div>
                <p className="text-xs text-[#9CA3AF] break-keep">
                  {activePoint.address || activePoint.roadStem}
                  {activePoint.floor ? ` · ${activePoint.floor}층` : ''}
                </p>
              </div>
              <a
                href={`https://map.naver.com/p/search/${encodeURIComponent(
                  activePoint.address ? `${activePoint.address} ${activePoint.name}` : `${dongName} ${activePoint.name}`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="shrink-0 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/8 hover:bg-[#F59E0B] border border-white/12 hover:border-[#F59E0B] text-xs font-bold text-white hover:text-[#0B0C10] transition-colors"
              >
                <Navigation size={12} />
                네이버 지도에서 보기
                <ExternalLink size={12} />
              </a>
            </div>
          )}
        </div>

        {/* 우측: 도로명별 밀집 구역 TOP 5 */}
        <div className="lg:col-span-5 bg-[#0B0C10] border border-white/12 rounded-2xl p-4 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h4 className="text-[13px] sm:text-sm font-bold text-white flex items-center gap-1.5">
                <Layers size={14} className="text-[#F59E0B]" />
                밀집 상권 거리 · 도로명 TOP 5
              </h4>
              <p className="text-xs text-[#9CA3AF] mt-0.5 break-keep">
                도로를 누르면 지도에서 해당 거리 매장만 강조됩니다.
              </p>
            </div>
            {focusedRoad && (
              <button
                type="button"
                onClick={() => setFocusedRoad(null)}
                className="text-xs font-semibold text-[#F59E0B] hover:text-[#FBBF24] shrink-0 cursor-pointer"
              >
                전체 보기
              </button>
            )}
          </div>

          {roadClusters.length > 0 ? (
            <div className="space-y-2.5">
              {roadClusters.map((rc, idx) => {
                const pct = Math.max(8, Math.round((rc.count / maxRoadCount) * 100))
                const isActive = focusedRoad === rc.road
                return (
                  <button
                    key={rc.road}
                    type="button"
                    onClick={() => setFocusedRoad(isActive ? null : rc.road)}
                    className={`w-full text-left rounded-xl p-3 border transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[#161820] border-[#F59E0B]/60'
                        : 'bg-[#13151C]/70 border-white/8 hover:border-white/20'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs mb-1.5">
                      <span className="font-bold text-white">
                        <span className="text-[#F59E0B] mr-1.5">{idx + 1}.</span>
                        {rc.road} 일대
                      </span>
                      <span className="text-[#CBD5E1] font-semibold tabular-nums">
                        {rc.count}곳 ({rc.sharePct}%)
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-white/8 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          idx === 0 || isActive ? 'bg-[#F59E0B]' : 'bg-white/35'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </button>
                )
              })}
            </div>
          ) : (
            <p className="text-xs text-[#9CA3AF] py-3">도로명 집계 정보가 없습니다.</p>
          )}

          <div className="pt-2 border-t border-white/8 flex items-center justify-between gap-2 text-xs text-[#9CA3AF]">
            <span>실제 로드뷰·역세권 확인이 필요하신가요?</span>
            <a
              href={`https://map.naver.com/p/search/${encodeURIComponent(`${dongName} ${categoryLabel}`)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#F59E0B] hover:text-[#FBBF24] font-bold inline-flex items-center gap-1 shrink-0"
            >
              지도 열기 <ExternalLink size={12} />
            </a>
          </div>
        </div>
      </div>
    </div>
  )
}
