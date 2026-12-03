# Sessões de Suporte Administrativo — WooMobzy

## Fluxo Auditado

1. O Mega Admin acessa a lista de clientes (`/platform/dashboard` ou `/platform/tenants`).
2. Seleciona a imobiliária e clica em **Acessar suporte**.
3. Informa obrigatoriamente o **motivo do atendimento**.
4. O backend (`POST /api/admin/impersonations`) valida autorização, cria sessão temporária de 15 minutos em `impersonation_sessions` (com hash SHA-256 do segredo) e registra `IMPERSONATION_STARTED` em `audit_logs`.
5. O sistema exibe o banner permanente (`SupportSessionBanner`):
   > *"Modo de suporte — Você está acessando o ambiente de [Empresa]."*
   com o botão **"Encerrar acesso e voltar à administração"**.
6. Ao encerrar (ou ao expirar automaticamente), o token é revogado no servidor (`DELETE /api/admin/impersonations/current`), `IMPERSONATION_REVOKED` é auditado e o administrador retorna ao escopo `PLATFORM` (`tenantId: null`).
