import React, { useMemo } from 'react';
import AppShell from './AppShell';
import { useAuth } from '../context/AuthContext';
import { useBranding } from '../context/BrandingContext';
import { getNavigationForProfile } from '@/src/lib/navigationConfig';

/**
 * TenantLayout — Rural Operational Modality.
 * Shows Urban/Rural modality switcher ONLY when the tenant is classified as MIXED.
 */
export const RuralLayout: React.FC = () => {
  const { profile, accessScope } = useAuth();
  const { branding } = useBranding();

  const navItems = useMemo(
    () => getNavigationForProfile(profile?.role, 'rural'),
    [profile?.role]
  );

  const isMixed = accessScope?.type === 'TENANT' && accessScope.modality === 'MIXED';
  const orgName = profile?.organization?.name || 'Operação Rural';

  return (
    <AppShell
      scopeType="TENANT"
      navItems={navItems}
      homePath="/rural"
      headerTitle={orgName}
      searchPlaceholder="Buscar propriedades rurais, investidores, contratos..."
      settingsPath="/rural/settings"
      brandName={branding?.platform_name || 'WooMobzy'}
      brandLogoUrl={branding?.logo_url}
      showModalitySwitcher={isMixed}
      activeModality="RURAL"
    />
  );
};

export default RuralLayout;
