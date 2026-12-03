import express from 'express';
import { createClient } from '@supabase/supabase-js';
import { verifyMegaAdmin, verifyResellerAdmin } from '../middleware/auth.js';
import { isMinioConfigured } from '../lib/minio-storage.js';
import { resolveTenantModality } from '../lib/rbac.js';
import { getSupabaseServer } from '../lib/supabase-server.js';
import {
  deleteOrganizationsWithDirectDb,
  isForeignKeyError,
  unlinkKnownOrganizationReferences,
} from '../lib/organization-deletion.js';
import { assertValidDomain, normalizeDomain } from '../domainService.js';
import { sendWelcomeEmail } from '../services/email/emailService.js';

const router = express.Router();

const supabase = new Proxy(
  {},
  {
    get: (_, prop) => {
      const client = getSupabaseServer();
      const value = client[prop];
      return typeof value === 'function' ? value.bind(client) : value;
    },
  }
);

function normalizeNiche(niche, ...signals) {
  const normalized = String(niche || '')
    .toLowerCase()
    .trim();
  if (
    normalized === 'both' ||
    normalized === 'ambos' ||
    normalized === 'hibrido' ||
    normalized === 'hybrid'
  )
    return 'both';
  if (normalized === 'rural') return 'rural';
  if (['traditional', 'urban', 'urbano'].includes(normalized))
    return 'traditional';

  const text = signals.filter(Boolean).join(' ').toLowerCase();
  if (/\b(ambos|híbrido|hibrido)\b/.test(text)) return 'both';

  return /\b(rural|fazenda|fazendas|sitio|sítio|chacara|chácara|agro|haras)\b/.test(
    text
  )
    ? 'rural'
    : 'traditional';
}

async function findAuthUserByEmail(email) {
  const {
    data: { users },
    error,
  } = await supabase.auth.admin.listUsers({
    page: 1,
    perPage: 1000,
  });
  if (error) throw error;
  return (
    users.find(
      (u) =>
        String(u.email || '')
          .toLowerCase()
          .trim() === email
    ) || null
  );
}

// GET /api/mega/resellers — Listar todos os resellers
router.get('/resellers', verifyMegaAdmin, async (req, res) => {
  try {
    const { data: resellers, error } = await supabase
      .from('organizations')
      .select('*')
      .eq('is_reseller', true)
      .order('created_at', { ascending: false });

    if (error) throw error;

    const resellerIds = (resellers || []).map((r) => r.id);

    const { data: childCounts } = await supabase
      .from('organizations')
      .select('parent_id')
      .in('parent_id', resellerIds);

    const counts = {};
    (childCounts || []).forEach((row) => {
      counts[row.parent_id] = (counts[row.parent_id] || 0) + 1;
    });

    const enriched = (resellers || []).map((r) => ({
      ...r,
      tenant_count: counts[r.id] || 0,
    }));

    res.json({ success: true, resellers: enriched });
  } catch (error) {
    console.error('[MegaAdmin] Error listing resellers:', error);
    res.status(500).json({ error: error.message });
  }
});

