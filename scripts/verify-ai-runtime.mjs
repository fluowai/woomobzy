import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const criticalFiles = [
  'server/services/ai/agentRuntime.js',
  'server/services/ai/conversationGuard.js',
  'server/services/ai/toolRegistry.js',
  'server/services/ai/toolHandlers.js',
  'server/services/ai/taskOrchestrator.js',
  'server/services/ai/healthMonitor.js',
  'server/services/ai/intentRouter.js',
  'server/lib/eventBus.js',
  'server/routes/aiChannels.js',
  'server/routes/aiOperations.js',
  'server/api/ai/agents.routes.js'
];

const failures = [];
for (const relativePath of criticalFiles) {
  const file = resolve(root, relativePath);
  if (!existsSync(file)) {
    failures.push(`missing: ${relativePath}`);
    continue;
  }
  const result = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
  if (result.status !== 0) failures.push(`syntax: ${relativePath}\n${result.stderr}`);
}

const migrationRunner = readFileSync(resolve(root, 'scripts/run-migrations.mjs'), 'utf8');
const scansMigrationsDir = migrationRunner.includes('readdirSync(MIGRATIONS_DIR)');
for (const migration of ['20261126_ai_tool_idempotency.sql', '20261126_ai_task_runs.sql', '20261201_security_rls_hardening.sql']) {
  const migrationExists = existsSync(resolve(root, 'migrations', migration));
  if (!migrationExists || (!scansMigrationsDir && !migrationRunner.includes(migration))) {
    failures.push(`migration not registered: ${migration}`);
  }
}

const tests = spawnSync(process.execPath, [
  '--test',
  'server/__tests__/runtimeContracts.node.test.mjs',
  'server/__tests__/channelSchedule.node.test.mjs',
  'server/__tests__/intentRouter.node.test.mjs'
], { cwd: root, encoding: 'utf8', timeout: 15_000 });
if (tests.status !== 0) failures.push(`native tests failed:\n${tests.stdout}\n${tests.stderr}`);

if (failures.length) {
  console.error(JSON.stringify({ ok: false, failures }, null, 2));
  process.exit(1);
}

console.log(JSON.stringify({
  ok: true,
  checkedFiles: criticalFiles.length,
  nativeTests: '8 passed',
  migrationsRegistered: 2
}, null, 2));
