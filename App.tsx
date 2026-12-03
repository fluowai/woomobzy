import React, { Suspense, lazy } from 'react';
import {
  BrowserRouter as Router,
  Routes,
  Route,
  Navigate,
} from 'react-router-dom';

// Layouts & Guards (Keep static for faster initial shell)
import RuralLayout from './components/RuralLayout';
import UrbanLayout from './components/UrbanLayout';
import ProtectedRoute from './components/ProtectedRoute';
import TrackingPixels from './components/TrackingPixels';
import DomainRouter from './components/DomainRouter';
import ImpersonationBanner from './components/ImpersonationBanner';
import ErrorBoundary from './components/ErrorBoundary';
import FullScreenSpinner from './components/FullScreenSpinner';
import NicheRedirect from './components/NicheRedirect';
import SuperAdminGuard from './components/SuperAdminGuard';
import MegaAdminGuard from './components/MegaAdminGuard';
import ResellerGuard from './components/ResellerGuard';
import WooControlGuard from './components/WooControlGuard';
import SubscriptionGuard from './components/SubscriptionGuard';
import SuspendedGuard from './components/SuspendedGuard';
import PanelGuard from './components/PanelGuard';
import { Toaster } from 'sonner';
import { getAuthenticatedPanelPath } from './src/lib/panelNavigation';

// Context
import { SettingsProvider, useSettings } from './context/SettingsContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { TextsProvider } from './context/TextsContext';
import { PlansProvider } from './context/PlansContext';
import { DialogProvider } from './context/DialogContext';
import { GlobalDialogs } from './components/GlobalDialogs';
import { BrandingProvider } from './context/BrandingContext';

const LandingPageManager = lazy(() => import('./views/LandingPageManager'));

// Public Views (Static for SEO/Initial Load)
import SystemSalesPage from './views/SystemSalesPage';
import Login from './views/Login';
import Onboarding from './views/Onboarding';
import SetupWhitelabel from './views/SetupWhitelabel';

const HomeRoute: React.FC = () => {
  const { user, profile, isImpersonating, loading } = useAuth();

  if (loading) return <FullScreenSpinner />;

  if (user && profile) {
    return (
      <Navigate
        to={getAuthenticatedPanelPath(profile, isImpersonating)}
        replace
      />
    );
  }

  return <SystemSalesPage />;
};

// Lazy Loaded Views
const Register = lazy(() => import('./views/Register'));
const DnsHelp = lazy(() => import('./views/DnsHelp'));
const ImpersonateCallback = lazy(() => import('./views/ImpersonateCallback'));
const PrivacyPolicy = lazy(() => import('./views/PrivacyPolicy'));
const TermsOfService = lazy(() => import('./views/TermsOfService'));
const PublicLandingPage = lazy(() => import('./views/PublicLandingPage'));
const SignaturePortal = lazy(() =>
  import('./views/public/SignaturePortal').then((m) => ({
    default: m.SignaturePortal,
  }))
);
const RuralDashboard = lazy(() => import('./views/RuralDashboard'));
const UrbanDashboard = lazy(() => import('./views/UrbanDashboard'));
const PropertyManagement = lazy(() => import('./views/PropertyManagement'));
const PropertyEditor = lazy(() => import('./views/PropertyEditor'));
const LandingPageEditor = lazy(() => import('./views/LandingPageEditor'));
const AIAssistant = lazy(() => import('./views/AIAssistant'));
const AICentral = lazy(() => import('./views/AICentral'));
const CreateOperationWizard = lazy(
  () => import('./views/CreateOperationWizard')
);
const AIOperationDashboard = lazy(() => import('./views/AIOperationDashboard'));
const SandboxChat = lazy(() => import('./views/SandboxChat'));
const ArchitectureCanvas = lazy(() => import('./views/ArchitectureCanvas'));
const AIKnowledge = lazy(() => import('./views/AIKnowledge'));
const AIHistory = lazy(() => import('./views/AIHistory'));
const AILogs = lazy(() => import('./views/AILogs'));
const AIAgentDetail = lazy(() => import('./views/AIAgentDetail'));
const ConsultingQualificacao = lazy(
  () => import('./views/ConsultingQualificacao')
);
const SystemSettings = lazy(() => import('./views/SystemSettings'));
const DataRoom = lazy(() => import('./views/DataRoom'));
const LegalContracts = lazy(() => import('./views/LegalContracts'));
const BIRural = lazy(() => import('./views/BIRural'));
const BIUrbano = lazy(() => import('./views/BIUrbano'));
const CRMLeads = lazy(() => import('./views/CRM/CRMLeads'));
const ClientsManager = lazy(() => import('./views/CRM/ClientsManager'));
const KanbanBoard = lazy(() => import('./views/CRM/KanbanBoard'));
const Agenda = lazy(() => import('./views/CRM/Agenda'));
const WaitlistLeads = lazy(() => import('./views/admin/WaitlistLeads'));
const Dashboard360 = lazy(() => import('./views/admin/Dashboard360'));
const QuizCampaigns = lazy(() => import('./views/QuizCampaigns'));
const Funnels = lazy(() => import('./views/Funnels'));
const PublicQuiz = lazy(() => import('./views/PublicQuiz'));

