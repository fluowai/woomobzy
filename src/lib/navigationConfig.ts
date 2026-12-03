import {
  AccessScope,
  CanonicalRole,
  getRoleDisplayName,
  getScopeHeaderTitle,
  resolveCanonicalRole,
} from './rbac';

export type UserProfileRole =
  | 'platform_owner'
  | 'platform_admin'
  | 'superadmin'
  | 'reseller_admin'
  | 'admin'
  | 'gerente'
  | 'broker'
  | 'assistente'
  | 'user'
  | 'customer_user';

export type NavigationContext =
  | 'urban'
  | 'rural'
  | 'superadmin'
  | 'reseller'
  | 'megaadmin'
  | 'platform'
  | 'woocontrol'
  | 'portal';

export interface NavigationSubItem {
  id: string;
  label: string;
  path: string;
  exact?: boolean;
}

export interface NavigationItem {
  id: string;
  label: string;
  path: string;
  iconName: string;
  group?: string;
  exact?: boolean;
  children?: NavigationSubItem[];
  badge?: string | number;
}

export function normalizeProfileRole(
  role?: string | null,
  isResellerOrg = false
): UserProfileRole {
  const r = String(role || '')
    .toLowerCase()
    .trim()
    .replace(/[\s-]+/g, '_');

  if (r === 'platform_owner' || r === 'platformowner') return 'platform_owner';
  if (
    r === 'platform_admin' ||
    r === 'platformadmin' ||
    r === 'megaadmin' ||
    r === 'mega_admin'
  ) {
    return isResellerOrg ? 'reseller_admin' : 'platform_admin';
  }
  if (r === 'reseller_admin' || r === 'reselleradmin' || r === 'master_reseller_admin') {
    return 'reseller_admin';
  }
  if (r === 'superadmin' || r === 'super_admin') {
    // CRITICAL FIX: superadmin without is_reseller is Platform Admin (MEGA_ADMIN), NOT Reseller!
    return isResellerOrg ? 'reseller_admin' : 'platform_admin';
  }
  if (r === 'admin' || r === 'administrator' || r === 'tenant_admin' || r === 'gestor') {
    return 'admin';
  }
  if (r === 'gerente' || r === 'manager' || r === 'commercialmanager' || r === 'supervisor') {
    return 'gerente';
  }
  if (r === 'broker' || r === 'corretor') return 'broker';
  if (r === 'assistente' || r === 'assistant' || r === 'atendente' || r === 'agent') {
    return 'assistente';
  }
  return 'user';
}

export function getProfileDisplayTitle(
  role?: string | null,
  context: NavigationContext = 'urban',
  organizationName?: string | null,
  scope?: AccessScope | null
): string {
  if (scope) {
    return getScopeHeaderTitle(scope, organizationName);
  }
  if (context === 'megaadmin' || context === 'platform') {
    return 'Administração da plataforma';
  }
  if (context === 'woocontrol') {
    return 'Woo Control • Plataforma';
  }
  if (context === 'superadmin' || context === 'reseller') {
    return organizationName
      ? `Revenda White Label • ${organizationName}`
      : 'Revenda White Label';
  }
  const canonical: CanonicalRole = resolveCanonicalRole({
    role,
    organization: { name: organizationName },
  });
  return organizationName || getRoleDisplayName(canonical);
}

/**
 * Definitive Mega Admin Navigation — Strictly SaaS Platform Administration.
 * ZERO real estate operational items (no imóveis, arrendamentos, funil imobiliário, etc.).
 */
