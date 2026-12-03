import React, { useMemo } from 'react';
import AppShell from '../../components/AppShell';
import { getPlatformNavigation } from '@/src/lib/navigationConfig';

/**
 * PlatformLayout (Mega Admin) — Global SaaS Platform Administration.
 * Strictly isolated from operational tenant data, White Label overrides,
 * and Urban/Rural modality selectors.
 */
export const MegaAdminLayout: React.FC = () => {
  const navItems = useMemo(() => getPlatformNavigation(), []);

  return (
    <AppShell
      scopeType="PLATFORM"
      navItems={navItems}
      homePath="/platform/dashboard"
      headerTitle="Administração da plataforma"
      searchPlaceholder="Buscar clientes, revendas, assinaturas..."
      settingsPath="/platform/settings"
      brandName="WooMobzy"
      showModalitySwitcher={false}
    />
  );
};

export const PlatformLayout = MegaAdminLayout;
export default MegaAdminLayout;
