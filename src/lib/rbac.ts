/**
 * WooMobzy — Canonical RBAC, AccessScope & Multi-Tenant Authorization Matrix
 * Single source of truth for frontend authorization checks (always enforced server-side).
 */

export type CanonicalRole =
  | 'MEGA_ADMIN'
  | 'RESELLER_ADMIN'
  | 'TENANT_ADMIN'
  | 'MANAGER'
  | 'BROKER'
  | 'AGENT'
  | 'FINANCE'
  | 'LEGAL'
  | 'MARKETING'
  | 'RENTAL_MANAGER'
  | 'CONDO_MANAGER'
  | 'RURAL_MANAGER'
  | 'BRANCH_ADMIN'
  | 'DATA_ANALYST'
  | 'PORTAL_USER';

export type TenantModality = 'URBAN' | 'RURAL' | 'MIXED';

export type AccessScope =
  | {
      type: 'PLATFORM';
      role: 'MEGA_ADMIN';
      tenantId: null;
      resellerId: null;
      modality: null;
      isSupportSession: false;
    }
  | {
      type: 'RESELLER';
      role: 'RESELLER_ADMIN';
      resellerId: string;
      tenantId: null;
      modality: null;
      isSupportSession: false;
    }
  | {
      type: 'TENANT';
      role: CanonicalRole;
      tenantId: string;
      resellerId: string | null;
      modality: TenantModality;
      isSupportSession: boolean;
    }
  | {
      type: 'PORTAL';
      role: 'PORTAL_USER';
      tenantId: string | null;
      resellerId: null;
      modality: null;
      isSupportSession: false;
    };

export type Permission =
  // Platform (Mega Admin)
  | 'platform.dashboard.view'
  | 'platform.tenants.view'
  | 'platform.tenants.list'
  | 'platform.tenants.create'
  | 'platform.tenants.update'
  | 'platform.tenants.delete'
  | 'platform.resellers.view'
  | 'platform.resellers.list'
  | 'platform.resellers.manage'
  | 'platform.plans.manage'
  | 'platform.subscriptions.manage'
  | 'platform.modules.manage'
  | 'platform.billing.view'
  | 'platform.billing.manage'
  | 'platform.users.manage'
  | 'platform.integrations.manage'
  | 'platform.infrastructure.view'
  | 'platform.support.manage'
  | 'platform.audit.view'
  | 'platform.settings.manage'
  | 'platform.domains.manage'
  | 'platform.security.manage'
  | 'platform.impersonate'
  // Reseller (White Label)
  | 'reseller.dashboard.view'
  | 'reseller.customers.list'
  | 'reseller.customers.create'
  | 'reseller.customers.update'
  | 'reseller.subscriptions.view'
  | 'reseller.subscriptions.manage'
  | 'reseller.plans.view'
  | 'reseller.billing.view'
  | 'reseller.users.manage'
  | 'reseller.branding.manage'
  | 'reseller.domains.manage'
  | 'reseller.support.manage'
  | 'reseller.audit.view'
  | 'reseller.settings.manage'
  | 'reseller.impersonate'
  // Tenant Operational
  | 'tenant.dashboard.view'
  | 'tenant.properties.view'
  | 'tenant.properties.list'
  | 'tenant.properties.create'
  | 'tenant.properties.update'
  | 'tenant.properties.delete'
  | 'tenant.leads.view'
  | 'tenant.leads.list'
  | 'tenant.leads.create'
  | 'tenant.leads.update'
  | 'tenant.leads.assign'
  | 'tenant.leads.export'
  | 'tenant.inbox.view'
  | 'tenant.inbox.manage'
  | 'tenant.clients.view'
  | 'tenant.clients.manage'
  | 'tenant.calendar.view'
  | 'tenant.calendar.manage'
  | 'tenant.rentals.view'
  | 'tenant.rentals.manage'
  | 'tenant.rural.view'
  | 'tenant.rural.manage'
  | 'tenant.condominiums.view'
  | 'tenant.condominiums.manage'
  | 'tenant.contracts.view'
  | 'tenant.contracts.create'
  | 'tenant.contracts.approve'
  | 'tenant.finance.view'
  | 'tenant.finance.manage'
  | 'tenant.finance.export'
  | 'tenant.legal.view'
  | 'tenant.legal.manage'
  | 'tenant.marketing.view'
  | 'tenant.marketing.manage'
  | 'tenant.automations.manage'
  | 'tenant.reports.view'
  | 'tenant.reports.export'
  | 'tenant.users.view'
  | 'tenant.users.manage'
  | 'tenant.settings.manage'
  | 'tenant.audit.view';