export function getPlatformNavigation(): NavigationItem[] {
  return [
    // Grupo: Plataforma
    {
      id: 'overview',
      group: 'Plataforma',
      label: 'Visão geral',
      path: '/platform/dashboard',
      iconName: 'LayoutDashboard',
      exact: true,
    },
    {
      id: 'direct-clients',
      group: 'Plataforma',
      label: 'Clientes finais',
      path: '/platform/tenants',
      iconName: 'Building2',
      children: [
        { id: 'all-tenants', label: 'Todas as imobiliárias', path: '/platform/tenants', exact: true },
        { id: 'direct', label: 'Clientes diretos', path: '/platform/direct-clients' },
      ],
    },
    {
      id: 'resellers',
      group: 'Plataforma',
      label: 'Revendas White Label',
      path: '/platform/resellers',
      iconName: 'Network',
    },

    // Grupo: Comercial SaaS
    {
      id: 'plans',
      group: 'Comercial SaaS',
      label: 'Planos e módulos',
      path: '/platform/plans',
      iconName: 'Layers',
      children: [
        { id: 'plans-list', label: 'Planos SaaS', path: '/platform/plans', exact: true },
        { id: 'modules', label: 'Módulos e recursos', path: '/platform/modules' },
      ],
    },
    {
      id: 'subscriptions',
      group: 'Comercial SaaS',
      label: 'Assinaturas',
      path: '/platform/subscriptions',
      iconName: 'CreditCard',
    },

    // Grupo: Financeiro SaaS
    {
      id: 'billing',
      group: 'Financeiro SaaS',
      label: 'Financeiro SaaS',
      path: '/platform/billing',
      iconName: 'DollarSign',
    },

    // Grupo: Administração
    {
      id: 'users',
      group: 'Administração',
      label: 'Usuários administrativos',
      path: '/platform/users',
      iconName: 'Users',
    },
    {
      id: 'domains',
      group: 'Administração',
      label: 'Domínios e SSL',
      path: '/platform/domains',
      iconName: 'Globe',
    },
    {
      id: 'settings',
      group: 'Administração',
      label: 'Configurações globais',
      path: '/platform/settings',
      iconName: 'Settings',
    },

    // Grupo: Tecnologia
    {
      id: 'integrations',
      group: 'Tecnologia',
      label: 'Integrações e APIs',
      path: '/platform/integrations',
      iconName: 'Plug',
      children: [
        { id: 'connections', label: 'Conexões WhatsApp', path: '/platform/integrations', exact: true },
        { id: 'ai-credits', label: 'Créditos e Serviços IA', path: '/platform/ai-credits' },
        { id: 'importer', label: 'Importador Inteligente', path: '/platform/importer' },
      ],
    },
    {
      id: 'infrastructure',
      group: 'Tecnologia',
      label: 'Infraestrutura',
      path: '/platform/infrastructure',
      iconName: 'Activity',
      children: [
        { id: 'monitoring', label: 'Saúde dos serviços', path: '/platform/infrastructure', exact: true },
        { id: 'analytics', label: 'Indicadores globais', path: '/platform/analytics' },
        { id: 'storage', label: 'Consumo de Storage', path: '/platform/storage' },
      ],
    },

    // Grupo: Suporte e segurança
    {
      id: 'support',
      group: 'Suporte e segurança',
      label: 'Suporte',
      path: '/platform/support',
      iconName: 'HelpCircle',
    },
    {
      id: 'audit',
      group: 'Suporte e segurança',
      label: 'Auditoria e segurança',
      path: '/platform/audit',
      iconName: 'ShieldCheck',
    },
  ];
}

/**
 * Definitive White Label Reseller Navigation — Strictly scoped to own customers & branding.
 */
export function getResellerNavigation(): NavigationItem[] {
  return [
    {
      id: 'overview',
      group: 'Operação da revenda',
      label: 'Visão geral',
      path: '/reseller/dashboard',
      iconName: 'LayoutDashboard',
      exact: true,
    },
    {
      id: 'customers',
      group: 'Operação da revenda',
      label: 'Meus clientes',
      path: '/reseller/customers',
      iconName: 'Building2',
    },
    {
      id: 'subscriptions',
      group: 'Comercial',
      label: 'Planos autorizados',
      path: '/reseller/plans',
      iconName: 'CreditCard',
    },
    {
      id: 'billing',
      group: 'Comercial',
      label: 'Financeiro',
      path: '/reseller/billing',
      iconName: 'DollarSign',
    },
    {
      id: 'users',
      group: 'Administração',
      label: 'Usuários',
      path: '/reseller/users',
      iconName: 'Users',
    },
    {
      id: 'branding',
      group: 'Administração',
      label: 'Identidade visual',
      path: '/reseller/branding',
      iconName: 'Palette',
    },
    {
      id: 'domains',
      group: 'Administração',
      label: 'Domínios',
      path: '/reseller/domains',
      iconName: 'Globe',
    },
    {
      id: 'connections',
      group: 'Administração',
      label: 'Conexões e canais',
      path: '/reseller/connections',
      iconName: 'Plug',
    },
    {
      id: 'support',
      group: 'Atendimento',
      label: 'Suporte',
      path: '/reseller/support',
      iconName: 'HelpCircle',
    },
    {
      id: 'audit',
      group: 'Atendimento',
      label: 'Auditoria',
      path: '/reseller/audit',
      iconName: 'ScrollText',
    },
  ];
}

