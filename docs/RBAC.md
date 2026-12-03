# RBAC e Matriz de Permissões — WooMobzy

## Perfis Canônicos

- `MEGA_ADMIN`: Administração global da plataforma WooMobzy (`PLATFORM`).
- `RESELLER_ADMIN`: Gestão da própria revenda White Label (`RESELLER`).
- `TENANT_ADMIN`: Administração completa da imobiliária contratante (`TENANT`).
- `BRANCH_ADMIN`: Administração de filial (`TENANT`).
- `MANAGER`: Supervisão comercial e de equipes (`TENANT`).
- `BROKER`: Operação comercial individual (`TENANT`).
- `AGENT`: Atendimento e qualificação inicial (`TENANT`).
- Especializados: `FINANCE`, `LEGAL`, `MARKETING`, `RENTAL_MANAGER`, `CONDO_MANAGER`, `RURAL_MANAGER`, `DATA_ANALYST`.
- `PORTAL_USER`: Portais externos (`PORTAL`).

## Política Deny-by-Default

- Toda permissão segue o formato `<escopo>.<recurso>.<acao>` (ex.: `platform.tenants.create`, `reseller.customers.list`, `tenant.leads.assign`, `tenant.finance.export`).
- `hasPermission(scope, permission)` valida simultaneamente:
  1. Compatibilidade estrita entre prefixo da permissão e `scope.type`.
  2. Presença explícita da permissão em `ROLE_PERMISSION_MATRIX[scope.role]`.
- No backend, o middleware `requirePermission(permission)` aplica a mesma matriz a partir de `req.accessScope`.
- No frontend, o componente `<PermissionGate permission="..." />` complementa (mas nunca substitui) a validação server-side.
