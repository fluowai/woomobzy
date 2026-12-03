import React, { useMemo, useState, useEffect } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  Bell,
  Briefcase,
  Building2,
  Calendar,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  CreditCard,
  DollarSign,
  FileText,
  Globe,
  Headset,
  HelpCircle,
  Home,
  Key,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Network,
  Palette,
  PieChart,
  Plug,
  ScrollText,
  Search,
  Server,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Trees,
  User,
  Users,
  X,
  LucideIcon,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getRoleDisplayName } from '../src/lib/rbac';
import { NavigationItem } from '../src/lib/navigationConfig';
import WooTechLogo from './WooTechLogo';
import { SupportSessionBanner } from './ui';

const ICON_MAP: Record<string, LucideIcon> = {
  Activity,
  Briefcase,
  Building2,
  Calendar,
  Clock,
  CreditCard,
  DollarSign,
  FileText,
  Globe,
  Headset,
  HelpCircle,
  Home,
  Key,
  Layers,
  LayoutDashboard,
  MessageSquare,
  Network,
  Palette,
  PieChart,
  Plug,
  ScrollText,
  Server,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Trees,
  User,
  Users,
};

export interface AppShellProps {
  scopeType: 'PLATFORM' | 'RESELLER' | 'TENANT';
  navItems: NavigationItem[];
  homePath: string;
  headerTitle: string;
  searchPlaceholder: string;
  settingsPath: string;
  brandName?: string;
  brandLogoUrl?: string;
  showModalitySwitcher?: boolean;
  activeModality?: 'URBAN' | 'RURAL';
}

const SIDEBAR_STORAGE_KEY = 'woomobzy_sidebar_collapsed';