// POST /api/mega/resellers — Criar novo reseller
router.post('/resellers', verifyMegaAdmin, async (req, res) => {
  try {
    const { name, slug, owner_name, owner_email, password, niche, document, phone, creci, address, city, state, zip_code } = req.body;

    if (!name) return res.status(400).json({ error: 'Nome é obrigatório' });
    if (!owner_email) {
      return res
        .status(400)
        .json({ error: 'Email do responsável é obrigatório' });
    }
    let finalPassword = password;
    if (!finalPassword || finalPassword.length < 6) {
      // Se não enviou senha, geramos uma senha provisória forte para o Setup Guiado
      finalPassword = Math.random().toString(36).slice(-10) + 'A1!';
    }

    const { data: existingSlug } = await supabase
      .from('organizations')
      .select('id')
      .eq('slug', slug || name.toLowerCase().replace(/\s+/g, '-'))
      .maybeSingle();

    if (existingSlug) {
      return res.status(409).json({ error: 'Este slug já está em uso' });
    }

    const { data: org, error: orgError } = await supabase
      .from('organizations')
      .insert([
        {
          name,
          slug: slug || name.toLowerCase().replace(/\s+/g, '-'),
          status: 'active',
          is_reseller: true,
          niche: normalizeNiche(niche, name, slug),
          owner_name: owner_name || null,
          owner_email: owner_email || null,
          document: document || null,
          phone: phone || null,
          creci: creci || null,
          address: address || null,
          city: city || null,
          state: state || null,
          zip_code: zip_code || null,
        },
      ])
      .select()
      .single();

    if (orgError) throw orgError;

    let authUser = await findAuthUserByEmail(
      String(owner_email).toLowerCase().trim()
    );

    if (!authUser) {
      const { data, error: createError } = await supabase.auth.admin.createUser(
        {
          email: String(owner_email).toLowerCase().trim(),
          password: finalPassword,
          email_confirm: true,
          user_metadata: {
            name: owner_name || name,
            role: 'superadmin',
          },
          app_metadata: {
            role: 'superadmin',
          },
        }
      );
      if (createError) throw createError;
      authUser = data.user;

      try {
        await sendWelcomeEmail({
          email: String(owner_email).toLowerCase().trim(),
          name: owner_name || name,
          password: finalPassword,
          organizationId: org.id
        });
      } catch (err) {
        console.warn('[MegaAdmin] Erro enviando bem-vindo reseller:', err.message);
      }
    } else {
      const { error: updateError } = await supabase.auth.admin.updateUserById(
        authUser.id,
        {
          password: finalPassword,
          email_confirm: true,
          app_metadata: {
            ...(authUser.app_metadata || {}),
            role: 'superadmin',
          },
          user_metadata: {
            ...(authUser.user_metadata || {}),
            name: owner_name || name,
            role: 'superadmin',
          },
        }
      );
      if (updateError) throw updateError;
    }

    const { error: profileError } = await supabase.from('profiles').upsert(
      {
        id: authUser.id,
        organization_id: org.id,
        name: owner_name || name,
        email: String(owner_email).toLowerCase().trim(),
        role: 'superadmin',
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'id' }
    );

    if (profileError) throw profileError;

    res.json({
      success: true,
      reseller: org,
      owner_user_id: authUser.id,
      setup_password: finalPassword, // Usado para o Link de Setup Guiado
    });
  } catch (error) {
    console.error('[MegaAdmin] Error creating reseller:', error);
    res.status(500).json({ error: error.message });
  }
});

// PUT /api/mega/resellers/:id — Atualizar reseller
router.put('/resellers/:id', verifyMegaAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { name, slug, owner_name, owner_email, status, niche, document, phone, creci, address, city, state, zip_code } = req.body;

    const updatePayload = {};
    if (name) updatePayload.name = name;
    if (slug) updatePayload.slug = slug;
    if (status) updatePayload.status = status;
    if (niche) updatePayload.niche = normalizeNiche(niche, name, slug);
    if (owner_name !== undefined) updatePayload.owner_name = owner_name;
    if (owner_email !== undefined) updatePayload.owner_email = owner_email;
    if (document !== undefined) updatePayload.document = document;
    if (phone !== undefined) updatePayload.phone = phone;
    if (creci !== undefined) updatePayload.creci = creci;
    if (address !== undefined) updatePayload.address = address;
    if (city !== undefined) updatePayload.city = city;
    if (state !== undefined) updatePayload.state = state;
    if (zip_code !== undefined) updatePayload.zip_code = zip_code;

    if (Object.keys(updatePayload).length === 0) {
      return res.status(400).json({ error: 'Nada para atualizar' });
    }

    updatePayload.updated_at = new Date().toISOString();

    const { data, error } = await supabase
      .from('organizations')
      .update(updatePayload)
      .eq('id', id)
      .eq('is_reseller', true)
      .select()
      .single();

    if (error && error.code !== 'PGRST116') throw error;
    if (!data) {
      return res.status(404).json({ error: 'Reseller não encontrado' });
    }

    res.json({ success: true, reseller: data });
  } catch (error) {
    console.error('[MegaAdmin] Error updating reseller:', error);
    res.status(500).json({ error: error.message });
  }
});

