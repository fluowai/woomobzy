import { Router } from 'express';
import { getSupabaseServer } from '../../lib/supabase-server.js';
import { validateWahaCredentials, invalidateClientCache } from './client.js';
import logger from '../../utils/logger.js';

const router = Router();

router.post('/', async (req, res) => {
  try {
    const { instanceId, wahaUrl, wahaApiKey, wahaSession } = req.body;
    const tenantId = req.orgId;

    if (!instanceId || !wahaUrl) {
      return res.status(400).json({ error: 'Campos obrigatórios: instanceId, wahaUrl' });
    }

    const validation = await validateWahaCredentials({ 
      wahaUrl, 
      apiKey: wahaApiKey, 
      session: wahaSession || 'default' 
    });
    
    if (!validation.valid) {
      return res.status(400).json({ error: `Credenciais WAHA inválidas: ${validation.error}` });
    }

    const supabase = getSupabaseServer();

    const { data: existing } = await supabase
      .from('whatsapp_instances')
      .select('id')
      .eq('id', instanceId)
      .eq('tenant_id', tenantId)
      .single();

    if (!existing) {
      return res.status(404).json({ error: 'Instância não encontrada ou não pertence a esta organização' });
    }

    const payload = {
      provider: 'waha',
      waha_url: wahaUrl,
      waha_api_key: wahaApiKey || null,
      waha_session: wahaSession || 'default',
      status: validation.status || 'connecting',
      phone: validation.phone || null,
      updated_at: new Date().toISOString(),
    };

    const { data, error } = await supabase
      .from('whatsapp_instances')
      .update(payload)
      .eq('id', instanceId)
      .eq('tenant_id', tenantId)
      .select()
      .single();

    if (error) throw error;

    invalidateClientCache(instanceId);

    res.json({
      success: true,
      data: {
        id: data.id,
        provider: data.provider,
        wahaUrl: data.waha_url,
        wahaSession: data.waha_session,
        phone: data.phone,
        status: data.status,
      },
    });
  } catch (error) {
    logger.error('Erro ao salvar credenciais WAHA:', error);
    res.status(500).json({ error: error.message || 'Erro ao salvar credenciais' });
  }
});

router.get('/:instanceId', async (req, res) => {
  try {
    const supabase = getSupabaseServer();
    const { data, error } = await supabase
      .from('whatsapp_instances')
      .select('id, name, provider, waha_url, waha_session, status, phone, created_at, updated_at')
      .eq('id', req.params.instanceId)
      .eq('tenant_id', req.orgId)
      .single();

    if (error || !data) {
      return res.status(404).json({ error: 'Instância não encontrada' });
    }

    if (data.provider !== 'waha') {
      return res.status(400).json({ error: 'Instância não é do tipo WAHA' });
    }

    res.json({ success: true, data });
  } catch (error) {
    logger.error('Erro ao buscar credenciais WAHA:', error);
    res.status(500).json({ error: error.message });
  }
});

router.delete('/:instanceId', async (req, res) => {
  try {
    const supabase = getSupabaseServer();
    const { error } = await supabase
      .from('whatsapp_instances')
      .update({
        provider: 'waha',
        waha_url: null,
        waha_api_key: null,
        waha_session: null,
        status: 'disconnected',
      })
      .eq('id', req.params.instanceId)
      .eq('tenant_id', req.orgId);

    if (error) throw error;

    invalidateClientCache(req.params.instanceId);

    res.json({ success: true });
  } catch (error) {
    logger.error('Erro ao remover credenciais WAHA:', error);
    res.status(500).json({ error: error.message });
  }
});

router.post('/validate', async (req, res) => {
  try {
    const { wahaUrl, wahaApiKey, wahaSession } = req.body;
    if (!wahaUrl) {
      return res.status(400).json({ error: 'wahaUrl obrigatório' });
    }
    const result = await validateWahaCredentials({ 
      wahaUrl, 
      apiKey: wahaApiKey, 
      session: wahaSession || 'default' 
    });
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;