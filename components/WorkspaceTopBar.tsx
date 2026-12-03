import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  Search,
  Bell,
  ChevronDown,
  LogOut,
  Building2,
  Trees,
  Settings,
  Check,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getRoleDisplayName, getScopeHeaderTitle } from '@/src/lib/rbac';

interface WorkspaceTopBarProps {
  currentSection?: string;
  badgeCount?: number;
}

export const WorkspaceTopBar: React.FC<WorkspaceTopBarProps> = ({
  badgeCount = 0,
}) => {
  const { profile, accessScope, canonicalRole, signOut } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [contextMenuOpen, setContextMenuOpen] = useState(false);
  const [searchValue, setSearchValue] = useState('');

  const isRural = pathname.startsWith('/rural');
  const scopeType = accessScope?.type || 'TENANT';

  // STRICT RULE: Urban/Rural switcher ONLY for MIXED operational tenants
  const showModalitySwitcher =
    scopeType === 'TENANT' && accessScope?.modality === 'MIXED';

  const displayTitle = getScopeHeaderTitle(
    accessScope,
    profile?.organization?.name
  );

  const displayName =
    profile?.full_name?.trim() ||
    profile?.name?.trim() ||
    profile?.email?.split('@')[0] ||
    'Usuário';

  const roleLabel = canonicalRole ? getRoleDisplayName(canonicalRole) : 'Usuário';

  const userInitials =
    displayName
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((n: string) => n[0]?.toUpperCase() || '')
      .join('') || 'WM';

  const settingsTarget =
    scopeType === 'PLATFORM'
      ? '/platform/settings'
      : scopeType === 'RESELLER'
        ? '/reseller/branding'
        : isRural
          ? '/rural/settings'
          : '/urban/settings';

  const handleLogout = async () => {
    try {
      await signOut();
      navigate('/login');
    } catch {
      window.location.href = '/login';
    }
  };

  const getSearchPlaceholder = () => {
    if (scopeType === 'PLATFORM') {
      return 'Buscar clientes, revendas, assinaturas...';
    }
    if (scopeType === 'RESELLER') {
      return 'Buscar meus clientes, assinaturas...';
    }
    if (isRural) {
      return 'Buscar propriedades rurais, investidores, contratos...';
    }
    return 'Buscar leads, imóveis, clientes, contratos...';
  };

  return (
    <header className="sticky top-0 z-30 flex h-[60px] w-full items-center justify-between border-b border-[#E2E8F0] bg-white px-4 lg:px-6 gap-3 select-none">
      <div className="flex items-center gap-3 min-w-0">
        <span className="text-sm font-semibold text-[#334155] truncate">
          {displayTitle}
        </span>
      </div>

      <div className="flex-1 max-w-md mx-2 hidden sm:block">
        <div className="relative w-full">
          <Search
            size={15}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#64748B]"
          />
          <input
            type="text"
            value={searchValue}
            onChange={(e) => setSearchValue(e.target.value)}
            placeholder={getSearchPlaceholder()}
            className="h-9 w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] pl-9 pr-3 text-xs font-medium text-[#0F172A] placeholder:text-[#64748B] focus:border-[#FF6A00] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#FF6A00]/15 transition-colors"
          />
        </div>
      </div>

      <div className="flex items-center gap-2.5 shrink-0">
        {showModalitySwitcher && (
          <div className="relative">
            <button
              type="button"
              onClick={() => setContextMenuOpen(!contextMenuOpen)}
              className="flex h-9 items-center gap-1.5 px-3 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] hover:bg-[#F1F5F9] text-xs font-semibold text-[#0F172A] transition-colors cursor-pointer"
            >
              {isRural ? (
                <>
                  <Trees size={14} className="text-[#15803D]" />
                  <span>Rural</span>
                </>
              ) : (
                <>
                  <Building2 size={14} className="text-[#FF6A00]" />
                  <span>Urbano</span>
                </>
              )}
              <ChevronDown size={13} className="text-[#64748B]" />
            </button>

            {contextMenuOpen && (
              <div className="absolute right-0 mt-1.5 w-36 rounded-xl border border-[#E2E8F0] bg-white p-1 shadow-md z-50 text-xs font-medium">
                <button
                  type="button"
                  onClick={() => {
                    setContextMenuOpen(false);
                    navigate('/urban');
                  }}
                  className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 transition-colors ${
                    !isRural
                      ? 'bg-[#FFF3E8] text-[#C2410C] font-semibold'
                      : 'text-[#334155] hover:bg-[#F8FAFC]'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <Building2 size={14} /> Urbano
                  </span>
                  {!isRural && <Check size={14} />}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setContextMenuOpen(false);
                    navigate('/rural');
                  }}
                  className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 transition-colors ${
                    isRural
                      ? 'bg-[#F0FDF4] text-[#15803D] font-semibold'
                      : 'text-[#334155] hover:bg-[#F8FAFC]'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <Trees size={14} /> Rural
                  </span>
                  {isRural && <Check size={14} />}
                </button>
              </div>
            )}
          </div>
        )}

        <button
          type="button"
          className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-[#E2E8F0] text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#0F172A] transition-colors cursor-pointer"
          aria-label="Notificações"
        >
          <Bell size={16} />
          {badgeCount > 0 && (
            <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-[#FF6A00]" />
          )}
        </button>

        <div className="relative">
          <button
            type="button"
            onClick={() => setUserMenuOpen(!userMenuOpen)}
            className="flex items-center gap-2 rounded-lg px-1.5 py-1 hover:bg-[#F8FAFC] transition-colors cursor-pointer"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#FFF3E8] text-xs font-bold text-[#C2410C]">
              {userInitials}
            </div>
            <div className="hidden lg:flex flex-col text-left leading-tight">
              <span className="text-[13px] font-semibold text-[#0F172A] max-w-[130px] truncate">
                {displayName}
              </span>
              <span className="text-[11px] text-[#64748B] max-w-[130px] truncate">
                {roleLabel}
              </span>
            </div>
            <ChevronDown size={14} className="text-[#64748B]" />
          </button>

          {userMenuOpen && (
            <div className="absolute right-0 mt-2 w-56 rounded-xl border border-[#E2E8F0] bg-white p-1.5 shadow-md z-50 text-xs">
              <div className="px-3 py-2 border-b border-[#E2E8F0] mb-1">
                <p className="font-semibold text-[#0F172A] truncate">{displayName}</p>
                <p className="text-[11px] text-[#64748B] truncate">{roleLabel}</p>
              </div>

              <button
                type="button"
                onClick={() => {
                  setUserMenuOpen(false);
                  navigate(settingsTarget);
                }}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-[#334155] hover:bg-[#F8FAFC] hover:text-[#0F172A] transition-colors cursor-pointer"
              >
                <Settings size={14} /> Configurações
              </button>

              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-[#B91C1C] hover:bg-[#FEF2F2] transition-colors cursor-pointer mt-1 border-t border-[#E2E8F0]"
              >
                <LogOut size={14} /> Sair
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};

export default WorkspaceTopBar;
