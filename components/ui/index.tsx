import React from 'react';
import {
  AlertCircle,
  Inbox,
  Loader2,
  Search,
  ShieldAlert,
  LogOut,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { Permission } from '../../src/lib/rbac';

/* ============================================================================
   WOOMOBZY UI COMPONENT LIBRARY — CORPORATE SAAS DESIGN SYSTEM
   ============================================================================ */

export type ButtonVariant = 'primary' | 'secondary' | 'tertiary' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  icon?: React.ReactNode;
}

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  loading = false,
  icon,
  children,
  disabled,
  className = '',
  type = 'button',
  ...rest
}) => {
  const variantClasses: Record<ButtonVariant, string> = {
    primary:
      'bg-[#FF6A00] text-white hover:bg-[#C2410C] border-transparent shadow-xs',
    secondary:
      'bg-white text-[#0F172A] border-[#E2E8F0] hover:bg-[#F8FAFC] hover:border-[#CBD5E1]',
    tertiary:
      'bg-transparent text-[#334155] border-transparent hover:bg-[#F1F5F9] hover:text-[#0F172A]',
    danger:
      'bg-[#B91C1C] text-white border-transparent hover:bg-[#991B1B]',
  };

  const sizeClasses: Record<ButtonSize, string> = {
    sm: 'h-8 px-3 text-xs rounded-md',
    md: 'h-9 px-4 text-sm rounded-lg',
    lg: 'h-10 px-5 text-sm rounded-lg',
  };

  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-2 border font-semibold transition-colors cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed whitespace-nowrap ${variantClasses[variant]} ${sizeClasses[size]} ${className}`}
      {...rest}
    >
      {loading ? <Loader2 size={15} className="animate-spin" /> : icon}
      {children}
    </button>
  );
};

export interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
}

export const IconButton: React.FC<IconButtonProps> = ({
  label,
  className = '',
  children,
  type = 'button',
  ...rest
}) => (
  <button
    type={type}
    aria-label={label}
    title={label}
    className={`inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#0F172A] transition-colors cursor-pointer disabled:opacity-50 ${className}`}
    {...rest}
  >
    {children}
  </button>
);

export const PageContainer: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className = '' }) => (
  <div className={`w-full max-w-[1440px] mx-auto p-4 md:p-6 space-y-6 min-w-0 ${className}`}>
    {children}
  </div>
);

export const PageHeader: React.FC<{
  title: string;
  description?: string;
  actions?: React.ReactNode;
  eyebrow?: string;
}> = ({ title, description, actions, eyebrow }) => (
  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between min-w-0">
    <div className="min-w-0">
      {eyebrow && (
        <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B] mb-1">
          {eyebrow}
        </p>
      )}
      <h1 className="text-[24px] md:text-[26px] font-bold tracking-tight text-[#0F172A] leading-tight">
        {title}
      </h1>
      {description && (
        <p className="mt-1 text-sm text-[#64748B]">{description}</p>
      )}
    </div>
    {actions && (
      <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>
    )}
  </div>
);

export const Card: React.FC<{
  children: React.ReactNode;
  className?: string;
  padding?: 'none' | 'sm' | 'md';
}> = ({ children, className = '', padding = 'md' }) => {
  const pad = padding === 'none' ? '' : padding === 'sm' ? 'p-4' : 'p-5';
  return (
    <div
      className={`rounded-xl border border-[#E2E8F0] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.05)] min-w-0 ${pad} ${className}`}
    >
      {children}
    </div>
  );
};

export const MetricCard: React.FC<{
  label: string;
  value: string | number;
  subtitle?: string;
  icon?: React.ReactNode;
  trend?: { label: string; tone?: 'success' | 'warning' | 'danger' | 'neutral' };
  onClick?: () => void;
}> = ({ label, value, subtitle, icon, trend, onClick }) => {
  const toneClasses = {
    success: 'text-[#15803D] bg-[#F0FDF4]',
    warning: 'text-[#B45309] bg-[#FFFBEB]',
    danger: 'text-[#B91C1C] bg-[#FEF2F2]',
    neutral: 'text-[#475569] bg-[#F1F5F9]',
  };

  const Wrapper = onClick ? 'button' : 'div';

  return (
    <Wrapper
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={`w-full text-left rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.05)] min-w-0 transition-colors ${
        onClick ? 'hover:border-[#CBD5E1] cursor-pointer' : ''
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-[13px] font-medium text-[#64748B] truncate">
          {label}
        </span>
        {icon && (
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#FFF3E8] text-[#C2410C]">
            {icon}
          </span>
        )}
      </div>
      <div className="mt-2.5 text-[28px] font-bold tracking-tight text-[#0F172A] leading-none tabular-nums">
        {value}
      </div>
      {(subtitle || trend) && (
        <div className="mt-2.5 flex items-center justify-between gap-2">
          {subtitle && (
            <span className="text-xs text-[#64748B] truncate">{subtitle}</span>
          )}
          {trend && (
            <span
              className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ${
                toneClasses[trend.tone || 'neutral']
              }`}
            >
              {trend.label}
            </span>
          )}
        </div>
      )}
    </Wrapper>
  );
};

