import { Router } from 'express';
import { getSupabaseServer } from '../../lib/supabase-server.js';
import { getWahaClient, invalidateClientCache } from '../waha/client.js';
import wahaRoutes from '../waha/index.js';
import { verifyAuth } from '../../middleware/auth.js';
import { requireTenant } from '../../middleware/tenant.js';
import logger from '../../utils/logger.js';

const router = Router();

// Public health check for WhatsApp WAHA provider
router.get('/health', async (_req, res) => {
  const defaultUrl = process.env.WAHA_DEFAULT_URL || '';
  let wahaReachable = false;

  if (defaultUrl) {
    try {
      const resp = await fetch(`${defaultUrl.replace(/\/$/, '')}/api/sessions`, {
        headers: process.env.WAHA_API_KEY ? { 'X-Api-Key': process.env.WAHA_API_KEY } : {},
        signal: AbortSignal.timeout(3000),
      });
      wahaReachable = resp.ok;
    } catch {
      wahaReachable = false;
    }
  }

  res.json({
    status: 'ok',
    provider: 'waha',
    configured: Boolean(defaultUrl),
    reachable: wahaReachable,
  });
});

// Mount WAHA sub-routes under /api/whatsapp/waha as well for compatibility with frontend apiRequest
router.use('/waha', wahaRoutes);

// All remaining endpoints require auth + tenant context
router.use(verifyAuth, requireTenant);

// ---- Instances CRUD (WAHA-only) ----
router.get('/instances', async (req, res) => {
  try {
    const supabase = getSupabaseServer();
    const { data, error } = await supabase
      .from('whatsapp_instances')
      .select('id, tenant_id, name, status, provider, waha_url, waha_session, phone, jid, created_at, updated_at')
      .eq('tenant_id', req.orgId)
      .order('created_at', { ascending: false });

    if (error) throw error;
    res.json((data || []).map((row) => ({ ...row, provider: 'waha' })));
  } catch (error) {
    logger.error('[WhatsApp WAHA] Erro ao listar instâncias:', error);
    res.status(500).json({ error: 'Erro ao listar instâncias WhatsApp (WAHA)' });
  }
});

router.post('/instances', async (req, res) => {
  try {
    const { name, waha_url, waha_api_key, waha_session } = req.body;
    if (!name || !String(name).trim()) {
      return res.status(400).json({ error: 'Nome da instância é obrigatório' });
    }

    const supabase = getSupabaseServer();
    const payload = {
      tenant_id: req.orgId,
      name: String(name).trim(),
      provider: 'waha',
      status: 'disconnected',
      waha_url: waha_url || process.env.WAHA_DEFAULT_URL || null,
      waha_api_key: waha_api_key || null,
      waha_session: waha_session || 'default',
      updated_at: new Date().toISOString(),
    };

    const { data, error } = await supabase
      .from('whatsapp_instances')
      .insert(payload)
      .select('id, tenant_id, name, status, provider, waha_url, waha_session, phone, jid, created_at, updated_at')
      .single();

    if (error) throw error;
    res.status(201).json(data);
  } catch (error) {
    logger.error('[WhatsApp WAHA] Erro ao criar instância:', error);
    res.status(500).json({ error: error.message || 'Erro ao criar instância WAHA' });
  }
});

router.delete('/instances/:id', async (req, res) => {
  try {
    const supabase = getSupabaseServer();
    const { error } = await supabase
      .from('whatsapp_instances')
      .delete()
      .eq('id', req.params.id)
      .eq('tenant_id', req.orgId);

    if (error) throw error;
    invalidateClientCache(req.params.id);
    res.json({ success: true });
  } catch (error) {
    logger.error('[WhatsApp WAHA] Erro ao remover instância:', error);
    res.status(500).json({ error: 'Erro ao remover instância WAHA' });
  }
});

router.post('/instances/:id/connect', async (req, res) => {
  try {
    const { client } = await getWahaClient(req.params.id, req.orgId);
    const result = await client.startSession();
    res.json({ success: true, data: result });
  } catch (error) {
    logger.error('[WhatsApp WAHA] Erro ao conectar sessão:', error);
    res.status(error.statusCode || 500).json({ error: error.message });
  }
});

router.post('/instances/:id/disconnect', async (req, res) => {
  try {
    const { client } = await getWahaClient(req.params.id, req.orgId);
    const result = await client.logout();
    const supabase = getSupabaseServer();
    await supabase
      .from('whatsapp_instances')
      .update({ status: 'disconnected', updated_at: new Date().toISOString() })
      .eq('id', req.params.id)
      .eq('tenant_id', req.orgId);
    res.json({ success: true, data: result });
  } catch (error) {
    logger.error('[WhatsApp WAHA] Erro ao desconectar sessão:', error);
    res.status(error.statusCode || 500).json({ error: error.message });
  }
});

