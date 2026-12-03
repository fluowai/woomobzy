# Autenticação e Controle de Sessão — WooMobzy

## Fluxo de Autenticação

1. O usuário autentica-se em `/login` (ou `/auth/login`) via Supabase Auth (`signInWithPassword`).
2. Antes do login, sessões de impersonação e dados obsoletos de organização no `sessionStorage`/`localStorage` são limpos.
3. Após autenticação, o perfil é carregado da tabela `profiles` (`id, email, name, role, avatar_url, organization_id, created_at`).
4. O `AccessScope` é resolvido via `resolveAccessScope(profile, isImpersonating)`:
   - **MEGA_ADMIN** (`type: 'PLATFORM'`): `tenantId` operacional forçado a `null` fora de sessão de suporte; redirecionado para `/platform/dashboard`.
   - **RESELLER_ADMIN** (`type: 'RESELLER'`): `resellerId` vinculado à revenda; redirecionado para `/reseller/dashboard`.
   - **TENANT** (`TENANT_ADMIN`, `MANAGER`, `BROKER`, `AGENT`, etc.): redirecionado para `/urban` ou `/rural` conforme `TenantModality` (e `AGENT` direto para caixa de entrada).
5. No backend (`server/middleware/auth.js`), o JWT é validado no Supabase Auth e o papel efetivo vem exclusivamente de `profiles` — metadados editáveis pelo usuário ou headers de organização enviados pelo cliente nunca concedem privilégio.
