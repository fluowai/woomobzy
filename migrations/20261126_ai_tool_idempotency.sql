-- Idempotency records for state-changing AI tools.
CREATE TABLE IF NOT EXISTS ai_tool_idempotency (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  idempotency_key TEXT NOT NULL,
  agent_version_id UUID REFERENCES ai_agent_versions(id) ON DELETE SET NULL,
  tool_name TEXT NOT NULL,
  request_hash TEXT NOT NULL,
  response JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (now() + interval '24 hours'),
  UNIQUE (organization_id, idempotency_key, tool_name)
);

CREATE INDEX IF NOT EXISTS idx_ai_tool_idempotency_expiry
  ON ai_tool_idempotency (expires_at);

ALTER TABLE ai_tool_idempotency ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS service_role_all_ai_tool_idempotency ON ai_tool_idempotency;
CREATE POLICY service_role_all_ai_tool_idempotency ON ai_tool_idempotency
  FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS tenant_ai_tool_idempotency ON ai_tool_idempotency;
CREATE POLICY tenant_ai_tool_idempotency ON ai_tool_idempotency
  FOR ALL USING (organization_id = get_my_org_id())
  WITH CHECK (organization_id = get_my_org_id());