// DELETE /api/mega/resellers/:id — Excluir reseller e suas imobiliárias
router.delete('/resellers/:id', verifyMegaAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    const { data: org } = await supabase
      .from('organizations')
      .select('id, name')
      .eq('id', id)
      .eq('is_reseller', true)
      .maybeSingle();

    if (!org) {
      return res.status(404).json({ error: 'Reseller não encontrado' });
    }

    const { error: deleteChildrenError } = await supabase
      .from('organizations')
      .delete()
      .eq('parent_id', id);

    if (deleteChildrenError) throw deleteChildrenError;

    const { error: deleteOrgError } = await supabase
      .from('organizations')
      .delete()
      .eq('id', id);

    if (deleteOrgError) throw deleteOrgError;

    res.json({ success: true, message: 'Reseller excluído com sucesso' });
  } catch (error) {
    console.error('[MegaAdmin] Error deleting reseller:', error);
    res.status(500).json({ error: error.message });
  }
});

// --- CLIENTES DIRETOS (Mega Admin Direct Clients) ---

// GET /api/mega/direct-clients — Listar todos os clientes diretos
router.get('/direct-clients', verifyMegaAdmin, async (req, res) => {
  try {
    const { data: clients, error } = await supabase
      .from('organizations')
      .select('*')
      .eq('is_reseller', false)
      .is('parent_id', null)
      .order('created_at', { ascending: false });

    if (error) throw error;
    res.json({ success: true, clients });
  } catch (error) {
    console.error('[MegaAdmin] Error fetching direct clients:', error);
    res.status(500).json({ error: error.message });
  }
});

// POST /api/mega/direct-clients — Criar um novo cliente direto
router.post('/direct-clients', verifyMegaAdmin, async (req, res) => {
  try {
    const { name, slug, owner_name, owner_email, password, niche } = req.body;
    if (!name || !owner_email) {
      return res.status(400).json({ error: 'Nome e email são obrigatórios' });
    }

    const finalPassword =
      password || Math.random().toString(36).slice(-10) + 'A!';

    // Check slug uniqueness if provided
    let finalSlug = slug || name.toLowerCase().replace(/\s+/g, '-');
    const { data: existingSlug } = await supabase
      .from('organizations')
      .select('id')
      .eq('slug', finalSlug)
      .maybeSingle();

    if (existingSlug) {
      return res.status(409).json({ error: 'Este slug já está em uso' });
    }

    const { data: org, error: orgError } = await supabase
      .from('organizations')
      .insert([
        {
          name,
          slug: finalSlug,
          status: 'active',
          is_reseller: false,
          parent_id: null,
          niche: normalizeNiche(niche, name, finalSlug),
          owner_name: owner_name || null,
          owner_email: owner_email || null,
        },
      ])
      .select()
      .single();

    if (orgError) throw orgError;

    let authUser = await findAuthUserByEmail(
      String(owner_email).toLowerCase().trim()
    );

    if (!authUser) {
      const { data, error: createError } = await supabase.auth.admin.createUser(
        {
          email: String(owner_email).toLowerCase().trim(),
          password: finalPassword,
          email_confirm: true,
          user_metadata: {
            name: owner_name || name,
            role: 'admin',
          },
          app_metadata: {
            role: 'admin',
          },
        }
      );
      if (createError) throw createError;
      authUser = data.user;

      try {
        await sendWelcomeEmail({
          email: String(owner_email).toLowerCase().trim(),
          name: owner_name || name,
          password: finalPassword,
          organizationId: org.id
        });
      } catch (err) {
        console.warn('[MegaAdmin] Erro enviando bem-vindo cliente direto:', err.message);
      }
    } else {
      const { error: updateError } = await supabase.auth.admin.updateUserById(
        authUser.id,
        {
          password: finalPassword,
          email_confirm: true,
          app_metadata: { ...(authUser.app_metadata || {}), role: 'admin' },
          user_metadata: {
            ...(authUser.user_metadata || {}),
            name: owner_name || name,
            role: 'admin',
          },
        }
      );
      if (updateError) throw updateError;
    }

    const { error: profileError } = await supabase.from('profiles').upsert(
      {
        id: authUser.id,
        organization_id: org.id,
        name: owner_name || name,
        email: String(owner_email).toLowerCase().trim(),
        role: 'admin',
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'id' }
    );

    if (profileError) throw profileError;

    res.json({
      success: true,
      client: org,
      owner_user_id: authUser.id,
      setup_password: finalPassword,
    });
  } catch (error) {
    console.error('[MegaAdmin] Error creating direct client:', error);
    res.status(500).json({ error: error.message });
  }
});

