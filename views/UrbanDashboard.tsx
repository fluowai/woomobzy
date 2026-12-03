import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Briefcase,
  Building2,
  Calendar,
  DollarSign,
  Plus,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../services/supabase';
import { logger } from '@/utils/logger';
import {
  Button,
  Card,
  ChartCard,
  EmptyState,
  MetricCard,
  PageContainer,
  PageHeader,
  Skeleton,
  StatusBadge,
} from '../components/ui';

const UrbanDashboard: React.FC = () => {
  const navigate = useNavigate();
  const { profile } = useAuth();
  const [properties, setProperties] = useState<any[]>([]);
  const [leads, setLeads] = useState<any[]>([]);
  const [propertyCount, setPropertyCount] = useState(0);
  const [leadCount, setLeadCount] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!profile?.organization_id) {
      setLoading(false);
      return;
    }

    const loadData = async () => {
      try {
        const organizationId = profile.organization_id!;
        const [{ data: propRows, count: pCount }, { data: leadRows, count: lCount }] =
          await Promise.all([
            supabase
              .from('properties')
              .select('id, title, property_type, price, status, created_at', { count: 'exact' })
              .eq('organization_id', organizationId),
            supabase
              .from('leads')
              .select('id, name, source, status, created_at', {
                count: 'exact',
              })
              .eq('organization_id', organizationId)
              .order('created_at', { ascending: false })
              .limit(200),
          ]);

        setProperties(propRows || []);
        setLeads(leadRows || []);
        setPropertyCount(pCount || (propRows || []).length);
        setLeadCount(lCount || (leadRows || []).length);
      } catch (err) {
        logger.error('UrbanDashboard load error:', err);
      } finally {
        setLoading(false);
      }
    };

    void loadData();
  }, [profile?.organization_id]);

  const thirtyDaysAgo = Date.now() - 30 * 24 * 60 * 60 * 1000;
  const newDealsCount = leads.filter(
    (l) => l.created_at && new Date(l.created_at).getTime() >= thirtyDaysAgo
  ).length;

  const negotiatingLeads = leads.filter((l) => {
    const s = String(l.status || '').toLowerCase();
    return s.includes('negocia') || s.includes('propost') || s.includes('qualif');
  });

  const totalNegotiatingValue = negotiatingLeads.reduce(
    (sum, l) => sum + (Number(l.budget) || 0),
    0
  );

  const formattedPipelineValue =
    totalNegotiatingValue > 0
      ? new Intl.NumberFormat('pt-BR', {
          style: 'currency',
          currency: 'BRL',
          maximumFractionDigits: 0,
        }).format(totalNegotiatingValue)
      : 'R$ 0';

  const typeCounts = properties.reduce<Record<string, number>>((acc, p) => {
    const key = String(p.property_type || 'Outro').trim() || 'Outro';
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {});

  const propertyTypeData = Object.entries(typeCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([name, total]) => ({ name, total }));

  const originCounts = leads.reduce<Record<string, number>>((acc, l) => {
    const src = String(l.source || 'Direto').trim() || 'Direto';
    acc[src] = (acc[src] || 0) + 1;
    return acc;
  }, {});

  const leadOriginData = Object.entries(originCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([name, total]) => ({ name, total }));

  return (
    <PageContainer>
      <PageHeader
        title="Visão geral"
        description="Acompanhe leads, imóveis disponíveis e negociações da sua operação imobiliária."
        actions={
          <>
            <Button
              variant="secondary"
              icon={<Calendar size={15} />}
              onClick={() => navigate('/urban/agenda')}
            >
              Agenda
            </Button>
            <Button
              variant="primary"
              icon={<Plus size={15} />}
              onClick={() => navigate('/urban/properties/new')}
            >
              Novo imóvel
            </Button>
          </>
        }
      />

      {/* Primary KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {loading ? (
          Array.from({ length: 4 }).map((_, i) => (
            <Card key={i}>
              <Skeleton className="h-4 w-28" />
              <Skeleton className="mt-3 h-8 w-24" />
              <Skeleton className="mt-3 h-3 w-32" />
            </Card>
          ))
        ) : (
          <>
            <MetricCard
              label="Leads recebidos"
              value={leadCount.toLocaleString('pt-BR')}
              subtitle={`${newDealsCount} nos últimos 30 dias`}
              icon={<Users size={16} />}
              onClick={() => navigate('/urban/crm')}
            />
            <MetricCard
              label="Imóveis disponíveis"
              value={propertyCount.toLocaleString('pt-BR')}
              subtitle="Carteira cadastrada"
              icon={<Building2 size={16} />}
              onClick={() => navigate('/urban/properties')}
            />
            <MetricCard
              label="Negociações abertas"
              value={negotiatingLeads.length.toLocaleString('pt-BR')}
              subtitle="Leads em atendimento ativo"
              icon={<Briefcase size={16} />}
              onClick={() => navigate('/urban/kanban')}
            />
            <MetricCard
              label="Volume em negociação"
              value={formattedPipelineValue}
              subtitle="Orçamento estimado no funil"
              icon={<DollarSign size={16} />}
              onClick={() => navigate('/urban/financeiro')}
            />
          </>
        )}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <ChartCard
          title="Imóveis por tipologia"
          subtitle="Distribuição da carteira urbana ativa"
        >
          {propertyTypeData.length > 0 ? (
            <div className="h-[240px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={propertyTypeData}>
                  <CartesianGrid stroke="#E2E8F0" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="name" stroke="#64748B" fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis stroke="#64748B" fontSize={12} tickLine={false} axisLine={false} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      border: '1px solid #E2E8F0',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="total" name="Imóveis" fill="#FF6A00" radius={[6, 6, 0, 0]} maxBarSize={44} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState
              title="Nenhum imóvel cadastrado"
              description="Adicione imóveis para visualizar a distribuição da carteira."
              action={
                <Button size="sm" onClick={() => navigate('/urban/properties/new')}>
                  Cadastrar imóvel
                </Button>
              }
            />
          )}
        </ChartCard>

        <ChartCard
          title="Origem dos leads"
          subtitle="Canais de captação registrados"
        >
          {leadOriginData.length > 0 ? (
            <div className="h-[240px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={leadOriginData}>
                  <CartesianGrid stroke="#E2E8F0" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="name" stroke="#64748B" fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis stroke="#64748B" fontSize={12} tickLine={false} axisLine={false} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      border: '1px solid #E2E8F0',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="total" name="Leads" fill="#334155" radius={[6, 6, 0, 0]} maxBarSize={44} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState
              title="Nenhum lead registrado"
              description="Quando novos leads chegarem, os canais de origem aparecerão aqui."
            />
          )}
        </ChartCard>
      </div>

      {/* Recent Leads Table */}
      <Card padding="none">
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-[#E2E8F0]">
          <div>
            <h3 className="text-[15px] font-semibold text-[#0F172A]">
              Leads recentes
            </h3>
            <p className="text-xs text-[#64748B] mt-0.5">
              Últimos contatos recebidos no CRM.
            </p>
          </div>
          <Button variant="secondary" size="sm" onClick={() => navigate('/urban/crm')}>
            Ver CRM
          </Button>
        </div>

        <div className="overflow-x-auto">
          {leads.length > 0 ? (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-semibold text-[#64748B]">
                  <th className="px-5 py-3">Contato</th>
                  <th className="px-5 py-3">Origem</th>
                  <th className="px-5 py-3">Interesse</th>
                  <th className="px-5 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] text-sm">
                {leads.slice(0, 8).map((lead) => (
                  <tr
                    key={lead.id}
                    onClick={() => navigate('/urban/crm')}
                    className="hover:bg-[#F8FAFC] cursor-pointer"
                  >
                    <td className="px-5 py-3 font-medium text-[#0F172A]">
                      {lead.name || 'Sem nome'}
                    </td>
                    <td className="px-5 py-3 text-[#334155]">
                      {lead.source || 'Direto'}
                    </td>
                    <td className="px-5 py-3 text-[#334155]">
                      {lead.interest || '—'}
                    </td>
                    <td className="px-5 py-3">
                      <StatusBadge label={lead.status || 'Novo'} tone="brand" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <div className="p-6">
              <EmptyState title="Sem leads recentes" />
            </div>
          )}
        </div>
      </Card>
    </PageContainer>
  );
};

export default UrbanDashboard;
