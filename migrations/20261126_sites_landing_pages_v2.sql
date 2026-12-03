-- Atualização incremental do construtor de sites e landing pages.
-- Compatível com registros existentes; não altera URLs nem apaga dados.

ALTER TABLE sites
  ADD COLUMN IF NOT EXISTS project_type TEXT NOT NULL DEFAULT 'institutional'
    CHECK (project_type IN ('institutional', 'campaign', 'catalog', 'freeform')),
  ADD COLUMN IF NOT EXISTS content_source TEXT NOT NULL DEFAULT 'native'
    CHECK (content_source IN ('native', 'pages_cms', 'payload', 'puck', 'grapesjs')),
  ADD COLUMN IF NOT EXISTS active_publication_id UUID,
  ADD COLUMN IF NOT EXISTS preview_token_hash TEXT;

ALTER TABLE site_pages
  ADD COLUMN IF NOT EXISTS editor_type TEXT NOT NULL DEFAULT 'native'
    CHECK (editor_type IN ('native', 'puck', 'grapesjs')),
  ADD COLUMN IF NOT EXISTS content_source TEXT NOT NULL DEFAULT 'native'
    CHECK (content_source IN ('native', 'pages_cms', 'payload')),
  ADD COLUMN IF NOT EXISTS document JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS seo JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS version INTEGER NOT NULL DEFAULT 1;

CREATE TABLE IF NOT EXISTS site_revisions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  site_id UUID NOT NULL REFERENCES sites(id) ON DELETE CASCADE,
  revision_number INTEGER NOT NULL,
  created_by UUID REFERENCES auth.users(id),
  snapshot JSONB NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'building', 'published', 'failed', 'restored')),
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(site_id, revision_number)
);

CREATE TABLE IF NOT EXISTS site_publications (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  site_id UUID NOT NULL REFERENCES sites(id) ON DELETE CASCADE,
  revision_id UUID NOT NULL REFERENCES site_revisions(id) ON DELETE RESTRICT,
  version INTEGER NOT NULL,
  artifact_url TEXT,
  status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('published', 'failed', 'rolled_back')),
  published_by UUID REFERENCES auth.users(id),
  published_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  error_message TEXT,
  UNIQUE(site_id, version)
);

CREATE TABLE IF NOT EXISTS site_domains (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  site_id UUID NOT NULL REFERENCES sites(id) ON DELETE CASCADE,
  hostname TEXT NOT NULL,
  verification_token TEXT,
  verification_status TEXT NOT NULL DEFAULT 'pending' CHECK (verification_status IN ('pending', 'verified', 'failed')),
  https_status TEXT NOT NULL DEFAULT 'pending' CHECK (https_status IN ('pending', 'active', 'failed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(hostname)
);

CREATE TABLE IF NOT EXISTS site_media (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  site_id UUID REFERENCES sites(id) ON DELETE CASCADE,
  storage_path TEXT NOT NULL,
  public_url TEXT,
  alt_text TEXT NOT NULL DEFAULT '',
  mime_type TEXT,
  size_bytes BIGINT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS landing_page_revisions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  landing_page_id UUID NOT NULL REFERENCES landing_pages(id) ON DELETE CASCADE,
  revision_number INTEGER NOT NULL,
  created_by UUID REFERENCES auth.users(id),
  snapshot JSONB NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'failed', 'restored')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(landing_page_id, revision_number)
);

CREATE INDEX IF NOT EXISTS idx_landing_page_revisions_page ON landing_page_revisions(landing_page_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_site_revisions_site_created ON site_revisions(site_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_site_publications_site_published ON site_publications(site_id, published_at DESC);
CREATE INDEX IF NOT EXISTS idx_site_domains_org ON site_domains(organization_id);
CREATE INDEX IF NOT EXISTS idx_site_media_org ON site_media(organization_id);

ALTER TABLE site_revisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE site_publications ENABLE ROW LEVEL SECURITY;
ALTER TABLE site_domains ENABLE ROW LEVEL SECURITY;
ALTER TABLE site_media ENABLE ROW LEVEL SECURITY;
ALTER TABLE landing_page_revisions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "site_revisions_tenant" ON site_revisions;
CREATE POLICY "site_revisions_tenant" ON site_revisions FOR ALL USING (
  site_id IN (SELECT id FROM sites WHERE organization_id::text = auth.uid()::text)
);
DROP POLICY IF EXISTS "site_publications_tenant" ON site_publications;
CREATE POLICY "site_publications_tenant" ON site_publications FOR ALL USING (
  site_id IN (SELECT id FROM sites WHERE organization_id::text = auth.uid()::text)
);
DROP POLICY IF EXISTS "landing_page_revisions_tenant" ON landing_page_revisions;
CREATE POLICY "landing_page_revisions_tenant" ON landing_page_revisions FOR ALL USING (
  landing_page_id IN (SELECT id FROM landing_pages WHERE organization_id::text = auth.uid()::text)
);

NOTIFY pgrst, 'reload schema';