// PUT /api/mega/direct-clients/:id — Atualizar cliente direto
router.put('/direct-clients/:id', verifyMegaAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { name, slug, owner_name, owner_email, status, niche } = req.body;

    const updatePayload = {};
    if (name) updatePayload.name = name;
    if (slug) updatePayload.slug = slug;
    if (status) updatePayload.status = status;
    if (niche) updatePayload.niche = normalizeNiche(niche, name, slug);
    if (owner_name !== undefined) updatePayload.owner_name = owner_name;
    if (owner_email !== undefined) updatePayload.owner_email = owner_email;

    if (Object.keys(updatePayload).length === 0) {
      return res.status(400).json({ error: 'Nada para atualizar' });
    }

    updatePayload.updated_at = new Date().toISOString();

    const { data, error } = await supabase
      .from('organizations')
      .update(updatePayload)
      .eq('id', id)
      .eq('is_reseller', false)
      .is('parent_id', null)
      .select()
      .single();

    if (error && error.code !== 'PGRST116') throw error;
    if (!data) return res.status(404).json({ error: 'Cliente não encontrado' });

    res.json({ success: true, client: data });
  } catch (error) {
    console.error('[MegaAdmin] Error updating direct client:', error);
    res.status(500).json({ error: error.message });
  }
});

// DELETE /api/mega/direct-clients/:id — Excluir cliente direto
router.delete('/direct-clients/:id', verifyMegaAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    if (
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        id
      )
    ) {
      return res.status(400).json({ error: 'ID inválido' });
    }

    const { data: org } = await supabase
      .from('organizations')
      .select('id, name')
      .eq('id', id)
      .eq('is_reseller', false)
      .is('parent_id', null)
      .maybeSingle();

    if (!org) return res.status(404).json({ error: 'Cliente não encontrado' });

    // Desvincula dependências conhecidas (profiles, storage, calls, domains...)
    // para evitar violação de FK que gerava 500 ao excluir o cliente.
    await unlinkKnownOrganizationReferences([id]);

    const { error: deleteOrgError } = await supabase
      .from('organizations')
      .delete()
      .eq('id', id);

    if (deleteOrgError) {
      if (isForeignKeyError(deleteOrgError)) {
        const directDelete = await deleteOrganizationsWithDirectDb([id]);
        if (!directDelete.error) {
          return res.json({
            success: true,
            deleted: directDelete.deleted,
            mode: 'direct-db',
          });
        }
        console.warn(
          '[MegaAdmin] Direct DB delete fallback failed:',
          directDelete.error.message
        );
      }
      throw deleteOrgError;
    }

    res.json({ success: true, message: 'Cliente excluído com sucesso' });
  } catch (error) {
    console.error('[MegaAdmin] Error deleting direct client:', error);
    res.status(500).json({ error: error.message });
  }
});

// GET /api/mega/stats — Estatísticas da plataforma
router.get('/stats', verifyMegaAdmin, async (req, res) => {
  try {
    const [
      { count: totalResellers },
      { count: activeResellers },
      { count: totalTenants },
      { count: activeTenants },
    ] = await Promise.all([
      supabase
        .from('organizations')
        .select('*', { count: 'exact', head: true })
        .eq('is_reseller', true),
      supabase
        .from('organizations')
        .select('*', { count: 'exact', head: true })
        .eq('is_reseller', true)
        .eq('status', 'active'),
      supabase
        .from('organizations')
        .select('*', { count: 'exact', head: true })
        .eq('is_reseller', false),
      supabase
        .from('organizations')
        .select('*', { count: 'exact', head: true })
        .eq('is_reseller', false)
        .eq('status', 'active'),
    ]);

    res.json({
      success: true,
      stats: {
        totalResellers: totalResellers || 0,
        activeResellers: activeResellers || 0,
        totalTenants: totalTenants || 0,
        activeTenants: activeTenants || 0,
      },
    });
  } catch (error) {
    console.error('[MegaAdmin] Error fetching stats:', error);
    res.status(500).json({ error: error.message });
  }
});

