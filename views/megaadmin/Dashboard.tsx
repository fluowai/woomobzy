import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Building2,
  CreditCard,
  DollarSign,
  Network,
  Plus,
  RefreshCw,
  ShieldAlert,
  Users,
  X,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { callApi } from '../../src/lib/api';
import { supabase } from '../../services/supabase';
import { resolveTenantModality } from '../../src/lib/rbac';
import { useAuth } from '../../context/AuthContext';
import { logger } from '@/utils/logger';
import {
  Button,
  Card,
  ChartCard,
  EmptyState,
  ErrorState,
  FilterBar,
  MetricCard,
  PageContainer,
  PageHeader,
  SelectField,
  Skeleton,
  StatusBadge,
  StatusTone,
} from '../../components/ui';

interface PlatformMetricsResponse {
  kpis: {
    mrr: number;
    arr: number;
    totalClients: number;
    activeClients: number;
    activeResellers: number;
    totalResellers: number;
    activeSubscriptions: number;
    trialClients: number;
    activeUsers: number;
    overdueClients: number;
    suspendedClients: number;
    newSubscriptionsLast30d: number;
  };
  revenueSeries: {
    month: string;
    mrr: number;
    newClients: number;
    totalActive: number;
  }[];
  modalityDistribution: { name: string; key: string; value: number }[];
  originDistribution: { name: string; value: number }[];
  planDistribution: { name: string; value: number }[];
  platformHealth: {
    id: string;
    name: string;
    status: 'operational' | 'degraded' | 'offline' | 'not_configured';
    detail: string;
  }[];
  recentClients: {
    id: string;
    name: string;
    slug: string;
    origin: string;
    resellerName: string | null;
    planName: string;
    modality: 'URBAN' | 'RURAL' | 'MIXED';
    status: string;
    subscriptionStatus: string;
    createdAt: string;
  }[];
  recentResellers: {
    id: string;
    name: string;
    slug: string;
    status: string;
    clientCount: number;
    createdAt: string;
  }[];
  filters: {
    plans: { id: string; name: string }[];
    resellers: { id: string; name: string }[];
  };
}

const formatCurrencyBRL = (value: number) =>
  new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    maximumFractionDigits: 0,
  }).format(value || 0);

const formatDateBR = (iso?: string) => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('pt-BR');
};

const getStatusMeta = (status: string): { label: string; tone: StatusTone } => {
  const s = String(status || '').toLowerCase();
  if (s === 'active') return { label: 'Ativo', tone: 'success' };
  if (s === 'trial') return { label: 'Em teste', tone: 'brand' };
  if (s === 'payment_required') return { label: 'Inadimplente', tone: 'warning' };
  if (s === 'suspended' || s === 'canceled') return { label: 'Suspenso', tone: 'danger' };
  return { label: status || 'Indefinido', tone: 'info' };
};

const getHealthMeta = (
  status: string
): { label: string; tone: StatusTone } => {
  if (status === 'operational') return { label: 'Operacional', tone: 'success' };
  if (status === 'degraded') return { label: 'Degradado', tone: 'warning' };
  if (status === 'offline') return { label: 'Indisponível', tone: 'danger' };
  return { label: 'Não configurado', tone: 'info' };
};

const getModalityLabel = (modality: string) => {
  if (modality === 'RURAL') return 'Rural';
  if (modality === 'MIXED') return 'Mista';
  return 'Urbana';
};

