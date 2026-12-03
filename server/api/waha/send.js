import { Router } from 'express';
import { getWahaClient, invalidateClientCache } from './client.js';
import { getSupabaseServer } from '../../lib/supabase-server.js';
import { whatsappSendLimiter } from '../../middleware/rateLimit.js';
import logger from '../../utils/logger.js';

const router = Router();

// Apply rate limiting to all send endpoints
router.use(whatsappSendLimiter);

router.post('/text/:instanceId', async (req, res) => {
  try {
    const { to, message } = req.body;
    if (!to || !message) {
      return res.status(400).json({ error: 'to e message obrigatórios' });
    }

    const { client } = await getWahaClient(req.params.instanceId, req.orgId);
    const result = await client.sendText(to, message);

    await saveOutboundMessage(req.params.instanceId, to, 'text', message, result);

    res.json({ success: true, messageId: result?.id || result?.messageId });
  } catch (error) {
    logger.error('Erro ao enviar mensagem WAHA:', error);
    res.status(500).json({ error: error.message });
  }
});

router.post('/image/:instanceId', async (req, res) => {
  try {
    const { to, imageUrl, caption } = req.body;
    if (!to || !imageUrl) {
      return res.status(400).json({ error: 'to e imageUrl obrigatórios' });
    }

    const { client } = await getWahaClient(req.params.instanceId, req.orgId);
    const result = await client.sendImage(to, imageUrl, caption);

    await saveOutboundMessage(req.params.instanceId, to, 'image', caption || '', result);

    res.json({ success: true, messageId: result?.id || result?.messageId });
  } catch (error) {
    logger.error('Erro ao enviar imagem WAHA:', error);
    res.status(500).json({ error: error.message });
  }
});

router.post('/video/:instanceId', async (req, res) => {
  try {
    const { to, videoUrl, caption } = req.body;
    if (!to || !videoUrl) {
      return res.status(400).json({ error: 'to e videoUrl obrigatórios' });
    }

    const { client } = await getWahaClient(req.params.instanceId, req.orgId);
    const result = await client.sendVideo(to, videoUrl, caption);

    await saveOutboundMessage(req.params.instanceId, to, 'video', caption || '', result);

    res.json({ success: true, messageId: result?.id || result?.messageId });
  } catch (error) {
    logger.error('Erro ao enviar vídeo WAHA:', error);
    res.status(500).json({ error: error.message });
  }
});

router.post('/document/:instanceId', async (req, res) => {
  try {
    const { to, documentUrl, filename, caption } = req.body;
    if (!to || !documentUrl) {
      return res.status(400).json({ error: 'to e documentUrl obrigatórios' });
    }

    const { client } = await getWahaClient(req.params.instanceId, req.orgId);
    const result = await client.sendDocument(to, documentUrl, filename, caption);

    await saveOutboundMessage(req.params.instanceId, to, 'document', caption || filename || '', result);

    res.json({ success: true, messageId: result?.id || result?.messageId });
  } catch (error) {
    logger.error('Erro ao enviar documento WAHA:', error);
    res.status(500).json({ error: error.message });
  }
});

router.post('/audio/:instanceId', async (req, res) => {
  try {
    const { to, audioUrl } = req.body;
    if (!to || !audioUrl) {
      return res.status(400).json({ error: 'to e audioUrl obrigatórios' });
    }

    const { client } = await getWahaClient(req.params.instanceId, req.orgId);
    const result = await client.sendAudio(to, audioUrl);

    await saveOutboundMessage(req.params.instanceId, to, 'audio', '', result);

    res.json({ success: true, messageId: result?.id || result?.messageId });
  } catch (error) {
    logger.error('Erro ao enviar áudio WAHA:', error);
    res.status(500).json({ error: error.message });
  }
});

router.post('/location/:instanceId', async (req, res) => {
  try {
    const { to, latitude, longitude, address } = req.body;
    if (!to || !latitude || !longitude) {
      return res.status(400).json({ error: 'to, latitude e longitude obrigatórios' });
    }

    const { client } = await getWahaClient(req.params.instanceId, req.orgId);
    const result = await client.sendLocation(to, latitude, longitude, address);

    await saveOutboundMessage(req.params.instanceId, to, 'location', address || '', result);

    res.json({ success: true, messageId: result?.id || result?.messageId });
  } catch (error) {
    logger.error('Erro ao enviar localização WAHA:', error);
    res.status(500).json({ error: error.message });
  }
});

router.post('/contact/:instanceId', async (req, res) => {
  try {
    const { to, contact } = req.body;
    if (!to || !contact) {
      return res.status(400).json({ error: 'to e contact obrigatórios' });
    }

    const { client } = await getWahaClient(req.params.instanceId, req.orgId);
    const result = await client.sendContact(to, contact);

    await saveOutboundMessage(req.params.instanceId, to, 'contact', JSON.stringify(contact), result);

    res.json({ success: true, messageId: result?.id || result?.messageId });
  } catch (error) {
    logger.error('Erro ao enviar contato WAHA:', error);
    res.status(500).json({ error: error.message });
  }
});

