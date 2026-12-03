# Ralph Context Snapshot

## Task statement
Executar o plano de reformulação de Funis e Quiz do Imobzy baseado na implementação white-label/self-hosted do WooChat/WooFunnel.

## Desired outcome
Adicionar uma base segura e incremental para funis/quiz Typebot, mantendo campanhas legacy, com integração multi-tenant, geração de quiz por IA usando imóvel selecionado e preparação de infraestrutura/contratos para Builder, Viewer e webhooks.

## Known facts/evidence
- Quiz atual: `views/QuizCampaigns.tsx`, `views/PublicQuiz.tsx`, `services/quiz.ts`, `server/api/quiz/index.js`.
- O WooChat usa Typebot Builder/Viewer customizados, PostgreSQL separado e imagens white-label.
- O Imobzy já possui Express, Supabase, Zod, Groq/OpenAI e Docker Compose.
- A solicitação restringe a mudança aos módulos Funis e Quiz.

## Constraints
- Preservar campanhas públicas existentes.
- Não expor secrets no frontend.
- Manter isolamento por organização.
- Não auto-commit/push.
- Verificar lint, type-check, testes e build antes de declarar conclusão.

## Unknowns/open questions
- Domínios finais do Builder/Viewer.
- Credenciais/endpoint de uma instalação Typebot em homologação.
- Schema exato e unificado dos imóveis urbanos/rurais.
- Estratégia final de SSO/iframe entre Imobzy e Builder.

## Likely touchpoints
- `server/api/quiz/index.js`, `server/index.js`, `services/quiz.ts`.
- `views/QuizCampaigns.tsx`, `App.tsx`, novos componentes Funis.
- `docker-compose*.yml`, `.env.example`.
- `migrations/` e documentação `DEV/`.
