import { callApi } from '../src/lib/api';

export type FunnelBot = {
  id: string;
  title: string;
  slug: string;
  kind: 'funnel' | 'quiz';
  engine: 'legacy' | 'typebot';
  status: 'draft' | 'active' | 'paused' | 'archived';
  property_id?: string | null;
  typebot_id?: string | null;
  public_url?: string | null;
  created_at: string;
};

export const funnelsService = {
  async list(): Promise<FunnelBot[]> {
    const response = await callApi('/api/funnels');
    return response.funnels || [];
  },
  async create(payload: Pick<FunnelBot, 'title' | 'slug' | 'kind'> & { property_id?: string | null }) {
    const response = await callApi('/api/funnels', { method: 'POST', body: JSON.stringify(payload) });
    return response.funnel as FunnelBot;
  },
  async publish(id: string) {
    const response = await callApi(`/api/funnels/${id}/publish`, { method: 'POST' });
    return response.funnel as FunnelBot;
  },
};
