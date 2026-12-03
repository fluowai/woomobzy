import assert from 'node:assert/strict';
import test from 'node:test';
import { isWithinSchedule } from '../services/ai/runtimeContracts.js';

test('evaluates channel schedule in the configured timezone', () => {
  const schedule = {
    timezone: 'America/Sao_Paulo',
    start: '09:00',
    end: '18:00'
  };
  assert.equal(isWithinSchedule(schedule, new Date('2026-11-26T15:00:00.000Z')), true);
  assert.equal(isWithinSchedule(schedule, new Date('2026-11-26T22:30:00.000Z')), false);
});

test('supports disabled days', () => {
  const schedule = {
    timezone: 'America/Sao_Paulo',
    days: { 0: false },
    start: '09:00',
    end: '18:00'
  };
  assert.equal(isWithinSchedule(schedule, new Date('2026-11-29T15:00:00.000Z')), false);
});
