import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Building2,
  CheckCircle2,
  Clock,
  DollarSign,
  Plus,
  RefreshCw,
} from 'lucide-react';
import { callApi } from '../../src/lib/api';
import { supabase } from '../../services/supabase';
import { resolveTenantModality } from '../../src/lib/rbac';
import { useAuth } from '../../context/AuthContext';
import { logger } from '@/utils/logger';
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  MetricCard,
  PageContainer,
  PageHeader,
  Skeleton,
  StatusBadge,
  StatusTone,
} from '../../components/ui';

interface ResellerMetricsResponse {
  kpis: {
    totalClients: number;
    activeClients: number;
    trialClients: number;
    overdueClients: number;
    suspendedClients: number;
    mrr: number;
  };
  modalityDistribution: { URBAN: number; RURAL: number; MIXED: number };
  recentClients: {
    id: string;
    name: string;
    slug: string;
    planName: string;
    modality: 'URBAN' | 'RURAL' | 'MIXED';
    status: string;
    subscriptionStatus: string;
    createdAt: string;
  }[];
}

const formatCurrencyBRL = (value: number) =>
  new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    maximumFractionDigits: 0,
  }).format(value || 0);

const getStatusMeta = (status: string): { label: string; tone: StatusTone } => {
  const s = String(status || '').toLowerCase();
  if (s === 'active') return { label: 'Ativo', tone: 'success' };
  if (s === 'trial') return { label: 'Em teste', tone: 'brand' };
  if (s === 'payment_required') return { label: 'Inadimplente', tone: 'warning' };
  if (s === 'suspended' || s === 'canceled') return { label: 'Suspenso', tone: 'danger' };
  return { label: status || 'Indefinido', tone: 'info' };
};

