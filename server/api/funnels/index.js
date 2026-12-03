import crypto from 'node:crypto';
import express from 'express';
import { z } from 'zod';
import { getSupabaseServer } from '../../lib/supabase-server.js';
import { verifyAuth } from '../../middleware/auth.js';
import { requireTenant } from '../../middleware/tenant.js';
import { createTypebot, publishTypebot, typebotPublicUrl } from '../../services/typebot/client.js';
import { buildTypebotSSOUrl } from '../../services/typebot/sso.js';

const router = express.Router();
const supabase = getSupabaseServer;
const funnelSchema = z.object({
  title: z.string().min(3).max(160),
  slug: z.string().min(3).max(100).regex(/^[a-z0-9-]+$/),
  kind: z.enum(['funnel', 'quiz']).default('funnel'),
  property_id: z.string().uuid().nullable().optional(),
  quiz_campaign_id: z.string().uuid().nullable().optional(),
  metadata: z.record(z.any()).optional().default({}),
});

router.get('/sso', verifyAuth, requireTenant, async (req, res) => {
  try {
    const funnelId = req.query.funnel_id ? z.string().uuid().parse(req.query.funnel_id) : null;
    const builderUrl = process.env.TYPEBOT_BUILDER_URL;
    if (!builderUrl) return res.status(503).json({ error: 'TYPEBOT_BUILDER_URL não configurado.' });
    if (funnelId) {
      const { data: funnel } = await supabase().from('funnel_bots').select('id,typebot_id').eq('id', funnelId).eq('organization_id', req.orgId).maybeSingle();
      if (!funnel) return res.status(404).json({ error: 'Funil não encontrado nesta organização.' });
    }
    const url = buildTypebotSSOUrl({ builderUrl, user: req.user, organizationId: req.orgId, funnelId });
    res.json({ url });
  } catch (error) {
    res.status(error instanceof z.ZodError ? 400 : 503).json({ error: error.message || 'SSO do Typebot indisponível.' });
  }
});

router.get('/', verifyAuth, requireTenant, async (req, res) => {
  const { data, error } = await supabase()
    .from('funnel_bots').select('*').eq('organization_id', req.orgId)
    .neq('status', 'archived').order('created_at', { ascending: false });
  if (error) return res.status(500).json({ error: 'Não foi possível carregar os funis.' });
  res.json({ funnels: data || [] });
});

router.post('/', verifyAuth, requireTenant, async (req, res) => {
  const parsed = funnelSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Dados do funil inválidos.', details: parsed.error.flatten() });

  try {
    const db = supabase();
    if (parsed.data.property_id) {
      const { data: property } = await db.from('properties').select('id').eq('id', parsed.data.property_id).eq('organization_id', req.orgId).maybeSingle();
      if (!property) return res.status(404).json({ error: 'Imóvel não encontrado nesta organização.' });
    }
    const typebot = await createTypebot({ title: parsed.data.title, flow: { metadata: parsed.data.metadata } });
    const typebotId = typebot.id || typebot.typebotId;
    const { data, error } = await db.from('funnel_bots').insert({
      ...parsed.data,
      organization_id: req.orgId,
      created_by: req.user.id,
      typebot_id: typebotId,
      public_url: typebotPublicUrl(typebotId),
    }).select().single();
    if (error) throw error;
    res.status(201).json({ funnel: data });
  } catch (error) {
    const status = error.code === 'TYPEBOT_NOT_CONFIGURED' ? 503 : 500;
    res.status(status).json({ error: error.message || 'Não foi possível criar o funil.' });
  }
});

router.post('/webhook', async (req, res) => {
  const signature = req.get('x-imobzy-signature');
  const secret = process.env.TYPEBOT_WEBHOOK_SECRET;
  const rawBody = req.asgardRawBody || JSON.stringify(req.body || {});
  if (!secret || !signature) return res.status(401).json({ error: 'Webhook não autorizado.' });
  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  const valid = signature.length === expected.length && crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
  if (!valid) return res.status(401).json({ error: 'Assinatura inválida.' });
  const payload = req.body;
  if (!payload || typeof payload !== 'object') return res.status(400).json({ error: 'Payload inválido.' });
  const eventKey = String(payload.eventId || payload.id || crypto.createHash('sha256').update(rawBody).digest('hex'));
  const db = supabase();
  const { error } = await db.from('funnel_webhook_events').insert({ event_key: eventKey, event_type: String(payload.type || 'result'), payload, status: 'received' });
  if (error?.code === '23505') return res.status(202).json({ accepted: true, duplicate: true });
  if (error) return res.status(500).json({ error: 'Não foi possível registrar o evento.' });
  res.status(202).json({ accepted: true });
});

router.post('/:id/publish', verifyAuth, requireTenant, async (req, res) => {
  try {
    const db = supabase();
    const { data: funnel, error: lookupError } = await db.from('funnel_bots').select('*').eq('id', req.params.id).eq('organization_id', req.orgId).single();
    if (lookupError || !funnel) return res.status(404).json({ error: 'Funil não encontrado.' });
    if (!funnel.typebot_id) return res.status(400).json({ error: 'Funil ainda não possui um Typebot associado.' });
    const published = await publishTypebot(funnel.typebot_id);
    const { data, error } = await db.from('funnel_bots').update({ status: 'active', published_version: published.version || null, updated_at: new Date().toISOString() }).eq('id', funnel.id).eq('organization_id', req.orgId).select().single();
    if (error) throw error;
    res.json({ funnel: data });
  } catch (error) {
    res.status(error.code === 'TYPEBOT_NOT_CONFIGURED' ? 503 : 500).json({ error: error.message || 'Não foi possível publicar o funil.' });
  }
});

export default router;