export const AppShell: React.FC<AppShellProps> = ({
  scopeType,
  navItems,
  homePath,
  headerTitle,
  searchPlaceholder,
  settingsPath,
  brandName,
  brandLogoUrl,
  showModalitySwitcher = false,
  activeModality = 'URBAN',
}) => {
  const { profile, canonicalRole, signOut } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const pathname = location.pathname;

  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [modalityMenuOpen, setModalityMenuOpen] = useState(false);
  const [searchValue, setSearchValue] = useState('');

  useEffect(() => {
    setMobileOpen(false);
    setUserMenuOpen(false);
    setModalityMenuOpen(false);
  }, [pathname]);

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const displayName =
    profile?.full_name?.trim() ||
    profile?.name?.trim() ||
    profile?.email?.split('@')[0] ||
    'Usuário';

  const roleLabel = canonicalRole
    ? getRoleDisplayName(canonicalRole)
    : scopeType === 'PLATFORM'
      ? 'Mega Admin'
      : scopeType === 'RESELLER'
        ? 'Admin da Revenda'
        : 'Usuário';

  const initials =
    displayName
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() || '')
      .join('') || 'WM';

  // Group nav items preserving order
  const groupedNav = useMemo(() => {
    const groups: { title: string; items: NavigationItem[] }[] = [];
    const indexByTitle = new Map<string, number>();

    for (const item of navItems) {
      const groupTitle = item.group || 'Navegação';
      const existingIdx = indexByTitle.get(groupTitle);
      if (existingIdx !== undefined) {
        groups[existingIdx].items.push(item);
      } else {
        indexByTitle.set(groupTitle, groups.length);
        groups.push({ title: groupTitle, items: [item] });
      }
    }
    return groups;
  }, [navItems]);

  const isItemActive = (item: NavigationItem) => {
    if (item.exact) return pathname === item.path;
    if (item.children && item.children.length > 0) {
      return (
        pathname === item.path ||
        item.children.some(
          (child) =>
            pathname === child.path || pathname.startsWith(`${child.path}/`)
        )
      );
    }
    return pathname === item.path || pathname.startsWith(`${item.path}/`);
  };

  const toggleItemGroup = (id: string, current: boolean) => {
    setOpenGroups((prev) => ({ ...prev, [id]: !current }));
  };

  const handleLogout = async () => {
    try {
      await signOut();
      navigate('/login', { replace: true });
    } catch {
      window.location.href = '/login';
    }
  };

  const renderSidebar = (isMobile = false) => {
    const isCollapsed = !isMobile && collapsed;

    return (
      <div className="flex h-full flex-col bg-white border-r border-[#E2E8F0] text-[#0F172A] select-none">
        {/* Brand Header */}
        <div className="flex h-[60px] items-center justify-between px-4 border-b border-[#E2E8F0] shrink-0">
          <Link
            to={homePath}
            className="flex items-center min-w-0 overflow-hidden"
          >
            <WooTechLogo
              variant="light"
              subtitle="crm"
              size="sm"
              showText={!isCollapsed}
              customName={scopeType === 'PLATFORM' ? 'WooMobzy' : brandName}
              customLogoUrl={scopeType === 'PLATFORM' ? undefined : brandLogoUrl}
            />
          </Link>

          {!isMobile && (
            <button
              type="button"
              onClick={toggleCollapsed}
              aria-label={isCollapsed ? 'Expandir menu' : 'Recolher menu'}
              title={isCollapsed ? 'Expandir menu' : 'Recolher menu'}
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A] transition-colors cursor-pointer"
            >
              {isCollapsed ? <ChevronRight size={15} /> : <ChevronLeft size={15} />}
            </button>
          )}
        </div>

        {/* Navigation Groups */}
        <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-4">
          {groupedNav.map((group) => (
            <div key={group.title} className="space-y-0.5">
              {!isCollapsed && (
                <p className="px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8]">
                  {group.title}
                </p>
              )}

              {group.items.map((item) => {
                const Icon = ICON_MAP[item.iconName] || LayoutDashboard;
                const hasChildren = Boolean(item.children && item.children.length > 0);
                const active = isItemActive(item);
                const isOpen =
                  openGroups[item.id] !== undefined ? openGroups[item.id] : active;

                if (!hasChildren || isCollapsed) {
                  return (
                    <NavLink
                      key={item.id}
                      to={item.path}
                      title={isCollapsed ? item.label : undefined}
                      className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[14px] font-medium transition-colors ${
                        isCollapsed ? 'justify-center' : ''
                      } ${
                        active
                          ? 'bg-[#FFF3E8] text-[#C2410C] font-semibold'
                          : 'text-[#334155] hover:bg-[#F8FAFC] hover:text-[#0F172A]'
                      }`}
                    >
                      <Icon
                        size={17}
                        className={`shrink-0 ${
                          active ? 'text-[#FF6A00]' : 'text-[#64748B]'
                        }`}
                      />
                      {!isCollapsed && <span className="truncate">{item.label}</span>}
                    </NavLink>
                  );
                }

                return (
                  <div key={item.id} className="space-y-0.5">
                    <button
                      type="button"
                      onClick={() => toggleItemGroup(item.id, isOpen)}
                      className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-[14px] font-medium transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#FFF3E8] text-[#C2410C] font-semibold'
                          : 'text-[#334155] hover:bg-[#F8FAFC] hover:text-[#0F172A]'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <Icon
                          size={17}
                          className={`shrink-0 ${
                            active ? 'text-[#FF6A00]' : 'text-[#64748B]'
                          }`}
                        />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {isOpen ? (
                        <ChevronDown size={14} className="shrink-0 text-[#64748B]" />
                      ) : (
                        <ChevronRight size={14} className="shrink-0 text-[#64748B]" />
                      )}
                    </button>

                    {isOpen && (
                      <div className="ml-6 pl-2.5 border-l border-[#E2E8F0] space-y-0.5 py-0.5">
                        {item.children?.map((child) => {
                          const childActive = child.exact
                            ? pathname === child.path
                            : pathname === child.path ||
                              pathname.startsWith(`${child.path}/`);

                          return (
                            <NavLink
                              key={child.id}
                              to={child.path}
                              className={`block rounded-md px-2.5 py-1.5 text-[13px] transition-colors truncate ${
                                childActive
                                  ? 'bg-[#FFF3E8] text-[#C2410C] font-semibold'
                                  : 'text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#0F172A]'
                              }`}
                            >
                              {child.label}
                            </NavLink>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </nav>
      </div>
    );
  };

  return (
    <div className="flex h-screen flex-col bg-[#F8FAFC] text-[#0F172A] overflow-hidden">
      <SupportSessionBanner />

      <div className="flex flex-1 min-h-0 overflow-hidden">
        {/* Desktop Sidebar */}
        <aside
          className={`hidden md:flex flex-col shrink-0 transition-[width] duration-200 ${
            collapsed ? 'w-[68px]' : 'w-[248px]'
          }`}
        >
          {renderSidebar(false)}
        </aside>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div
            className="fixed inset-0 z-50 md:hidden bg-[#0F172A]/40"
            onClick={() => setMobileOpen(false)}
          >
            <div
              className="absolute inset-y-0 left-0 w-[264px] bg-white shadow-lg flex flex-col"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-end p-2 border-b border-[#E2E8F0]">
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  aria-label="Fechar menu"
                  className="p-1.5 rounded-lg text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A]"
                >
                  <X size={18} />
                </button>
              </div>
              <div className="flex-1 min-h-0">{renderSidebar(true)}</div>
            </div>
          </div>
        )}

        {/* Main Column */}
        <div className="flex flex-1 flex-col min-w-0 overflow-hidden">
          {/* Header (60px) */}
          <header className="sticky top-0 z-30 flex h-[60px] w-full shrink-0 items-center justify-between gap-3 border-b border-[#E2E8F0] bg-white px-4 lg:px-6">
            {/* Left: Mobile Menu + Environment Label */}
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label="Abrir menu"
                className="flex md:hidden h-9 w-9 items-center justify-center rounded-lg border border-[#E2E8F0] text-[#334155] hover:bg-[#F8FAFC]"
              >
                <Menu size={18} />
              </button>

              <span className="text-sm font-semibold text-[#334155] truncate">
                {headerTitle}
              </span>
            </div>

            {/* Center: Contextual Search */}
            <div className="hidden sm:block flex-1 max-w-md mx-2 min-w-0">
              <div className="relative">
                <Search
                  size={15}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#64748B]"
                />
                <input
                  type="text"
                  value={searchValue}
                  onChange={(e) => setSearchValue(e.target.value)}
                  placeholder={searchPlaceholder}
                  className="h-9 w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] pl-9 pr-3 text-xs font-medium text-[#0F172A] placeholder:text-[#64748B] focus:border-[#FF6A00] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#FF6A00]/15 transition-colors"
                />
              </div>
            </div>

            {/* Right: Optional Mixed Modality Switcher + Notifications + User Menu */}
            <div className="flex items-center gap-2.5 shrink-0">
              {/* STRICT RULE: Urban/Rural switcher ONLY for MIXED operational tenants */}
              {scopeType === 'TENANT' && showModalitySwitcher && (
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setModalityMenuOpen((v) => !v)}
                    className="flex h-9 items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-xs font-semibold text-[#0F172A] hover:bg-[#F1F5F9] transition-colors cursor-pointer"
                  >
                    {activeModality === 'RURAL' ? (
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

                  {modalityMenuOpen && (
                    <div className="absolute right-0 mt-1.5 w-40 rounded-xl border border-[#E2E8F0] bg-white p-1 shadow-md z-50 text-xs font-medium">
                      <button
                        type="button"
                        onClick={() => {
                          setModalityMenuOpen(false);
                          navigate('/urban');
                        }}
                        className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 transition-colors cursor-pointer ${
                          activeModality === 'URBAN'
                            ? 'bg-[#FFF3E8] text-[#C2410C] font-semibold'
                            : 'text-[#334155] hover:bg-[#F8FAFC]'
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          <Building2 size={14} /> Urbano
                        </span>
                        {activeModality === 'URBAN' && <Check size={14} />}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setModalityMenuOpen(false);
                          navigate('/rural');
                        }}
                        className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 transition-colors cursor-pointer ${
                          activeModality === 'RURAL'
                            ? 'bg-[#F0FDF4] text-[#15803D] font-semibold'
                            : 'text-[#334155] hover:bg-[#F8FAFC]'
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          <Trees size={14} /> Rural
                        </span>
                        {activeModality === 'RURAL' && <Check size={14} />}
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Notifications */}
              <button
                type="button"
                aria-label="Notificações"
                className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#0F172A] transition-colors cursor-pointer"
              >
                <Bell size={16} />
              </button>

              {/* Profile Dropdown */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setUserMenuOpen((v) => !v)}
                  className="flex items-center gap-2.5 rounded-lg border border-transparent px-1.5 py-1 hover:bg-[#F8FAFC] transition-colors cursor-pointer"
                >
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#FFF3E8] text-xs font-bold text-[#C2410C]">
                    {initials}
                  </div>
                  <div className="hidden lg:flex flex-col text-left leading-tight">
                    <span className="text-[13px] font-semibold text-[#0F172A] max-w-[140px] truncate">
                      {displayName}
                    </span>
                    <span className="text-[11px] text-[#64748B] max-w-[140px] truncate">
                      {roleLabel}
                    </span>
                  </div>
                  <ChevronDown size={14} className="text-[#64748B]" />
                </button>

                {userMenuOpen && (
                  <div className="absolute right-0 mt-2 w-56 rounded-xl border border-[#E2E8F0] bg-white p-1.5 shadow-md z-50 text-xs">
                    <div className="px-3 py-2 border-b border-[#E2E8F0] mb-1">
                      <p className="font-semibold text-[#0F172A] truncate">
                        {displayName}
                      </p>
                      <p className="text-[11px] text-[#64748B] truncate">
                        {roleLabel}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setUserMenuOpen(false);
                        navigate(settingsPath);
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

          {/* Main Content Area */}
          <main className="flex-1 overflow-y-auto overflow-x-hidden bg-[#F8FAFC] min-w-0">
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  );
};

export default AppShell;
