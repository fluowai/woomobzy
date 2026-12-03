import { logger } from '@/utils/logger';
import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  ReactNode,
} from 'react';
import {
  setActiveOrganizationId,
  clearStaleOrganizationData,
  getApiUrl,
} from '../src/lib/api';
import {
  clearImpersonationSession,
  getStoredImpersonationSession,
  isImpersonationSessionExpired,
  persistImpersonationSession,
  ImpersonationSessionEnvelope,
} from '../src/lib/impersonation';
import {
  AccessScope,
  CanonicalRole,
  Permission,
  hasPermission as checkScopePermission,
  resolveAccessScope,
  resolveCanonicalRole,
} from '../src/lib/rbac';
import { supabase, purgeStaleSupabaseAuthStorage } from '../services/supabase';
import { User } from '@supabase/supabase-js';

interface UserProfile {
  id: string;
  email: string;
  full_name: string;
  name?: string;
  role: string;
  avatar_url?: string;
  organization_id?: string | null;
  organization?: {
    id: string;
    name: string;
    slug: string;
    niche: 'rural' | 'traditional' | 'urban' | 'both' | 'hybrid' | 'mixed';
    custom_domain?: string | null;
    plan_id?: string;
    trial_ends_at?: string;
    subscription_status?: 'trial' | 'active' | 'payment_required' | 'suspended';
    is_reseller?: boolean;
    parent_id?: string | null;
    status?: string;
    feature_flags?: Record<string, unknown> | null;
    parent?: { status?: string } | null;
  } | null;
  created_at: string;
}