const SuperAdminDashboard: React.FC = () => {
  const navigate = useNavigate();
  const { profile } = useAuth();
  const [metrics, setMetrics] = useState<ResellerMetricsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadMetrics = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await callApi('/api/mega/reseller-metrics', {
        hideError: true,
      });
      setMetrics(data);
    } catch (apiErr: any) {
      logger.warn('[ResellerDashboard] Falling back to Supabase client:', apiErr?.message);
      try {
        const resellerId = profile?.organization_id;
        if (!resellerId) throw new Error('Revenda não identificada.');

        const [clientsRes, plansRes] = await Promise.all([
          supabase
            .from('organizations')
            .select('id, name, slug, status, plan_id, niche, subscription_status, trial_ends_at, created_at')
            .eq('parent_id', resellerId)
            .eq('is_reseller', false)
            .order('created_at', { ascending: false }),
          supabase.from('plans').select('id, name, price_monthly'),
        ]);
        if (clientsRes.error) throw clientsRes.error;

        const clients = clientsRes.data || [];
        const planMap = new Map((plansRes.data || []).map((p: any) => [p.id, p]));
        const activeClients = clients.filter((c: any) => String(c.status || '').toLowerCase() === 'active');
        const trialClients = clients.filter(
          (c: any) =>
            String(c.subscription_status || '').toLowerCase() === 'trial' ||
            (c.trial_ends_at && new Date(c.trial_ends_at).getTime() > Date.now())
        );
        const overdueClients = clients.filter(
          (c: any) => String(c.subscription_status || '').toLowerCase() === 'payment_required'
        );
        const suspendedClients = clients.filter(
          (c: any) =>
            String(c.status || '').toLowerCase() === 'suspended' ||
            String(c.subscription_status || '').toLowerCase() === 'suspended'
        );
        const mrr = activeClients.reduce((sum: number, c: any) => {
          const p: any = c.plan_id ? planMap.get(c.plan_id) : null;
          return sum + (Number(p?.price_monthly) || 0);
        }, 0);
        const modalityCounts = { URBAN: 0, RURAL: 0, MIXED: 0 };
        clients.forEach((c: any) => {
          modalityCounts[resolveTenantModality(c)] += 1;
        });

        setMetrics({
          kpis: {
            totalClients: clients.length,
            activeClients: activeClients.length,
            trialClients: trialClients.length,
            overdueClients: overdueClients.length,
            suspendedClients: suspendedClients.length,
            mrr,
          },
          modalityDistribution: modalityCounts,
          recentClients: clients.slice(0, 10).map((c: any) => ({
            id: c.id,
            name: c.name,
            slug: c.slug,
            planName: (c.plan_id && (planMap.get(c.plan_id) as any)?.name) || 'Sem plano',
            modality: resolveTenantModality(c),
            status: c.status || 'active',
            subscriptionStatus: c.subscription_status || c.status || 'active',
            createdAt: c.created_at,
          })),
        });
      } catch (err: any) {
        logger.error('[ResellerDashboard] Error loading reseller metrics:', err);
        setError(
          err?.message || 'Não foi possível carregar os indicadores da revenda.'
        );
      }
    } finally {
      setLoading(false);
    }
  }, [profile?.organization_id]);

  useEffect(() => {
    void loadMetrics();
  }, [loadMetrics]);

  return (
    <PageContainer>
      <PageHeader
        title="Visão geral da revenda"
        description="Acompanhe seus clientes vinculados, assinaturas e receita recorrente da operação White Label."
        actions={
          <>
            <Button
              variant="secondary"
              icon={<RefreshCw size={15} />}
              onClick={() => void loadMetrics()}
              loading={loading}
            >
              Atualizar
            </Button>
            <Button
              variant="primary"
              icon={<Plus size={15} />}
              onClick={() => navigate('/reseller/customers')}
            >
              Novo cliente
            </Button>
          </>
        }
      />

      {error && <ErrorState message={error} onRetry={() => void loadMetrics()} />}

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {loading && !metrics ? (
          Array.from({ length: 4 }).map((_, i) => (
            <Card key={i}>
              <Skeleton className="h-4 w-28" />
              <Skeleton className="mt-3 h-8 w-32" />
              <Skeleton className="mt-3 h-3 w-20" />
            </Card>
          ))
        ) : (
          <>
            <MetricCard
              label="Receita recorrente (MRR)"
              value={formatCurrencyBRL(metrics?.kpis.mrr || 0)}
              subtitle="Assinaturas ativas da revenda"
              icon={<DollarSign size={16} />}
              onClick={() => navigate('/reseller/billing')}
            />
            <MetricCard
              label="Meus clientes"
              value={metrics?.kpis.totalClients || 0}
              subtitle="Imobiliárias vinculadas"
              icon={<Building2 size={16} />}
              onClick={() => navigate('/reseller/customers')}
            />
            <MetricCard
              label="Clientes ativos"
              value={metrics?.kpis.activeClients || 0}
              subtitle={`Inadimplentes: ${metrics?.kpis.overdueClients || 0}`}
              icon={<CheckCircle2 size={16} />}
            />
            <MetricCard
              label="Clientes em teste"
              value={metrics?.kpis.trialClients || 0}
              subtitle={`Suspensos: ${metrics?.kpis.suspendedClients || 0}`}
              icon={<Clock size={16} />}
            />
          </>
        )}
      </div>

      <Card padding="none">
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-[#E2E8F0]">
          <div>
            <h3 className="text-[15px] font-semibold text-[#0F172A]">
              Imobiliárias da revenda
            </h3>
            <p className="text-xs text-[#64748B] mt-0.5">
              Últimos clientes cadastrados na sua operação.
            </p>
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => navigate('/reseller/customers')}
          >
            Gerenciar clientes
          </Button>
        </div>

        <div className="overflow-x-auto">
          {metrics && metrics.recentClients.length > 0 ? (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-semibold text-[#64748B]">
                  <th className="px-5 py-3">Imobiliária</th>
                  <th className="px-5 py-3">Plano</th>
                  <th className="px-5 py-3">Modalidade</th>
                  <th className="px-5 py-3">Situação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] text-sm">
                {metrics.recentClients.map((client) => {
                  const st = getStatusMeta(client.subscriptionStatus || client.status);
                  return (
                    <tr key={client.id} className="hover:bg-[#F8FAFC]">
                      <td className="px-5 py-3 font-medium text-[#0F172A]">
                        {client.name}
                      </td>
                      <td className="px-5 py-3 text-[#334155]">
                        {client.planName}
                      </td>
                      <td className="px-5 py-3 text-[#334155]">
                        {client.modality === 'RURAL'
                          ? 'Rural'
                          : client.modality === 'MIXED'
                            ? 'Mista'
                            : 'Urbana'}
                      </td>
                      <td className="px-5 py-3">
                        <StatusBadge label={st.label} tone={st.tone} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : (
            <div className="p-6">
              <EmptyState
                title="Nenhum cliente vinculado"
                description="Cadastre sua primeira imobiliária cliente para iniciar sua operação."
                action={
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => navigate('/reseller/customers')}
                  >
                    Cadastrar cliente
                  </Button>
                }
              />
            </div>
          )}
        </div>
      </Card>
    </PageContainer>
  );
};

export default SuperAdminDashboard;
