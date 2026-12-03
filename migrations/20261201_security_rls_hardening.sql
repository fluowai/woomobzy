-- ============================================================================
-- Migration: 20261201_security_rls_hardening.sql
-- Purpose: Fix CRITICAL RLS bypass where service_role policies were created
--          without `TO service_role`, inadvertently granting PUBLIC/anon/
--          authenticated full access across all tenants.
-- Idempotent: Safe to run multiple times and tolerates missing tables.
-- ============================================================================

DO $$
DECLARE
  rec RECORD;
  policy_list TEXT[][] := ARRAY[
    -- AI Workforce Builder (16 tables)
    ARRAY['ai_operations', 'service_role_all_ai_operations'],
    ARRAY['ai_agents', 'service_role_all_ai_agents'],
    ARRAY['ai_agent_versions', 'service_role_all_ai_agent_versions'],
    ARRAY['ai_tools', 'service_role_all_ai_tools'],
    ARRAY['ai_agent_tools', 'service_role_all_ai_agent_tools'],
    ARRAY['ai_conversation_states', 'service_role_all_ai_conversation_states'],
    ARRAY['ai_slot_definitions', 'service_role_all_ai_slot_definitions'],
    ARRAY['ai_handoffs', 'service_role_all_ai_handoffs'],
    ARRAY['ai_test_cases', 'service_role_all_ai_test_cases'],
    ARRAY['ai_test_runs', 'service_role_all_ai_test_runs'],
    ARRAY['ai_red_team_results', 'service_role_all_ai_red_team_results'],
    ARRAY['ai_channel_rules', 'service_role_all_ai_channel_rules'],
    ARRAY['ai_audit_logs', 'service_role_all_ai_audit_logs'],
    ARRAY['ai_knowledge_sources', 'service_role_all_ai_knowledge_sources'],
    ARRAY['ai_agent_knowledge', 'service_role_all_ai_agent_knowledge'],
    ARRAY['ai_workflows', 'service_role_all_ai_workflows'],
    -- AI Execution / Task Runs / Idempotency
    ARRAY['ai_execution_logs', 'service_role_all_ai_execution_logs'],
    ARRAY['ai_task_runs', 'service_role_all_ai_task_runs'],
    ARRAY['ai_tool_idempotency', 'service_role_all_ai_tool_idempotency'],
    -- WhatsApp & Connection Billing
    ARRAY['whatsapp_instances', 'service_role_all_whatsapp_instances'],
    ARRAY['whatsapp_contacts', 'service_role_all_whatsapp_contacts'],
    ARRAY['whatsapp_chats', 'service_role_all_whatsapp_chats'],
    ARRAY['whatsapp_messages', 'service_role_all_whatsapp_messages'],
    ARRAY['whatsapp_cloud_credentials', 'service_role_all_whatsapp_cloud_credentials'],
    ARRAY['connection_pool', 'service_role_all_connection_pool'],
    ARRAY['connection_allocations', 'service_role_all_connection_allocations']
  ];
  i INT;
  tbl TEXT;
  pol TEXT;
BEGIN
  -- 1. Drop known insecure policies and recreate strictly TO service_role
  FOR i IN 1..array_length(policy_list, 1) LOOP
    tbl := policy_list[i][1];
    pol := policy_list[i][2];
    IF to_regclass('public.' || tbl) IS NOT NULL THEN
      EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', pol, tbl);
      EXECUTE format(
        'CREATE POLICY %I ON public.%I FOR ALL TO service_role USING (true) WITH CHECK (true)',
        pol, tbl
      );
    END IF;
  END LOOP;

  -- 2. Dynamically catch ANY remaining policy in public schema named like *service_role*
  --    that is still assigned to PUBLIC (roles = '{public}')
  FOR rec IN
    SELECT schemaname, tablename, policyname
    FROM pg_policies
    WHERE schemaname = 'public'
      AND (lower(policyname) LIKE '%service_role%' OR lower(policyname) LIKE '%service role%')
      AND roles @> ARRAY['public']::name[]
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I.%I', rec.policyname, rec.schemaname, rec.tablename);
    EXECUTE format(
      'CREATE POLICY %I ON %I.%I FOR ALL TO service_role USING (true) WITH CHECK (true)',
      rec.policyname, rec.schemaname, rec.tablename
    );
  END LOOP;

  -- 3. Ensure WAHA columns exist on whatsapp_instances and default to provider = 'waha'
  IF to_regclass('public.whatsapp_instances') IS NOT NULL THEN
    ALTER TABLE public.whatsapp_instances
      ADD COLUMN IF NOT EXISTS provider TEXT DEFAULT 'waha',
      ADD COLUMN IF NOT EXISTS waha_url TEXT,
      ADD COLUMN IF NOT EXISTS waha_api_key TEXT,
      ADD COLUMN IF NOT EXISTS waha_session TEXT DEFAULT 'default';

    UPDATE public.whatsapp_instances
    SET provider = 'waha'
    WHERE provider IS DISTINCT FROM 'waha';
  END IF;
END $$;
