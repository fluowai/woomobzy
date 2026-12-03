import { describe, it, expect } from 'vitest';
import {
  resolveAccessScope,
  resolveCanonicalRole,
  resolveTenantModality,
  hasPermission,
  getScopeHeaderTitle,
} from '../src/lib/rbac';
import {
  getAuthenticatedPanelPath,
  isMegaAdminProfile,
  isResellerProfile,
} from '../src/lib/panelNavigation';
import {
  getNavigationForProfile,
  getProfileDisplayTitle,
} from '../src/lib/navigationConfig';

describe('WooMobzy RBAC, Multi-Tenant Isolation & Mega Admin Context', () => {
  it('resolves superadmin without reseller org as PLATFORM / MEGA_ADMIN with null tenantId', () => {
    const profile = {
      role: 'superadmin',
      organization_id: 'stale-org-id-123',
      organization: {
        id: 'stale-org-id-123',
        name: 'Imobiliária Exemplo',
        niche: 'rural',
        is_reseller: false,
      },
    };

    const scope = resolveAccessScope(profile, false);
    expect(scope).toEqual({
      type: 'PLATFORM',
      role: 'MEGA_ADMIN',
      tenantId: null,
      resellerId: null,
      modality: null,
      isSupportSession: false,
    });
    expect(isMegaAdminProfile(profile, false)).toBe(true);
    expect(isResellerProfile(profile, false)).toBe(false);
    expect(getAuthenticatedPanelPath(profile, false)).toBe('/platform/dashboard');
    expect(getScopeHeaderTitle(scope, 'Imobiliária Exemplo')).toBe(
      'Administração da plataforma'
    );
    expect(getProfileDisplayTitle('superadmin', 'platform', 'Imobiliária Exemplo', scope)).toBe(
      'Administração da plataforma'
    );
  });

  it('never returns real estate operational menus for Mega Admin (platform/megaadmin context)', () => {
    const nav = getNavigationForProfile('superadmin', 'megaadmin');
    const labels = nav.map((n) => n.label.toLowerCase());
    expect(labels).toContain('visão geral');
    expect(labels).toContain('revendas white label');
    expect(labels).toContain('financeiro saas');
    expect(labels).not.toContain('propriedades');
    expect(labels).not.toContain('propriedades rurais');
    expect(labels).not.toContain('arrendamento');
    expect(labels).not.toContain('arrendamentos');
    expect(labels).not.toContain('imóveis');
    expect(labels).not.toContain('comercial');
  });

  it('resolves reseller admin strictly to RESELLER scope and denies all platform permissions', () => {
    const profile = {
      role: 'superadmin',
      organization_id: 'reseller-1',
      organization: {
        id: 'reseller-1',
        name: 'Revenda Alpha',
        is_reseller: true,
      },
    };

    const scope = resolveAccessScope(profile, false);
    expect(scope?.type).toBe('RESELLER');
    expect(scope?.role).toBe('RESELLER_ADMIN');
    expect(scope?.tenantId).toBeNull();
    expect(getAuthenticatedPanelPath(profile, false)).toBe('/reseller/dashboard');

    // Authorized reseller permissions
    expect(hasPermission(scope, 'reseller.dashboard.view')).toBe(true);
    expect(hasPermission(scope, 'reseller.customers.list')).toBe(true);
    expect(hasPermission(scope, 'reseller.branding.manage')).toBe(true);

    // Denied platform & direct tenant permissions (deny-by-default)
    expect(hasPermission(scope, 'platform.settings.manage')).toBe(false);
    expect(hasPermission(scope, 'platform.resellers.manage')).toBe(false);
    expect(hasPermission(scope, 'tenant.properties.view')).toBe(false);
  });

  it('classifies URBAN, RURAL and MIXED tenant modalities accurately', () => {
    expect(resolveTenantModality({ niche: 'traditional' })).toBe('URBAN');
    expect(resolveTenantModality({ niche: 'urban' })).toBe('URBAN');
    expect(resolveTenantModality({ niche: 'rural' })).toBe('RURAL');
    expect(resolveTenantModality({ niche: 'both' })).toBe('MIXED');
    expect(resolveTenantModality({ niche: 'hybrid' })).toBe('MIXED');
    expect(resolveTenantModality({ niche: 'mixed' })).toBe('MIXED');
  });

  it('enforces deny-by-default RBAC for TENANT_ADMIN, MANAGER, BROKER and AGENT', () => {
    const adminScope = resolveAccessScope({
      role: 'admin',
      organization_id: 'tenant-a',
      organization: { id: 'tenant-a', niche: 'urban', is_reseller: false },
    });
    const brokerScope = resolveAccessScope({
      role: 'broker',
      organization_id: 'tenant-a',
      organization: { id: 'tenant-a', niche: 'urban', is_reseller: false },
    });
    const agentScope = resolveAccessScope({
      role: 'atendente',
      organization_id: 'tenant-a',
      organization: { id: 'tenant-a', niche: 'urban', is_reseller: false },
    });

    expect(hasPermission(adminScope, 'tenant.settings.manage')).toBe(true);
    expect(hasPermission(adminScope, 'platform.tenants.create')).toBe(false);
    expect(hasPermission(adminScope, 'reseller.customers.list')).toBe(false);

    expect(hasPermission(brokerScope, 'tenant.leads.view')).toBe(true);
    expect(hasPermission(brokerScope, 'tenant.settings.manage')).toBe(false);
    expect(hasPermission(brokerScope, 'tenant.users.manage')).toBe(false);

    expect(resolveCanonicalRole({ role: 'atendente' })).toBe('AGENT');
    expect(hasPermission(agentScope, 'tenant.inbox.manage')).toBe(true);
    expect(hasPermission(agentScope, 'tenant.finance.export')).toBe(false);
  });

  it('switches scope safely during audited Support Session and restores PLATFORM when ended', () => {
    const impersonatedProfile = {
      role: 'superadmin',
      organization_id: 'tenant-xyz',
      organization: {
        id: 'tenant-xyz',
        name: 'Imobiliária Cliente',
        niche: 'urban',
        is_reseller: false,
      },
    };

    const supportScope = resolveAccessScope(impersonatedProfile, true);
    expect(supportScope?.type).toBe('TENANT');
    expect(supportScope?.isSupportSession).toBe(true);
    expect(supportScope?.tenantId).toBe('tenant-xyz');

    const restoredScope = resolveAccessScope(impersonatedProfile, false);
    expect(restoredScope?.type).toBe('PLATFORM');
    expect(restoredScope?.tenantId).toBeNull();
    expect(restoredScope?.isSupportSession).toBe(false);
  });
});
