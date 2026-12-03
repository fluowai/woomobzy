-- Durable execution state for autonomous AI work.
CREATE TABLE IF NOT EXISTS ai_task_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  conversation_id TEXT,
  lead_id UUID REFERENCES leads(id) ON DELETE SET NULL,
  operation_id UUID REFERENCES ai_operations(id) ON DELETE SET NULL,
  agent_id UUID REFERENCES ai_agents(id) ON DELETE SET NULL,
  task_type TEXT NOT NULL,
  objective TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN (
    'PENDING', 'RUNNING', 'WAITING_INPUT', 'WAITING_APPROVAL',
    'RETRY_WAIT', 'COMPLETED', 'FAILED', 'CANCELLED'
  )),
  input JSONB NOT NULL DEFAULT '{}'::jsonb,
  state JSONB NOT NULL DEFAULT '{}'::jsonb,
  result JSONB,
  error JSONB,
  attempts INTEGER NOT NULL DEFAULT 0,
  max_attempts INTEGER NOT NULL DEFAULT 3,
  next_run_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  locked_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ai_task_runs_queue
  ON ai_task_runs (organization_id, status, next_run_at);
CREATE INDEX IF NOT EXISTS idx_ai_task_runs_conversation
  ON ai_task_runs (organization_id, conversation_id, created_at DESC);

ALTER TABLE ai_task_runs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS service_role_all_ai_task_runs ON ai_task_runs;
CREATE POLICY service_role_all_ai_task_runs ON ai_task_runs
  FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS tenant_ai_task_runs ON ai_task_runs;
CREATE POLICY tenant_ai_task_runs ON ai_task_runs
  FOR ALL USING (organization_id = get_my_org_id())
  WITH CHECK (organization_id = get_my_org_id());

DROP TRIGGER IF EXISTS update_ai_task_runs_updated_at ON ai_task_runs;
CREATE TRIGGER update_ai_task_runs_updated_at
  BEFORE UPDATE ON ai_task_runs
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
