# Contexto — Sites e Landing Pages

## Tarefa
Reaproveitar a aba de Landing Pages existente, separando apenas Site e Landing Pages no menu, e concluir/validar a atualização do módulo completo no repositório do projeto.

## Resultado desejado
Uma navegação única e coerente para sites e landing pages, preservando rotas, dados, autenticação, domínios, leads, publicação e stack existente.

## Fatos conhecidos
- O projeto já possui `views/LandingPageManager.tsx`, `views/LandingPageEditor.tsx`, `views/SiteManager.tsx` e rotas existentes em `App.tsx`.
- O banco já possui `sites`, `site_pages`, `landing_pages` e migrações relacionadas.
- A migração v2 aditiva foi criada em `migrations/20261126_sites_landing_pages_v2.sql`.
- Há alterações pré-existentes não relacionadas no worktree; elas devem ser preservadas.

## Restrições
- Não criar uma nova função/aba paralela de landing pages.
- Preservar URLs, registros, autenticação, permissões e identidade visual.
- Não aplicar migration em banco remoto nem publicar imagem sem autorização/ambiente explícito.
- Validar com type-check, lint, build, testes e configuração de deploy quando disponíveis.

## Pontos prováveis de alteração
- `App.tsx` e `src/lib/navigationConfig.ts` para navegação.
- `views/SiteManager.tsx` e `views/LandingPageManager.tsx` para separação visual.
- `services/sites.ts`, `services/landingPages.ts` e API existente.
- migration v2, `portainer-stack.yml` e documentação DEV.
