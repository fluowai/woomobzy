import crypto from 'node:crypto';

function base64url(value) {
  return Buffer.from(value).toString('base64url');
}

export function signTypebotSSOToken(payload, secret, expiresInSec = 3600) {
  if (!secret || secret.length < 32) throw new Error('TYPEBOT_SSO_SECRET precisa ter pelo menos 32 caracteres.');
  const now = Math.floor(Date.now() / 1000);
  const header = base64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = base64url(JSON.stringify({ ...payload, iat: now, exp: now + expiresInSec, iss: 'imobzy-typebot-bridge' }));
  const data = `${header}.${body}`;
  const signature = crypto.createHmac('sha256', secret).update(data).digest('base64url');
  return `${data}.${signature}`;
}

export function buildTypebotSSOUrl({ builderUrl, user, organizationId, funnelId }) {
  const secret = process.env.TYPEBOT_SSO_SECRET || process.env.TYPEBOT_ENCRYPTION_SECRET;
  const token = signTypebotSSOToken({
    userId: user.id,
    email: user.email || '',
    name: user.user_metadata?.full_name || user.user_metadata?.name || '',
    organizationId,
    role: user.role || 'user',
  }, secret);
  const target = funnelId ? `/typebots/${encodeURIComponent(funnelId)}` : '/typebots';
  const url = new URL('/api/auth/sso', `${builderUrl.replace(/\/$/, '')}/`);
  url.searchParams.set('token', token);
  url.searchParams.set('redirect', target);
  return url.toString();
}
