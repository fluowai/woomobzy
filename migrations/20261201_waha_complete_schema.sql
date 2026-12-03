-- ============================================================================
-- Migration: 20261201_waha_complete_schema.sql
-- Purpose: Ensure complete WAHA schema, indexes, RPC functions
--          (upsert_chat_from_cloud, get_unread_count) and service_role grants.
-- Idempotent: Safe to run multiple times.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.whatsapp_instances (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'disconnected',
  provider TEXT NOT NULL DEFAULT 'waha',
  waha_url TEXT,
  waha_api_key TEXT,
  waha_session TEXT DEFAULT 'default',
  phone TEXT,
  jid TEXT,
  qr_code TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.whatsapp_instances
  ADD COLUMN IF NOT EXISTS provider TEXT DEFAULT 'waha',
  ADD COLUMN IF NOT EXISTS waha_url TEXT,
  ADD COLUMN IF NOT EXISTS waha_api_key TEXT,
  ADD COLUMN IF NOT EXISTS waha_session TEXT DEFAULT 'default',
  ADD COLUMN IF NOT EXISTS phone TEXT,
  ADD COLUMN IF NOT EXISTS jid TEXT,
  ADD COLUMN IF NOT EXISTS qr_code TEXT;

CREATE TABLE IF NOT EXISTS public.whatsapp_chats (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  instance_id UUID NOT NULL REFERENCES public.whatsapp_instances(id) ON DELETE CASCADE,
  chat_jid TEXT NOT NULL,
  name TEXT,
  phone TEXT,
  is_group BOOLEAN NOT NULL DEFAULT FALSE,
  last_message TEXT,
  last_message_at TIMESTAMPTZ,
  unread_count INTEGER NOT NULL DEFAULT 0,
  avatar_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (instance_id, chat_jid)
);

CREATE TABLE IF NOT EXISTS public.whatsapp_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  instance_id UUID NOT NULL REFERENCES public.whatsapp_instances(id) ON DELETE CASCADE,
  chat_id UUID NOT NULL REFERENCES public.whatsapp_chats(id) ON DELETE CASCADE,
  message_id TEXT,
  sender_phone TEXT,
  sender_name TEXT,
  is_from_me BOOLEAN NOT NULL DEFAULT FALSE,
  is_group BOOLEAN NOT NULL DEFAULT FALSE,
  type TEXT NOT NULL DEFAULT 'text',
  content TEXT,
  media_url TEXT,
  delivery_status TEXT DEFAULT 'sent',
  timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.whatsapp_messages
  ADD COLUMN IF NOT EXISTS delivery_status TEXT DEFAULT 'sent',
  ADD COLUMN IF NOT EXISTS media_url TEXT;

-- Indexes for fast WAHA webhook & inbox queries
CREATE INDEX IF NOT EXISTS idx_whatsapp_instances_tenant_provider
  ON public.whatsapp_instances (tenant_id, provider);
CREATE INDEX IF NOT EXISTS idx_whatsapp_instances_waha_session
  ON public.whatsapp_instances (waha_session);
CREATE INDEX IF NOT EXISTS idx_whatsapp_chats_instance_jid
  ON public.whatsapp_chats (instance_id, chat_jid);
CREATE INDEX IF NOT EXISTS idx_whatsapp_chats_last_msg
  ON public.whatsapp_chats (instance_id, last_message_at DESC);
CREATE INDEX IF NOT EXISTS idx_whatsapp_messages_chat_ts
  ON public.whatsapp_messages (chat_id, timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_whatsapp_messages_instance_msgid
  ON public.whatsapp_messages (instance_id, message_id);

-- RPC: upsert_chat_from_cloud (used by WAHA webhook handler)
CREATE OR REPLACE FUNCTION public.upsert_chat_from_cloud(
  p_instance_id UUID,
  p_chat_jid TEXT,
  p_name TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_chat_id UUID;
  v_phone TEXT;
  v_is_group BOOLEAN;
BEGIN
  v_is_group := COALESCE(p_chat_jid LIKE '%@g.us', FALSE);
  v_phone := split_part(COALESCE(p_chat_jid, ''), '@', 1);

  INSERT INTO public.whatsapp_chats (
    instance_id, chat_jid, name, phone, is_group, updated_at
  )
  VALUES (
    p_instance_id,
    p_chat_jid,
    COALESCE(NULLIF(trim(p_name), ''), v_phone, p_chat_jid),
    v_phone,
    v_is_group,
    NOW()
  )
  ON CONFLICT (instance_id, chat_jid)
  DO UPDATE SET
    name = COALESCE(NULLIF(trim(EXCLUDED.name), ''), public.whatsapp_chats.name),
    updated_at = NOW()
  RETURNING id INTO v_chat_id;

  RETURN v_chat_id;
END;
$$;

-- RPC: get_unread_count (used by WAHA webhook handler)
CREATE OR REPLACE FUNCTION public.get_unread_count(p_chat_id UUID)
RETURNS INTEGER
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT COALESCE(unread_count, 0)
  FROM public.whatsapp_chats
  WHERE id = p_chat_id;
$$;

-- Grants for service_role (backend API) & authenticated (RLS-protected)
GRANT ALL ON TABLE public.whatsapp_instances TO service_role;
GRANT ALL ON TABLE public.whatsapp_chats TO service_role;
GRANT ALL ON TABLE public.whatsapp_messages TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.whatsapp_instances TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.whatsapp_chats TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.whatsapp_messages TO authenticated;
GRANT EXECUTE ON FUNCTION public.upsert_chat_from_cloud(UUID, TEXT, TEXT) TO service_role, authenticated;
GRANT EXECUTE ON FUNCTION public.get_unread_count(UUID) TO service_role, authenticated;