export interface ScopeProfileInput {
  role?: string | null;
  organization_id?: string | null;
  organization?: {
    id?: string | null;
    name?: string | null;
    slug?: string | null;
    niche?: string | null;
    is_reseller?: boolean | null;
    parent_id?: string | null;
    feature_flags?: Record<string, unknown> | null;
  } | null;
}

const PLATFORM_RAW_ROLES = new Set([
  'megaadmin',
  'mega_admin',
  'platformadmin',
  'platform_admin',
  'platformowner',
  'platform_owner',
  'superadmin',
  'super_admin',
]);

const RESELLER_RAW_ROLES = new Set([
  'reselleradmin',
  'reseller_admin',
  'masterreselleradmin',
  'master_reseller_admin',
]);

export function resolveTenantModality(
  org?: ScopeProfileInput['organization'] | null
): TenantModality {
  if (!org) return 'URBAN';
  const niche = String(org.niche || '').toLowerCase().trim();
  const flags = (org.feature_flags || {}) as Record<string, unknown>;

  if (
    niche === 'mixed' ||
    niche === 'mista' ||
    niche === 'both' ||
    niche === 'ambos' ||
    niche === 'hybrid' ||
    niche === 'hibrido' ||
    niche === 'híbrido' ||
    (Boolean(flags.rural_module) && Boolean(flags.urban_module))
  ) {
    return 'MIXED';
  }

  if (niche === 'rural') return 'RURAL';
  if (['urban', 'urbano', 'traditional'].includes(niche)) return 'URBAN';

  const text = `${org.name || ''} ${org.slug || ''}`.toLowerCase();
  if (/\b(rural|fazenda|fazendas|sitio|sítio|chacara|chácara|agro|haras)\b/.test(text)) {
    return 'RURAL';
  }
  return 'URBAN';
}

export function resolveCanonicalRole(
  profile?: ScopeProfileInput | null,
  isSupportSession = false
): CanonicalRole {
  const raw = String(profile?.role || '')
    .toLowerCase()
    .trim()
    .replace(/[\s-]+/g, '_');

  const isResellerOrg = Boolean(profile?.organization?.is_reseller);

  if (RESELLER_RAW_ROLES.has(raw)) {
    return 'RESELLER_ADMIN';
  }

  if (PLATFORM_RAW_ROLES.has(raw)) {
    // If the user belongs to a reseller organization (and is not impersonating), they are a RESELLER_ADMIN.
    // Otherwise (including superadmin without reseller org), they are MEGA_ADMIN.
    if (isResellerOrg && !isSupportSession) {
      return 'RESELLER_ADMIN';
    }
    return 'MEGA_ADMIN';
  }

  switch (raw) {
    case 'tenant_admin':
    case 'admin':
    case 'administrator':
    case 'customer_admin':
    case 'gestor':
      return 'TENANT_ADMIN';
    case 'manager':
    case 'gerente':
    case 'commercial_manager':
    case 'supervisor':
      return 'MANAGER';
    case 'broker':
    case 'corretor':
      return 'BROKER';
    case 'agent':
    case 'assistente':
    case 'assistant':
    case 'atendente':
      return 'AGENT';
    case 'finance':
    case 'financeiro':
    case 'finance_admin':
      return 'FINANCE';
    case 'legal':
    case 'juridico':
      return 'LEGAL';
    case 'marketing':
      return 'MARKETING';
    case 'rental_manager':
    case 'locacao':
      return 'RENTAL_MANAGER';
    case 'condo_manager':
    case 'condominio':
      return 'CONDO_MANAGER';
    case 'rural_manager':
      return 'RURAL_MANAGER';
    case 'branch_admin':
    case 'filial_admin':
      return 'BRANCH_ADMIN';
    case 'data_analyst':
    case 'analista':
      return 'DATA_ANALYST';
    default:
      return 'PORTAL_USER';
  }
}

