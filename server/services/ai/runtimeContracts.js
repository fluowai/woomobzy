export function getAgentVersionConfig(version = {}) {
  return {
    modelConfig: version.model_config || version.modelConfig || {},
    guardrails: version.guardrails || {},
    handoffs: version.handoffs || version.handoff_config?.handoffs || [],
    tools: Array.isArray(version.tools) ? version.tools : [],
    prompt: version.prompt || {}
  };
}

export function buildToolIdempotencyKey(conversationId, toolCallId, toolName) {
  const conversation = String(conversationId || 'unknown');
  const call = String(toolCallId || toolName || 'tool');
  return `${conversation}:${call}`;
}

export function isFutureDate(value, now = Date.now()) {
  const timestamp = new Date(value).getTime();
  return Number.isFinite(timestamp) && timestamp > now;
}

export function isWithinSchedule(schedule = {}, now = new Date()) {
  const timezone = schedule.timezone || 'America/Sao_Paulo';
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    hourCycle: 'h23'
  }).formatToParts(now).reduce((acc, part) => ({ ...acc, [part.type]: part.value }), {});
  const day = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(parts.weekday);
  const daySchedule = schedule.days?.[day] ?? schedule.days?.[parts.weekday];
  if (daySchedule === false) return false;
  const start = daySchedule?.start || schedule.start;
  const end = daySchedule?.end || schedule.end;
  if (!start || !end) return true;
  const toMinutes = (value) => {
    const [hours, minutes] = String(value).split(':').map(Number);
    return hours * 60 + minutes;
  };
  const current = Number(parts.hour) * 60 + Number(parts.minute);
  return current >= toMinutes(start) && current <= toMinutes(end);
}

const TASK_TRANSITIONS = {
  PENDING: ['RUNNING', 'CANCELLED'],
  RUNNING: ['COMPLETED', 'FAILED', 'RETRY_WAIT', 'WAITING_INPUT', 'WAITING_APPROVAL', 'CANCELLED'],
  RETRY_WAIT: ['RUNNING', 'CANCELLED'],
  WAITING_INPUT: ['PENDING', 'CANCELLED'],
  WAITING_APPROVAL: ['PENDING', 'CANCELLED'],
  COMPLETED: [],
  FAILED: [],
  CANCELLED: []
};

export function canTransitionTask(from, to) {
  return Boolean(TASK_TRANSITIONS[from]?.includes(to));
}
