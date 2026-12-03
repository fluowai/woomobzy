/**
 * WooMobzy — Server-side Canonical RBAC & AccessScope Resolver (Deny-by-Default)
 */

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

export function resolveTenantModality(org) {
  if (!org) return 'URBAN';
  const niche = String(org.niche || '').toLowerCase().trim();
  const flags = org.feature_flags || {};
  if (
    ['mixed', 'mista', 'both', 'ambos', 'hybrid', 'hibrido', 'híbrido'].includes(niche) ||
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

export function resolveCanonicalRole(profileRole, { isResellerOrg = false, isSupportSession = false } = {}) {
  const raw = String(profileRole || '')
    .toLowerCase()
    .trim()
    .replace(/[\s-]+/g, '_');

  if (RESELLER_RAW_ROLES.has(raw)) return 'RESELLER_ADMIN';

  if (PLATFORM_RAW_ROLES.has(raw)) {
    if (isResellerOrg && !isSupportSession) return 'RESELLER_ADMIN';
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

export function resolveAccessScope({
  profileRole,
  organizationId = null,
  organization = null,
  isSupportSession = false,
}) {
  const isResellerOrg = Boolean(organization?.is_reseller);
  const role = resolveCanonicalRole(profileRole, { isResellerOrg, isSupportSession });

  if (isSupportSession && organizationId) {
    if (isResellerOrg) {
      return {
        type: 'RESELLER',
        role: 'RESELLER_ADMIN',
        resellerId: organizationId,
        tenantId: null,
        modality: null,
        isSupportSession: true,
      };
    }
    return {
      type: 'TENANT',
      role: 'TENANT_ADMIN',
      tenantId: organizationId,
      resellerId: organization?.parent_id || null,
      modality: resolveTenantModality(organization),
      isSupportSession: true,
    };
  }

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

  if (role === 'RESELLER_ADMIN' && organizationId) {
    return {
      type: 'RESELLER',
      role: 'RESELLER_ADMIN',
      resellerId: organizationId,
      tenantId: null,
      modality: null,
      isSupportSession: false,
    };
  }

  if (role === 'PORTAL_USER') {
    return {
      type: 'PORTAL',
      role: 'PORTAL_USER',
      tenantId: organizationId,
      resellerId: null,
      modality: null,
      isSupportSession: false,
    };
  }

  if (organizationId) {
    return {
      type: 'TENANT',
      role,
      tenantId: organizationId,
      resellerId: organization?.parent_id || null,
      modality: resolveTenantModality(organization),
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

const ALL_PLATFORM_PERMISSIONS = new Set([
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
]);

const ALL_RESELLER_PERMISSIONS = new Set([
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
]);

const ALL_TENANT_PERMISSIONS = new Set([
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
]);

export const ROLE_PERMISSION_MATRIX = {
  MEGA_ADMIN: ALL_PLATFORM_PERMISSIONS,
  RESELLER_ADMIN: ALL_RESELLER_PERMISSIONS,
  TENANT_ADMIN: ALL_TENANT_PERMISSIONS,
  BRANCH_ADMIN: new Set([...ALL_TENANT_PERMISSIONS].filter((p) => p !== 'tenant.settings.manage')),
  MANAGER: new Set([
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
  BROKER: new Set([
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
  AGENT: new Set([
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
  FINANCE: new Set([
    'tenant.dashboard.view',
    'tenant.finance.view',
    'tenant.finance.manage',
    'tenant.finance.export',
    'tenant.rentals.view',
    'tenant.contracts.view',
    'tenant.reports.view',
    'tenant.reports.export',
  ]),
  LEGAL: new Set([
    'tenant.dashboard.view',
    'tenant.legal.view',
    'tenant.legal.manage',
    'tenant.contracts.view',
    'tenant.contracts.create',
    'tenant.contracts.approve',
    'tenant.properties.view',
  ]),
  MARKETING: new Set([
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
  RENTAL_MANAGER: new Set([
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
  CONDO_MANAGER: new Set([
    'tenant.dashboard.view',
    'tenant.condominiums.view',
    'tenant.condominiums.manage',
    'tenant.finance.view',
    'tenant.clients.view',
  ]),
  RURAL_MANAGER: new Set([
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
  DATA_ANALYST: new Set([
    'tenant.dashboard.view',
    'tenant.reports.view',
    'tenant.reports.export',
    'tenant.leads.view',
    'tenant.leads.list',
    'tenant.properties.view',
    'tenant.properties.list',
    'tenant.finance.view',
  ]),
  PORTAL_USER: new Set(),
};

export function hasPermission(scope, permission) {
  if (!scope) return false;
  if (permission.startsWith('platform.') && scope.type !== 'PLATFORM') return false;
  if (permission.startsWith('reseller.') && scope.type !== 'RESELLER') return false;
  if (permission.startsWith('tenant.') && scope.type !== 'TENANT') return false;
  const allowed = ROLE_PERMISSION_MATRIX[scope.role];
  return Boolean(allowed && allowed.has(permission));
}