export function resolveAccessScope(
  profile?: ScopeProfileInput | null,
  isSupportSession = false
): AccessScope | null {
  if (!profile) return null;

  const role = resolveCanonicalRole(profile, isSupportSession);
  const orgId = profile.organization_id || profile.organization?.id || null;
  const isResellerOrg = Boolean(profile.organization?.is_reseller);

  // Active audited support session into a tenant or reseller
  if (isSupportSession && orgId) {
    if (isResellerOrg) {
      return {
        type: 'RESELLER',
        role: 'RESELLER_ADMIN',
        resellerId: orgId,
        tenantId: null,
        modality: null,
        isSupportSession: false,
      };
    }
    return {
      type: 'TENANT',
      role: 'TENANT_ADMIN',
      tenantId: orgId,
      resellerId: profile.organization?.parent_id || null,
      modality: resolveTenantModality(profile.organization),
      isSupportSession: true,
    };
  }

  // Global Platform Admin (Mega Admin) — NEVER bound to an operational tenant
  if (role === 'MEGA_ADMIN') {
    return {
      type: 'PLATFORM',
      role: 'MEGA_ADMIN',
      tenantId: null,
      resellerId: null,
      modality: null,
      isSupportSession: false,
    };
  }

  // White Label Reseller Admin
  if (role === 'RESELLER_ADMIN' && orgId) {
    return {
      type: 'RESELLER',
      role: 'RESELLER_ADMIN',
      resellerId: orgId,
      tenantId: null,
      modality: null,
      isSupportSession: false,
    };
  }

  // Portal / External User
  if (role === 'PORTAL_USER') {
    return {
      type: 'PORTAL',
      role: 'PORTAL_USER',
      tenantId: orgId,
      resellerId: null,
      modality: null,
      isSupportSession: false,
    };
  }

  // Operational Tenant User
  if (orgId) {
    return {
      type: 'TENANT',
      role,
      tenantId: orgId,
      resellerId: profile.organization?.parent_id || null,
      modality: resolveTenantModality(profile.organization),
      isSupportSession: false,
    };
  }

  return {
    type: 'PORTAL',
    role: 'PORTAL_USER',
    tenantId: null,
    resellerId: null,
    modality: null,
    isSupportSession: false,
  };
}

const ALL_PLATFORM_PERMISSIONS: Permission[] = [
  'platform.dashboard.view',
  'platform.tenants.view',
  'platform.tenants.list',
  'platform.tenants.create',
  'platform.tenants.update',
  'platform.tenants.delete',
  'platform.resellers.view',
  'platform.resellers.list',
  'platform.resellers.manage',
  'platform.plans.manage',
  'platform.subscriptions.manage',
  'platform.modules.manage',
  'platform.billing.view',
  'platform.billing.manage',
  'platform.users.manage',
  'platform.integrations.manage',
  'platform.infrastructure.view',
  'platform.support.manage',
  'platform.audit.view',
  'platform.settings.manage',
  'platform.domains.manage',
  'platform.security.manage',
  'platform.impersonate',
];

const ALL_RESELLER_PERMISSIONS: Permission[] = [
  'reseller.dashboard.view',
  'reseller.customers.list',
  'reseller.customers.create',
  'reseller.customers.update',
  'reseller.subscriptions.view',
  'reseller.subscriptions.manage',
  'reseller.plans.view',
  'reseller.billing.view',
  'reseller.users.manage',
  'reseller.branding.manage',
  'reseller.domains.manage',
  'reseller.support.manage',
  'reseller.audit.view',
  'reseller.settings.manage',
  'reseller.impersonate',
];

