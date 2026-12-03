import crypto from 'crypto';
import pg from 'pg';
import { createClient } from '@supabase/supabase-js';

function cleanDbUrl(raw) {
  if (!raw) return '';
  const isLocal = raw.includes('localhost') || raw.includes('127.0.0.1');
  if (isLocal) return raw;
  return raw.replace(/([?&])sslmode=[^&]*/gi, '$1').replace(/[?&]$/, '');
}

async function listViaPg() {
  const raw = process.env.SUPABASE_DB_URL || process.env.DATABASE_URL || '';
  if (!raw || raw.includes('YOUR_PROJECT')) {
    console.log('⚠️  SUPABASE_DB_URL não configurada (ou com placeholder YOUR_PROJECT).');
    return;
  }
  const url = cleanDbUrl(raw);
  const isLocal = url.includes('localhost') || url.includes('127.0.0.1');
  const client = new pg.Client({
    connectionString: url,
    ssl: isLocal ? false : { rejectUnauthorized: false },
  });
  await client.connect();
  try {
    const { rows } = await client.query(
      `SELECT id, email, name, role, organization_id, created_at
       FROM public.profiles
       WHERE role IN ('mega_admin', 'superadmin', 'super_admin')
       ORDER BY created_at ASC
       LIMIT 20`
    );
    console.log('👤 Perfis MegaAdmin / SuperAdmin encontrados no banco:');
    console.log(JSON.stringify(rows, null, 2));
  } finally {
    await client.end();
  }
}

async function createMegaAdmin(email, customPassword) {
  const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey || supabaseUrl.includes('YOUR_PROJECT')) {
    throw new Error('Configure VITE_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY reais no .env antes de criar o Mega Admin.');
  }

  const password =
    customPassword ||
    `Imobzy@${crypto.randomBytes(6).toString('base64url')}9!`;

  const supabase = createClient(supabaseUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data: listData, error: listErr } = await supabase.auth.admin.listUsers({
    perPage: 200,
  });
  if (listErr) throw listErr;

  const existing = listData?.users?.find(
    (u) => u.email?.toLowerCase() === email.toLowerCase()
  );

  let userId;
  if (existing) {
    const { data: updated, error: updErr } = await supabase.auth.admin.updateUserById(
      existing.id,
      {
        password,
        email_confirm: true,
        user_metadata: { ...(existing.user_metadata || {}), name: 'Mega Admin', role: 'superadmin' },
      }
    );
    if (updErr) throw updErr;
    userId = updated.user.id;
  } else {
    const { data: created, error: createErr } = await supabase.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { name: 'Mega Admin', role: 'superadmin' },
    });
    if (createErr) throw createErr;
    userId = created.user.id;
  }

  const { error: profErr } = await supabase.from('profiles').upsert(
    {
      id: userId,
      email,
      name: 'Mega Admin',
      role: 'superadmin',
      organization_id: null,
    },
    { onConflict: 'id' }
  );

  if (profErr) {
    // Fallback via direct Postgres connection when PostgREST service_role lacks table GRANT
    const rawDb = process.env.SUPABASE_DB_URL || process.env.DATABASE_URL || '';
    if (!rawDb || rawDb.includes('YOUR_PROJECT')) throw profErr;
    const dbUrl = cleanDbUrl(rawDb);
    const isLocal = dbUrl.includes('localhost') || dbUrl.includes('127.0.0.1');
    const pgClient = new pg.Client({
      connectionString: dbUrl,
      ssl: isLocal ? false : { rejectUnauthorized: false },
    });
    await pgClient.connect();
    try {
      await pgClient.query('GRANT ALL ON TABLE public.profiles TO service_role;').catch(() => {});
      await pgClient.query(
        `INSERT INTO public.profiles (id, email, name, role, organization_id)
         VALUES ($1, $2, $3, $4, NULL)
         ON CONFLICT (id) DO UPDATE
           SET email = EXCLUDED.email,
               name = EXCLUDED.name,
               role = EXCLUDED.role,
               organization_id = NULL`,
        [userId, email, 'Mega Admin', 'superadmin']
      );
    } finally {
      await pgClient.end();
    }
  }

  console.log('\n✅ Usuário Mega Admin pronto para login:');
  console.log(`   E-mail: ${email}`);
  console.log(`   Senha:  ${password}`);
  console.log(`   Role:   superadmin (organization_id = null -> Mega Admin)`);
  console.log(`   ID:     ${userId}\n`);
}

const args = process.argv.slice(2);
if (args.includes('--list')) {
  listViaPg().catch((err) => {
    console.error('❌ Erro ao listar perfis:', err.message);
    process.exit(1);
  });
} else {
  const emailArg = args.find((a) => a.startsWith('--email='));
  const passArg = args.find((a) => a.startsWith('--password='));
  const email = emailArg ? emailArg.slice('--email='.length) : 'megaadmin@wootech.com.br';
  const password = passArg ? passArg.slice('--password='.length) : null;
  createMegaAdmin(email, password).catch((err) => {
    console.error('❌ Erro ao criar/atualizar Mega Admin:', err.message);
    process.exit(1);
  });
}
