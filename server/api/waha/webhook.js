import crypto from 'crypto';
import { Router } from 'express';
import { getSupabaseServer } from '../../lib/supabase-server.js';
import logger from '../../utils/logger.js';

const router = Router();

function verifyWahaWebhookSecret(req) {
  const configuredSecret = process.env.WAHA_WEBHOOK_SECRET || process.env.WHATSAPP_WEBHOOK_SECRET;
  if (!configuredSecret) {
    return process.env.NODE_ENV !== 'production';
  }
  const provided =
    req.headers['x-waha-webhook-secret'] ||
    req.headers['x-webhook-secret'] ||
    req.query?.secret ||
    '';
  if (!provided || typeof provided !== 'string') return false;
  const a = Buffer.from(configuredSecret);
  const b = Buffer.from(provided);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

router.post('/:instanceId', async (req, res) => {
  if (!verifyWahaWebhookSecret(req)) {
    logger.warn('WAHA Webhook: assinatura/segredo inválido', { instanceId: req.params.instanceId });
    return res.status(401).json({ error: 'Unauthorized webhook' });
  }

  res.sendStatus(200);

  try {
    const { instanceId } = req.params;
    const body = req.body;

    const event = body.event;
    const data = body.payload || body.data;

    if (!event || !data) {
      logger.warn('WAHA Webhook: payload inválido', { body });
      return;
    }

    const supabase = getSupabaseServer();
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      instanceId || ''
    );

    let instance = null;
    if (isUuid) {
      const { data: byId } = await supabase
        .from('whatsapp_instances')
        .select('id, tenant_id')
        .eq('id', instanceId)
        .maybeSingle();
      instance = byId;
    } else {
      const sessionName = body.session || instanceId;
      const { data: bySession } = await supabase
        .from('whatsapp_instances')
        .select('id, tenant_id')
        .eq('waha_session', sessionName)
        .limit(1)
        .maybeSingle();
      instance = bySession;
    }

    if (!instance) {
      logger.warn(`WAHA Webhook: instância não encontrada: ${instanceId}`);
      return;
    }

    switch (event) {
      case 'message':
      case 'message.any':
        await handleIncomingMessage(instance, data);
        break;
      case 'message.revoked':
        await handleRevokedMessage(instance, data);
        break;
      case 'message.ack':
        await handleMessageAck(instance, data);
        break;
      case 'chat':
        await handleChatUpdate(instance, data);
        break;
      case 'presence':
        break;
      case 'session.status':
        await handleSessionStatus(instance, data);
        break;
      default:
        logger.debug(`WAHA Webhook: evento não tratado: ${event}`);
    }
  } catch (error) {
    logger.error('Erro ao processar webhook WAHA:', error);
  }
});

async function handleIncomingMessage(instance, data) {
  const supabase = getSupabaseServer();
  const msg = data;
  const fromMe = msg.fromMe === true;

  const chatJid = msg.chatId || (fromMe ? msg.to : msg.from);
  const senderPhone = fromMe ? msg.to : msg.from;
  const senderName = msg.sender?.pushname || msg.sender?.name || senderPhone;

  let chatResult = await supabase.rpc('upsert_chat_from_cloud', {
    p_instance_id: instance.id,
    p_chat_jid: chatJid,
    p_name: senderName,
  }).then(() => {
    return supabase
      .from('whatsapp_chats')
      .select('id')
      .eq('instance_id', instance.id)
      .eq('chat_jid', chatJid)
      .single();
  });

  const chatId = chatResult?.data?.id;
  if (!chatId) return;

  const type = resolveMessageType(msg.type);
  const content = extractMessageContent(msg);
  const mediaUrl = extractMediaUrl(msg);

  const msgTimestamp = new Date((msg.timestamp || Math.floor(Date.now() / 1000)) * 1000).toISOString();

  await supabase.from('whatsapp_messages').insert({
    instance_id: instance.id,
    chat_id: chatId,
    message_id: msg.id,
    sender_phone: senderPhone,
    sender_name: senderName,
    is_from_me: fromMe,
    is_group: chatJid.includes('@g.us'),
    type,
    content,
    media_url: mediaUrl,
    timestamp: msgTimestamp,
  });

  let nextUnread = 0;
  if (!fromMe) {
    const { data: currentUnread } = await supabase.rpc('get_unread_count', { p_chat_id: chatId });
    nextUnread = (Number(currentUnread) || 0) + 1;
  }

  await supabase
    .from('whatsapp_chats')
    .update({
      last_message: content?.substring(0, 255) || '',
      last_message_at: msgTimestamp,
      unread_count: nextUnread,
    })
    .eq('id', chatId);
}

async function handleRevokedMessage(instance, data) {
  const supabase = getSupabaseServer();
  const messageId = data.id;
  
  await supabase
    .from('whatsapp_messages')
    .update({ type: 'revoked', content: '[Mensagem apagada]' })
    .eq('instance_id', instance.id)
    .eq('message_id', messageId);
}

async function handleMessageAck(instance, data) {
  const supabase = getSupabaseServer();
  const messageId = data.id;
  const ack = data.ack;

  const statusMap = {
    0: 'sent',
    1: 'sent',
    2: 'delivered',
    3: 'read',
  };

  const status = statusMap[ack] || 'sent';

  await supabase
    .from('whatsapp_messages')
    .update({ delivery_status: status })
    .eq('instance_id', instance.id)
    .eq('message_id', messageId);
}

async function handleChatUpdate(instance, data) {
  const supabase = getSupabaseServer();
  const chat = data;

  await supabase.rpc('upsert_chat_from_cloud', {
    p_instance_id: instance.id,
    p_chat_jid: chat.id,
    p_name: chat.name || chat.pushname || chat.id,
  });
}

async function handleSessionStatus(instance, data) {
  const supabase = getSupabaseServer();
  const status = data.status;

  await supabase
    .from('whatsapp_instances')
    .update({ 
      status: mapSessionStatus(status),
      phone: data.phone || null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', instance.id);
}

function mapSessionStatus(status) {
  const map = {
    'STARTING': 'connecting',
    'SCAN_QR_CODE': 'qr_pending',
    'WORKING': 'connected',
    'FAILED': 'disconnected',
    'UNPAIRED': 'disconnected',
    'UNPAIRED_IDLE': 'disconnected',
  };
  return map[status] || 'disconnected';
}

function resolveMessageType(type) {
  const map = {
    'text': 'text',
    'image': 'image',
    'video': 'video',
    'audio': 'audio',
    'document': 'document',
    'sticker': 'sticker',
    'location': 'location',
    'contact': 'contact',
    'ptt': 'audio',
    'calls': 'call',
  };
  return map[type] || 'unknown';
}

function extractMessageContent(msg) {
  switch (msg.type) {
    case 'text': return msg.body || '';
    case 'image': return msg.caption || '';
    case 'video': return msg.caption || '';
    case 'audio': return '';
    case 'document': return msg.caption || msg.filename || '';
    case 'sticker': return '';
    case 'location': return `${msg.lat}, ${msg.lng}`;
    case 'contact': return JSON.stringify(msg.contact || {});
    default: return '';
  }
}

function extractMediaUrl(msg) {
  return msg.mediaUrl || msg.url || msg.file || null;
}

export default router;