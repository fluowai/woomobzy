import React, { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useBranding } from '../context/BrandingContext';
import { getAuthenticatedPanelPath } from '../src/lib/panelNavigation';
import WooTechLogo from '../components/WooTechLogo';

const Login: React.FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  const {
    signIn,
    user,
    profile,
    accessScope,
    isImpersonating,
    loading: authLoading,
  } = useAuth();
  const { branding } = useBranding();

  const brandName = branding?.platform_name?.trim() || 'WooMobzy';

  useEffect(() => {
    const savedEmail = localStorage.getItem('woomobzy-login-email');
    if (savedEmail) {
      setEmail(savedEmail);
      setRememberMe(true);
    }
  }, []);

  useEffect(() => {
    if (
      user &&
      !authLoading &&
      accessScope?.type === 'PORTAL' &&
      !profile?.organization_id &&
      isSuccess
    ) {
      setIsSuccess(false);
      setSubmitting(false);
      setError(
        'Sua conta ainda não está vinculada a uma empresa. Fale com o administrador para liberar o acesso.'
      );
    }
  }, [authLoading, accessScope?.type, isSuccess, profile?.organization_id, user]);

  if (user && authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] px-4">
        <div className="inline-flex items-center gap-3 rounded-xl border border-[#E2E8F0] bg-white px-6 py-4 text-sm font-medium text-[#0F172A] shadow-sm">
          <Loader2 className="animate-spin text-[#FF6A00]" size={20} />
          Carregando seu ambiente...
        </div>
      </div>
    );
  }

  if (user && profile) {
    return (
      <Navigate
        to={getAuthenticatedPanelPath(profile, isImpersonating)}
        replace
      />
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      await signIn(email.trim(), password);
      if (rememberMe) {
        localStorage.setItem('woomobzy-login-email', email.trim());
      } else {
        localStorage.removeItem('woomobzy-login-email');
      }
      setIsSuccess(true);
    } catch (err: any) {
      setError(getLoginErrorMessage(err));
      setSubmitting(false);
    }
  };

  return (
    <main className="flex min-h-screen w-full flex-col items-center justify-center bg-[#F8FAFC] px-4 py-10 text-[#0F172A]">
      <div className="w-full max-w-[420px]">
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-7 sm:p-8 shadow-[0_4px_12px_rgba(15,23,42,0.06)]">
          {/* Brand Header */}
          <div className="flex flex-col items-center text-center">
            <Link to="/" className="inline-flex">
              <WooTechLogo
                variant="light"
                subtitle="crm"
                size="md"
                customName={brandName}
                customLogoUrl={branding?.logo_url}
              />
            </Link>

            <h1 className="mt-6 text-[22px] font-bold tracking-tight text-[#0F172A]">
              Acessar {brandName}
            </h1>
            <p className="mt-1.5 text-sm text-[#64748B]">
              Informe seu e-mail e senha para entrar no painel.
            </p>
          </div>

          {/* Success Alert */}
          {isSuccess && (
            <div className="mt-5 flex items-start gap-2.5 rounded-lg border border-[#BBF7D0] bg-[#F0FDF4] p-3 text-[#15803D]">
              <CheckCircle2 className="mt-0.5 shrink-0" size={16} />
              <p className="text-xs font-medium">
                Autenticação confirmada. Redirecionando para o seu ambiente...
              </p>
            </div>
          )}

          {/* Error Alert */}
          {error && (
            <div className="mt-5 flex items-start gap-2.5 rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-3 text-[#B91C1C]">
              <AlertCircle className="mt-0.5 shrink-0" size={16} />
              <p className="text-xs font-medium leading-relaxed">{error}</p>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="email"
                className="block text-[13px] font-medium text-[#334155] mb-1.5"
              >
                E-mail *
              </label>
              <div className="relative">
                <Mail
                  size={16}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#64748B]"
                />
                <input
                  id="email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="voce@empresa.com.br"
                  className="h-10 w-full rounded-lg border border-[#E2E8F0] bg-white pl-9 pr-3 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#FF6A00] focus:outline-none focus:ring-2 focus:ring-[#FF6A00]/15 transition-colors"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="password"
                  className="block text-[13px] font-medium text-[#334155]"
                >
                  Senha *
                </label>
                <Link
                  to="/auth/forgot-password"
                  className="text-xs font-medium text-[#C2410C] hover:underline"
                >
                  Esqueci minha senha
                </Link>
              </div>
              <div className="relative">
                <Lock
                  size={16}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#64748B]"
                />
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Digite sua senha"
                  className="h-10 w-full rounded-lg border border-[#E2E8F0] bg-white pl-9 pr-10 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#FF6A00] focus:outline-none focus:ring-2 focus:ring-[#FF6A00]/15 transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#64748B] hover:text-[#0F172A] cursor-pointer"
                  aria-label={showPassword ? 'Ocultar senha' : 'Exibir senha'}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <input
                id="rememberMe"
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="h-4 w-4 rounded border-[#CBD5E1] accent-[#FF6A00] cursor-pointer"
              />
              <label
                htmlFor="rememberMe"
                className="text-xs text-[#64748B] cursor-pointer select-none"
              >
                Lembrar meu e-mail neste dispositivo
              </label>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#FF6A00] px-4 text-sm font-semibold text-white hover:bg-[#C2410C] transition-colors disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 className="animate-spin" size={16} />
                  Entrando...
                </>
              ) : (
                'Entrar'
              )}
            </button>
          </form>

          <p className="mt-6 text-center text-xs text-[#64748B]">
            Não possui conta?{' '}
            <Link
              to="/register"
              className="font-semibold text-[#C2410C] hover:underline"
            >
              Solicitar acesso
            </Link>
          </p>
        </div>

        <p className="mt-5 text-center text-xs text-[#64748B]">
          Precisa de ajuda? Entre em contato com o suporte {brandName}.
        </p>
      </div>
    </main>
  );
};

function getLoginErrorMessage(err: any) {
  const message = String(err?.message || '').toLowerCase();
  const status = err?.status;

  if (status === 400 || message.includes('invalid login credentials')) {
    return 'E-mail ou senha inválidos. Verifique suas credenciais e tente novamente.';
  }

  if (message.includes('email not confirmed')) {
    return 'E-mail ainda não confirmado. Verifique sua caixa de entrada ou contate o suporte.';
  }

  return (
    err?.message ||
    'Não foi possível autenticar agora. Tente novamente em instantes.'
  );
}

export default Login;