interface AuthContextType {
  user: User | null;
  profile: UserProfile | null;
  accessScope: AccessScope | null;
  canonicalRole: CanonicalRole | null;
  hasPermission: (permission: Permission) => boolean;
  supportSession: ImpersonationSessionEnvelope | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, fullName: string) => Promise<void>;
  signOut: () => Promise<void>;
  updateProfile: (updates: Partial<UserProfile>) => Promise<void>;
  impersonateOrganization: (orgId: string, reason: string) => Promise<void>;
  stopImpersonation: () => Promise<void>;
  isImpersonating: boolean;
  isSuspended: boolean;
  enableDebugMode: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: ReactNode }> = ({
  children,
}) => {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [isImpersonating, setIsImpersonating] = useState(false);
  const [supportSession, setSupportSession] =
    useState<ImpersonationSessionEnvelope | null>(null);
  const [isSuspended, setIsSuspended] = useState(false);

  // Track whether INITIAL_SESSION has been processed to debounce SIGNED_IN
  const initialSessionProcessed = React.useRef(false);
  const retryCount = React.useRef(0);
  // Ref to track current profile (avoids stale closure in useEffect)
  const profileRef = React.useRef<UserProfile | null>(null);

  // Keep profileRef in sync with profile state
  useEffect(() => {
    profileRef.current = profile;
  }, [profile]);

  useEffect(() => {
    // Listen for auth changes
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      // DEBOUNCE FIX: If SIGNED_IN fires before INITIAL_SESSION, skip it.
      if (_event === 'SIGNED_IN' && !initialSessionProcessed.current) {
        if (session?.user) setUser(session.user);
        return;
      }

      if (_event === 'INITIAL_SESSION') {
        initialSessionProcessed.current = true;
      }

      if (session?.user) {
        // Skip redundant events (SIGNED_IN or TOKEN_REFRESHED) if profile is already loaded for this user
        const isRedundant =
          (_event === 'SIGNED_IN' || _event === 'TOKEN_REFRESHED') &&
          profileRef.current?.id === session.user.id;

        if (isRedundant) return;

        logger.info(
          '🔄 [AuthContext] Auth Event:',
          _event,
          'User:',
          session?.user?.id
        );

        setUser(session.user);

        // Only reset retryCount on INITIAL_SESSION (not every event)
        if (_event === 'INITIAL_SESSION') {
          retryCount.current = 0;
        }

        scheduleAuthProfileLoad(loadProfile, session.user.id);
      } else {
        logger.info('🔄 [AuthContext] Auth Event: User is null');
        clearImpersonationSession();
        setUser(null);
        setProfile(null);
        setIsImpersonating(false);
        setSupportSession(null);
        setIsSuspended(false);
        setLoading(false);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  // Ref to prevent multiple simultaneous profile fetches
  const fetchInProgress = React.useRef<string | null>(null);

  const loadProfile = async (userId: string) => {
    if (fetchInProgress.current === userId) return;

    clearStaleOrganizationData(userId);

    try {
      fetchInProgress.current = userId;
      // Define a flag to track if we're silently refreshing so we don't flicker the loading state
      const isSilentRefresh = profile && profile.id === userId;
      if (!isSilentRefresh) {
        setLoading(true);
      }
      logger.info('📡 [AuthContext] Querying profile for:', userId);

      // Keep the profile query lean. Joining organizations here can hang on slow
      // PostgREST/RLS paths and block the whole app bootstrap.
      const queryPromise = supabase
        .from('profiles')
        .select(
          'id, email, name, role, avatar_url, organization_id, created_at'
        )
        .eq('id', userId)
        .single();

      const timeoutPromise = new Promise(
        (_, reject) =>
          setTimeout(() => reject(new Error('Profile query timeout')), 30000) // 30s timeout
      );

      const { data: profileData, error: profileError } = (await Promise.race([
        queryPromise,
        timeoutPromise,
      ])) as any;

      logger.info(
        '📡 [AuthContext] Profile query resolved. Data:',
        !!profileData,
        'Error:',
        profileError?.message
      );

      if (profileError) {
        if (profileError.code === '401' || profileError.status === 401) {
          logger.warn(
            '[AuthContext] 401 detected, retrying after token refresh...'
          );
          await new Promise((r) => setTimeout(r, 1000));
          fetchInProgress.current = null;
          return loadProfile(userId);
        }
        logger.error('❌ [AuthContext] Error loading profile:', profileError);
        syncActiveOrganization(null, userId);
        setProfile((prev) => (prev && prev.id === userId ? prev : null));
        if (!profile) {
          setIsImpersonating(false);
          setIsSuspended(false);
        }
      } else if (profileData) {
        logger.info(
          '✅ [AuthContext] Profile core data loaded:',
          profileData.role
        );
        let finalProfile = {
          ...profileData,
          full_name: profileData.full_name || profileData.name || '',
        };

        const storedSupportSession = getStoredImpersonationSession();
        const impOrgId = storedSupportSession?.organizationId || null;
        const normalizedRawRole = String(profileData.role || '')
          .toLowerCase()
          .trim()
          .replace(/[\s-]+/g, '_');
        const canImpersonateRole = [
          'superadmin',
          'super_admin',
          'megaadmin',
          'mega_admin',
          'platform_admin',
          'platformadmin',
          'platform_owner',
          'platformowner',
          'reseller_admin',
          'reselleradmin',
        ].includes(normalizedRawRole);

        if (
          canImpersonateRole &&
          impOrgId &&
          impOrgId !== 'null' &&
          impOrgId !== 'undefined'
        ) {
          logger.info('🚀 [AuthContext] Checking impersonated org:', impOrgId);
          const { data: orgData, error: orgError } = await supabase
            .from('organizations')
            .select(
              'id, name, slug, niche, custom_domain, plan_id, trial_ends_at, subscription_status, is_reseller, parent_id, status, parent:parent_id(status)'
            )
            .eq('id', impOrgId)
            .single();

          if (!orgError && orgData) {
            logger.info('✅ [AuthContext] Impersonation active:', orgData.name);
            finalProfile = {
              ...finalProfile,
              organization_id: orgData.id,
              organization: orgData,
            };
            setIsImpersonating(true);
            setSupportSession(storedSupportSession);
          } else {
            logger.warn(
              '⚠️ [AuthContext] Impersonation failed or org not found:',
              orgError
            );
            clearImpersonationSession();
            setIsImpersonating(false);
            setSupportSession(null);
          }
        } else {
          setIsImpersonating(false);
          setSupportSession(null);

          if (finalProfile.organization_id) {
            const { data: orgData, error: orgError } = await supabase
              .from('organizations')
              .select(
                'id, name, slug, niche, custom_domain, plan_id, trial_ends_at, subscription_status, is_reseller, parent_id, status, parent:parent_id(status)'
              )
              .eq('id', finalProfile.organization_id)
              .maybeSingle();

            if (!orgError && orgData) {
              finalProfile.organization = orgData;
            } else if (orgError) {
              logger.warn(
                '[AuthContext] Organization lookup failed:',
                orgError.message
              );
            }
          }
        }

        const resolvedScope = resolveAccessScope(
          finalProfile,
          Boolean(canImpersonateRole && impOrgId && storedSupportSession)
        );

        // CRITICAL: Mega Admin outside of a Support Session MUST NEVER bind an operational tenantId
        if (resolvedScope?.type === 'PLATFORM') {
          finalProfile = {
            ...finalProfile,
            organization_id: null,
            organization: null,
          };
          syncActiveOrganization(null, finalProfile.id || userId);
        } else {
          syncActiveOrganization(
            finalProfile.organization_id || null,
            finalProfile.id || userId
          );
        }

        logger.info('✅ [AuthContext] Final profile set. Scope:', resolvedScope?.type);
        setProfile(finalProfile);
        
        if (finalProfile.organization) {
          const org = finalProfile.organization;
          const suspended = org.status === 'suspended' || org.parent?.status === 'suspended';
          setIsSuspended(suspended);
        } else {
          setIsSuspended(false);
        }

      } else {
        logger.warn('⚠️ [AuthContext] Profile query returned no data.');
        syncActiveOrganization(null, userId);
        setProfile((prev) => (prev && prev.id === userId ? prev : null));
      }
    } catch (err: any) {
      logger.error(
        '❌ [AuthContext] Critical exception in loadProfile:',
        err.message
      );

      // AUTO-RETRY LOGIC: If it's a timeout or network error, and we haven't hit max retries
      if (retryCount.current < 2) {
        retryCount.current += 1;
        const delay = retryCount.current * 2000;
        logger.info(
          `🔄 [AuthContext] Retrying profile fetch in ${delay}ms (Attempt ${retryCount.current}/2)...`
        );
        await new Promise((resolve) => setTimeout(resolve, delay));
        fetchInProgress.current = null; // Reset to allow retry
        return loadProfile(userId);
      }

      if (profileRef.current?.id === userId) {
        logger.warn(
          '[AuthContext] Mantendo perfil atual apos timeout/falha temporaria.'
        );
        return;
      }

      syncActiveOrganization(null, userId);
      setProfile((prev) => (prev && prev.id === userId ? prev : null));
    } finally {
      logger.info('🏁 [AuthContext] loadProfile finished.');
      fetchInProgress.current = null;
      setLoading(false);
    }
  };

  const signIn = async (email: string, password: string) => {
    clearImpersonationSession();
    clearStaleOrganizationData();
    purgeStaleSupabaseAuthStorage();
    setIsImpersonating(false);

    const normalizedEmail = email.trim().toLowerCase();
    const { error } = await supabase.auth.signInWithPassword({
      email: normalizedEmail,
      password,
    });

    if (error) throw error;
  };

  const signUp = async (email: string, password: string, fullName: string) => {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: fullName,
        },
      },
    });

    if (error) throw error;

    if (data.user) {
      await supabase.from('profiles').upsert({
        id: data.user.id,
        email: data.user.email,
        full_name: fullName,
        role: 'broker',
      });
    }
  };

  const signOut = async () => {
    clearImpersonationSession();
    syncActiveOrganization(null);
    try {
      await supabase.auth.signOut({ scope: 'local' });
    } catch (err: any) {
      logger.warn('⚠️ [AuthContext] signOut error (ignored):', err.message);
    }
    // Always clear local state regardless of API result
    setUser(null);
    setProfile(null);
    setIsImpersonating(false);
    setSupportSession(null);
  };

  const updateProfile = async (updates: Partial<UserProfile>) => {
    if (!user) throw new Error('Not authenticated');

    const { error } = await supabase
      .from('profiles')
      .update(updates)
      .eq('id', user.id);

    if (error) throw error;
    await loadProfile(user.id);
  };

  const impersonateOrganization = async (orgId: string, reason: string) => {
    if (!orgId) {
      throw new Error('ID da organizacao e obrigatorio');
    }

    // Basic check for superadmin (will be enforced by RLS/Backend too)
    // We fetch current role again to be sure
    const { data: currentProfile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user?.id)
      .single();

    const PLATFORM_ROLES = new Set([
      'superadmin', 'megaadmin', 'platformowner', 'platformadmin',
      'masterreselleradmin', 'reselleradmin', 'admin',
    ]);
    if (!PLATFORM_ROLES.has(String(currentProfile?.role || '').toLowerCase().trim().replace(/[\s_]/g, ''))) {
      throw new Error('Unauthorized');
    }

    const trimmedReason = reason.trim();
    if (!trimmedReason) {
      throw new Error('Informe o motivo do acesso em modo suporte.');
    }

    logger.info('🚀 Starting impersonation of:', orgId);
    const response = await setUpImpersonationSession(orgId, trimmedReason);
    persistImpersonationSession(response);
    setSupportSession(response);
    setIsImpersonating(true);
    await loadProfile(user!.id);
  };

  const stopImpersonation = async () => {
    logger.info('🛑 Stopping impersonation');
    try {
      if (getStoredImpersonationSession()) {
        await setDownImpersonationSession();
      }
    } catch (error: any) {
      logger.warn(
        '[AuthContext] Falha ao revogar impersonação no servidor:',
        error?.message || error
      );
    } finally {
      clearImpersonationSession();
      setIsImpersonating(false);
      setSupportSession(null);
      if (user) {
        await loadProfile(user.id);
      } else {
        syncActiveOrganization(null);
      }
    }
  };

  const enableDebugMode = async () => {
    const role = String(profile?.role || '').toLowerCase();
    if (role !== 'superadmin' && role !== 'super_admin') {
      throw new Error('Apenas SuperAdmins podem ativar o modo de debug.');
    }

    logger.info('🔐 Ativando Modo de Debug Seguro...');

    // In a real world, this would call a backend to get a signed short-lived token
    // For now, we simulate with a session flag that the logger checks
    // The logger.ts already checks for 'secure_support_debug_token'

    // Simulate a JWT-like token for the logger to parse
    const payload = {
      role: 'superadmin',
      exp: Math.floor(Date.now() / 1000) + 60 * 60, // 1 hour
      userId: user?.id,
    };
    const token = `debug.${btoa(JSON.stringify(payload))}.signature`;
    sessionStorage.setItem('secure_support_debug_token', token);

    // Audit log (would be sent to backend)
    logger.audit('Debug mode activated by SuperAdmin', { userId: user?.id });

    window.location.reload(); // Reload to apply logger settings
  };

  // Auto-expire support session when its server-issued TTL elapses
  useEffect(() => {
    if (!isImpersonating || !supportSession) return;
    const checkExpiry = () => {
      if (isImpersonationSessionExpired(supportSession)) {
        logger.warn('[AuthContext] Support session expired automatically.');
        void stopImpersonation();
      }
    };
    const interval = window.setInterval(checkExpiry, 15_000);
    return () => window.clearInterval(interval);
  }, [isImpersonating, supportSession]);

  const accessScope = React.useMemo(
    () => resolveAccessScope(profile, isImpersonating),
    [profile, isImpersonating]
  );

  const canonicalRole = React.useMemo(
    () => (profile ? resolveCanonicalRole(profile, isImpersonating) : null),
    [profile, isImpersonating]
  );

  const hasPermission = React.useCallback(
    (permission: Permission) => checkScopePermission(accessScope, permission),
    [accessScope]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        accessScope,
        canonicalRole,
        hasPermission,
        supportSession,
        loading,
        signIn,
        signUp,
        signOut,
        updateProfile,
        impersonateOrganization,
        stopImpersonation,
        isImpersonating,
        isSuspended,
        enableDebugMode,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function scheduleAuthProfileLoad(
  loadProfile: (userId: string) => Promise<void>,
  userId: string
): void {
  // Supabase holds its auth lock while notifying subscribers. Deferring the
  // profile query prevents PostgREST from waiting on the same auth callback.
  setTimeout(() => {
    void loadProfile(userId);
  }, 0);
}

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
};

