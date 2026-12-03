import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildToolIdempotencyKey,
  canTransitionTask,
  getAgentVersionConfig,
  isFutureDate
} from '../services/ai/runtimeContracts.js';

test('normalizes database version contract and handoffs', () => {
  const config = getAgentVersionConfig({
    model_config: { temperature: 0.2 },
    handoff_config: { handoffs: [{ trigger: 'USER_REQUEST' }] },
    tools: ['crm.leads.read']
  });
  assert.equal(config.modelConfig.temperature, 0.2);
  assert.equal(config.handoffs[0].trigger, 'USER_REQUEST');
  assert.deepEqual(config.tools, ['crm.leads.read']);
});

test('builds stable tool idempotency keys', () => {
  assert.equal(buildToolIdempotencyKey('conv-1', 'call-2'), 'conv-1:call-2');
  assert.equal(buildToolIdempotencyKey('conv-1', null, 'properties.search'), 'conv-1:properties.search');
});

test('accepts only future dates', () => {
  const now = Date.parse('2026-11-26T12:00:00.000Z');
  assert.equal(isFutureDate('2026-11-26T13:00:00.000Z', now), true);
  assert.equal(isFutureDate('2026-11-26T11:59:00.000Z', now), false);
  assert.equal(isFutureDate('not-a-date', now), false);
});

test('allows only valid durable task transitions', () => {
  assert.equal(canTransitionTask('WAITING_APPROVAL', 'PENDING'), true);
  assert.equal(canTransitionTask('WAITING_APPROVAL', 'CANCELLED'), true);
  assert.equal(canTransitionTask('COMPLETED', 'PENDING'), false);
  assert.equal(canTransitionTask('FAILED', 'RUNNING'), false);
});
