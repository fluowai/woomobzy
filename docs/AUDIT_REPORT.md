# Auditoria Técnica — WooMobzy

## 1. Resumo Executivo

A auditoria completa de frontend, backend, autenticação, contexto administrativo, layouts, menus e identidade visual identificou as causas raiz exatas que faziam o usuário **Mega Admin** visualizar elementos operacionais de uma imobiliária e cabeçalho de **Revenda White Label**.

## 2. Causas Raiz Identificadas

### 2.1. Mega Admin exibindo cabeçalho "Revenda White Label"
- **Origem**: `src/lib/navigationConfig.ts` (`normalizeProfileRole` e `getProfileDisplayTitle`).
- **Causa**: A role `superadmin` (utilizada no banco para o Mega Admin global) era normalizada para `'superadmin'` e mapeada incondicionalmente para o título `'Revenda White Label'`, sem verificar se a organização possuía `is_reseller = true`.

### 2.2. Mega Admin recebendo menu lateral da operação imobiliária rural (Propriedades, Arrendamento, Atendimento, Comercial)
- **Origem**: `src/lib/navigationConfig.ts` (`getNavigationForProfile`).
- **Causa**: A condição para o menu Mega Admin exigia `normalizedRole === 'platform_admin' || normalizedRole === 'platform_owner'`. Como `superadmin` retornava `'superadmin'`, a condição falhava e a função caía no **fallback final da linha 517 — Admin Rural (`/rural`)**.

### 2.3. Seletor Urbano/Rural aparecendo no ambiente Mega Admin
- **Origem**: `components/WorkspaceTopBar.tsx`.
- **Causa**: `isHybridOrg` incluía explicitamente `role === 'superadmin' || role === 'platform_admin' || role === 'platform_owner'`, forçando a exibição do dropdown Urbano/Rural no cabeçalho administrativo global.

### 2.4. Mega Admin com acesso direto a rotas operacionais sem Modo de Suporte
- **Origem**: `components/SuperAdminGuard.tsx`, `components/PanelGuard.tsx` e `context/AuthContext.tsx`.
- **Causa**: `PanelGuard` e `SuperAdminGuard` liberavam `superadmin` diretamente em `/urban` e `/rural` sem sessão de impersonação ativa, e `AuthContext` chamava `syncActiveOrganization` mesmo para Mega Admin.

### 2.5. Dashboard Mega Admin com dados fictícios, tema escuro e `DashboardModeSwitcher`
- **Origem**: `views/megaadmin/Dashboard.tsx`, `components/DashboardModeSwitcher.tsx`.
- **Causa**: O dashboard apresentava cards escuros (`#12151e`) dentro de um shell claro (`#F8FAFC`), seletor de modo Rural/Urbano/Dono do Sistema e números hardcoded (`12480`, `245890`, `+18%`, etc.).

### 2.6. Vulnerabilidade de credenciais hardcoded no login
- **Origem**: `context/AuthContext.tsx` (`signIn`).
- **Causa**: Lista de senhas candidatas hardcoded no cliente para e-mails administrativos. **Removida imediatamente.**

### 2.7. Fragmentação de Design System e Identidade Visual
- **Origem**: `index.html`, `index.css`, `constants.tsx`, `context/SettingsContext.tsx`, `components/WooTechLogo.tsx`, `views/Login.tsx`.
- **Causa**: Fonte `Plus Jakarta Sans` em vez de `Inter`; cor primária verde Imobzy (`#16A34A`) sobrescrevendo o laranja institucional (`#FF6A00`); marca `WooTech Imob` em vez de `WooMobzy`; nome de usuário fallback hardcoded `'Paulo Argolo'` em `WorkspaceTopBar.tsx`.

## 3. Assets Oficiais

- Criado asset vetorial institucional em `public/logo-woomobzy.svg` e padronizado `components/WooTechLogo.tsx` com a identidade oficial **WooMobzy — GESTÃO IMOBILIÁRIA** conforme referência aprovada.
