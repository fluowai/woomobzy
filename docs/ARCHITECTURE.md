# Arquitetura SaaS Multi-Tenant — WooMobzy

## Hierarquia de Ambientes

```text
Platform (MEGA_ADMIN • /platform/*)
 ├── Resellers White Label (RESELLER_ADMIN • /reseller/*)
 │    └── Reseller Tenants (TENANT_ADMIN / MANAGER / BROKER / AGENT • /urban, /rural)
 └── Direct Tenants (TENANT_ADMIN / MANAGER / BROKER / AGENT • /urban, /rural)
```

## Camadas Principais

1. **Identidade e Escopo (`src/lib/rbac.ts`, `server/lib/rbac.js`)**:
   - Fonte única de verdade para `CanonicalRole`, `TenantModality` (`URBAN`, `RURAL`, `MIXED`), `AccessScope` (`PLATFORM`, `RESELLER`, `TENANT`, `PORTAL`) e matriz de permissões `deny-by-default`.
2. **Autenticação e Sessão (`context/AuthContext.tsx`, `server/middleware/auth.js`)**:
   - `MEGA_ADMIN` opera com `tenantId: null` e `resellerId: null` fora do Modo de Suporte.
   - `req.accessScope` e `req.canonicalRole` são resolvidos exclusivamente no backend a partir da tabela `profiles` e `organizations`.
3. **Shell e Layouts Separados (`components/AppShell.tsx`)**:
   - `PlatformLayout` (`views/megaadmin/MegaAdminLayout.tsx`)
   - `ResellerLayout` (`views/superadmin/SuperAdminLayout.tsx`)
   - `TenantLayout` (`components/UrbanLayout.tsx`, `components/RuralLayout.tsx`)
   - `PortalLayout` (`components/PortalLayout.tsx`)
4. **Endpoints Agregados de Métricas Reais (`server/routes/mega-admin.js`)**:
   - `GET /api/mega/dashboard-metrics` (`verifyMegaAdmin`)
   - `GET /api/mega/reseller-metrics` (`verifyResellerAdmin`, escopado a `parent_id = resellerId`)
