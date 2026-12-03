import {
  resolveAccessScope,
  resolveTenantModality,
  ScopeProfileInput,
} from './rbac';

export type PanelProfile = ScopeProfileInput & {
  email?: string | null;
};

export function isRuralOrganization(
  niche?: string | null,
  name?: string | null,
  slug?: string | null
) {
  return resolveTenantModality({ niche, name, slug }) === 'RURAL';
}

export function isMixedOrganization(
  org?: PanelProfile['organization'] | null
) {
  return resolveTenantModality(org) === 'MIXED';
}

export function isPlatformAdminRole(role?: string | null) {
  const normalizedRole = String(role || '')
    .toLowerCase()
    .trim()
    .replace(/[\s-]+/g, '_');
  return [
    'superadmin',
    'super_admin',
    'megaadmin',
    'mega_admin',
    'platform_admin',
    'platformadmin',
  ].includes(normalizedRole);
}

export function isPlatformOwnerRole(role?: string | null) {
  const normalizedRole = String(role || '')
    .toLowerCase()
    .trim()
    .replace(/[\s_-]+/g, '');
  return normalizedRole === 'platformowner';
}

export function isResellerProfile(
  profile?: PanelProfile | null,
  isImpersonating = false
) {
  const scope = resolveAccessScope(profile, isImpersonating);
  return scope?.type === 'RESELLER';
}

export function isMegaAdminProfile(
  profile?: PanelProfile | null,
  isImpersonating = false
) {
  const scope = resolveAccessScope(profile, isImpersonating);
  return scope?.type === 'PLATFORM';
}

export function getTenantPanelPath(profile?: PanelProfile | null) {
  const modality = resolveTenantModality(profile?.organization);
  if (modality === 'RURAL') return '/rural';
  return '/urban';
}

export function getAuthenticatedPanelPath(
  profile?: PanelProfile | null,
  isImpersonating = false
) {
  if (!profile) return '/login';

  const scope = resolveAccessScope(profile, isImpersonating);
  if (!scope) return '/login';

  // Active support session into a tenant
  if (scope.type === 'TENANT' && scope.isSupportSession) {
    return getTenantPanelPath(profile);
  }

  // Platform owner / Mega Admin -> Global Platform Admin
  if (scope.type === 'PLATFORM') {
    if (isPlatformOwnerRole(profile.role)) {
      return '/woo-control';
    }
    return '/platform/dashboard';
  }

  // White Label Reseller Admin
  if (scope.type === 'RESELLER') {
    return '/reseller/dashboard';
  }

  // External Portal User / Pending Access
  if (scope.type === 'PORTAL') {
    const normalizedRole = String(profile.role || '').toLowerCase().trim();
    if (normalizedRole === 'user' || normalizedRole === 'customer_user') {
      return '/acesso-pendente';
    }
    if (!profile.organization_id) {
      return '/onboarding';
    }
    return '/acesso-pendente';
  }

  // Operational Tenant User (role-aware default landing)
  const basePath = getTenantPanelPath(profile);
  if (scope.role === 'AGENT') {
    return `${basePath}/whatsapp`;
  }
  return basePath;
}
