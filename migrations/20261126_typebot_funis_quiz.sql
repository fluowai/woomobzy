-- Typebot-backed funnels and quizzes. Legacy quiz tables remain untouched.
CREATE TABLE IF NOT EXISTS public.funnel_bots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  property_id UUID REFERENCES public.properties(id) ON DELETE SET NULL,
  quiz_campaign_id UUID REFERENCES public.quiz_campaigns(id) ON DELETE SET NULL,
  typebot_id TEXT,
  typebot_workspace_id TEXT,
  title TEXT NOT NULL,
  slug TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'funnel' CHECK (kind IN ('funnel', 'quiz')),
  engine TEXT NOT NULL DEFAULT 'typebot' CHECK (engine IN ('legacy', 'typebot')),
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'paused', 'archived')),
  public_url TEXT,
  published_version TEXT,
  pipeline_id UUID,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (organization_id, slug)
);

CREATE INDEX IF NOT EXISTS funnel_bots_org_status_idx
  ON public.funnel_bots (organization_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS funnel_bots_property_idx
  ON public.funnel_bots (organization_id, property_id);
CREATE INDEX IF NOT EXISTS funnel_bots_typebot_idx
  ON public.funnel_bots (typebot_id);

CREATE TABLE IF NOT EXISTS public.funnel_webhook_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE,
  funnel_id UUID REFERENCES public.funnel_bots(id) ON DELETE SET NULL,
  event_key TEXT NOT NULL,
  event_type TEXT NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'received' CHECK (status IN ('received', 'processed', 'failed')),
  error_message TEXT,
  received_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  processed_at TIMESTAMPTZ,
  UNIQUE (event_key)
);

CREATE INDEX IF NOT EXISTS funnel_webhook_events_funnel_idx
  ON public.funnel_webhook_events (funnel_id, received_at DESC);

CREATE TABLE IF NOT EXISTS public.quiz_ai_generations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  property_id UUID REFERENCES public.properties(id) ON DELETE SET NULL,
  funnel_id UUID REFERENCES public.funnel_bots(id) ON DELETE SET NULL,
  requested_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  model TEXT,
  prompt_version TEXT NOT NULL DEFAULT 'property-quiz-v1',
  property_context JSONB NOT NULL DEFAULT '{}'::jsonb,
  result JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'generated' CHECK (status IN ('generated', 'reviewed', 'published', 'failed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.funnel_bots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.funnel_webhook_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_ai_generations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS funnel_bots_tenant_select ON public.funnel_bots;
CREATE POLICY funnel_bots_tenant_select ON public.funnel_bots
  FOR SELECT USING (organization_id = public.get_my_org_id() OR public.is_superadmin());
DROP POLICY IF EXISTS funnel_bots_tenant_write ON public.funnel_bots;
CREATE POLICY funnel_bots_tenant_write ON public.funnel_bots
  FOR ALL USING (organization_id = public.get_my_org_id() OR public.is_superadmin())
  WITH CHECK (organization_id = public.get_my_org_id() OR public.is_superadmin());

DROP POLICY IF EXISTS funnel_events_tenant_select ON public.funnel_webhook_events;
CREATE POLICY funnel_events_tenant_select ON public.funnel_webhook_events
  FOR SELECT USING (organization_id = public.get_my_org_id() OR public.is_superadmin());

DROP POLICY IF EXISTS quiz_ai_generations_tenant_select ON public.quiz_ai_generations;
CREATE POLICY quiz_ai_generations_tenant_select ON public.quiz_ai_generations
  FOR SELECT USING (organization_id = public.get_my_org_id() OR public.is_superadmin());
DROP POLICY IF EXISTS quiz_ai_generations_tenant_write ON public.quiz_ai_generations;
CREATE POLICY quiz_ai_generations_tenant_write ON public.quiz_ai_generations
  FOR ALL USING (organization_id = public.get_my_org_id() OR public.is_superadmin())
  WITH CHECK (organization_id = public.get_my_org_id() OR public.is_superadmin());