// GET /api/mega/dashboard-metrics — Indicadores SaaS reais para o Mega Admin
router.get('/dashboard-metrics', verifyMegaAdmin, async (req, res) => {
  try {
    const periodDays = Math.min(Math.max(Number(req.query.days) || 180, 7), 365);
    const planFilter = String(req.query.planId || '').trim();
    const resellerFilter = String(req.query.resellerId || '').trim();
    const statusFilter = String(req.query.status || '').trim().toLowerCase();
    const originFilter = String(req.query.origin || '').trim().toLowerCase();
    const modalityFilter = String(req.query.modality || '').trim().toUpperCase();

    const [
      orgsRes,
      plansRes,
      usersCountRes,
      auditRes,
    ] = await Promise.all([
      supabase
        .from('organizations')
        .select('id, name, slug, status, is_reseller, parent_id, plan_id, niche, subscription_status, trial_ends_at, created_at')
        .order('created_at', { ascending: false }),
      supabase.from('plans').select('id, name, price_monthly, price_yearly'),
      supabase.from('profiles').select('id', { count: 'exact', head: true }),
      supabase
        .from('audit_logs')
        .select('id, action, actor_id, details, created_at')
        .order('created_at', { ascending: false })
        .limit(12),
    ]);

    const allOrgs = orgsRes.data || [];
    const plans = plansRes.data || [];
    const planMap = new Map(plans.map((p) => [p.id, p]));

    const resellers = allOrgs.filter((o) => Boolean(o.is_reseller));
    const resellerMap = new Map(resellers.map((r) => [r.id, r]));
    let clients = allOrgs.filter((o) => !o.is_reseller);

    // Apply requested filters on real dataset
    if (planFilter) {
      clients = clients.filter((c) => c.plan_id === planFilter);
    }
    if (resellerFilter) {
      clients = clients.filter((c) => c.parent_id === resellerFilter);
    }
    if (statusFilter) {
      clients = clients.filter(
        (c) => String(c.subscription_status || c.status || '').toLowerCase() === statusFilter
      );
    }
    if (originFilter === 'direct') {
      clients = clients.filter((c) => !c.parent_id);
    } else if (originFilter === 'reseller') {
      clients = clients.filter((c) => Boolean(c.parent_id));
    }
    if (['URBAN', 'RURAL', 'MIXED'].includes(modalityFilter)) {
      clients = clients.filter((c) => resolveTenantModality(c) === modalityFilter);
    }

    const activeClients = clients.filter((c) => String(c.status || '').toLowerCase() === 'active');
    const activeResellers = resellers.filter((r) => String(r.status || '').toLowerCase() === 'active');
    const trialClients = clients.filter(
      (c) =>
        String(c.subscription_status || '').toLowerCase() === 'trial' ||
        (c.trial_ends_at && new Date(c.trial_ends_at).getTime() > Date.now())
    );
    const overdueClients = clients.filter(
      (c) => String(c.subscription_status || '').toLowerCase() === 'payment_required'
    );
    const suspendedClients = clients.filter(
      (c) =>
        String(c.status || '').toLowerCase() === 'suspended' ||
        String(c.subscription_status || '').toLowerCase() === 'suspended'
    );

    const activeSubscriptions = activeClients.filter(
      (c) => c.plan_id && planMap.has(c.plan_id)
    );

    const mrr = activeSubscriptions.reduce((acc, org) => {
      const plan = planMap.get(org.plan_id);
      return acc + (Number(plan?.price_monthly) || 0);
    }, 0);
    const arr = mrr * 12;

    const cutoffMs = Date.now() - 30 * 24 * 60 * 60 * 1000;
    const newSubscriptionsLast30d = clients.filter(
      (c) => c.created_at && new Date(c.created_at).getTime() >= cutoffMs
    ).length;

    // 6-month MRR & client growth series from real organizations
    const MONTHS = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
    const now = new Date();
    const monthsCount = Math.min(Math.max(Math.round(periodDays / 30), 3), 12);
    const revenueSeries = Array.from({ length: monthsCount }, (_, idx) => {
      const d = new Date(now.getFullYear(), now.getMonth() - (monthsCount - 1 - idx), 1);
      const endOfMonth = new Date(d.getFullYear(), d.getMonth() + 1, 0, 23, 59, 59);
      const activeAtMonth = clients.filter((c) => {
        if (!c.created_at) return false;
        const created = new Date(c.created_at);
        return created <= endOfMonth && String(c.status || '').toLowerCase() === 'active';
      });
      const monthMrr = activeAtMonth.reduce((sum, c) => {
        const p = c.plan_id ? planMap.get(c.plan_id) : null;
        return sum + (Number(p?.price_monthly) || 0);
      }, 0);
      const newInMonth = clients.filter((c) => {
        if (!c.created_at) return false;
        const created = new Date(c.created_at);
        return created.getFullYear() === d.getFullYear() && created.getMonth() === d.getMonth();
      }).length;
      return {
        month: `${MONTHS[d.getMonth()]}/${String(d.getFullYear()).slice(2)}`,
        mrr: monthMrr,
        newClients: newInMonth,
        totalActive: activeAtMonth.length,
      };
    });

    // Modality distribution
    const modalityCounts = { URBAN: 0, RURAL: 0, MIXED: 0 };
    clients.forEach((c) => {
      const m = resolveTenantModality(c);
      modalityCounts[m] = (modalityCounts[m] || 0) + 1;
    });

    // Origin distribution
    const directCount = clients.filter((c) => !c.parent_id).length;
    const resellerClientCount = clients.length - directCount;

    // Plan distribution
    const planCounts = {};
    clients.forEach((c) => {
      const name = (c.plan_id && planMap.get(c.plan_id)?.name) || 'Sem plano';
      planCounts[name] = (planCounts[name] || 0) + 1;
    });

    // Real Platform Health Check
    let dbHealthy = !orgsRes.error;
    let storageHealthy = false;
    try {
      storageHealthy = isMinioConfigured();
    } catch {
      storageHealthy = false;
    }
    let whatsappStatus = 'not_configured';
    const wahaUrl = process.env.WAHA_DEFAULT_URL || '';
    if (wahaUrl) {
      try {
        const resp = await fetch(`${wahaUrl.replace(/\/$/, '')}/api/sessions`, {
          headers: process.env.WAHA_API_KEY ? { 'X-Api-Key': process.env.WAHA_API_KEY } : {},
          signal: AbortSignal.timeout(2000),
        });
        whatsappStatus = resp.ok ? 'operational' : 'degraded';
      } catch {
        whatsappStatus = 'offline';
      }
    }

    const platformHealth = [
      { id: 'api', name: 'API principal', status: 'operational', detail: `Uptime ${Math.floor(process.uptime() / 60)} min` },
      { id: 'database', name: 'Banco de dados', status: dbHealthy ? 'operational' : 'degraded', detail: dbHealthy ? 'Conectado' : 'Erro de consulta' },
      { id: 'storage', name: 'Storage de mídia', status: storageHealthy ? 'operational' : 'not_configured', detail: storageHealthy ? 'MinIO ativo' : 'Não configurado' },
      { id: 'whatsapp', name: 'Serviços WhatsApp', status: whatsappStatus, detail: whatsappStatus === 'operational' ? 'WAHA conectado' : whatsappStatus === 'not_configured' ? 'Não configurado' : 'Indisponível' },
    ];

    const recentClients = clients.slice(0, 10).map((c) => ({
      id: c.id,
      name: c.name,
      slug: c.slug,
      origin: c.parent_id ? 'Revenda' : 'Cliente direto',
      resellerName: c.parent_id ? resellerMap.get(c.parent_id)?.name || 'Revenda' : null,
      planName: (c.plan_id && planMap.get(c.plan_id)?.name) || 'Sem plano',
      modality: resolveTenantModality(c),
      status: c.status || 'active',
      subscriptionStatus: c.subscription_status || c.status || 'active',
      createdAt: c.created_at,
    }));

    const recentResellers = resellers.slice(0, 6).map((r) => ({
      id: r.id,
      name: r.name,
      slug: r.slug,
      status: r.status || 'active',
      clientCount: allOrgs.filter((o) => o.parent_id === r.id).length,
      createdAt: r.created_at,
    }));

    res.json({
      success: true,
      kpis: {
        mrr,
        arr,
        totalClients: clients.length,
        activeClients: activeClients.length,
        activeResellers: activeResellers.length,
        totalResellers: resellers.length,
        activeSubscriptions: activeSubscriptions.length,
        trialClients: trialClients.length,
        activeUsers: usersCountRes.count || 0,
        overdueClients: overdueClients.length,
        suspendedClients: suspendedClients.length,
        newSubscriptionsLast30d,
      },
      revenueSeries,
      modalityDistribution: [
        { name: 'Urbana', key: 'URBAN', value: modalityCounts.URBAN },
        { name: 'Rural', key: 'RURAL', value: modalityCounts.RURAL },
        { name: 'Mista', key: 'MIXED', value: modalityCounts.MIXED },
      ],
      originDistribution: [
        { name: 'Clientes diretos', value: directCount },
        { name: 'Via revendas', value: resellerClientCount },
      ],
      planDistribution: Object.entries(planCounts).map(([name, value]) => ({ name, value })),
      platformHealth,
      recentClients,
      recentResellers,
      recentAudit: auditRes.data || [],
      filters: {
        plans: plans.map((p) => ({ id: p.id, name: p.name })),
        resellers: resellers.map((r) => ({ id: r.id, name: r.name })),
      },
    });
  } catch (error) {
    console.error('[MegaAdmin] Error fetching dashboard metrics:', error);
    res.status(500).json({ error: error.message });
  }
});

