# Rotas e Layouts — WooMobzy

## Layouts Independentes

- **`PlatformLayout`** (`views/megaadmin/MegaAdminLayout.tsx`): Exclusivo para `MEGA_ADMIN` (`/platform/*`, `/megaadmin/*`).
- **`ResellerLayout`** (`views/superadmin/SuperAdminLayout.tsx`): Exclusivo para `RESELLER_ADMIN` (`/reseller/*`, `/superadmin/*`).
- **`TenantLayout`** (`components/UrbanLayout.tsx`, `components/RuralLayout.tsx`): Exclusivo para usuários operacionais (`TENANT`) ou Sessão de Suporte auditada (`/urban/*`, `/rural/*`, `/app/*`).
- **`PortalLayout`** (`components/PortalLayout.tsx`): Portais externos de proprietário, comprador e locatário.

## Rotas Canônicas (com Compatibilidade Legada)

| Ambiente | Rota Canônica | Alias Legado Preservado | Guard |
|---|---|---|---|
| Autenticação | `/auth/login` | `/login` | Público |
| Mega Admin | `/platform/dashboard` | `/megaadmin` | `MegaAdminGuard` |
| Revenda White Label | `/reseller/dashboard` | `/superadmin` | `ResellerGuard` |
| Imobiliária | `/app/*` → `/urban` ou `/rural` | `/admin/*` | `PanelGuard` |