function syncActiveOrganization(
  organizationId: string | null,
  userId?: string | null
) {
  setActiveOrganizationId(organizationId, userId);
  if (typeof window === 'undefined') return;
  if (
    organizationId &&
    organizationId !== 'null' &&
    organizationId !== 'undefined'
  ) {
    sessionStorage.setItem('active_organization_id', organizationId);
    if (userId) sessionStorage.setItem('active_organization_user_id', userId);
  } else {
    sessionStorage.removeItem('active_organization_id');
    sessionStorage.removeItem('active_organization_user_id');
  }
}

async function setUpImpersonationSession(orgId: string, reason: string) {
  if (!orgId) {
    throw new Error('ID da organizacao e obrigatorio');
  }

  const {
    data: { session },
  } = await supabase.auth.getSession();

  const response = await fetch(getApiUrl('/api/admin/impersonations'), {
    method: 'POST',
    credentials: 'same-origin',
    headers: {
      'Content-Type': 'application/json',
      ...(session?.access_token
        ? { Authorization: `Bearer ${session.access_token}` }
        : {}),
    },
    body: JSON.stringify({
      organizationId: orgId,
      reason,
    }),
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok || !payload?.session) {
    throw new Error(payload?.error || 'Erro ao iniciar o modo suporte');
  }

  return payload.session as {
    id: string;
    secret: string;
    expiresAt: string;
    organizationId: string;
  };
}

async function setDownImpersonationSession() {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  const activeSession = getStoredImpersonationSession();

  const response = await fetch(
    getApiUrl('/api/admin/impersonations/current'),
    {
      method: 'DELETE',
      credentials: 'same-origin',
      headers: {
        'Content-Type': 'application/json',
        ...(session?.access_token
          ? { Authorization: `Bearer ${session.access_token}` }
          : {}),
        ...(activeSession
          ? {
              'x-impersonation-session-id': activeSession.id,
              'x-impersonation-session-secret': activeSession.secret,
            }
          : {}),
      },
    }
  );

  if (!response.ok) {
    const payload = await response.json().catch(() => ({}));
    throw new Error(payload?.error || 'Erro ao encerrar o modo suporte');
  }
}