// Rural-Specific
const CadastroTecnico = lazy(() => import('./views/rural/CadastroTecnico'));
const RuralTerritoryHub = lazy(() => import('./views/rural/RuralTerritoryHub'));
const Geointeligencia = lazy(() => import('./views/rural/Geointeligencia'));
const DossieInteligente = lazy(() => import('./views/rural/DossieInteligente'));
const DueDiligence = lazy(() => import('./views/rural/DueDiligence'));
const ValuationRural = lazy(() => import('./views/rural/ValuationRural'));
const PortalProprietarioRural = lazy(
  () => import('./views/rural/PortalProprietarioRural')
);
const PortalCompradorRural = lazy(
  () => import('./views/rural/PortalCompradorRural')
);
const FinanceiroRural = lazy(() => import('./views/rural/FinanceiroRural'));
const ConexoesRural = lazy(() => import('./views/rural/ConexoesRural'));
const CARLocationSearch = lazy(() => import('./views/rural/CARLocationSearch'));
const Matchmaking360 = lazy(() => import('./views/admin/Matchmaking360'));

// Urban-Specific
const Empreendimentos = lazy(() => import('./views/urban/Empreendimentos'));
const LoteamentoDetails = lazy(() => import('./views/urban/LoteamentoDetails'));
const Locacao = lazy(() => import('./views/urban/Locacao')); // legacy
const RentalsManagement = lazy(() =>
  import('./views/RentalsManagement').then((m) => ({
    default: m.RentalsManagement,
  }))
);
const RentalsContractEditor = lazy(() =>
  import('./views/RentalsContractEditor').then((m) => ({
    default: m.RentalsContractEditor,
  }))
);
const RentalsBordero = lazy(() =>
  import('./views/RentalsBordero').then((m) => ({ default: m.RentalsBordero }))
);
const ComplianceUrbano = lazy(() => import('./views/urban/ComplianceUrbano'));
const Cobranca = lazy(() => import('./views/urban/Cobranca'));
const UserManagement = lazy(() => import('./views/admin/UserManagement'));

const PortalLocatario = lazy(() => import('./views/urban/PortalLocatario'));
const ExportadorPortais = lazy(() => import('./views/urban/ExportadorPortais'));
const PortalProprietarioUrbano = lazy(
  () => import('./views/urban/PortalProprietarioUrbano')
);
const PortalCompradorUrbano = lazy(
  () => import('./views/urban/PortalCompradorUrbano')
);
const PortalLayout = lazy(() => import('./components/PortalLayout'));
const PendingAccess = lazy(() => import('./views/portal/PendingAccess'));
const AdmCondominios = lazy(() => import('./views/urban/AdmCondominios'));
const ControleChaves = lazy(() => import('./views/urban/ControleChaves'));
const FinanceiroUrbano = lazy(() => import('./views/urban/FinanceiroUrbano'));
const FinancialHub = lazy(() => import('./views/urban/FinancialHub'));
const ClubeImobzy = lazy(() => import('./views/urban/ClubeImobzy'));
const GestaoDocumentos = lazy(() => import('./views/urban/GestaoDocumentos'));
const ConexoesUrbano = lazy(() => import('./views/urban/ConexoesUrbano'));
const CaptacaoFunil = lazy(() => import('./views/urban/CaptacaoFunil'));

