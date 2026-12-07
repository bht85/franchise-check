-- ============================================================
-- 2026-12-07: RLS 전면 강화 · 리포트 비인가 조회 차단 · 크레딧/프리미엄 클라이언트 변조 원천 차단
-- (Supabase Dashboard > SQL Editor에서 1회 실행 권장)
-- ============================================================

-- 1. 모든 핵심 테이블 RLS 강제 활성화
ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.brands ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.brand_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question_answers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question_answer_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.document_extractions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question_options ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question_conditions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.risk_rules ENABLE ROW LEVEL SECURITY;

-- 2. 위험했던 전체 공개/교차 접근 정책 즉시 제거
DROP POLICY IF EXISTS "reports_shared_read" ON public.reports;
DROP POLICY IF EXISTS "Anyone can read report with share_token" ON public.reports;
DROP POLICY IF EXISTS "brands_all_auth" ON public.brands;

-- 3. brands: 반드시 본인 소유(user_id = auth.uid()) 브랜드만 조회·생성·수정·삭제 허용
DROP POLICY IF EXISTS "brands_own" ON public.brands;
CREATE POLICY "brands_own"
ON public.brands
FOR ALL
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

-- 4. user_profiles: 본인 프로필만 조회·생성·수정 허용
DROP POLICY IF EXISTS "user_profiles_own" ON public.user_profiles;
CREATE POLICY "user_profiles_own"
ON public.user_profiles
FOR ALL
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

-- 5. 마스터 테이블(질문·선택지·조건·규칙)에 대한 일반 사용자의 쓰기 권한 회수
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.questions FROM anon, authenticated;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.question_options FROM anon, authenticated;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.question_conditions FROM anon, authenticated;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.risk_rules FROM anon, authenticated;
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;
GRANT SELECT ON public.questions, public.question_options, public.question_conditions TO authenticated;

-- 6. 브라우저 DevTools에서 PostgREST로 is_premium 자가 승격 방지 트리거 (service_role만 변경 허용)
CREATE OR REPLACE FUNCTION public.guard_brand_session_privilege()
RETURNS TRIGGER AS $$
BEGIN
  IF current_setting('request.jwt.claim.role', true) IS DISTINCT FROM 'service_role'
     AND current_user NOT IN ('postgres', 'supabase_admin', 'service_role') THEN
    IF TG_OP = 'INSERT' THEN
      NEW.is_premium := false;
    ELSIF TG_OP = 'UPDATE' THEN
      NEW.is_premium := OLD.is_premium;
      NEW.user_id := OLD.user_id;
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trg_guard_brand_session_privilege ON public.brand_sessions;
CREATE TRIGGER trg_guard_brand_session_privilege
BEFORE INSERT OR UPDATE ON public.brand_sessions
FOR EACH ROW EXECUTE FUNCTION public.guard_brand_session_privilege();

-- 7. 브라우저 DevTools에서 user_profiles.preferences 내 크레딧 자가 충전 방지 트리거 (service_role만 변경 허용)
CREATE OR REPLACE FUNCTION public.guard_user_profile_credits()
RETURNS TRIGGER AS $$
DECLARE
  old_extra JSONB;
  old_prem  JSONB;
BEGIN
  IF current_setting('request.jwt.claim.role', true) IS DISTINCT FROM 'service_role'
     AND current_user NOT IN ('postgres', 'supabase_admin', 'service_role') THEN
    NEW.preferences := COALESCE(NEW.preferences, '{}'::jsonb);
    IF TG_OP = 'INSERT' THEN
      NEW.preferences := NEW.preferences - 'extra_session_credits' - 'premium_credits';
    ELSIF TG_OP = 'UPDATE' THEN
      old_extra := COALESCE(OLD.preferences, '{}'::jsonb)->'extra_session_credits';
      old_prem  := COALESCE(OLD.preferences, '{}'::jsonb)->'premium_credits';
      NEW.preferences := NEW.preferences - 'extra_session_credits' - 'premium_credits';
      IF old_extra IS NOT NULL THEN
        NEW.preferences := jsonb_set(NEW.preferences, '{extra_session_credits}', old_extra);
      END IF;
      IF old_prem IS NOT NULL THEN
        NEW.preferences := jsonb_set(NEW.preferences, '{premium_credits}', old_prem);
      END IF;
      NEW.user_id := OLD.user_id;
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trg_guard_user_profile_credits ON public.user_profiles;
CREATE TRIGGER trg_guard_user_profile_credits
BEFORE INSERT OR UPDATE ON public.user_profiles
FOR EACH ROW EXECUTE FUNCTION public.guard_user_profile_credits();
