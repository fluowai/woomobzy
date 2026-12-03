import dns from 'dns/promises';
import net from 'net';

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  'metadata.google.internal',
  'metadata',
  '169.254.169.254',
  '0.0.0.0',
  '::1',
  '[::1]',
]);

const INTERNAL_DOCKER_SERVICES = new Set([
  'api',
  'frontend',
  'redis',
  'rabbitmq',
  'postgres',
  'supabase-db',
  'minio',
  'instagram-service',
  'instagram-worker',
  'document-worker',
  'agro-intelligence',
  'traefik',
]);

function isPrivateIPv4(ip) {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 10) return true;
  if (a === 127) return true;
  if (a === 0) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
  return false;
}

function isPrivateIPv6(ip) {
  const normalized = ip.toLowerCase();
  if (normalized === '::1' || normalized === '::') return true;
  if (normalized.startsWith('fc') || normalized.startsWith('fd')) return true; // ULA
  if (normalized.startsWith('fe80:')) return true; // Link-local
  if (normalized.startsWith('::ffff:')) {
    const v4 = normalized.slice(7);
    if (net.isIPv4(v4)) return isPrivateIPv4(v4);
  }
  return false;
}

export function isPrivateIp(ip) {
  if (!ip) return true;
  if (net.isIPv4(ip)) return isPrivateIPv4(ip);
  if (net.isIPv6(ip)) return isPrivateIPv6(ip);
  return true;
}

/**
 * Validates that a URL is safe for server-side outbound HTTP requests (anti-SSRF).
 * @param {string} rawUrl
 * @param {{ allowLocalhostInDev?: boolean, allowedHosts?: string[] }} options
 * @returns {Promise<URL>}
 */
export async function assertSafeExternalUrl(rawUrl, options = {}) {
  const { allowLocalhostInDev = false, allowedHosts = [] } = options;
  const isDev = process.env.NODE_ENV !== 'production';

  let parsed;
  try {
    parsed = new URL(String(rawUrl || '').trim());
  } catch {
    throw new Error('URL inválida fornecida.');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error(`Protocolo não permitido: ${parsed.protocol}`);
  }

  const hostname = parsed.hostname.toLowerCase();
  const explicitlyAllowed = new Set(
    allowedHosts.map((h) => String(h || '').toLowerCase()).filter(Boolean)
  );

  if (explicitlyAllowed.has(hostname)) {
    return parsed;
  }

  if (allowLocalhostInDev && isDev && (hostname === 'localhost' || hostname === '127.0.0.1' || hostname === 'waha')) {
    return parsed;
  }

  if (BLOCKED_HOSTNAMES.has(hostname) || INTERNAL_DOCKER_SERVICES.has(hostname)) {
    throw new Error(`Host bloqueado por política de segurança (SSRF): ${hostname}`);
  }

  if (hostname.endsWith('.internal') || hostname.endsWith('.local')) {
    throw new Error(`Domínio interno bloqueado por política de segurança (SSRF): ${hostname}`);
  }

  if (net.isIP(hostname)) {
    if (isPrivateIp(hostname)) {
      throw new Error(`Endereço IP privado bloqueado por política de segurança (SSRF): ${hostname}`);
    }
    return parsed;
  }

  try {
    const records = await dns.lookup(hostname, { all: true });
    for (const record of records) {
      if (isPrivateIp(record.address)) {
        throw new Error(`Host resolve para IP privado bloqueado (SSRF): ${hostname}`);
      }
    }
  } catch (err) {
    if (err.message?.includes('SSRF')) throw err;
    // Allow DNS resolution failures to be surfaced naturally by fetch if hostname is unresolvable in offline tests
  }

  return parsed;
}