// Super Admin
const SuperAdminLayout = lazy(
  () => import('./views/superadmin/SuperAdminLayout')
);
const SuperAdminDashboard = lazy(() => import('./views/superadmin/Dashboard'));
const ConsultingLeads = lazy(
  () => import('./views/superadmin/ConsultingLeads')
);
const TenantManager = lazy(() => import('./views/superadmin/TenantManager'));
const GlobalSettings = lazy(() => import('./views/superadmin/GlobalSettings'));
const DomainManager = lazy(() => import('./views/superadmin/DomainManager'));
const PlanManager = lazy(() => import('./views/superadmin/PlanManager'));
const BillingManager = lazy(() => import('./views/superadmin/BillingManager'));
const FeatureFlags = lazy(() => import('./views/megaadmin/FeatureFlags'));
const AuditLog = lazy(() => import('./views/superadmin/AuditLog'));
const TemplateManager = lazy(
  () => import('./views/superadmin/TemplateManager')
);
const PlatformMonitoring = lazy(
  () => import('./views/megaadmin/PlatformMonitoring')
);
const AnalyticsDashboard = lazy(
  () => import('./views/megaadmin/AnalyticsDashboard')
);
const SupportManager = lazy(() => import('./views/superadmin/SupportManager'));
const TeamManager = lazy(() => import('./views/superadmin/TeamManager'));
const SmartImporter = lazy(() => import('./views/megaadmin/SmartImporter'));
const FluowaiMigration = lazy(
  () => import('./views/megaadmin/FluowaiMigration')
);
const StorageIntelligence = lazy(
  () => import('./views/megaadmin/StorageIntelligence')
);
const MarketingManager = lazy(
  () => import('./views/superadmin/MarketingManager')
);
const ConnectionCredits = lazy(
  () => import('./views/superadmin/ConnectionCredits')
);
const MegaGlobalSettings = lazy(
  () => import('./views/megaadmin/GlobalSettings')
);

// Woo Control Imports
const WooControlLayout = lazy(() => import('./views/woocontrol/WooControlLayout').then(module => ({ default: module.WooControlLayout })));
const WooOverview = lazy(() => import('./views/woocontrol/pages/Overview').then(module => ({ default: module.Overview })));
const WooNetwork = lazy(() => import('./views/woocontrol/pages/Network').then(m => ({ default: m.Network })));
const WooProducts = lazy(() => import('./views/woocontrol/pages/Products').then(m => ({ default: m.Products })));
const WooLicensing = lazy(() => import('./views/woocontrol/pages/Licensing').then(m => ({ default: m.Licensing })));
const WooDeployments = lazy(() => import('./views/woocontrol/pages/Deployments').then(m => ({ default: m.Deployments })));
const WooSnapshots = lazy(() => import('./views/woocontrol/pages/Snapshots').then(m => ({ default: m.Snapshots })));
const WooReleases = lazy(() => import('./views/woocontrol/pages/Releases').then(m => ({ default: m.Releases })));
const WooStackGenerator = lazy(() => import('./views/woocontrol/pages/StackGenerator').then(m => ({ default: m.StackGenerator })));
const WooSupport = lazy(() => import('./views/woocontrol/pages/Support').then(m => ({ default: m.Support })));
const WooAcademy = lazy(() => import('./views/woocontrol/pages/Academy').then(m => ({ default: m.Academy })));
const WooRevenue = lazy(() => import('./views/woocontrol/pages/Revenue').then(m => ({ default: m.Revenue })));
const WooSecurity = lazy(() => import('./views/woocontrol/pages/Security').then(m => ({ default: m.Security })));
const WooAudit = lazy(() => import('./views/woocontrol/pages/Audit').then(m => ({ default: m.Audit })));
const WooSettings = lazy(() => import('./views/woocontrol/pages/Settings').then(m => ({ default: m.Settings })));
const BillingOverview = lazy(() => import('./views/megaadmin/BillingOverview'));
const MegaAuditLog = lazy(() => import('./views/megaadmin/AuditLog'));

// Mega Admin
const MegaAdminLayout = lazy(() => import('./views/megaadmin/MegaAdminLayout'));
const MegaAdminDashboard = lazy(() => import('./views/megaadmin/Dashboard'));
const ResellerManager = lazy(() => import('./views/megaadmin/ResellerManager'));
const DirectClientsManager = lazy(
  () => import('./views/megaadmin/DirectClientsManager')
);
const ConnectionManager = lazy(
  () => import('./views/megaadmin/ConnectionManager')
);
const AiCreditsHub = lazy(() => import('./views/megaadmin/AiCreditsHub'));

