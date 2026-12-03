import axios from 'axios';

const builderUrl = String(process.env.TYPEBOT_BUILDER_URL || '').replace(/\/$/, '');
const viewerUrl = String(process.env.TYPEBOT_VIEWER_URL || '').replace(/\/$/, '');
const apiKey = process.env.TYPEBOT_API_KEY;

function assertConfigured() {
  if (!builderUrl || !apiKey) {
    const error = new Error('Typebot não está configurado no servidor.');
    error.code = 'TYPEBOT_NOT_CONFIGURED';
    throw error;
  }
}

function headers() {
  return { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' };
}

export function typebotPublicUrl(typebotId) {
  return viewerUrl ? `${viewerUrl}/${encodeURIComponent(typebotId)}` : null;
}

export async function createTypebot({ title, workspaceId, flow }) {
  assertConfigured();
  const response = await axios.post(
    `${builderUrl}/api/typebots`,
    { name: title, workspaceId, ...flow },
    { headers: headers(), timeout: 15000 }
  );
  return response.data?.typebot || response.data;
}

export async function updateTypebot(typebotId, payload) {
  assertConfigured();
  const response = await axios.patch(
    `${builderUrl}/api/typebots/${encodeURIComponent(typebotId)}`,
    payload,
    { headers: headers(), timeout: 15000 }
  );
  return response.data?.typebot || response.data;
}

export async function publishTypebot(typebotId) {
  assertConfigured();
  const response = await axios.post(
    `${builderUrl}/api/typebots/${encodeURIComponent(typebotId)}/publish`,
    {},
    { headers: headers(), timeout: 15000 }
  );
  return response.data?.typebot || response.data;
}
