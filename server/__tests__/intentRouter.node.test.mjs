import assert from 'node:assert/strict';
import test from 'node:test';
import { classifyIntent } from '../services/ai/intentRouter.js';

test('classifies urban purchase and rural lease intents', () => {
  assert.equal(classifyIntent('Quero comprar um apartamento').intent, 'BUY_PROPERTY');
  assert.equal(classifyIntent('Tenho uma fazenda para arrendar').intent, 'RENT_RURAL');
  assert.equal(classifyIntent('Quero comprar um apartamento').segment, 'URBAN_REAL_ESTATE');
  assert.equal(classifyIntent('Tenho uma fazenda para arrendar').operation, 'LEASE_RURAL');
});

test('prioritizes human handoff and preserves previous intent', () => {
  assert.equal(classifyIntent('Quero falar com um corretor').intent, 'REQUEST_HUMAN');
  assert.equal(classifyIntent('ok', 'BUY_PROPERTY').intent, 'BUY_PROPERTY');
});
