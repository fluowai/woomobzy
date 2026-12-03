import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getAuthenticatedPanelPath } from '../src/lib/panelNavigation';
import FullScreenSpinner from './FullScreenSpinner';

const PUBLIC_PATHS = [
  '/',
  '/vendas',
  '/consultoria',
  '/consultoria/qualificacao',
  '/quiz/',
  '/ajuda/',
  '/lp/',
  '/site/',
  '/sites/',
  '/embreve',
  '/login',
  '/auth',
  '/register',
  '/impersonate',
  '/privacy',
  '/terms',
  '/assinatura/',
  '/onboarding',
  '/setup-whitelabel',
];

export function isPublicPath(path: string): boolean {
  return PUBLIC_PATHS.some((publicPath) =>
    publicPath === '/' ? path === '/' : path.startsWith(publicPath)
  );
}

/**
 * Global Scope Router Guard.
 * Enforces strict separation between PLATFORM (Mega Admin), RESELLER (White Label),
 * and TENANT (Operational Real Estate) unless an audited Support Session is active.
 */
const SuperAdminGuard: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const { profile, accessScope, isImpersonating, loading } = useAuth();
  const location = useLocation();

  if (loading) return <FullScreenSpinner />;
  if (!profile || !accessScope) return <>{children}</>;

  const path = location.pathname;
  if (isPublicPath(path)) return <>{children}</>;

  // 1. PLATFORM (Mega Admin) without active Support Session:
  //    MUST stay inside /platform, /megaadmin, or /woo-control.
  //    NEVER enters operational /urban, /rural, or /app directly.
  if (accessScope.type === 'PLATFORM' && !isImpersonating) {
    const isAllowedPlatformPath =
      path.startsWith('/platform') ||
      path.startsWith('/megaadmin') ||
      path.startsWith('/woo-control');

    if (!isAllowedPlatformPath) {
      return <Navigate to={getAuthenticatedPanelPath(profile, false)} replace />;
    }
    return <>{children}</>;
  }

  // 2. RESELLER (White Label Admin) without active Support Session:
  //    MUST stay inside /reseller or /superadmin.
  if (accessScope.type === 'RESELLER' && !isImpersonating) {
    const isAllowedResellerPath =
      path.startsWith('/reseller') || path.startsWith('/superadmin');

    if (!isAllowedResellerPath) {
      return <Navigate to="/reseller/dashboard" replace />;
    }
    return <>{children}</>;
  }

  // 3. TENANT (or Support Session into a Tenant):
  //    NEVER accesses /platform, /megaadmin, /reseller, /superadmin, or /woo-control.
  if (accessScope.type === 'TENANT') {
    const isAdminOnlyPath =
      path.startsWith('/platform') ||
      path.startsWith('/megaadmin') ||
      path.startsWith('/reseller') ||
      path.startsWith('/superadmin') ||
      path.startsWith('/woo-control');

    if (isAdminOnlyPath) {
      return (
        <Navigate
          to={getAuthenticatedPanelPath(profile, isImpersonating)}
          replace
        />
      );
    }
  }

  return <>{children}</>;
};

export default SuperAdminGuard;