// Site Builder
const SiteManager = lazy(() => import('./views/SiteManager'));
const SitePageEditor = lazy(() => import('./views/SitePageEditor'));
const PublicSite = lazy(() => import('./views/PublicSite'));

// WhatsApp
const WhatsAppDashboard = lazy(
  () => import('./views/WhatsApp/WhatsAppDashboard')
);
const CampaignManager = lazy(() => import('./views/WhatsApp/CampaignManager'));
const CampaignEditor = lazy(() => import('./views/WhatsApp/CampaignEditor'));
const EmailCenter = lazy(() => import('./views/EmailCenter'));

// Instagram
const InstagramDashboard = lazy(
  () => import('./views/Instagram/InstagramDashboard')
);

// ==========================================
// MAIN APP CONTENT
// ==========================================
const AppContent: React.FC = () => {
  const { loading } = useSettings();

  if (loading) return <FullScreenSpinner />;

  return (
    <Suspense fallback={<FullScreenSpinner />}>
      <Toaster richColors closeButton position="top-right" />

      <SuperAdminGuard>
        <Routes>
          {/* ====== PUBLIC ROUTES ====== */}
          <Route path="/" element={<HomeRoute />} />
          <Route path="/vendas" element={<SystemSalesPage />} />
          <Route path="/consultoria" element={<SystemSalesPage />} />
          <Route
            path="/consultoria/qualificacao"
            element={<ConsultingQualificacao />}
          />
          <Route path="/ajuda/dns" element={<DnsHelp />} />
          <Route path="/impersonate" element={<ImpersonateCallback />} />
          <Route path="/lp/:slug" element={<PublicLandingPage />} />
          <Route path="/quiz/:slug" element={<PublicQuiz />} />
          <Route path="/login" element={<Login />} />
          <Route path="/auth/login" element={<Login />} />
          <Route path="/auth/forgot-password" element={<Navigate to="/login" replace />} />
          <Route path="/auth/reset-password" element={<Navigate to="/login" replace />} />
          <Route
            path="/embreve"
            element={<PublicLandingPage forceComingSoon={true} />}
          />
          <Route path="/register" element={<Register />} />
          <Route
            path="/app"
            element={
              <ProtectedRoute>
                <NicheRedirect />
              </ProtectedRoute>
            }
          />
          <Route
            path="/app/*"
            element={
              <ProtectedRoute>
                <NicheRedirect />
              </ProtectedRoute>
            }
          />

          {/* ====== PORTAIS EXTERNOS & ACESSO PENDENTE (PORTAL LAYOUT) ====== */}
          <Route element={<PortalLayout />}>
            <Route
              path="/portal-proprietario"
              element={
                <ProtectedRoute>
                  <PortalProprietarioUrbano />
                </ProtectedRoute>
              }
            />
            <Route
              path="/portal-comprador"
              element={
                <ProtectedRoute>
                  <PortalCompradorUrbano />
                </ProtectedRoute>
              }
            />
            <Route
              path="/portal-locatario"
              element={
                <ProtectedRoute>
                  <PortalLocatario />
                </ProtectedRoute>
              }
            />
            <Route
              path="/acesso-pendente"
              element={
                <ProtectedRoute>
                  <PendingAccess />
                </ProtectedRoute>
              }
            />
          </Route>
          <Route path="/onboarding" element={<Onboarding />} />
          <Route path="/setup-whitelabel" element={<SetupWhitelabel />} />
          <Route path="/privacy" element={<PrivacyPolicy />} />
          <Route path="/terms" element={<TermsOfService />} />
          <Route path="/assinatura/:token" element={<SignaturePortal />} />
          <Route path="/:slug/site/*" element={<PublicSite />} />
          <Route path="/site/:slug/*" element={<PublicSite />} />
          <Route path="/sites/:slug/*" element={<PublicSite />} />

          {/* ====== LEGACY /admin → NICHE REDIRECT ====== */}
          <Route
            path="/admin"
            element={
              <ProtectedRoute>
                <NicheRedirect />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/*"
            element={
              <ProtectedRoute>
                <NicheRedirect />
              </ProtectedRoute>
            }
          />

          {/* ====== RURAL PANEL ====== */}
          <Route
            path="/rural"
            element={
              <ProtectedRoute>
                <PanelGuard panel="rural">
                  <SuspendedGuard>
                    <SubscriptionGuard>
                      <RuralLayout />
                    </SubscriptionGuard>
                  </SuspendedGuard>
                </PanelGuard>
              </ProtectedRoute>
            }
          >
            <Route index element={<RuralDashboard />} />
            <Route path="360" element={<Dashboard360 />} />
            <Route path="cadastro-tecnico" element={<CadastroTecnico />} />
            <Route path="properties" element={<PropertyManagement />} />
            <Route path="properties/new" element={<PropertyEditor />} />
            <Route path="properties/:id" element={<PropertyEditor />} />
            <Route path="territorio" element={<RuralTerritoryHub />}>
              <Route index element={<Navigate to="maps" replace />} />
              <Route path="maps" element={<Geointeligencia />} />
              <Route path="localizar-car" element={<CARLocationSearch />} />
              <Route path="valuation" element={<ValuationRural />} />
              <Route path="due-diligence" element={<DueDiligence />} />
              <Route path="dossie" element={<DossieInteligente />} />
            </Route>
            <Route
              path="maps"
              element={<Navigate to="/rural/territorio/maps" replace />}
            />
            <Route
              path="localizar-car"
              element={
                <Navigate to="/rural/territorio/localizar-car" replace />
              }
            />
            <Route
              path="valuation"
              element={<Navigate to="/rural/territorio/valuation" replace />}
            />
            <Route
              path="due-diligence"
              element={
                <Navigate to="/rural/territorio/due-diligence" replace />
              }
            />
            <Route
              path="dossie"
              element={<Navigate to="/rural/territorio/dossie" replace />}
            />
            <Route path="dataroom" element={<DataRoom />} />
            <Route path="dataroom/:id" element={<DataRoom />} />
            <Route path="documentos" element={<GestaoDocumentos />} />
            <Route path="exportador" element={<ExportadorPortais />} />
            <Route path="crm" element={<CRMLeads />} />
            <Route path="clients" element={<ClientsManager />} />
            <Route path="kanban" element={<KanbanBoard />} />
            <Route path="agenda" element={<Agenda />} />
            <Route path="matchmaking" element={<Matchmaking360 />} />
            <Route path="users" element={<UserManagement />} />
            <Route path="reports" element={<BIRural />} />
            <Route
              path="portal-proprietario"
              element={<Navigate to="/portal-proprietario" replace />}
            />
            <Route
              path="portal-comprador"
              element={<Navigate to="/portal-comprador" replace />}
            />
            <Route path="landing-pages" element={<LandingPageManager />} />
            <Route path="quiz" element={<QuizCampaigns />} />
            <Route path="funis" element={<Funnels />} />
            <Route path="landing-pages/:id" element={<LandingPageEditor />} />
            <Route path="site" element={<SiteManager />} />
            <Route path="site/pages/:id" element={<SitePageEditor />} />
            <Route path="waitlist" element={<WaitlistLeads />} />
            <Route
              path="site-setup"
              element={<Navigate to="/rural/site" replace />}
            />
            <Route
              path="visual-editor"
              element={<Navigate to="/rural/site" replace />}
            />
            <Route path="ai-assistant" element={<AIAssistant />} />
            <Route path="ai" element={<AICentral />} />
            <Route
              path="ai/operations/new"
              element={<CreateOperationWizard />}
            />
            <Route
              path="ai/operations/:id"
              element={<AIOperationDashboard />}
            />
            <Route
              path="ai/operations/:id/architecture"
              element={<ArchitectureCanvas />}
            />
            <Route
              path="ai/operations/:id/agents/test"
              element={<SandboxChat />}
            />
            <Route
              path="ai/operations/:id/agents/:agentId"
              element={<AIAgentDetail />}
            />
            <Route
              path="ai/operations/:id/agents/:agentId/test"
              element={<SandboxChat />}
            />
            <Route path="ai/knowledge" element={<AIKnowledge />} />
            <Route path="ai/history" element={<AIHistory />} />
            <Route path="ai/logs" element={<AILogs />} />
            <Route path="contracts" element={<LegalContracts />} />
            <Route path="financial" element={<FinanceiroRural />} />
            <Route path="financeiro-advanced" element={<Locacao />} />
            <Route path="whatsapp" element={<WhatsAppDashboard />} />
            <Route path="whatsapp/campaigns" element={<CampaignManager />} />
            <Route path="whatsapp/campaigns/:id" element={<CampaignEditor />} />
            <Route path="instagram" element={<InstagramDashboard />} />
            <Route path="email" element={<EmailCenter />} />
            <Route path="connections" element={<ConexoesRural />} />
            <Route path="integrations" element={<SystemSettings />} />
            <Route path="settings" element={<SystemSettings />} />
          </Route>

          {/* ====== URBAN PANEL ====== */}
          <Route
            path="/urban"
            element={
              <ProtectedRoute>
                <PanelGuard panel="urban">
                  <SuspendedGuard>
                    <SubscriptionGuard>
                      <UrbanLayout />
                    </SubscriptionGuard>
                  </SuspendedGuard>
                </PanelGuard>
              </ProtectedRoute>
            }
          >
            <Route index element={<UrbanDashboard />} />
            <Route path="360" element={<Dashboard360 />} />
            <Route path="properties" element={<PropertyManagement />} />
            <Route path="properties/new" element={<PropertyEditor />} />
            <Route path="properties/:id" element={<PropertyEditor />} />
            <Route path="empreendimentos" element={<Empreendimentos />} />
            <Route path="loteamentos" element={<Empreendimentos />} />
            <Route path="loteamentos/:id" element={<LoteamentoDetails />} />

            {/* Novo módulo de Aluguéis (Rentals) */}
            <Route path="locacao" element={<RentalsManagement />} />
            <Route
              path="locacao/contrato"
              element={<RentalsContractEditor />}
            />
            <Route path="locacao/bordero" element={<RentalsBordero />} />

            <Route path="compliance" element={<ComplianceUrbano />} />
            <Route path="cobranca" element={<Cobranca />} />
            <Route path="exportador" element={<ExportadorPortais />} />
            <Route path="captacao" element={<CaptacaoFunil />} />
            <Route path="crm" element={<CRMLeads />} />
            <Route path="clients" element={<ClientsManager />} />
            <Route path="kanban" element={<KanbanBoard />} />
            <Route path="agenda" element={<Agenda />} />
            <Route path="matchmaking" element={<Matchmaking360 />} />
            <Route path="dataroom" element={<DataRoom />} />
            <Route path="dataroom/:id" element={<DataRoom />} />
            <Route path="reports" element={<BIUrbano />} />
            <Route path="condominios" element={<AdmCondominios />} />
            <Route path="chaves" element={<ControleChaves />} />
            <Route path="financeiro" element={<FinanceiroUrbano />} />
            <Route path="fintech" element={<FinancialHub />} />
            <Route path="clube" element={<ClubeImobzy />} />
            <Route path="documentos" element={<GestaoDocumentos />} />
            <Route
              path="portal-proprietario"
              element={<Navigate to="/portal-proprietario" replace />}
            />
            <Route
              path="portal-comprador"
              element={<Navigate to="/portal-comprador" replace />}
            />
            <Route
              path="portal-locatario"
              element={<Navigate to="/portal-locatario" replace />}
            />
            <Route path="landing-pages" element={<LandingPageManager />} />
            <Route path="quiz" element={<QuizCampaigns />} />
            <Route path="funis" element={<Funnels />} />
            <Route path="landing-pages/:id" element={<LandingPageEditor />} />
            <Route path="site" element={<SiteManager />} />
            <Route path="site/pages/:id" element={<SitePageEditor />} />
            <Route path="waitlist" element={<WaitlistLeads />} />
            <Route
              path="site-setup"
              element={<Navigate to="/urban/site" replace />}
            />
            <Route
              path="visual-editor"
              element={<Navigate to="/urban/site" replace />}
            />
            <Route path="ai-assistant" element={<AIAssistant />} />
            <Route path="ai" element={<AICentral />} />
            <Route
              path="ai/operations/new"
              element={<CreateOperationWizard />}
            />
            <Route
              path="ai/operations/:id"
              element={<AIOperationDashboard />}
            />
            <Route
              path="ai/operations/:id/architecture"
              element={<ArchitectureCanvas />}
            />
            <Route
              path="ai/operations/:id/agents/test"
              element={<SandboxChat />}
            />
            <Route
              path="ai/operations/:id/agents/:agentId"
              element={<AIAgentDetail />}
            />
            <Route
              path="ai/operations/:id/agents/:agentId/test"
              element={<SandboxChat />}
            />
            <Route path="ai/knowledge" element={<AIKnowledge />} />
            <Route path="ai/history" element={<AIHistory />} />
            <Route path="ai/logs" element={<AILogs />} />
            <Route path="contracts" element={<LegalContracts />} />
            <Route path="whatsapp" element={<WhatsAppDashboard />} />
            <Route path="whatsapp/campaigns" element={<CampaignManager />} />
            <Route path="whatsapp/campaigns/:id" element={<CampaignEditor />} />
            <Route path="instagram" element={<InstagramDashboard />} />
            <Route path="email" element={<EmailCenter />} />
            <Route path="connections" element={<ConexoesUrbano />} />
            <Route path="integrations" element={<SystemSettings />} />
            <Route path="users" element={<UserManagement />} />
            <Route path="settings" element={<SystemSettings />} />
          </Route>

          {/* ====== WOO CONTROL ====== */}
          <Route 
            path="/woo-control" 
            element={
              <ProtectedRoute>
                <WooControlGuard>
                  <WooControlLayout />
                </WooControlGuard>
              </ProtectedRoute>
            }
          >
            <Route index element={<WooOverview />} />
            <Route path="resellers" element={<WooNetwork type="resellers" />} />
            <Route path="customers" element={<WooNetwork type="customers" />} />
            <Route path="products" element={<WooProducts />} />
            <Route path="licensing" element={<WooLicensing />} />
            <Route path="deployments" element={<WooDeployments />} />
            <Route path="snapshots" element={<WooSnapshots />} />
            <Route path="releases" element={<WooReleases />} />
            <Route path="stack-generator" element={<WooStackGenerator />} />
            <Route path="support" element={<WooSupport />} />
            <Route path="academy" element={<WooAcademy />} />
            <Route path="revenue" element={<WooRevenue />} />
            <Route path="security" element={<WooSecurity />} />
            <Route path="audit" element={<WooAudit />} />
            <Route path="settings" element={<WooSettings />} />
          </Route>

          {/* ====== PLATFORM (CANONICAL MEGA ADMIN) ====== */}
          <Route
            path="/platform"
            element={
              <ProtectedRoute>
                <MegaAdminGuard>
                  <MegaAdminLayout />
                </MegaAdminGuard>
              </ProtectedRoute>
            }
          >
            <Route index element={<Navigate to="/platform/dashboard" replace />} />
            <Route path="dashboard" element={<MegaAdminDashboard />} />
            <Route path="resellers" element={<ResellerManager />} />
            <Route path="direct-clients" element={<DirectClientsManager />} />
            <Route path="tenants" element={<TenantManager />} />
            <Route path="plans" element={<PlanManager />} />
            <Route path="subscriptions" element={<PlanManager />} />
            <Route path="modules" element={<FeatureFlags />} />
            <Route path="billing" element={<BillingOverview />} />
            <Route path="users" element={<TeamManager />} />
            <Route path="domains" element={<DomainManager />} />
            <Route path="templates" element={<TemplateManager />} />
            <Route path="integrations" element={<ConnectionManager />} />
            <Route path="ai-credits" element={<AiCreditsHub />} />
            <Route path="infrastructure" element={<PlatformMonitoring />} />
            <Route path="analytics" element={<AnalyticsDashboard />} />
            <Route path="storage" element={<StorageIntelligence />} />
            <Route path="importer" element={<SmartImporter />} />
            <Route path="fluowai-migration" element={<FluowaiMigration />} />
            <Route path="support" element={<SupportManager />} />
            <Route path="audit" element={<MegaAuditLog />} />
            <Route path="settings" element={<MegaGlobalSettings />} />
          </Route>

          {/* ====== MEGA ADMIN (LEGACY ALIAS PRESERVED) ====== */}
          <Route
            path="/megaadmin"
            element={
              <ProtectedRoute>
                <MegaAdminGuard>
                  <MegaAdminLayout />
                </MegaAdminGuard>
              </ProtectedRoute>
            }
          >
            <Route index element={<MegaAdminDashboard />} />
            <Route path="resellers" element={<ResellerManager />} />
            <Route path="direct-clients" element={<DirectClientsManager />} />
            <Route path="tenants" element={<TenantManager />} />
            <Route path="plans" element={<PlanManager />} />
            <Route path="domains" element={<DomainManager />} />
            <Route path="templates" element={<TemplateManager />} />
            <Route path="support" element={<SupportManager />} />
            <Route path="team" element={<TeamManager />} />
            <Route path="marketing" element={<MarketingManager />} />
            <Route path="landing-pages" element={<LandingPageManager />} />
            <Route path="landing-pages/:id" element={<LandingPageEditor />} />
            <Route path="site" element={<SiteManager />} />
            <Route path="site/pages/:id" element={<SitePageEditor />} />
            <Route path="quiz" element={<QuizCampaigns />} />
            <Route path="ai" element={<AICentral />} />
            <Route path="analytics" element={<AnalyticsDashboard />} />
            <Route path="monitoring" element={<PlatformMonitoring />} />
            <Route path="ai-credits" element={<AiCreditsHub />} />
            <Route path="billing" element={<BillingOverview />} />
            <Route path="connections" element={<ConnectionManager />} />
            <Route path="feature-flags" element={<FeatureFlags />} />
            <Route path="audit-log" element={<MegaAuditLog />} />
            <Route path="importer" element={<SmartImporter />} />
            <Route path="fluowai-migration" element={<FluowaiMigration />} />
            <Route
              path="storage-intelligence"
              element={<StorageIntelligence />}
            />
            <Route path="settings" element={<MegaGlobalSettings />} />
          </Route>

          {/* ====== RESELLER (CANONICAL WHITE LABEL) ====== */}
          <Route
            path="/reseller"
            element={
              <ProtectedRoute>
                <ResellerGuard>
                  <SuperAdminLayout />
                </ResellerGuard>
              </ProtectedRoute>
            }
          >
            <Route index element={<Navigate to="/reseller/dashboard" replace />} />
            <Route path="dashboard" element={<SuperAdminDashboard />} />
            <Route path="customers" element={<TenantManager />} />
            <Route path="subscriptions" element={<PlanManager />} />
            <Route path="plans" element={<PlanManager />} />
            <Route path="billing" element={<BillingManager />} />
            <Route path="users" element={<TeamManager />} />
            <Route path="branding" element={<GlobalSettings />} />
            <Route path="settings" element={<GlobalSettings />} />
            <Route path="domains" element={<DomainManager />} />
            <Route path="connections" element={<ConnectionCredits />} />
            <Route path="support" element={<SupportManager />} />
            <Route path="audit" element={<AuditLog />} />
          </Route>

          {/* ====== SUPER ADMIN (LEGACY RESELLER ALIAS PRESERVED) ====== */}
          <Route
            path="/superadmin"
            element={
              <ProtectedRoute>
                <ResellerGuard>
                  <SuperAdminLayout />
                </ResellerGuard>
              </ProtectedRoute>
            }
          >
            <Route index element={<SuperAdminDashboard />} />
            <Route path="tenants" element={<TenantManager />} />
            <Route path="support" element={<SupportManager />} />
            <Route path="team" element={<TeamManager />} />
            <Route path="domains" element={<DomainManager />} />
            <Route path="consulting" element={<ConsultingLeads />} />
            <Route path="plans" element={<PlanManager />} />
            <Route path="billing" element={<BillingManager />} />
            <Route path="audit-log" element={<AuditLog />} />
            <Route path="templates" element={<TemplateManager />} />
            <Route path="marketing" element={<MarketingManager />} />
            <Route path="connection-credits" element={<ConnectionCredits />} />
            <Route path="landing-pages" element={<LandingPageManager />} />
            <Route path="landing-pages/:id" element={<LandingPageEditor />} />
            <Route path="site" element={<SiteManager />} />
            <Route path="site/pages/:id" element={<SitePageEditor />} />
            <Route path="quiz" element={<QuizCampaigns />} />
            <Route path="ai" element={<AICentral />} />
            <Route path="feature-flags" element={<FeatureFlags />} />
            {/* O reseller também tem settings, vamos manter a rota por enquanto até adaptarmos */}
            <Route path="settings" element={<GlobalSettings />} />
          </Route>

          {/* FALLBACK */}
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </SuperAdminGuard>
    </Suspense>
  );
};

// ==========================================
// ROOT APP
// ==========================================
const App: React.FC = () => {
  return (
    <ErrorBoundary>
      <Router>
        <BrandingProvider>
          <AuthProvider>
            <DomainRouter>
              <SettingsProvider>
                <TextsProvider>
                  <PlansProvider>
                    <DialogProvider>
                      <GlobalDialogs />
                      <TrackingPixels />
                      <AppContent />
                    </DialogProvider>
                  </PlansProvider>
                </TextsProvider>
              </SettingsProvider>
            </DomainRouter>
          </AuthProvider>
        </BrandingProvider>
      </Router>
    </ErrorBoundary>
  );
};

export default App;
