# Segurança e Integridade — WooMobzy

## Controles Implementados

1. **Remoção de Credenciais Hardcoded**: Eliminadas senhas candidatas hardcoded no fluxo de login cliente (`context/AuthContext.tsx`).
2. **Autorização Server-Side (`server/middleware/auth.js`, `server/lib/rbac.js`)**:
   - `req.accessScope` e `req.canonicalRole` derivados exclusivamente do banco (`profiles` + `organizations`).
   - Middleware `requirePermission(permission)` com política `deny-by-default`.
   - `verifyMegaAdmin` e `verifyResellerAdmin` aplicam isolamento de escopo antes de qualquer consulta.
3. **Prevenção de IDOR e Spoofing**:
   - Headers `x-organization-id` de clientes comuns são ignorados.
   - `requireTenant` bloqueia `body.organization_id !== req.orgId`.
   - Headers legados de impersonação são rejeitados (`IMPERSONATION_SESSION_REQUIRED`); exige sessão curta assinada.
4. **Proteção de Dados e LGPD**:
   - Acesso administrativo a tenants ocorre exclusivamente via Modo de Suporte auditado com motivo obrigatório e expiração automática.
