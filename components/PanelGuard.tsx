import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getAuthenticatedPanelPath } from '../src/lib/panelNavigation';
import FullScreenSpinner from './FullScreenSpinner';

const PanelGuard: React.FC<{
  panel: 'rural' | 'urban';
  children: React.ReactNode;
}> = ({ panel, children }) => {
  const { profile, accessScope, isImpersonating, loading } = useAuth();

  if (loading) return <FullScreenSpinner />;

  // Platform and Reseller admins CANNOT enter operational tenant panels directly;
  // they must start an audited Support Session (isImpersonating = true).
  if (!accessScope || accessScope.type !== 'TENANT') {
    return (
      <Navigate
        to={getAuthenticatedPanelPath(profile, isImpersonating)}
        replace
      />
    );
  }

  if (!profile?.organization_id) return <Navigate to="/onboarding" replace />;
  if (!profile.organization) return <FullScreenSpinner />;

  // Mixed (Urbano + Rural) tenants can switch freely between both operational panels
  if (accessScope.modality === 'MIXED') {
    return <>{children}</>;
  }

  const expectedPanel = accessScope.modality === 'RURAL' ? 'rural' : 'urban';
  if (panel !== expectedPanel) {
    return <Navigate to={`/${expectedPanel}`} replace />;
  }

  return <>{children}</>;
};

export default PanelGuard;