router.get('/chats/:instanceId', async (req, res) => {
  try {
    const { client } = await getWahaClient(req.params.instanceId, req.orgId);
    const result = await client.getChats();
    res.json({ success: true, data: result });
  } catch (error) {
    logger.error('Erro ao buscar chats WAHA:', error);
    res.status(500).json({ error: error.message });
  }
});

router.get('/messages/:instanceId/:chatId', async (req, res) => {
  try {
    const { client } = await getWahaClient(req.params.instanceId, req.orgId);
    const limit = parseInt(req.query.limit) || 50;
    const result = await client.getMessages(req.params.chatId, limit);
    res.json({ success: true, data: result });
  } catch (error) {
    logger.error('Erro ao buscar mensagens WAHA:', error);
    res.status(500).json({ error: error.message });
  }
});

router.post('/read/:instanceId', async (req, res) => {
  try {
    const { chatId } = req.body;
    if (!chatId) {
      return res.status(400).json({ error: 'chatId obrigatório' });
    }

    const { client } = await getWahaClient(req.params.instanceId, req.orgId);
    const result = await client.markAsRead(chatId);
    res.json({ success: true, data: result });
  } catch (error) {
    logger.error('Erro ao marcar como lido WAHA:', error);
    res.status(500).json({ error: error.message });
  }
});

router.post('/session/start/:instanceId', async (req, res) => {
  try {
    const { client } = await getWahaClient(req.params.instanceId, req.orgId);
    const result = await client.startSession();
    res.json({ success: true, data: result });
  } catch (error) {
    logger.error('Erro ao iniciar sessão WAHA:', error);
    res.status(500).json({ error: error.message });
  }
});

router.post('/session/logout/:instanceId', async (req, res) => {
  try {
    const { client } = await getWahaClient(req.params.instanceId, req.orgId);
    const result = await client.logout();
    res.json({ success: true, data: result });
  } catch (error) {
    logger.error('Erro ao fazer logout WAHA:', error);
    res.status(500).json({ error: error.message });
  }
});

router.get('/session/qr/:instanceId', async (req, res) => {
  try {
    const { client } = await getWahaClient(req.params.instanceId, req.orgId);
    const result = await client.getQRCode();
    res.json({ success: true, data: result });
  } catch (error) {
    logger.error('Erro ao buscar QR Code WAHA:', error);
    res.status(500).json({ error: error.message });
  }
});

router.get('/session/status/:instanceId', async (req, res) => {
  try {
    const { client } = await getWahaClient(req.params.instanceId, req.orgId);
    const result = await client.getStatus();
    res.json({ success: true, data: result });
  } catch (error) {
    logger.error('Erro ao buscar status WAHA:', error);
    res.status(500).json({ error: error.message });
  }
});

async function saveOutboundMessage(instanceId, to, type, content, result) {
  try {
    const supabase = getSupabaseServer();
    const messageId =
      typeof result?.id === 'object'
        ? result.id?._serialized || result.id?.id
        : result?.id || result?.messageId;

    const normalizedJid = String(to || '').includes('@')
      ? String(to)
      : `${String(to || '').replace(/\D/g, '')}@c.us`;

    let { data: chat } = await supabase
      .from('whatsapp_chats')
      .select('id')
      .eq('instance_id', instanceId)
      .eq('chat_jid', normalizedJid)
      .maybeSingle();

    if (!chat) {
      const { data: created } = await supabase
        .from('whatsapp_chats')
        .insert({
          instance_id: instanceId,
          chat_jid: normalizedJid,
          name: normalizedJid.split('@')[0],
          phone: normalizedJid.split('@')[0],
          is_group: normalizedJid.includes('@g.us'),
          unread_count: 0,
        })
        .select('id')
        .single();
      chat = created;
    }

    if (!chat) return;

    if (messageId) {
      await supabase.from('whatsapp_messages').insert({
        instance_id: instanceId,
        chat_id: chat.id,
        message_id: String(messageId),
        sender_phone: normalizedJid,
        sender_name: '',
        is_from_me: true,
        is_group: normalizedJid.includes('@g.us'),
        type,
        content: content?.substring(0, 5000) || '',
        delivery_status: 'sent',
        timestamp: new Date().toISOString(),
      });
    }

    await supabase
      .from('whatsapp_chats')
      .update({
        last_message: content?.substring(0, 255) || '',
        last_message_at: new Date().toISOString(),
      })
      .eq('id', chat.id);
  } catch (error) {
    logger.error('Erro ao salvar mensagem outbound WAHA:', error);
  }
}

export default router;