export const ChartCard: React.FC<{
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}> = ({ title, subtitle, action, children, className = '' }) => (
  <Card className={`flex flex-col ${className}`}>
    <div className="flex items-start justify-between gap-3 mb-4">
      <div className="min-w-0">
        <h3 className="text-[15px] font-semibold text-[#0F172A] truncate">
          {title}
        </h3>
        {subtitle && (
          <p className="text-xs text-[#64748B] mt-0.5">{subtitle}</p>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
    <div className="flex-1 min-w-0">{children}</div>
  </Card>
);

export type StatusTone = 'success' | 'warning' | 'danger' | 'info' | 'brand';

export const StatusBadge: React.FC<{
  label: string;
  tone?: StatusTone;
  dot?: boolean;
}> = ({ label, tone = 'info', dot = true }) => {
  const styles: Record<StatusTone, string> = {
    success: 'bg-[#F0FDF4] text-[#15803D]',
    warning: 'bg-[#FFFBEB] text-[#B45309]',
    danger: 'bg-[#FEF2F2] text-[#B91C1C]',
    info: 'bg-[#F1F5F9] text-[#475569]',
    brand: 'bg-[#FFF3E8] text-[#C2410C]',
  };
  const dotColors: Record<StatusTone, string> = {
    success: 'bg-[#15803D]',
    warning: 'bg-[#B45309]',
    danger: 'bg-[#B91C1C]',
    info: 'bg-[#64748B]',
    brand: 'bg-[#FF6A00]',
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${styles[tone]}`}
    >
      {dot && <span className={`h-1.5 w-1.5 rounded-full ${dotColors[tone]}`} />}
      {label}
    </span>
  );
};

export const SearchInput: React.FC<{
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
}> = ({ value, onChange, placeholder = 'Buscar...', className = '' }) => (
  <div className={`relative min-w-0 ${className}`}>
    <Search
      size={15}
      className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#64748B]"
    />
    <input
      type="text"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className="h-10 w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] pl-9 pr-3 text-sm text-[#0F172A] placeholder:text-[#64748B] focus:border-[#FF6A00] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#FF6A00]/15 transition-colors"
    />
  </div>
);

export const FilterBar: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className = '' }) => (
  <div
    className={`flex flex-wrap items-center gap-3 rounded-xl border border-[#E2E8F0] bg-white p-3.5 ${className}`}
  >
    {children}
  </div>
);

export const SelectField: React.FC<
  React.SelectHTMLAttributes<HTMLSelectElement> & { label?: string }
> = ({ label, className = '', children, ...rest }) => (
  <div className="flex flex-col gap-1 min-w-0">
    {label && (
      <label className="text-[13px] font-medium text-[#334155]">{label}</label>
    )}
    <select
      className={`h-10 rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm text-[#0F172A] focus:border-[#FF6A00] focus:outline-none focus:ring-2 focus:ring-[#FF6A00]/15 ${className}`}
      {...rest}
    >
      {children}
    </select>
  </div>
);

export const EmptyState: React.FC<{
  title: string;
  description?: string;
  action?: React.ReactNode;
  icon?: React.ReactNode;
}> = ({ title, description, action, icon }) => (
  <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#CBD5E1] bg-white px-6 py-12 text-center">
    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#F1F5F9] text-[#64748B] mb-3">
      {icon || <Inbox size={20} />}
    </div>
    <h4 className="text-sm font-semibold text-[#0F172A]">{title}</h4>
    {description && (
      <p className="mt-1 max-w-sm text-xs text-[#64748B]">{description}</p>
    )}
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export const ErrorState: React.FC<{
  title?: string;
  message: string;
  onRetry?: () => void;
}> = ({ title = 'Não foi possível carregar os dados', message, onRetry }) => (
  <div className="flex flex-col items-center justify-center rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-6 py-8 text-center">
    <AlertCircle size={22} className="text-[#B91C1C] mb-2" />
    <h4 className="text-sm font-semibold text-[#991B1B]">{title}</h4>
    <p className="mt-1 max-w-md text-xs text-[#B91C1C]">{message}</p>
    {onRetry && (
      <div className="mt-4">
        <Button variant="secondary" size="sm" onClick={onRetry}>
          Tentar novamente
        </Button>
      </div>
    )}
  </div>
);

export const Skeleton: React.FC<{ className?: string }> = ({
  className = 'h-4 w-full',
}) => <div className={`animate-pulse rounded-md bg-[#E2E8F0] ${className}`} />;

export const LoadingState: React.FC<{ label?: string }> = ({
  label = 'Carregando informações...',
}) => (
  <div className="flex items-center justify-center gap-2.5 py-12 text-sm text-[#64748B]">
    <Loader2 size={18} className="animate-spin text-[#FF6A00]" />
    <span>{label}</span>
  </div>
);

export const PermissionGate: React.FC<{
  permission: Permission;
  fallback?: React.ReactNode;
  children: React.ReactNode;
}> = ({ permission, fallback = null, children }) => {
  const { hasPermission } = useAuth();
  if (!hasPermission(permission)) return <>{fallback}</>;
  return <>{children}</>;
};

export const ModuleGate: React.FC<{
  enabled: boolean;
  fallback?: React.ReactNode;
  children: React.ReactNode;
}> = ({ enabled, fallback = null, children }) => {
  if (!enabled) return <>{fallback}</>;
  return <>{children}</>;
};

export const ConfirmDialog: React.FC<{
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'primary';
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}> = ({
  open,
  title,
  description,
  confirmLabel = 'Confirmar',
  cancelLabel = 'Cancelar',
  variant = 'danger',
  loading = false,
  onConfirm,
  onCancel,
}) => {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center bg-[#0F172A]/45 p-4">
      <div className="w-full max-w-md rounded-xl border border-[#E2E8F0] bg-white p-6 shadow-md">
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-base font-semibold text-[#0F172A]">{title}</h3>
          <button
            type="button"
            onClick={onCancel}
            className="text-[#64748B] hover:text-[#0F172A] cursor-pointer"
            aria-label="Fechar"
          >
            <X size={18} />
          </button>
        </div>
        <p className="mt-2 text-sm text-[#334155] leading-relaxed">
          {description}
        </p>
        <div className="mt-6 flex items-center justify-end gap-2">
          <Button variant="secondary" onClick={onCancel} disabled={loading}>
            {cancelLabel}
          </Button>
          <Button
            variant={variant === 'danger' ? 'danger' : 'primary'}
            onClick={onConfirm}
            loading={loading}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
};

export const SupportSessionBanner: React.FC = () => {
  const { isImpersonating, profile, supportSession, stopImpersonation } = useAuth();

  if (!isImpersonating || !profile?.organization) return null;

  const expiresLabel = supportSession?.expiresAt
    ? new Date(supportSession.expiresAt).toLocaleTimeString('pt-BR', {
        hour: '2-digit',
        minute: '2-digit',
      })
    : null;

  return (
    <div
      role="status"
      className="sticky top-0 z-[100] flex flex-wrap items-center justify-between gap-3 border-b border-[#FECACA] bg-[#FEF2F2] px-4 py-2.5 text-[#991B1B]"
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#B91C1C] text-white">
          <ShieldAlert size={15} />
        </span>
        <p className="text-xs sm:text-sm font-medium text-[#7F1D1D] truncate">
          <strong className="font-semibold">Modo de suporte</strong> — Você está
          acessando o ambiente de{' '}
          <strong className="font-semibold underline">
            {profile.organization.name}
          </strong>
          {expiresLabel ? ` (expira às ${expiresLabel})` : ''}. Todas as ações são
          auditadas.
        </p>
      </div>

      <button
        type="button"
        onClick={() => void stopImpersonation()}
        className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-[#FCA5A5] bg-white px-3 text-xs font-semibold text-[#B91C1C] hover:bg-[#FEE2E2] transition-colors cursor-pointer"
      >
        <LogOut size={13} />
        Encerrar acesso e voltar à administração
      </button>
    </div>
  );
};
