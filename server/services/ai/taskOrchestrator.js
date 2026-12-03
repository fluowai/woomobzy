import { getSupabaseServer } from '../../lib/supabase-server.js';
import { logger } from '../../utils/logger.js';
import { canTransitionTask } from './runtimeContracts.js';

const ACTIVE_STATUSES = ['PENDING', 'RUNNING', 'WAITING_INPUT', 'WAITING_APPROVAL', 'RETRY_WAIT'];
const TASK_STATUSES = [...ACTIVE_STATUSES, 'COMPLETED', 'FAILED', 'CANCELLED'];

export class AITaskOrchestrator {
  constructor() {
    this.supabase = getSupabaseServer;
  }

  async createTask(input) {
    const required = ['organizationId', 'taskType', 'objective'];
    for (const field of required) {
      if (!input?.[field]) throw new Error(`Missing task field: ${field}`);
    }

    const status = input.status || 'PENDING';
    if (!TASK_STATUSES.includes(status)) throw new Error(`Invalid task status: ${status}`);

    const { data, error } = await this.supabase().from('ai_task_runs').insert({
      organization_id: input.organizationId,
      conversation_id: input.conversationId || null,
      lead_id: input.leadId || null,
      operation_id: input.operationId || null,
      agent_id: input.agentId || null,
      task_type: input.taskType,
      objective: input.objective,
      input: input.input || {},
      max_attempts: input.maxAttempts || 3,
      status
    }).select().single();

    if (error) throw error;
    return data;
  }

  async claimNextTask(organizationId) {
    const { data: candidates, error } = await this.supabase()
      .from('ai_task_runs')
      .select('*')
      .eq('organization_id', organizationId)
      .in('status', ['PENDING', 'RETRY_WAIT'])
      .lte('next_run_at', new Date().toISOString())
      .order('next_run_at', { ascending: true })
      .limit(1);

    if (error) throw error;
    const task = candidates?.[0];
    if (!task) return null;

    const { data: claimed, error: claimError } = await this.supabase()
      .from('ai_task_runs')
      .update({
        status: 'RUNNING',
        locked_at: new Date().toISOString(),
        attempts: task.attempts + 1,
        updated_at: new Date().toISOString()
      })
      .eq('id', task.id)
      .eq('organization_id', organizationId)
      .in('status', ['PENDING', 'RETRY_WAIT'])
      .select()
      .maybeSingle();

    if (claimError) throw claimError;
    return claimed || null;
  }

  async completeTask(taskId, organizationId, result) {
    return this.updateTask(taskId, organizationId, {
      status: 'COMPLETED',
      result,
      completed_at: new Date().toISOString(),
      locked_at: null
    }, 'RUNNING');
  }

  async waitForInput(taskId, organizationId, state = {}) {
    return this.updateTask(taskId, organizationId, { status: 'WAITING_INPUT', state, locked_at: null }, 'RUNNING');
  }

  async listPendingApprovals(organizationId, limit = 50) {
    const { data, error } = await this.supabase()
      .from('ai_task_runs')
      .select('*')
      .eq('organization_id', organizationId)
      .eq('status', 'WAITING_APPROVAL')
      .order('created_at', { ascending: true })
      .limit(Math.min(Math.max(limit, 1), 200));
    if (error) throw error;
    return data || [];
  }

  async approveTask(taskId, organizationId, approvedBy, operationId = null) {
    return this.updateTask(taskId, organizationId, {
      status: 'PENDING',
      state: { approval: { approved: true, approvedBy, approvedAt: new Date().toISOString() } },
      next_run_at: new Date().toISOString()
    }, 'WAITING_APPROVAL', operationId);
  }

  async rejectTask(taskId, organizationId, rejectedBy, reason, operationId = null) {
    return this.updateTask(taskId, organizationId, {
      status: 'CANCELLED',
      error: { reason: reason || 'Rejeitada por um usuário', rejectedBy, rejectedAt: new Date().toISOString() },
      completed_at: new Date().toISOString(),
      locked_at: null
    }, 'WAITING_APPROVAL', operationId);
  }

  async failTask(task, error) {
    const retryable = task.attempts < task.max_attempts;
    const nextRunAt = new Date(Date.now() + Math.min(60_000 * (2 ** task.attempts), 3_600_000)).toISOString();
    return this.updateTask(task.id, task.organization_id, {
      status: retryable ? 'RETRY_WAIT' : 'FAILED',
      error: { message: error?.message || String(error), attempt: task.attempts },
      next_run_at: nextRunAt,
      locked_at: null
    }, 'RUNNING');
  }

  async runNextTask(organizationId, executor) {
    if (typeof executor !== 'function') throw new Error('Task executor is required');
    const task = await this.claimNextTask(organizationId);
    if (!task) return { processed: false, task: null };

    try {
      const result = await executor(task);
      const completed = await this.completeTask(task.id, organizationId, result);
      return { processed: true, task: completed };
    } catch (error) {
      const failed = await this.failTask(task, error);
      logger.error('[AITaskOrchestrator] Task execution failed', {
        taskId: task.id,
        organizationId,
        status: failed.status,
        error: error.message
      });
      return { processed: true, task: failed, error };
    }
  }

  async updateTask(taskId, organizationId, updates, expectedStatus = null, operationId = null) {
    if (expectedStatus && updates.status && !canTransitionTask(expectedStatus, updates.status)) {
      throw new Error(`Invalid task transition: ${expectedStatus} -> ${updates.status}`);
    }
    let query = this.supabase()
      .from('ai_task_runs')
      .update({ ...updates, updated_at: new Date().toISOString() })
      .eq('id', taskId)
      .eq('organization_id', organizationId);
    if (expectedStatus) query = query.eq('status', expectedStatus);
    if (operationId) query = query.eq('operation_id', operationId);
    const { data, error } = await query.select().maybeSingle();
    if (error) {
      logger.error('[AITaskOrchestrator] Task update failed', { taskId, error: error.message });
      throw error;
    }
    if (!data) throw new Error('Task is no longer in the expected state');
    return data;
  }

  isActive(status) {
    return ACTIVE_STATUSES.includes(status);
  }
}

let instance;
export function getAITaskOrchestrator() {
  if (!instance) instance = new AITaskOrchestrator();
  return instance;
}

export default AITaskOrchestrator;