/**
 * Retorna os itens de navegação canônicos para cada perfil e contexto.
 */
export function getNavigationForProfile(
  role?: string | null,
  context: NavigationContext = 'urban',
  options?: {
    isRural?: boolean;
    hasHybridAccess?: boolean;
    isResellerOrg?: boolean;
  }
): NavigationItem[] {
  // 1. Platform / Mega Admin context — ALWAYS returns Platform Navigation
  if (context === 'megaadmin' || context === 'platform') {
    return getPlatformNavigation();
  }

  // 2. Reseller / SuperAdmin context — ALWAYS returns Reseller Navigation
  if (context === 'superadmin' || context === 'reseller') {
    return getResellerNavigation();
  }

  // 3. Woo Control context
  if (context === 'woocontrol') {
    return [
      { id: 'overview', group: 'Plataforma', label: 'Visão geral', path: '/woo-control', iconName: 'Activity', exact: true },
      {
        id: 'network',
        group: 'Rede',
        label: 'Rede e licenças',
        path: '/woo-control/resellers',
        iconName: 'Network',
        children: [
          { id: 'resellers', label: 'Revendas White Label', path: '/woo-control/resellers' },
          { id: 'customers', label: 'Clientes Imobiliárias', path: '/woo-control/customers' },
          { id: 'products', label: 'Produtos & Planos', path: '/woo-control/products' },
          { id: 'licensing', label: 'Licenciamento', path: '/woo-control/licensing' },
        ],
      },
      {
        id: 'infrastructure',
        group: 'Tecnologia',
        label: 'Infraestrutura',
        path: '/woo-control/deployments',
        iconName: 'Server',
        children: [
          { id: 'deployments', label: 'Implantações', path: '/woo-control/deployments' },
          { id: 'snapshots', label: 'Snapshots', path: '/woo-control/snapshots' },
          { id: 'releases', label: 'Releases', path: '/woo-control/releases' },
          { id: 'stack-generator', label: 'Gerador de Stack', path: '/woo-control/stack-generator' },
        ],
      },
      {
        id: 'operations',
        group: 'Operação',
        label: 'Operação e suporte',
        path: '/woo-control/support',
        iconName: 'Headset',
        children: [
          { id: 'support', label: 'Central de Suporte', path: '/woo-control/support' },
          { id: 'academy', label: 'Academia', path: '/woo-control/academy' },
        ],
      },
      { id: 'finance', group: 'Financeiro', label: 'Financeiro global', path: '/woo-control/revenue', iconName: 'DollarSign' },
      {
        id: 'governance',
        group: 'Governança',
        label: 'Governança',
        path: '/woo-control/security',
        iconName: 'ShieldAlert',
        children: [
          { id: 'security', label: 'Segurança', path: '/woo-control/security' },
          { id: 'audit', label: 'Auditoria', path: '/woo-control/audit' },
          { id: 'settings', label: 'Configurações', path: '/woo-control/settings' },
        ],
      },
    ];
  }

  const normalizedRole = normalizeProfileRole(role, Boolean(options?.isResellerOrg));
  const prefix = context === 'rural' ? '/rural' : '/urban';
  const propLabel = context === 'rural' ? 'Propriedades rurais' : 'Imóveis';
  const propIcon = context === 'rural' ? 'Trees' : 'Building2';

  // 4. Corretor (BROKER)
  if (normalizedRole === 'broker') {
    return [
      { id: 'my-panel', group: 'Visão geral', label: 'Dashboard', path: prefix, iconName: 'LayoutDashboard', exact: true },
      { id: 'my-calendar', group: 'Visão geral', label: 'Agenda', path: `${prefix}/agenda`, iconName: 'Calendar' },
      { id: 'attendances', group: 'Atendimento', label: 'Conversas', path: `${prefix}/whatsapp`, iconName: 'MessageSquare' },
      { id: 'leads', group: 'Comercial', label: 'Leads', path: `${prefix}/crm`, iconName: 'Users' },
      { id: 'my-funnel', group: 'Comercial', label: 'CRM Kanban', path: `${prefix}/kanban`, iconName: 'Briefcase' },
      { id: 'clients', group: 'Comercial', label: 'Clientes', path: `${prefix}/clients`, iconName: 'User' },
      { id: 'properties', group: 'Imóveis', label: propLabel, path: `${prefix}/properties`, iconName: propIcon },
    ];
  }

  // 5. Atendente (AGENT)
  if (normalizedRole === 'assistente') {
    return [
      { id: 'today', group: 'Visão geral', label: 'Agenda', path: `${prefix}/agenda`, iconName: 'Calendar' },
      { id: 'inbox', group: 'Atendimento', label: 'Caixa de entrada', path: `${prefix}/whatsapp`, iconName: 'MessageSquare' },
      { id: 'waitlist', group: 'Atendimento', label: 'Fila de atendimento', path: `${prefix}/waitlist`, iconName: 'Clock' },
      { id: 'registrations', group: 'Atendimento', label: 'Contatos e leads', path: `${prefix}/crm`, iconName: 'Users' },
      { id: 'properties', group: 'Consulta', label: propLabel, path: `${prefix}/properties`, iconName: propIcon },
    ];
  }

  // 6. Gestor / Supervisor (MANAGER)
  if (normalizedRole === 'gerente') {
    return [
      { id: 'overview', group: 'Visão geral', label: 'Dashboard', path: prefix, iconName: 'LayoutDashboard', exact: true },
      { id: 'agenda', group: 'Visão geral', label: 'Agenda geral', path: `${prefix}/agenda`, iconName: 'Calendar' },
      { id: 'attendance', group: 'Atendimento', label: 'Conversas', path: `${prefix}/whatsapp`, iconName: 'MessageSquare' },
      {
        id: 'commercial',
        group: 'Comercial',
        label: 'Comercial',
        path: `${prefix}/crm`,
        iconName: 'Briefcase',
        children: [
          { id: 'leads', label: 'Leads', path: `${prefix}/crm` },
          { id: 'funnel', label: 'CRM Kanban', path: `${prefix}/kanban` },
          { id: 'clients', label: 'Clientes', path: `${prefix}/clients` },
        ],
      },
      { id: 'properties', group: 'Imóveis', label: propLabel, path: `${prefix}/properties`, iconName: propIcon },
      { id: 'reports', group: 'Gestão', label: 'Relatórios', path: `${prefix}/reports`, iconName: 'PieChart' },
    ];
  }

  // 7. External Portal User
  if (normalizedRole === 'user' || normalizedRole === 'customer_user') {
    return [
      { id: 'account-access', label: 'Acesso à conta', path: '/acesso-pendente', iconName: 'User', exact: true },
    ];
  }

  // 8. Admin Imobiliária — Modalidade Urbana
  if (context === 'urban') {
    return [
      {
        id: 'overview',
        group: 'Visão geral',
        label: 'Dashboard',
        path: '/urban',
        iconName: 'LayoutDashboard',
        exact: true,
        children: [
          { id: 'dashboard', label: 'Visão geral', path: '/urban', exact: true },
          { id: '360', label: 'Visão 360°', path: '/urban/360' },
          { id: 'agenda', label: 'Agenda', path: '/urban/agenda' },
        ],
      },
      {
        id: 'attendance',
        group: 'Atendimento',
        label: 'Atendimento',
        path: '/urban/whatsapp',
        iconName: 'MessageSquare',
        children: [
          { id: 'whatsapp', label: 'WhatsApp', path: '/urban/whatsapp' },
          { id: 'instagram', label: 'Instagram Direct', path: '/urban/instagram' },
          { id: 'email', label: 'Central de E-mail', path: '/urban/email' },
          { id: 'waitlist', label: 'Fila de Espera', path: '/urban/waitlist' },
        ],
      },
      {
        id: 'commercial',
        group: 'Comercial',
        label: 'Comercial',
        path: '/urban/crm',
        iconName: 'Briefcase',
        children: [
          { id: 'leads', label: 'Leads', path: '/urban/crm' },
          { id: 'kanban', label: 'CRM Kanban', path: '/urban/kanban' },
          { id: 'clients', label: 'Clientes e proprietários', path: '/urban/clients' },
          { id: 'captacao', label: 'Funil de captação', path: '/urban/captacao' },
          { id: 'matchmaking', label: 'Matchmaking 360°', path: '/urban/matchmaking' },
        ],
      },
      {
        id: 'properties',
        group: 'Imóveis',
        label: 'Imóveis',
        path: '/urban/properties',
        iconName: 'Building2',
        children: [
          { id: 'catalog', label: 'Cadastro de imóveis', path: '/urban/properties' },
          { id: 'loteamentos', label: 'Empreendimentos e lotes', path: '/urban/loteamentos' },
          { id: 'chaves', label: 'Controle de chaves', path: '/urban/chaves' },
          { id: 'exportador', label: 'Exportador de portais', path: '/urban/exportador' },
        ],
      },
      {
        id: 'rental',
        group: 'Locações e condomínios',
        label: 'Locações',
        path: '/urban/locacao',
        iconName: 'Key',
        children: [
          { id: 'rental-management', label: 'Contratos de locação', path: '/urban/locacao', exact: true },
          { id: 'contract-editor', label: 'Editor de contratos', path: '/urban/locacao/contrato' },
          { id: 'bordero', label: 'Repasses e borderô', path: '/urban/locacao/bordero' },
          { id: 'condominios', label: 'Condomínios', path: '/urban/condominios' },
        ],
      },
      {
        id: 'finance-legal',
        group: 'Financeiro e jurídico',
        label: 'Financeiro',
        path: '/urban/financeiro',
        iconName: 'DollarSign',
        children: [
          { id: 'finance', label: 'Fluxo financeiro', path: '/urban/financeiro' },
          { id: 'cobranca', label: 'Cobranças e boletos', path: '/urban/cobranca' },
          { id: 'fintech', label: 'Fintech Hub', path: '/urban/fintech' },
        ],
      },
      {
        id: 'legal',
        group: 'Financeiro e jurídico',
        label: 'Jurídico',
        path: '/urban/contracts',
        iconName: 'FileText',
        children: [
          { id: 'contracts', label: 'Contratos', path: '/urban/contracts' },
          { id: 'documents', label: 'Documentos', path: '/urban/documentos' },
          { id: 'dataroom', label: 'Data Room', path: '/urban/dataroom' },
          { id: 'compliance', label: 'Compliance', path: '/urban/compliance' },
        ],
      },
      {
        id: 'marketing',
        group: 'Marketing',
        label: 'Marketing',
        path: '/urban/site',
        iconName: 'Globe',
        children: [
          { id: 'site', label: 'Site institucional', path: '/urban/site' },
          { id: 'landing-pages', label: 'Landing pages', path: '/urban/landing-pages' },
          { id: 'quiz', label: 'Quiz interativo', path: '/urban/quiz' },
          { id: 'campaigns', label: 'Campanhas', path: '/urban/whatsapp/campaigns' },
          { id: 'ai', label: 'Automações e IA', path: '/urban/ai' },
        ],
      },
      {
        id: 'management',
        group: 'Gestão',
        label: 'Gestão e equipe',
        path: '/urban/settings',
        iconName: 'Settings',
        children: [
          { id: 'reports', label: 'Relatórios e BI', path: '/urban/reports' },
          { id: 'team', label: 'Equipes e usuários', path: '/urban/users' },
          { id: 'connections', label: 'Integrações', path: '/urban/connections' },
          { id: 'system-settings', label: 'Configurações', path: '/urban/settings' },
        ],
      },
    ];
  }

  // 9. Admin Imobiliária — Modalidade Rural
  return [
    {
      id: 'overview',
      group: 'Visão geral',
      label: 'Dashboard Rural',
      path: '/rural',
      iconName: 'LayoutDashboard',
      exact: true,
      children: [
        { id: 'dashboard', label: 'Visão geral', path: '/rural', exact: true },
        { id: '360', label: 'Visão 360° Agro', path: '/rural/360' },
        { id: 'agenda', label: 'Agenda de vistorias', path: '/rural/agenda' },
      ],
    },
    {
      id: 'attendance',
      group: 'Atendimento',
      label: 'Atendimento',
      path: '/rural/whatsapp',
      iconName: 'MessageSquare',
      children: [
        { id: 'whatsapp', label: 'WhatsApp', path: '/rural/whatsapp' },
        { id: 'instagram', label: 'Instagram Direct', path: '/rural/instagram' },
        { id: 'email', label: 'Central de E-mail', path: '/rural/email' },
        { id: 'waitlist', label: 'Fila de Espera', path: '/rural/waitlist' },
      ],
    },
    {
      id: 'commercial',
      group: 'Comercial',
      label: 'Comercial',
      path: '/rural/crm',
      iconName: 'Briefcase',
      children: [
        { id: 'investors', label: 'Investidores e leads', path: '/rural/crm' },
        { id: 'kanban', label: 'CRM Kanban Agro', path: '/rural/kanban' },
        { id: 'clients', label: 'Clientes e proprietários', path: '/rural/clients' },
        { id: 'matchmaking', label: 'Matchmaking 360°', path: '/rural/matchmaking' },
      ],
    },
    {
      id: 'properties',
      group: 'Rural',
      label: 'Propriedades rurais',
      path: '/rural/properties',
      iconName: 'Trees',
      children: [
        { id: 'catalog', label: 'Fazendas e imóveis', path: '/rural/properties' },
        { id: 'cad-tecnico', label: 'Cadastro técnico', path: '/rural/cadastro-tecnico' },
        { id: 'maps', label: 'Mapas e GIS', path: '/rural/territorio/maps' },
        { id: 'car', label: 'CAR / SIGEF / INCRA', path: '/rural/territorio/localizar-car' },
        { id: 'valuation', label: 'Valuation rural', path: '/rural/territorio/valuation' },
        { id: 'due-diligence', label: 'Due diligence fundiária', path: '/rural/territorio/due-diligence' },
        { id: 'dossie', label: 'Dossiê inteligente', path: '/rural/territorio/dossie' },
        { id: 'exportador', label: 'Exportador de portais', path: '/rural/exportador' },
      ],
    },
    {
      id: 'leasing',
      group: 'Rural',
      label: 'Arrendamentos',
      path: '/rural/financeiro-advanced',
      iconName: 'Key',
      children: [
        { id: 'arrendamento', label: 'Contratos e parcelas', path: '/rural/financeiro-advanced' },
      ],
    },
    {
      id: 'finance-legal',
      group: 'Financeiro e jurídico',
      label: 'Financeiro e jurídico',
      path: '/rural/financial',
      iconName: 'DollarSign',
      children: [
        { id: 'financial', label: 'Financeiro rural', path: '/rural/financial' },
        { id: 'contracts', label: 'Contratos agrários', path: '/rural/contracts' },
        { id: 'dataroom', label: 'Data Room fundiário', path: '/rural/dataroom' },
        { id: 'documents', label: 'Documentos', path: '/rural/documentos' },
      ],
    },
    {
      id: 'marketing',
      group: 'Marketing',
      label: 'Marketing',
      path: '/rural/site',
      iconName: 'Globe',
      children: [
        { id: 'site', label: 'Site institucional', path: '/rural/site' },
        { id: 'landing-pages', label: 'Landing pages', path: '/rural/landing-pages' },
        { id: 'quiz', label: 'Quiz qualificação', path: '/rural/quiz' },
        { id: 'campaigns', label: 'Campanhas', path: '/rural/whatsapp/campaigns' },
        { id: 'ai', label: 'Automações e IA', path: '/rural/ai' },
      ],
    },
    {
      id: 'management',
      group: 'Gestão',
      label: 'Gestão e equipe',
      path: '/rural/settings',
      iconName: 'Settings',
      children: [
        { id: 'reports', label: 'Relatórios e BI', path: '/rural/reports' },
        { id: 'team', label: 'Equipes e corretores', path: '/rural/users' },
        { id: 'connections', label: 'Integrações', path: '/rural/connections' },
        { id: 'settings-agro', label: 'Configurações', path: '/rural/settings' },
      ],
    },
  ];
}