const ALL_TENANT_PERMISSIONS: Permission[] = [
  'tenant.dashboard.view',
  'tenant.properties.view',
  'tenant.properties.list',
  'tenant.properties.create',
  'tenant.properties.update',
  'tenant.properties.delete',
  'tenant.leads.view',
  'tenant.leads.list',
  'tenant.leads.create',
  'tenant.leads.update',
  'tenant.leads.assign',
  'tenant.leads.export',
  'tenant.inbox.view',
  'tenant.inbox.manage',
  'tenant.clients.view',
  'tenant.clients.manage',
  'tenant.calendar.view',
  'tenant.calendar.manage',
  'tenant.rentals.view',
  'tenant.rentals.manage',
  'tenant.rural.view',
  'tenant.rural.manage',
  'tenant.condominiums.view',
  'tenant.condominiums.manage',
  'tenant.contracts.view',
  'tenant.contracts.create',
  'tenant.contracts.approve',
  'tenant.finance.view',
  'tenant.finance.manage',
  'tenant.finance.export',
  'tenant.legal.view',
  'tenant.legal.manage',
  'tenant.marketing.view',
  'tenant.marketing.manage',
  'tenant.automations.manage',
  'tenant.reports.view',
  'tenant.reports.export',
  'tenant.users.view',
  'tenant.users.manage',
  'tenant.settings.manage',
  'tenant.audit.view',
];

export const ROLE_PERMISSION_MATRIX: Record<CanonicalRole, ReadonlySet<Permission>> = {
  MEGA_ADMIN: new Set(ALL_PLATFORM_PERMISSIONS),
  RESELLER_ADMIN: new Set(ALL_RESELLER_PERMISSIONS),
  TENANT_ADMIN: new Set(ALL_TENANT_PERMISSIONS),
  BRANCH_ADMIN: new Set(
    ALL_TENANT_PERMISSIONS.filter((p) => p !== 'tenant.settings.manage')
  ),
  MANAGER: new Set<Permission>([
    'tenant.dashboard.view',
    'tenant.properties.view',
    'tenant.properties.list',
    'tenant.properties.create',
    'tenant.properties.update',
    'tenant.leads.view',
    'tenant.leads.list',
    'tenant.leads.create',
    'tenant.leads.update',
    'tenant.leads.assign',
    'tenant.inbox.view',
    'tenant.inbox.manage',
    'tenant.clients.view',
    'tenant.clients.manage',
    'tenant.calendar.view',
    'tenant.calendar.manage',
    'tenant.contracts.view',
    'tenant.contracts.approve',
    'tenant.reports.view',
    'tenant.users.view',
  ]),
  BROKER: new Set<Permission>([
    'tenant.dashboard.view',
    'tenant.properties.view',
    'tenant.properties.list',
    'tenant.leads.view',
    'tenant.leads.list',
    'tenant.leads.create',
    'tenant.leads.update',
    'tenant.inbox.view',
    'tenant.clients.view',
    'tenant.clients.manage',
    'tenant.calendar.view',
    'tenant.calendar.manage',
    'tenant.contracts.view',
  ]),
  AGENT: new Set<Permission>([
    'tenant.dashboard.view',
    'tenant.inbox.view',
    'tenant.inbox.manage',
    'tenant.leads.view',
    'tenant.leads.list',
    'tenant.leads.create',
    'tenant.leads.update',
    'tenant.clients.view',
    'tenant.calendar.view',
    'tenant.calendar.manage',
    'tenant.properties.view',
    'tenant.properties.list',
  ]),
  FINANCE: new Set<Permission>([
    'tenant.dashboard.view',
    'tenant.finance.view',
    'tenant.finance.manage',
    'tenant.finance.export',
    'tenant.rentals.view',
    'tenant.contracts.view',
    'tenant.reports.view',
    'tenant.reports.export',
  ]),
  LEGAL: new Set<Permission>([
    'tenant.dashboard.view',
    'tenant.legal.view',
    'tenant.legal.manage',
    'tenant.contracts.view',
    'tenant.contracts.create',
    'tenant.contracts.approve',
    'tenant.properties.view',
  ]),
  MARKETING: new Set<Permission>([
    'tenant.dashboard.view',
    'tenant.marketing.view',
    'tenant.marketing.manage',
    'tenant.automations.manage',
    'tenant.leads.view',
    'tenant.leads.list',
    'tenant.properties.view',
    'tenant.properties.list',
    'tenant.reports.view',
  ]),
  RENTAL_MANAGER: new Set<Permission>([
    'tenant.dashboard.view',
    'tenant.rentals.view',
    'tenant.rentals.manage',
    'tenant.properties.view',
    'tenant.properties.list',
    'tenant.contracts.view',
    'tenant.contracts.create',
    'tenant.finance.view',
    'tenant.clients.view',
  ]),
  CONDO_MANAGER: new Set<Permission>([
    'tenant.dashboard.view',
    'tenant.condominiums.view',
    'tenant.condominiums.manage',
    'tenant.finance.view',
    'tenant.clients.view',
  ]),
  RURAL_MANAGER: new Set<Permission>([
    'tenant.dashboard.view',
    'tenant.rural.view',
    'tenant.rural.manage',
    'tenant.properties.view',
    'tenant.properties.list',
    'tenant.properties.create',
    'tenant.properties.update',
    'tenant.contracts.view',
    'tenant.reports.view',
  ]),
  DATA_ANALYST: new Set<Permission>([
    'tenant.dashboard.view',
    'tenant.reports.view',
    'tenant.reports.export',
    'tenant.leads.view',
    'tenant.leads.list',
    'tenant.properties.view',
    'tenant.properties.list',
    'tenant.finance.view',
  ]),
  PORTAL_USER: new Set<Permission>([]),
};

