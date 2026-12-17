-- 2026-12-18: 전환 퍼널 측정 이벤트 테이블 (무료 프로모션 KPI 집계용)
CREATE TABLE IF NOT EXISTS public.funnel_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_name TEXT NOT NULL,
  user_id UUID NULL,
  path TEXT NULL,
  brand_name TEXT NULL,
  channel TEXT NULL,
  lead_type TEXT NULL,
  utm_source TEXT NULL,
  utm_medium TEXT NULL,
  utm_campaign TEXT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_funnel_events_name_created
  ON public.funnel_events (event_name, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_funnel_events_utm
  ON public.funnel_events (utm_source, created_at DESC)
  WHERE utm_source IS NOT NULL;

ALTER TABLE public.funnel_events ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.funnel_events FROM anon, authenticated;
