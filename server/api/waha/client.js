import { getSupabaseServer } from '../../lib/supabase-server.js';
import { assertSafeExternalUrl } from '../../lib/ssrf-guard.js';
import logger from '../../utils/logger.js';

const clientCache = new Map();
const CACHE_TTL = 10 * 60 * 1000;
const cacheTimestamps = new Map();

function isCacheValid(key) {
  const ts = cacheTimestamps.get(key);
  return ts && Date.now() - ts < CACHE_TTL;
}

function getAllowedWahaHosts() {
  const hosts = [];
  if (process.env.WAHA_DEFAULT_URL) {
    try {
      hosts.push(new URL(process.env.WAHA_DEFAULT_URL).hostname);
    } catch {
      // ignore invalid env url
    }
  }
  hosts.push('waha'); // Docker compose internal WAHA service
  return hosts;
}

function normalizeWahaChatId(to) {
  const raw = String(to || '').trim();
  if (!raw) return raw;
  if (raw.includes('@')) return raw;
  const digits = raw.replace(/\D/g, '');
  if (!digits) return raw;
  return `${digits}@c.us`;
}

export function invalidateClientCache(instanceId) {
  clientCache.delete(instanceId);
  cacheTimestamps.delete(instanceId);
}

export async function getWahaClient(instanceId, tenantId = null) {
  const cacheKey = tenantId ? `${tenantId}:${instanceId}` : instanceId;
  if (clientCache.has(cacheKey) && isCacheValid(cacheKey)) {
    return clientCache.get(cacheKey);
  }

  const supabase = getSupabaseServer();
  let query = supabase
    .from('whatsapp_instances')
    .select('id, tenant_id, name, waha_url, waha_api_key, waha_session, provider')
    .eq('id', instanceId);

  if (tenantId) {
    query = query.eq('tenant_id', tenantId);
  }

  const { data: cred, error } = await query.single();

  if (error || !cred) {
    throw new Error(`Instância WAHA não encontrada: ${instanceId}`);
  }

  const rawBaseUrl = cred.waha_url || process.env.WAHA_DEFAULT_URL;
  if (!rawBaseUrl) {
    throw new Error('URL do servidor WAHA não configurada para esta instância.');
  }

  await assertSafeExternalUrl(rawBaseUrl, {
    allowLocalhostInDev: true,
    allowedHosts: getAllowedWahaHosts(),
  });

  const apiKey = cred.waha_api_key || process.env.WAHA_API_KEY;
  const session = cred.waha_session || 'default';

  const client = {
    baseUrl: rawBaseUrl.replace(/\/$/, ''),
    apiKey,
    session,
    instanceId: cred.id,
    instanceName: cred.name,

    async request(path, options = {}) {
      const url = `${this.baseUrl}${path}`;
      const headers = {
        'Content-Type': 'application/json',
        ...(this.apiKey ? { 'X-Api-Key': this.apiKey } : {}),
        ...options.headers,
      };

      const response = await fetch(url, {
        ...options,
        headers,
        signal: options.signal || AbortSignal.timeout(15000),
      });

      if (!response.ok) {
        const detail = await response.text().catch(() => '');
        const error = new Error(`Erro na API WAHA (${response.status}): ${detail}`);
        error.statusCode = response.status >= 500 ? 502 : response.status;
        throw error;
      }

      if (response.status === 204) return {};
      return response.json().catch(() => ({}));
    },

    async getStatus() {
      return this.request(`/api/sessions/${encodeURIComponent(this.session)}`);
    },

    async getQRCode() {
      return this.request(`/api/${encodeURIComponent(this.session)}/auth/qr?format=raw`);
    },

    async sendText(to, text) {
      return this.request('/api/sendText', {
        method: 'POST',
        body: JSON.stringify({ chatId: normalizeWahaChatId(to), text, session: this.session }),
      });
    },

    async sendImage(to, imageUrl, caption) {
      return this.request('/api/sendImage', {
        method: 'POST',
        body: JSON.stringify({ chatId: normalizeWahaChatId(to), file: { url: imageUrl }, caption, session: this.session }),
      });
    },

    async sendVideo(to, videoUrl, caption) {
      return this.request('/api/sendVideo', {
        method: 'POST',
        body: JSON.stringify({ chatId: normalizeWahaChatId(to), file: { url: videoUrl }, caption, session: this.session }),
      });
    },

    async sendDocument(to, documentUrl, filename, caption) {
      return this.request('/api/sendFile', {
        method: 'POST',
        body: JSON.stringify({
          chatId: normalizeWahaChatId(to),
          file: { url: documentUrl, filename },
          caption,
          session: this.session,
        }),
      });
    },

    async sendAudio(to, audioUrl) {
      return this.request('/api/sendVoice', {
        method: 'POST',
        body: JSON.stringify({ chatId: normalizeWahaChatId(to), file: { url: audioUrl }, session: this.session }),
      });
    },

    async sendLocation(to, lat, lng, address) {
      return this.request('/api/sendLocation', {
        method: 'POST',
        body: JSON.stringify({ chatId: normalizeWahaChatId(to), latitude: lat, longitude: lng, title: address, session: this.session }),
      });
    },

    async sendContact(to, contact) {
      return this.request('/api/sendContactVcard', {
        method: 'POST',
        body: JSON.stringify({ chatId: normalizeWahaChatId(to), contacts: Array.isArray(contact) ? contact : [contact], session: this.session }),
      });
    },

    async getChats() {
      return this.request(`/api/${encodeURIComponent(this.session)}/chats`);
    },

    async getMessages(chatId, limit = 50) {
      return this.request(`/api/${encodeURIComponent(this.session)}/chats/${encodeURIComponent(normalizeWahaChatId(chatId))}/messages?limit=${limit}`);
    },

    async markAsRead(chatId) {
      return this.request('/api/sendSeen', {
        method: 'POST',
        body: JSON.stringify({ chatId: normalizeWahaChatId(chatId), session: this.session }),
      });
    },

    async startSession() {
      try {
        return await this.request(`/api/sessions/${encodeURIComponent(this.session)}/start`, {
          method: 'POST',
        });
      } catch (err) {
        if (err.statusCode === 404) {
          const webhookBase = (process.env.WHATSAPP_WEBHOOK_URL || 'http://api:3002').replace(/\/$/, '');
          const webhookSecret = process.env.WAHA_WEBHOOK_SECRET || process.env.WHATSAPP_WEBHOOK_SECRET;
          return this.request('/api/sessions', {
            method: 'POST',
            body: JSON.stringify({
              name: this.session,
              start: true,
              config: {
                webhooks: [
                  {
                    url: `${webhookBase}/api/waha/webhook/${this.instanceId}`,
                    events: ['message', 'message.ack', 'message.revoked', 'session.status'],
                    ...(webhookSecret
                      ? { customHeaders: [{ name: 'x-waha-webhook-secret', value: webhookSecret }] }
                      : {}),
                  },
                ],
              },
            }),
          });
        }
        throw err;
      }
    },

    async logout() {
      return this.request(`/api/sessions/${this.session}/logout`, { method: 'POST' });
    },

    async getProfile() {
      return this.request(`/api/sessions/${this.session}/me`);
    },
  };

  const entry = { client, credentials: cred };
  clientCache.set(cacheKey, entry);
  cacheTimestamps.set(cacheKey, Date.now());

  return entry;
}

export async function validateWahaCredentials({ wahaUrl, apiKey, session = 'default' }) {
  try {
    await assertSafeExternalUrl(wahaUrl, {
      allowLocalhostInDev: true,
      allowedHosts: getAllowedWahaHosts(),
    });

    const testUrl = `${wahaUrl.replace(/\/$/, '')}/api/sessions/${encodeURIComponent(session)}`;
    const headers = apiKey ? { 'X-Api-Key': apiKey } : {};
    const response = await fetch(testUrl, { headers, signal: AbortSignal.timeout(5000) });

    if (!response.ok) {
      const body = await response.json().catch(() => ({}));
      return {
        valid: false,
        error: body?.message || `HTTP ${response.status}`,
      };
    }

    const data = await response.json();
    return {
      valid: true,
      status: data.status,
      phone: data.me?.id || data.phone || null,
      session: data.name || session,
    };
  } catch (err) {
    logger.warn('Falha ao validar credenciais WAHA:', err.message);
    return { valid: false, error: err.message };
  }
}
