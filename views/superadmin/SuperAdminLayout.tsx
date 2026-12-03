import React, { useMemo } from 'react';
import AppShell from '../../components/AppShell';
import { useAuth } from '../../context/AuthContext';
import { useBranding } from '../../context/BrandingContext';
import { getResellerNavigation } from '@/src/lib/navigationConfig';

/**
 * ResellerLayout (Super Admin — White Label Reseller).
 * Strictly scoped to the authenticated reseller's customers, billing, and branding.
 */
export const SuperAdminLayout: React.FC = () => {
  const { profile } = useAuth();
  const { branding } = useBranding();
  const navItems = useMemo(() => getResellerNavigation(), []);

  const resellerName =
    branding?.platform_name || profile?.organization?.name || 'WooMobzy';

  return (
    <AppShell
      scopeType="RESELLER"
      navItems={navItems}
      homePath="/reseller/dashboard"
      headerTitle={
        profile?.organization?.name
          ? `Revenda White Label • ${profile.organization.name}`
          : 'Revenda White Label'
      }
      searchPlaceholder="Buscar meus clientes, assinaturas..."
      settingsPath="/reseller/branding"
      brandName={resellerName}
      brandLogoUrl={branding?.logo_url}
      showModalitySwitcher={false}
    />
  );
};

export const ResellerLayout = SuperAdminLayout;
export default SuperAdminLayout;
