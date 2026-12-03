# Multi-Tenancy e Modalidades Operacionais — WooMobzy

## Isolamento Multi-Tenant

- **PLATFORM**: Mega Admin acessa apenas recursos administrativos globais e métricas agregadas; `req.orgId = null` fora de sessão de suporte.
- **RESELLER**: Todas as consultas de revenda filtram estritamente por `parent_id = req.accessScope.resellerId`.
- **TENANT**: `verifyAuth` + `requireTenant` ignoram `x-organization-id` enviado pelo navegador e bloqueiam body spoofing (`organization_id !== req.orgId`).

## Modalidades Operacionais (`URBAN`, `RURAL`, `MIXED`)

- Modalidade é uma propriedade exclusiva de **imobiliárias (tenants)**, nunca de administradores globais ou revendas.
- `URBAN`: Imóveis urbanos, vendas, locações, condomínios, loteamentos.
- `RURAL`: Fazendas, sítios, arrendamentos, CAR/SIGEF/INCRA, georreferenciamento, valuation rural.
- `MIXED`: Permite alternar entre Urbano e Rural através do seletor de modalidade no header (exibido exclusivamente para tenants `MIXED`).
