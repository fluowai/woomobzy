import React, { useMemo } from 'react';
import AppShell from './AppShell';
import { useAuth } from '../context/AuthContext';
import { useBranding } from '../context/BrandingContext';
import { getNavigationForProfile } from '@/src/lib/navigationConfig';

/**
 * TenantLayout — Urban Operational Modality.
 * Shows Urban/Rural modality switcher ONLY when the tenant is classified as MIXED.
 */
export const UrbanLayout: React.FC = () => {
  const { profile, accessScope } = useAuth();
  const { branding } = useBranding();

  const navItems = useMemo(
    () => getNavigationForProfile(profile?.role, 'urban'),
    [profile?.role]
  );

  const isMixed = accessScope?.type === 'TENANT' && accessScope.modality === 'MIXED';
  const orgName = profile?.organization?.name || 'Operação Imobiliária';

  return (
    <AppShell
      scopeType="TENANT"
      navItems={navItems}
      homePath="/urban"
      headerTitle={orgName}
      searchPlaceholder="Buscar leads, imóveis, clientes, contratos..."
      settingsPath="/urban/settings"
      brandName={branding?.platform_name || 'WooMobzy'}
      brandLogoUrl={branding?.logo_url}
      showModalitySwitcher={isMixed}
      activeModality="URBAN"
    />
  );
};

export default UrbanLayout;