const MegaAdminDashboard: React.FC = () => {
  const navigate = useNavigate();
  const { impersonateOrganization } = useAuth();

  const [metrics, setMetrics] = useState<PlatformMetricsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [days, setDays] = useState('180');
  const [planId, setPlanId] = useState('');
  const [resellerId, setResellerId] = useState('');
  const [origin, setOrigin] = useState('');
  const [modality, setModality] = useState('');

  // Audited Support Session Modal
  const [supportTarget, setSupportTarget] = useState<{
    id: string;
    name: string;
  } | null>(null);
  const [supportReason, setSupportReason] = useState('');
  const [supportLoading, setSupportLoading] = useState(false);

  const loadMetrics = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ days });
      if (planId) params.set('planId', planId);
      if (resellerId) params.set('resellerId', resellerId);
      if (origin) params.set('origin', origin);
      if (modality) params.set('modality', modality);

      const data = await callApi(`/api/mega/dashboard-metrics?${params.toString()}`, {
        hideError: true,
      });
      setMetrics(data);
    } catch (apiErr: any) {
      logger.warn(
        '[MegaAdminDashboard] Backend metrics unavailable, loading real data via Supabase client:',
        apiErr?.message
      );
      try {
        const [orgsRes, plansRes, usersCountRes] = await Promise.all([
          supabase
            .from('organizations')
            .select(
              'id, name, slug, status, is_reseller, parent_id, plan_id, niche, subscription_status, trial_ends_at, created_at'
            )
            .order('created_at', { ascending: false }),
          supabase.from('plans').select('id, name, price_monthly, price_yearly'),
          supabase.from('profiles').select('id', { count: 'exact', head: true }),
        ]);

        if (orgsRes.error) throw orgsRes.error;

        const allOrgs = orgsRes.data || [];
        const plans = plansRes.data || [];
        const planMap = new Map(plans.map((p: any) => [p.id, p]));
        const resellers = allOrgs.filter((o: any) => Boolean(o.is_reseller));
        const resellerMap = new Map(resellers.map((r: any) => [r.id, r]));

        let clients = allOrgs.filter((o: any) => !o.is_reseller);
        if (planId) clients = clients.filter((c: any) => c.plan_id === planId);
        if (resellerId) clients = clients.filter((c: any) => c.parent_id === resellerId);
        if (origin === 'direct') clients = clients.filter((c: any) => !c.parent_id);
        else if (origin === 'reseller') clients = clients.filter((c: any) => Boolean(c.parent_id));
        if (['URBAN', 'RURAL', 'MIXED'].includes(modality)) {
          clients = clients.filter((c: any) => resolveTenantModality(c) === modality);
        }

        const activeClients = clients.filter(
          (c: any) => String(c.status || '').toLowerCase() === 'active'
        );
        const activeResellers = resellers.filter(
          (r: any) => String(r.status || '').toLowerCase() === 'active'
        );
        const trialClients = clients.filter(
          (c: any) =>
            String(c.subscription_status || '').toLowerCase() === 'trial' ||
            (c.trial_ends_at && new Date(c.trial_ends_at).getTime() > Date.now())
        );
        const overdueClients = clients.filter(
          (c: any) =>
            String(c.subscription_status || '').toLowerCase() === 'payment_required'
        );
        const suspendedClients = clients.filter(
          (c: any) =>
            String(c.status || '').toLowerCase() === 'suspended' ||
            String(c.subscription_status || '').toLowerCase() === 'suspended'
        );
        const activeSubscriptions = activeClients.filter(
          (c: any) => c.plan_id && planMap.has(c.plan_id)
        );
        const mrr = activeSubscriptions.reduce((acc: number, org: any) => {
          const plan: any = planMap.get(org.plan_id);
          return acc + (Number(plan?.price_monthly) || 0);
        }, 0);

        const cutoffMs = Date.now() - 30 * 24 * 60 * 60 * 1000;
        const newSubscriptionsLast30d = clients.filter(
          (c: any) => c.created_at && new Date(c.created_at).getTime() >= cutoffMs
        ).length;

        const MONTHS = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
        const now = new Date();
        const monthsCount = Math.min(Math.max(Math.round((Number(days) || 180) / 30), 3), 12);
        const revenueSeries = Array.from({ length: monthsCount }, (_, idx) => {
          const d = new Date(now.getFullYear(), now.getMonth() - (monthsCount - 1 - idx), 1);
          const endOfMonth = new Date(d.getFullYear(), d.getMonth() + 1, 0, 23, 59, 59);
          const activeAtMonth = clients.filter((c: any) => {
            if (!c.created_at) return false;
            return (
              new Date(c.created_at) <= endOfMonth &&
              String(c.status || '').toLowerCase() === 'active'
            );
          });
          const monthMrr = activeAtMonth.reduce((sum: number, c: any) => {
            const p: any = c.plan_id ? planMap.get(c.plan_id) : null;
            return sum + (Number(p?.price_monthly) || 0);
          }, 0);
          const newInMonth = clients.filter((c: any) => {
            if (!c.created_at) return false;
            const created = new Date(c.created_at);
            return (
              created.getFullYear() === d.getFullYear() &&
              created.getMonth() === d.getMonth()
            );
          }).length;
          return {
            month: `${MONTHS[d.getMonth()]}/${String(d.getFullYear()).slice(2)}`,
            mrr: monthMrr,
            newClients: newInMonth,
            totalActive: activeAtMonth.length,
          };
        });

        const modalityCounts = { URBAN: 0, RURAL: 0, MIXED: 0 };
        clients.forEach((c: any) => {
          const m = resolveTenantModality(c);
          modalityCounts[m] += 1;
        });

        const directCount = clients.filter((c: any) => !c.parent_id).length;
        const planCounts: Record<string, number> = {};
        clients.forEach((c: any) => {
          const pName = (c.plan_id && (planMap.get(c.plan_id) as any)?.name) || 'Sem plano';
          planCounts[pName] = (planCounts[pName] || 0) + 1;
        });

        setMetrics({
          kpis: {
            mrr,
            arr: mrr * 12,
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
            { name: 'Via revendas', value: clients.length - directCount },
          ],
          planDistribution: Object.entries(planCounts).map(([name, value]) => ({
            name,
            value,
          })),
          platformHealth: [
            {
              id: 'database',
              name: 'Banco de dados (Supabase)',
              status: 'operational',
              detail: 'Conectado via sessão autenticada',
            },
            {
              id: 'api',
              name: 'API Backend Express',
              status: 'not_configured',
              detail: 'Verifique VITE_SUPABASE_URL no .env do servidor',
            },
          ],
          recentClients: clients.slice(0, 10).map((c: any) => ({
            id: c.id,
            name: c.name,
            slug: c.slug,
            origin: c.parent_id ? 'Revenda' : 'Cliente direto',
            resellerName: c.parent_id
              ? (resellerMap.get(c.parent_id) as any)?.name || 'Revenda'
              : null,
            planName: (c.plan_id && (planMap.get(c.plan_id) as any)?.name) || 'Sem plano',
            modality: resolveTenantModality(c),
            status: c.status || 'active',
            subscriptionStatus: c.subscription_status || c.status || 'active',
            createdAt: c.created_at,
          })),
          recentResellers: resellers.slice(0, 6).map((r: any) => ({
            id: r.id,
            name: r.name,
            slug: r.slug,
            status: r.status || 'active',
            clientCount: allOrgs.filter((o: any) => o.parent_id === r.id).length,
            createdAt: r.created_at,
          })),
          filters: {
            plans: plans.map((p: any) => ({ id: p.id, name: p.name })),
            resellers: resellers.map((r: any) => ({ id: r.id, name: r.name })),
          },
        });
      } catch (err: any) {
        logger.error('[MegaAdminDashboard] Failed to load platform metrics:', err);
        setError(
          err?.message || 'Não foi possível carregar os indicadores da plataforma.'
        );
      }
    } finally {
      setLoading(false);
    }
  }, [days, planId, resellerId, origin, modality]);

  useEffect(() => {
    void loadMetrics();
  }, [loadMetrics]);

  const handleStartSupportSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supportTarget || !supportReason.trim()) return;
    setSupportLoading(true);
    try {
      await impersonateOrganization(supportTarget.id, supportReason.trim());
      setSupportTarget(null);
      setSupportReason('');
      navigate('/urban');
    } catch (err: any) {
      logger.error('[MegaAdminDashboard] Support session failed:', err);
    } finally {
      setSupportLoading(false);
    }
  };

  return (
    <PageContainer>
      <PageHeader
        title="Visão geral"
        description="Acompanhe o desempenho comercial, assinaturas e saúde da plataforma WooMobzy."
        actions={
          <>
            <Button
              variant="secondary"
              size="md"
              icon={<RefreshCw size={15} />}
              onClick={() => void loadMetrics()}
              loading={loading}
            >
              Atualizar
            </Button>
            <Button
              variant="secondary"
              size="md"
              icon={<Network size={15} />}
              onClick={() => navigate('/platform/resellers')}
            >
              Revendas
            </Button>
            <Button
              variant="primary"
              size="md"
              icon={<Plus size={15} />}
              onClick={() => navigate('/platform/tenants')}
            >
              Novo cliente
            </Button>
          </>
        }
      />

      {/* Real Filters */}
      <FilterBar>
        <SelectField
          aria-label="Período"
          value={days}
          onChange={(e) => setDays(e.target.value)}
          className="h-9 text-xs"
        >
          <option value="90">Últimos 3 meses</option>
          <option value="180">Últimos 6 meses</option>
          <option value="365">Últimos 12 meses</option>
        </SelectField>

        <SelectField
          aria-label="Origem do cliente"
          value={origin}
          onChange={(e) => setOrigin(e.target.value)}
          className="h-9 text-xs"
        >
          <option value="">Todas as origens</option>
          <option value="direct">Clientes diretos</option>
          <option value="reseller">Via revendas</option>
        </SelectField>

        <SelectField
          aria-label="Modalidade imobiliária"
          value={modality}
          onChange={(e) => setModality(e.target.value)}
          className="h-9 text-xs"
        >
          <option value="">Todas as modalidades</option>
          <option value="URBAN">Urbana</option>
          <option value="RURAL">Rural</option>
          <option value="MIXED">Mista</option>
        </SelectField>

        {metrics?.filters.plans && metrics.filters.plans.length > 0 && (
          <SelectField
            aria-label="Plano"
            value={planId}
            onChange={(e) => setPlanId(e.target.value)}
            className="h-9 text-xs"
          >
            <option value="">Todos os planos</option>
            {metrics.filters.plans.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </SelectField>
        )}

        {metrics?.filters.resellers && metrics.filters.resellers.length > 0 && (
          <SelectField
            aria-label="Revenda"
            value={resellerId}
            onChange={(e) => setResellerId(e.target.value)}
            className="h-9 text-xs"
          >
            <option value="">Todas as revendas</option>
            {metrics.filters.resellers.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </SelectField>
        )}
      </FilterBar>

      {error && <ErrorState message={error} onRetry={() => void loadMetrics()} />}

      {/* Row 1: 4 Primary KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {loading && !metrics ? (
          Array.from({ length: 4 }).map((_, i) => (
            <Card key={i}>
              <Skeleton className="h-4 w-28" />
              <Skeleton className="mt-3 h-8 w-36" />
              <Skeleton className="mt-3 h-3 w-24" />
            </Card>
          ))
        ) : (
          <>
            <MetricCard
              label="Receita recorrente (MRR)"
              value={formatCurrencyBRL(metrics?.kpis.mrr || 0)}
              subtitle={`ARR estimado: ${formatCurrencyBRL(metrics?.kpis.arr || 0)}`}
              icon={<DollarSign size={16} />}
              onClick={() => navigate('/platform/billing')}
            />
            <MetricCard
              label="Clientes ativos"
              value={(metrics?.kpis.activeClients || 0).toLocaleString('pt-BR')}
              subtitle={`Total cadastrado: ${metrics?.kpis.totalClients || 0}`}
              icon={<Building2 size={16} />}
              onClick={() => navigate('/platform/tenants')}
            />
            <MetricCard
              label="Revendas ativas"
              value={(metrics?.kpis.activeResellers || 0).toLocaleString('pt-BR')}
              subtitle={`Total de revendas: ${metrics?.kpis.totalResellers || 0}`}
              icon={<Network size={16} />}
              onClick={() => navigate('/platform/resellers')}
            />
            <MetricCard
              label="Usuários ativos"
              value={(metrics?.kpis.activeUsers || 0).toLocaleString('pt-BR')}
              subtitle={`+${metrics?.kpis.newSubscriptionsLast30d || 0} novas contas (30d)`}
              icon={<Users size={16} />}
              onClick={() => navigate('/platform/users')}
            />
          </>
        )}
      </div>

      {/* Row 2: Secondary SaaS Indicators */}
      {metrics && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <MetricCard
            label="Assinaturas ativas"
            value={metrics.kpis.activeSubscriptions}
            subtitle="Vinculadas a planos ativos"
            icon={<CreditCard size={16} />}
          />
          <MetricCard
            label="Em período de teste"
            value={metrics.kpis.trialClients}
            subtitle="Contas em avaliação"
          />
          <MetricCard
            label="Inadimplentes"
            value={metrics.kpis.overdueClients}
            subtitle="Aguardando regularização"
            trend={
              metrics.kpis.overdueClients > 0
                ? { label: 'Atenção', tone: 'warning' }
                : { label: 'Em dia', tone: 'success' }
            }
          />
          <MetricCard
            label="Suspensos / Cancelados"
            value={metrics.kpis.suspendedClients}
            subtitle="Contas inativas"
          />
        </div>
      )}

      {/* Row 3: Revenue Evolution + Platform Health */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <ChartCard
          title="Evolução da receita recorrente"
          subtitle="MRR acumulado com base nas assinaturas ativas por mês"
          className="lg:col-span-8"
        >
          {metrics && metrics.revenueSeries.length > 0 ? (
            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={metrics.revenueSeries}
                  margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
                >
                  <CartesianGrid
                    stroke="#E2E8F0"
                    strokeDasharray="3 3"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="month"
                    stroke="#64748B"
                    fontSize={12}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    stroke="#64748B"
                    fontSize={12}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(v) => `R$ ${Number(v).toLocaleString('pt-BR')}`}
                  />
                  <Tooltip
                    formatter={(value: any) => [
                      formatCurrencyBRL(Number(value)),
                      'MRR',
                    ]}
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      border: '1px solid #E2E8F0',
                      borderRadius: '8px',
                      fontSize: '12px',
                      color: '#0F172A',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="mrr"
                    stroke="#FF6A00"
                    strokeWidth={2.5}
                    fill="#FFF3E8"
                    fillOpacity={0.9}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState
              title="Sem histórico suficiente"
              description="Cadastre assinaturas vinculadas a planos para acompanhar a evolução do MRR."
            />
          )}
        </ChartCard>

        <ChartCard
          title="Saúde da plataforma"
          subtitle="Monitoramento real dos serviços ativos"
          className="lg:col-span-4"
        >
          <div className="space-y-3">
            {(metrics?.platformHealth || []).map((svc) => {
              const meta = getHealthMeta(svc.status);
              return (
                <div
                  key={svc.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-[#E2E8F0] px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#0F172A] truncate">
                      {svc.name}
                    </p>
                    <p className="text-xs text-[#64748B] truncate">
                      {svc.detail}
                    </p>
                  </div>
                  <StatusBadge label={meta.label} tone={meta.tone} />
                </div>
              );
            })}
            {!loading && (!metrics || metrics.platformHealth.length === 0) && (
              <EmptyState title="Status indisponível" />
            )}
          </div>
        </ChartCard>
      </div>

      {/* Row 4: Modality & Origin Distribution */}
      {metrics && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <ChartCard
            title="Distribuição por modalidade imobiliária"
            subtitle="Classificação operacional das imobiliárias cadastradas"
          >
            <div className="h-[220px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={metrics.modalityDistribution}>
                  <CartesianGrid
                    stroke="#E2E8F0"
                    strokeDasharray="3 3"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="name"
                    stroke="#64748B"
                    fontSize={12}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    stroke="#64748B"
                    fontSize={12}
                    tickLine={false}
                    axisLine={false}
                    allowDecimals={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      border: '1px solid #E2E8F0',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Bar
                    dataKey="value"
                    name="Imobiliárias"
                    fill="#FF6A00"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={48}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </ChartCard>

          <ChartCard
            title="Origem dos clientes"
            subtitle="Clientes diretos da plataforma versus clientes de revendas White Label"
          >
            <div className="h-[220px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={metrics.originDistribution}>
                  <CartesianGrid
                    stroke="#E2E8F0"
                    strokeDasharray="3 3"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="name"
                    stroke="#64748B"
                    fontSize={12}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    stroke="#64748B"
                    fontSize={12}
                    tickLine={false}
                    axisLine={false}
                    allowDecimals={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      border: '1px solid #E2E8F0',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Bar
                    dataKey="value"
                    name="Clientes"
                    fill="#334155"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={48}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </ChartCard>
        </div>
      )}

      {/* Row 5: Latest Registered Clients Table */}
      <Card padding="none">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-[#E2E8F0]">
          <div>
            <h3 className="text-[15px] font-semibold text-[#0F172A]">
              Últimos clientes cadastrados
            </h3>
            <p className="text-xs text-[#64748B] mt-0.5">
              Imobiliárias recentes na plataforma. Acesso operacional apenas via modo de suporte auditado.
            </p>
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => navigate('/platform/tenants')}
          >
            Ver todos
          </Button>
        </div>

        <div className="overflow-x-auto">
          {metrics && metrics.recentClients.length > 0 ? (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-semibold text-[#64748B]">
                  <th className="px-5 py-3">Empresa</th>
                  <th className="px-5 py-3">Origem</th>
                  <th className="px-5 py-3">Plano</th>
                  <th className="px-5 py-3">Modalidade</th>
                  <th className="px-5 py-3">Cadastro</th>
                  <th className="px-5 py-3">Situação</th>
                  <th className="px-5 py-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] text-sm">
                {metrics.recentClients.map((client) => {
                  const st = getStatusMeta(client.subscriptionStatus || client.status);
                  return (
                    <tr
                      key={client.id}
                      className="hover:bg-[#F8FAFC] transition-colors"
                    >
                      <td className="px-5 py-3 font-medium text-[#0F172A]">
                        {client.name}
                      </td>
                      <td className="px-5 py-3 text-[#334155]">
                        {client.resellerName
                          ? `Revenda (${client.resellerName})`
                          : client.origin}
                      </td>
                      <td className="px-5 py-3 text-[#334155]">
                        {client.planName}
                      </td>
                      <td className="px-5 py-3 text-[#334155]">
                        {getModalityLabel(client.modality)}
                      </td>
                      <td className="px-5 py-3 text-[#64748B] tabular-nums">
                        {formatDateBR(client.createdAt)}
                      </td>
                      <td className="px-5 py-3">
                        <StatusBadge label={st.label} tone={st.tone} />
                      </td>
                      <td className="px-5 py-3 text-right">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() =>
                            setSupportTarget({ id: client.id, name: client.name })
                          }
                        >
                          Acessar suporte
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : (
            <div className="p-6">
              <EmptyState
                title="Nenhum cliente encontrado"
                description="Ajuste os filtros aplicados ou cadastre uma nova imobiliária."
              />
            </div>
          )}
        </div>
      </Card>

      {/* Audited Support Session Modal */}
      {supportTarget && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-[#0F172A]/45 p-4">
          <div className="w-full max-w-md rounded-xl border border-[#E2E8F0] bg-white p-6 shadow-md">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#FFF3E8] text-[#C2410C]">
                  <ShieldAlert size={18} />
                </span>
                <div>
                  <h3 className="text-base font-semibold text-[#0F172A]">
                    Iniciar modo de suporte
                  </h3>
                  <p className="text-xs text-[#64748B]">{supportTarget.name}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSupportTarget(null)}
                className="text-[#64748B] hover:text-[#0F172A] cursor-pointer"
                aria-label="Fechar"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleStartSupportSession} className="mt-4 space-y-4">
              <p className="text-xs text-[#334155] leading-relaxed">
                O acesso será temporário (15 minutos) e integralmente registrado
                na trilha de auditoria conforme a LGPD. Informe o motivo do
                atendimento:
              </p>

              <div>
                <label
                  htmlFor="support-reason"
                  className="block text-xs font-medium text-[#334155] mb-1.5"
                >
                  Motivo do acesso *
                </label>
                <textarea
                  id="support-reason"
                  required
                  rows={3}
                  value={supportReason}
                  onChange={(e) => setSupportReason(e.target.value)}
                  placeholder="Ex.: Chamado #1420 — Verificação de integração WhatsApp"
                  className="w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A] placeholder:text-[#64748B] focus:border-[#FF6A00] focus:outline-none focus:ring-2 focus:ring-[#FF6A00]/15"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <Button
                  variant="secondary"
                  onClick={() => setSupportTarget(null)}
                  disabled={supportLoading}
                >
                  Cancelar
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  loading={supportLoading}
                  disabled={!supportReason.trim()}
                >
                  Iniciar sessão auditada
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </PageContainer>
  );
};

export default MegaAdminDashboard;