// GET /api/mega/reseller-metrics — Indicadores reais estritamente escopados à revenda autenticada
router.get('/reseller-metrics', verifyResellerAdmin, async (req, res) => {
  try {
    const resellerId = req.accessScope.resellerId;
    const [clientsRes, plansRes] = await Promise.all([
      supabase
        .from('organizations')
        .select('id, name, slug, status, plan_id, niche, subscription_status, trial_ends_at, created_at')
        .eq('parent_id', resellerId)
        .eq('is_reseller', false)
        .order('created_at', { ascending: false }),
      supabase.from('plans').select('id, name, price_monthly'),
    ]);

    const clients = clientsRes.data || [];
    const planMap = new Map((plansRes.data || []).map((p) => [p.id, p]));

    const activeClients = clients.filter((c) => String(c.status || '').toLowerCase() === 'active');
    const trialClients = clients.filter(
      (c) =>
        String(c.subscription_status || '').toLowerCase() === 'trial' ||
        (c.trial_ends_at && new Date(c.trial_ends_at).getTime() > Date.now())
    );
    const overdueClients = clients.filter(
      (c) => String(c.subscription_status || '').toLowerCase() === 'payment_required'
    );
    const suspendedClients = clients.filter(
      (c) =>
        String(c.status || '').toLowerCase() === 'suspended' ||
        String(c.subscription_status || '').toLowerCase() === 'suspended'
    );

    const mrr = activeClients.reduce((sum, c) => {
      const p = c.plan_id ? planMap.get(c.plan_id) : null;
      return sum + (Number(p?.price_monthly) || 0);
    }, 0);

    const modalityCounts = { URBAN: 0, RURAL: 0, MIXED: 0 };
    clients.forEach((c) => {
      const m = resolveTenantModality(c);
      modalityCounts[m] = (modalityCounts[m] || 0) + 1;
    });

    res.json({
      success: true,
      kpis: {
        totalClients: clients.length,
        activeClients: activeClients.length,
        trialClients: trialClients.length,
        overdueClients: overdueClients.length,
        suspendedClients: suspendedClients.length,
        mrr,
      },
      modalityDistribution: modalityCounts,
      recentClients: clients.slice(0, 10).map((c) => ({
        id: c.id,
        name: c.name,
        slug: c.slug,
        planName: (c.plan_id && planMap.get(c.plan_id)?.name) || 'Sem plano',
        modality: resolveTenantModality(c),
        status: c.status || 'active',
        subscriptionStatus: c.subscription_status || c.status || 'active',
        createdAt: c.created_at,
      })),
    });
  } catch (error) {
    console.error('[Reseller] Error fetching reseller metrics:', error);
    res.status(500).json({ error: error.message });
  }
});

export default router;