router.get('/instances/:id/qr', async (req, res) => {
  try {
    const { client } = await getWahaClient(req.params.id, req.orgId);
    const qr = await client.getQRCode();
    res.json({ success: true, qr_code: qr?.value || qr?.data || qr });
  } catch (error) {
    logger.error('[WhatsApp WAHA] Erro ao obter QR Code:', error);
    res.status(error.statusCode || 500).json({ error: error.message });
  }
});

// ---- Chats & Messages (Supabase + WAHA) ----
router.get('/chats', async (req, res) => {
  try {
    const instanceId = req.query.instance_id;
    if (!instanceId) {
      return res.status(400).json({ error: 'instance_id é obrigatório' });
    }

    const supabase = getSupabaseServer();
    const { data: inst } = await supabase
      .from('whatsapp_instances')
      .select('id')
      .eq('id', instanceId)
      .eq('tenant_id', req.orgId)
      .single();

    if (!inst) {
      return res.status(404).json({ error: 'Instância não encontrada' });
    }

    const { data, error } = await supabase
      .from('whatsapp_chats')
      .select('*')
      .eq('instance_id', instanceId)
      .order('last_message_at', { ascending: false, nullsFirst: false })
      .limit(100);

    if (error) throw error;
    res.json(data || []);
  } catch (error) {
    logger.error('[WhatsApp WAHA] Erro ao listar chats:', error);
    res.status(500).json({ error: 'Erro ao listar conversas' });
  }
});

router.post('/chats/ensure', async (req, res) => {
  try {
    const instanceId = req.query.instance_id || req.body.instance_id;
    const { phone, name } = req.body;
    if (!instanceId || !phone) {
      return res.status(400).json({ error: 'instance_id e phone são obrigatórios' });
    }

    const cleanPhone = String(phone).replace(/\D/g, '');
    const chatJid = cleanPhone.includes('@') ? cleanPhone : `${cleanPhone}@c.us`;
    const supabase = getSupabaseServer();

    const { data: existing } = await supabase
      .from('whatsapp_chats')
      .select('*')
      .eq('instance_id', instanceId)
      .eq('chat_jid', chatJid)
      .maybeSingle();

    if (existing) return res.json(existing);

    const { data: created, error } = await supabase
      .from('whatsapp_chats')
      .insert({
        instance_id: instanceId,
        chat_jid: chatJid,
        name: name || cleanPhone,
        phone: cleanPhone,
        is_group: false,
        unread_count: 0,
      })
      .select('*')
      .single();

    if (error) throw error;
    res.status(201).json(created);
  } catch (error) {
    logger.error('[WhatsApp WAHA] Erro ao garantir chat:', error);
    res.status(500).json({ error: 'Erro ao criar/buscar conversa' });
  }
});

router.get('/messages', async (req, res) => {
  try {
    const { chat_id, instance_id } = req.query;
    const limit = Math.min(Number(req.query.limit) || 50, 200);
    if (!chat_id) {
      return res.status(400).json({ error: 'chat_id é obrigatório' });
    }

    const supabase = getSupabaseServer();
    let query = supabase
      .from('whatsapp_messages')
      .select('*')
      .eq('chat_id', chat_id)
      .order('timestamp', { ascending: true })
      .limit(limit);

    if (instance_id) {
      query = query.eq('instance_id', instance_id);
    }

    const { data, error } = await query;
    if (error) throw error;
    res.json(data || []);
  } catch (error) {
    logger.error('[WhatsApp WAHA] Erro ao listar mensagens:', error);
    res.status(500).json({ error: 'Erro ao listar mensagens' });
  }
});

router.post('/messages/send', async (req, res) => {
  try {
    const { instance_id, to, text, message } = req.body;
    const bodyText = text || message;
    if (!instance_id || !to || !bodyText) {
      return res.status(400).json({ error: 'instance_id, to e text são obrigatórios' });
    }

    const { client } = await getWahaClient(instance_id, req.orgId);
    const result = await client.sendText(to, bodyText);
    res.json({ success: true, messageId: result?.id || result?.messageId, data: result });
  } catch (error) {
    logger.error('[WhatsApp WAHA] Erro ao enviar mensagem:', error);
    res.status(error.statusCode || 500).json({ error: error.message });
  }
});

export default router;