/**
 * Deny-by-default permission check bound to AccessScope.
 */
export function hasPermission(
  scope: AccessScope | null | undefined,
  permission: Permission
): boolean {
  if (!scope) return false;

  // Enforce strict scope prefix isolation
  if (permission.startsWith('platform.') && scope.type !== 'PLATFORM') {
    return false;
  }
  if (permission.startsWith('reseller.') && scope.type !== 'RESELLER') {
    return false;
  }
  if (permission.startsWith('tenant.') && scope.type !== 'TENANT') {
    return false;
  }

  const allowed = ROLE_PERMISSION_MATRIX[scope.role];
  return Boolean(allowed && allowed.has(permission));
}

export function getRoleDisplayName(role: CanonicalRole): string {
  switch (role) {
    case 'MEGA_ADMIN':
      return 'Mega Admin';
    case 'RESELLER_ADMIN':
      return 'Admin da Revenda';
    case 'TENANT_ADMIN':
      return 'Admin da Imobiliária';
    case 'BRANCH_ADMIN':
      return 'Admin de Filial';
    case 'MANAGER':
      return 'Gestor Comercial';
    case 'BROKER':
      return 'Corretor';
    case 'AGENT':
      return 'Atendente';
    case 'FINANCE':
      return 'Financeiro';
    case 'LEGAL':
      return 'Jurídico';
    case 'MARKETING':
      return 'Marketing';
    case 'RENTAL_MANAGER':
      return 'Gestor de Locações';
    case 'CONDO_MANAGER':
      return 'Gestor de Condomínios';
    case 'RURAL_MANAGER':
      return 'Gestor Rural';
    case 'DATA_ANALYST':
      return 'Analista de Dados';
    case 'PORTAL_USER':
      return 'Usuário Externo';
    default:
      return 'Usuário';
  }
}

export function getScopeHeaderTitle(
  scope: AccessScope | null | undefined,
  organizationName?: string | null
): string {
  if (!scope) return 'WooMobzy';
  switch (scope.type) {
    case 'PLATFORM':
      return 'Administração da plataforma';
    case 'RESELLER':
      return organizationName
        ? `Revenda White Label • ${organizationName}`
        : 'Revenda White Label';
    case 'TENANT':
      return organizationName || 'Operação Imobiliária';
    case 'PORTAL':
      return 'Portal do Cliente';
    default:
      return 'WooMobzy';
  }
}
