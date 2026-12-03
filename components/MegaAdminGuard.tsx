import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getAuthenticatedPanelPath } from '../src/lib/panelNavigation';
import FullScreenSpinner from './FullScreenSpinner';

const MegaAdminGuard: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const { profile, accessScope, isImpersonating, loading } = useAuth();

  if (loading) return <FullScreenSpinner />;

  if (accessScope?.type !== 'PLATFORM' || isImpersonating) {
    return (
      <Navigate
        to={getAuthenticatedPanelPath(profile, isImpersonating)}
        replace
      />
    );
  }

  return <>{children}</>;
};

export default MegaAdminGuard;