export function getPortalNavigation(
  portalType: 'proprietario' | 'comprador' | 'locatario'
): NavigationItem[] {
  switch (portalType) {
    case 'proprietario':
      return [
        { id: 'properties', label: 'Meus imóveis', path: '/portal-proprietario', iconName: 'Home', exact: true },
        { id: 'docs', label: 'Documentos e contratos', path: '/portal-proprietario?tab=docs', iconName: 'FileText' },
        { id: 'repasses', label: 'Repasses', path: '/portal-proprietario?tab=financeiro', iconName: 'DollarSign' },
      ];
    case 'comprador':
      return [
        { id: 'explore', label: 'Explorar imóveis', path: '/portal-comprador', iconName: 'Home', exact: true },
        { id: 'favorites', label: 'Favoritos', path: '/portal-comprador?tab=favoritos', iconName: 'Heart' },
        { id: 'proposals', label: 'Propostas', path: '/portal-comprador?tab=propostas', iconName: 'FileText' },
      ];
    case 'locatario':
      return [
        { id: 'contracts', label: 'Meus contratos', path: '/portal-locatario', iconName: 'FileText', exact: true },
        { id: 'boletos', label: 'Boletos e PIX', path: '/portal-locatario?tab=boletos', iconName: 'CreditCard' },
        { id: 'history', label: 'Histórico de pagamentos', path: '/portal-locatario?tab=historico', iconName: 'Clock' },
      ];
  }
}
