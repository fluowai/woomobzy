import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import pg from 'pg';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const MIGRATIONS_DIR = path.join(ROOT_DIR, 'migrations');

const DB_ENV_KEYS = [
  'SUPABASE_DB_URL',
  'DATABASE_URL',
  'DIRECT_URL',
  'POSTGRES_URL',
  'POSTGRESQL_URL',
];

function resolveDatabaseUrl() {
  for (const key of DB_ENV_KEYS) {
    if (process.env[key]?.trim()) return { key, url: process.env[key].trim() };
  }
  return null;
}

function listMigrationFiles(onlyFilter) {
  if (!fs.existsSync(MIGRATIONS_DIR)) {
    throw new Error(`Diretório de migrations não encontrado: ${MIGRATIONS_DIR}`);
  }
  let files = fs
    .readdirSync(MIGRATIONS_DIR)
    .filter((f) => f.endsWith('.sql'))
    .sort((a, b) => a.localeCompare(b));

  if (onlyFilter) {
    files = files.filter((f) => f.includes(onlyFilter));
  }
  return files;
}

function sha256(content) {
  return crypto.createHash('sha256').update(content).digest('hex');
}

async function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes('--dry-run');
  const continueOnError = args.includes('--continue-on-error');
  const onlyArg = args.find((a) => a.startsWith('--only='));
  const onlyFilter = onlyArg ? onlyArg.slice('--only='.length) : null;

  const dbConf = resolveDatabaseUrl();
  if (!dbConf) {
    console.error(
      `❌ Nenhuma connection string encontrada. Configure uma de: ${DB_ENV_KEYS.join(', ')}`
    );
    process.exit(1);
  }

  const files = listMigrationFiles(onlyFilter);
  console.log(`📦 Encontradas ${files.length} migration(s) em migrations/ (origem: ${dbConf.key})`);

  if (dryRun) {
    files.forEach((f) => console.log(`  - [DRY-RUN] ${f}`));
    return;
  }

  const isLocal = dbConf.url.includes('localhost') || dbConf.url.includes('127.0.0.1');
  const cleanUrl = isLocal
    ? dbConf.url
    : dbConf.url.replace(/([?&])sslmode=[^&]*/gi, '$1').replace(/[?&]$/, '');

  const client = new pg.Client({
    connectionString: cleanUrl,
    ssl: isLocal ? false : { rejectUnauthorized: false },
  });

  await client.connect();
  try {
    await client.query(`
      CREATE TABLE IF NOT EXISTS public.schema_migrations (
        filename TEXT PRIMARY KEY,
        checksum TEXT NOT NULL,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    const { rows } = await client.query('SELECT filename, checksum FROM public.schema_migrations');
    const applied = new Map(rows.map((r) => [r.filename, r.checksum]));

    let executed = 0;
    let skipped = 0;
    let failed = 0;

    for (const filename of files) {
      const fullPath = path.join(MIGRATIONS_DIR, filename);
      const sql = fs.readFileSync(fullPath, 'utf8');
      const checksum = sha256(sql);

      if (applied.has(filename)) {
        skipped++;
        continue;
      }

      console.log(`🚀 Aplicando ${filename}...`);
      try {
        await client.query('BEGIN');
        await client.query(sql);
        await client.query(
          'INSERT INTO public.schema_migrations (filename, checksum) VALUES ($1, $2) ON CONFLICT (filename) DO UPDATE SET checksum = EXCLUDED.checksum, applied_at = NOW()',
          [filename, checksum]
        );
        await client.query('COMMIT');
        executed++;
        console.log(`✅ Aplicada: ${filename}`);
      } catch (err) {
        await client.query('ROLLBACK').catch(() => {});
        failed++;
        console.error(`❌ Erro em ${filename}: ${err.message}`);
        if (!continueOnError) {
          throw err;
        }
      }
    }

    console.log(`\n📊 Resumo: ${executed} aplicadas, ${skipped} já existentes, ${failed} falhas.`);
    if (failed > 0) process.exit(1);
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error('❌ Falha no runner de migrations:', err.message);
  process.exit(1);
});
