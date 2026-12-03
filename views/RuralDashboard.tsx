import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  MapPin,
  Plus,
  ShieldCheck,
  Trees,
  Users,
  Wheat,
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
import { useAuth } from '../context/AuthContext';
import { supabase } from '../services/supabase';
import { isRuralProperty } from '../utils/propertyNiche';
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

const MONTH_LABELS = [
  'Jan',
  'Fev',
  'Mar',
  'Abr',
  'Mai',
  'Jun',
  'Jul',
  'Ago',
  'Set',
  'Out',
  'Nov',
  'Dez',
];

const RuralDashboard: React.FC = () => {
  const navigate = useNavigate();
  const { profile } = useAuth();
  const [ruralProperties, setRuralProperties] = useState<any[]>([]);
  const [leads, setLeads] = useState<any[]>([]);
  const [leadCount, setLeadCount] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!profile?.organization_id) {
      setLoading(false);
      return;
    }

    const loadData = async () => {
      try {
        const [{ data: propertyRows }, { data: leadRows, count: lCount }] =
          await Promise.all([
            supabase
              .from('properties')
              .select(
                'id, title, property_type, niche, price, status, state, total_area_ha, features, created_at'
              )
              .eq('organization_id', profile.organization_id!),
            supabase
              .from('leads')
              .select('id, name, source, status, created_at', {
                count: 'exact',
              })
              .eq('organization_id', profile.organization_id!)
              .order('created_at', { ascending: false })
              .limit(200),
          ]);

        setRuralProperties((propertyRows || []).filter(isRuralProperty));
        setLeads(leadRows || []);
        setLeadCount(lCount || (leadRows || []).length);
      } catch (err) {
        logger.error('RuralDashboard loader error:', err);
      } finally {
        setLoading(false);
      }
    };

    void loadData();
  }, [profile?.organization_id]);

  const propertyCount = ruralProperties.length;
  const totalHectares = ruralProperties.reduce(
    (sum, p) => sum + (Number(p.total_area_ha) || 0),
    0
  );
  const pendingDueDiligence = ruralProperties.filter((property) => {
    const validation = property.features?.rural_due_diligence?.validation;
    return !validation || Number(validation.riskScore || 0) < 80;
  }).length;

  const now = new Date();
  const leadsEvolutionData = Array.from({ length: 6 }, (_, idx) => {
    const d = new Date(now.getFullYear(), now.getMonth() - (5 - idx), 1);
    const count = leads.filter((l) => {
      if (!l.created_at) return false;
      const created = new Date(l.created_at);
      return (
        created.getFullYear() === d.getFullYear() &&
        created.getMonth() === d.getMonth()
      );
    }).length;
    return { month: MONTH_LABELS[d.getMonth()], leads: count };
  });

  const stateCounts = ruralProperties.reduce<Record<string, number>>((acc, p) => {
    const st = String(p.state || 'Não informado').trim() || 'Não informado';
    acc[st] = (acc[st] || 0) + 1;
    return acc;
  }, {});

  const regionData = Object.entries(stateCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([state, total]) => ({ state, total }));

  return (
    <PageContainer>
      <PageHeader
        title="Visão geral rural"
        description="Acompanhe fazendas, área produtiva, documentação fundiária e investidores."
        actions={
          <>
            <Button
              variant="secondary"
              icon={<MapPin size={15} />}
              onClick={() => navigate('/rural/territorio/maps')}
            >
              Mapas e GIS
            </Button>
            <Button
              variant="primary"
              icon={<Plus size={15} />}
              onClick={() => navigate('/rural/properties/new')}
            >
              Nova propriedade
            </Button>
          </>
        }
      />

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
              label="Propriedades rurais"
              value={propertyCount.toLocaleString('pt-BR')}
              subtitle="Fazendas, sítios e áreas"
              icon={<Trees size={16} />}
              onClick={() => navigate('/rural/properties')}
            />
            <MetricCard
              label="Área total em carteira"
              value={`${totalHectares.toLocaleString('pt-BR', { maximumFractionDigits: 0 })} ha`}
              subtitle="Hectares cadastrados"
              icon={<Wheat size={16} />}
            />
            <MetricCard
              label="Investidores e leads"
              value={leadCount.toLocaleString('pt-BR')}
              subtitle="Contatos ativos no CRM"
              icon={<Users size={16} />}
              onClick={() => navigate('/rural/crm')}
            />
            <MetricCard
              label="Pendências fundiárias"
              value={pendingDueDiligence.toLocaleString('pt-BR')}
              subtitle="Imóveis sem due diligence completa"
              icon={<ShieldCheck size={16} />}
              onClick={() => navigate('/rural/territorio/due-diligence')}
            />
          </>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <ChartCard
          title="Evolução de leads (6 meses)"
          subtitle="Captação mensal de investidores e compradores rurais"
        >
          <div className="h-[240px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={leadsEvolutionData}>
                <CartesianGrid stroke="#E2E8F0" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="month" stroke="#64748B" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke="#64748B" fontSize={12} tickLine={false} axisLine={false} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    border: '1px solid #E2E8F0',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="leads"
                  name="Leads"
                  stroke="#FF6A00"
                  strokeWidth={2.5}
                  fill="#FFF3E8"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard
          title="Propriedades por estado"
          subtitle="Distribuição geográfica da carteira rural"
        >
          {regionData.length > 0 ? (
            <div className="h-[240px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={regionData}>
                  <CartesianGrid stroke="#E2E8F0" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="state" stroke="#64748B" fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis stroke="#64748B" fontSize={12} tickLine={false} axisLine={false} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      border: '1px solid #E2E8F0',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="total" name="Propriedades" fill="#334155" radius={[6, 6, 0, 0]} maxBarSize={44} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState
              title="Nenhuma propriedade cadastrada"
              description="Cadastre propriedades rurais para visualizar a distribuição por estado."
            />
          )}
        </ChartCard>
      </div>

      <Card padding="none">
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-[#E2E8F0]">
          <div>
            <h3 className="text-[15px] font-semibold text-[#0F172A]">
              Leads e investidores recentes
            </h3>
            <p className="text-xs text-[#64748B] mt-0.5">
              Últimos contatos registrados na operação rural.
            </p>
          </div>
          <Button variant="secondary" size="sm" onClick={() => navigate('/rural/crm')}>
            Ver CRM Agro
          </Button>
        </div>

        <div className="overflow-x-auto">
          {leads.length > 0 ? (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-semibold text-[#64748B]">
                  <th className="px-5 py-3">Investidor / Lead</th>
                  <th className="px-5 py-3">Origem</th>
                  <th className="px-5 py-3">Interesse</th>
                  <th className="px-5 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] text-sm">
                {leads.slice(0, 8).map((lead) => (
                  <tr
                    key={lead.id}
                    onClick={() => navigate('/rural/crm')}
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

export default RuralDashboard;
