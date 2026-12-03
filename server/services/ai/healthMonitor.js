import { getSupabaseServer } from '../../lib/supabase-server.js';
import { logger } from '../../utils/logger.js';

export class AIHealthMonitor {
  constructor() {
    this.supabase = getSupabaseServer;
  }

  async evaluateAgent(agentId, organizationId, periodHours = 24) {
    const since = new Date(Date.now() - periodHours * 60 * 60 * 1000).toISOString();
    const { data: logs, error } = await this.supabase()
      .from('ai_execution_logs')
      .select('status, event_type, latency_ms, tokens, cost_usd, metadata, created_at')
      .eq('organization_id', organizationId)
      .eq('agent_id', agentId)
      .gte('created_at', since);

    if (error) throw error;
    const entries = logs || [];
    const failed = entries.filter((entry) => entry.status === 'failed').length;
    const blocked = entries.filter((entry) => entry.metadata?.guard_blocked || entry.event_type === 'GUARD_BLOCK').length;
    const handoffs = entries.filter((entry) => entry.event_type === 'HANDOFF').length;
    const latencyValues = entries.map((entry) => entry.latency_ms).filter(Number.isFinite);
    const totalTokens = entries.reduce((sum, entry) => sum + (entry.tokens || 0), 0);
    const totalCost = entries.reduce((sum, entry) => sum + Number(entry.cost_usd || 0), 0);
    const avgLatency = latencyValues.length
      ? Math.round(latencyValues.reduce((sum, value) => sum + value, 0) / latencyValues.length)
      : 0;
    const errorRate = entries.length ? failed / entries.length : 0;

    let healthStatus = 'UNKNOWN';
    if (entries.length) {
      healthStatus = errorRate >= 0.2 || avgLatency >= 15_000
        ? 'CRITICAL'
        : errorRate >= 0.08 || avgLatency >= 8_000 || blocked >= 10
          ? 'ATTENTION'
          : errorRate <= 0.02 && avgLatency < 4_000
            ? 'EXCELLENT'
            : 'GOOD';
    }

    const metrics = {
      periodHours,
      executions: entries.length,
      failed,
      errorRate: Number((errorRate * 100).toFixed(2)),
      blocked,
      handoffs,
      avgLatencyMs: avgLatency,
      totalTokens,
      totalCostUsd: Number(totalCost.toFixed(6)),
      evaluatedAt: new Date().toISOString()
    };

    const { error: updateError } = await this.supabase()
      .from('ai_agents')
      .update({ health_status: healthStatus, metrics, updated_at: new Date().toISOString() })
      .eq('id', agentId)
      .eq('organization_id', organizationId);

    if (updateError) {
      logger.error('[AIHealthMonitor] Failed to persist health', { agentId, error: updateError.message });
      throw updateError;
    }
    return { agentId, healthStatus, metrics };
  }

  async evaluateOperation(operationId, organizationId, periodHours = 24) {
    const { data: agents, error } = await this.supabase()
      .from('ai_agents')
      .select('id, name, role, status, health_status')
      .eq('operation_id', operationId)
      .eq('organization_id', organizationId);
    if (error) throw error;

    const results = [];
    for (const agent of agents || []) {
      results.push(await this.evaluateAgent(agent.id, organizationId, periodHours));
    }

    const rank = { CRITICAL: 0, ATTENTION: 1, GOOD: 2, EXCELLENT: 3, UNKNOWN: 4 };
    const healthScore = results.length
      ? Math.round(results.reduce((sum, result) => sum + ({ CRITICAL: 25, ATTENTION: 60, GOOD: 85, EXCELLENT: 100, UNKNOWN: 0 }[result.healthStatus] || 0), 0) / results.length)
      : 0;
    results.sort((a, b) => rank[a.healthStatus] - rank[b.healthStatus]);

    const { error: operationError } = await this.supabase()
      .from('ai_operations')
      .update({ health_score: healthScore, last_tested_at: new Date().toISOString(), updated_at: new Date().toISOString() })
      .eq('id', operationId)
      .eq('organization_id', organizationId);
    if (operationError) throw operationError;

    return { operationId, healthScore, agents: results, evaluatedAt: new Date().toISOString() };
  }
}

let instance;
export function getAIHealthMonitor() {
  if (!instance) instance = new AIHealthMonitor();
  return instance;
}

export default AIHealthMonitor;
