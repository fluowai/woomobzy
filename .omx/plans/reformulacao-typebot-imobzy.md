# Plano de reformulação de Funis e Quiz com Typebot no Imobzy

## Objetivo

Substituir progressivamente o motor próprio de execução de Quiz/Funil do Imobzy por uma instalação self-hosted e white-label baseada no Typebot/WooFunnel, preservando a experiência dentro da marca Imobzy e integrando respostas ao CRM imobiliário, WhatsApp e IA de análise de imóveis.

O escopo fica restrito aos módulos Funis e Quiz. Não inclui migração do restante do WooChat, do atendimento WhatsApp ou de módulos não relacionados.

## Requisitos resumidos

- Builder visual com a taxonomia completa de blocos do Typebot, incluindo entradas, lógica, integrações, IA, pagamento e transferência humana.
- Viewer público com domínio, logo, cores, textos e metadados do Imobzy.
- Multi-tenant: cada organização deve ter seus funis isolados e vinculados ao `organization_id`.
- Funis e quizzes publicados devem continuar funcionando em links públicos próprios.
- Respostas devem criar/atualizar leads e registrar respostas no CRM atual.
- Usuário deve poder criar um quiz manualmente ou gerar um rascunho com IA.
- A IA deve aceitar um imóvel selecionado no cadastro do Imobzy como contexto de geração.
- O usuário deve revisar e editar o resultado antes da publicação.
- Recursos do Typebot que forem tecnicamente incluídos no build devem aparecer no front do Imobzy, sem esconder blocos por serem originalmente pagos; eventuais limites comerciais devem ser controlados por licença/plano próprio do Imobzy.
- Compatibilidade com campanhas de quiz atuais durante a migração.

## Evidências da base de referência

- O WooChat usa banco PostgreSQL dedicado, Builder e Viewer Typebot separados em `docker-compose.portainer.yml`.
- O repositório mantém imagens white-label próprias (`woofunnel-builder` e `woofunnel-viewer`).
- `DEV/HANDOFF.md` registra compatibilidade completa de blocos, rebranding e integração com CRM.
- `scripts/typebot-whitelabel/rebrand.js` e os scripts de build são a referência para a personalização da distribuição.
- O Imobzy já possui Quiz próprio em `views/QuizCampaigns.tsx`, `views/PublicQuiz.tsx`, `services/quiz.ts` e `server/api/quiz/index.js`, incluindo geração por PDF/Groq e ingestão de leads.

## Decisão de arquitetura

Usar Typebot self-hosted como engine de builder/runtime, com uma camada de integração própria no backend do Imobzy.

```text
Imobzy UI
  -> API de integração Imobzy
      -> Typebot Builder/API para criar e editar bots
      -> Typebot Viewer para execução pública
      -> Webhook assinado para respostas
          -> normalização de resposta
          -> quiz_submissions / leads / pipeline / WhatsApp
```

O Typebot não será exposto diretamente como produto externo para o usuário final. O Imobzy controlará autenticação, organização, branding, seleção de imóveis, publicação, métricas e sincronização com CRM.

## Fases de implementação

### 1. Diagnóstico e contrato de integração

Arquivos e áreas:

- `views/QuizCampaigns.tsx`
- `views/PublicQuiz.tsx`
- `services/quiz.ts`
- `server/api/quiz/index.js`
- `App.tsx`
- `docker-compose.yml`
- `docker-compose.local.yml`
- migrations existentes de `quiz_campaigns` e `quiz_submissions`

Atividades:

- Mapear todos os campos atuais de campanha, pergunta, resposta e branding.
- Definir o contrato interno `ImobzyFunnel`/`ImobzyQuiz` e o vínculo opcional com `typebot_id` e `typebot_workspace_id`.
- Definir como campanhas antigas serão identificadas (`engine = legacy`) e novas campanhas (`engine = typebot`).
- Levantar o schema real dos imóveis e os campos seguros para envio ao modelo de IA.
- Definir versão mínima suportada do fork/versão Typebot usada no build.

Saída: contrato documentado e matriz de compatibilidade legacy/Typebot.

### 2. Infraestrutura self-hosted e white-label

Arquivos previstos:

- `docker-compose.yml`
- `docker-compose.local.yml`
- `Dockerfile.frontend`/novos Dockerfiles do builder e viewer
- `scripts/typebot-whitelabel/` (novo, inspirado no WooChat)
- `.env.example`
- documentação operacional em `DEV/`

Atividades:

- Adicionar `typebot-db`, `imobzy-funnel-builder` e `imobzy-funnel-viewer`.
- Configurar secrets separados para banco e criptografia Typebot.
- Configurar URLs internas e públicas para Builder/Viewer.
- Desativar telemetria conforme a instalação de referência.
- Criar build customizado com nome, logo, favicon, cores, textos e domínio Imobzy.
- Configurar rede privada entre API Imobzy, Builder, Viewer e banco.
- Adicionar healthchecks e instruções de backup/restore do banco Typebot.

Critério: ambiente local sobe com os três serviços, o builder autentica, cria um bot e o viewer executa um bot publicado.

### 3. Camada backend de integração e isolamento

Arquivos previstos:

- `server/api/typebot/index.js` ou `server/api/funnels/index.js`
- `server/services/typebot/` (cliente API, mapeamento, webhooks e segurança)
- `server/index.js` para registrar rotas
- migrations novas em `migrations/`

Atividades:

- Criar cliente server-side para Builder/API, sem expor secrets no frontend.
- Implementar rotas autenticadas e tenant-scoped para:
  - listar/criar/atualizar/arquivar funis;
  - criar/publicar/despublicar versões;
  - abrir o builder do funil autorizado;
  - consultar status e métricas;
  - associar funil a imóvel, campanha, pipeline e origem de lead.
- Implementar webhook de respostas com assinatura, idempotência e rate limit.
- Persistir eventos recebidos antes do processamento para permitir reprocessamento.
- Normalizar campos de contato, respostas, UTM, score e contexto do imóvel.
- Garantir que um webhook de uma organização nunca possa gravar em outra.

Critério: chamadas sem sessão, com tenant incorreto, assinatura inválida ou evento duplicado são rejeitadas/ignoradas de forma determinística.

### 4. Banco e compatibilidade de dados

Migration prevista:

- `migrations/YYYYMMDD_typebot_funis_quiz.sql`

Tabelas/colunas a avaliar:

- `funnel_bots` ou extensão de `quiz_campaigns` com `engine`, `typebot_id`, `typebot_public_url`, `property_id`, `pipeline_id` e `published_version`;
- `funnel_webhook_events` para idempotência e auditoria;
- `funnel_runs`/`funnel_answers` para métricas e respostas normalizadas;
- `quiz_ai_generations` para prompt/modelo, imóvel usado, versão e resultado revisado.

Atividades:

- Criar índices por `organization_id`, `typebot_id`, `property_id` e status.
- Aplicar RLS/tenant isolation nas novas tabelas.
- Não apagar `quiz_campaigns` nem `quiz_submissions` na primeira fase.
- Criar adapter para exibir campanhas legacy e Typebot na mesma tela.
- Definir migração opcional de campanhas antigas para JSON/flow Typebot depois do piloto.

Critério: dados existentes permanecem consultáveis, novas entidades têm isolamento RLS testado e reprocessamento não duplica lead ou submissão.

### 5. Novo módulo Funis no frontend

Arquivos previstos:

- nova view `views/Funnels.tsx` ou evolução da rota atual de funis;
- novos componentes em `components/funnels/`;
- novo serviço `services/funnels.ts`;
- ajustes de rotas em `App.tsx`.

Atividades:

- Criar catálogo visual de blocos Typebot por categoria: conteúdo, entradas, lógica, integrações, IA, pagamento e atendimento humano.
- Exibir todos os blocos disponíveis no build habilitado.
- Usar o Builder em iframe ou deep-link controlado, conforme o contrato final de autenticação.
- Mostrar templates imobiliários: captação, venda, locação, visita, qualificação e pós-atendimento.
- Permitir associar um funil a um imóvel, campanha e pipeline.
- Exibir status, URL pública, respostas, conversão, leads gerados e última publicação.
- Aplicar branding dinâmico do tenant Imobzy sem alterar o isolamento do builder.

Critério: usuário autorizado consegue criar, editar, publicar, pausar e abrir um funil sem sair da experiência do Imobzy.

### 6. Quiz com IA baseado no imóvel

Arquivos previstos:

- evolução de `views/QuizCampaigns.tsx`;
- novo seletor de imóvel em `components/funnels/PropertyQuizGenerator.tsx`;
- evolução de `services/quiz.ts`;
- endpoint em `server/api/quiz/index.js` ou `server/api/funnels/index.js`;
- serviço de IA em `server/services/quiz-ai/`.

Fluxo:

1. Usuário clica em “Criar Quiz com IA”.
2. Seleciona um imóvel autorizado.
3. Backend carrega somente os dados necessários do imóvel, mídia aprovada e informações comerciais.
4. IA produz título, introdução, perguntas, alternativas, critérios de qualificação, mensagens finais e sugestão de pipeline.
5. Backend valida o JSON com Zod, remove conteúdo inseguro e limita tamanho/quantidade.
6. Usuário revisa visualmente as perguntas e pode editar qualquer campo.
7. Imobzy converte o resultado para um flow Typebot e cria um rascunho.
8. Publicação só ocorre após confirmação explícita.

Regras da IA:

- Não inventar características, preço, localização ou documentação do imóvel.
- Marcar como “não informado” quando o cadastro não possuir dado suficiente.
- Gerar perguntas consultivas e ligadas ao perfil provável do comprador/inquilino.
- Permitir modo urbano, rural, venda e locação.
- Registrar modelo, prompt versionado, imóvel de origem e usuário solicitante.
- Manter fallback para geração manual quando a IA estiver indisponível.

Critério: dado um imóvel com informações reais, o sistema gera um rascunho válido, editável, com no máximo 12 perguntas, sem fatos não presentes no contexto.

### 7. Respostas, CRM, WhatsApp e métricas

Arquivos previstos:

- `server/api/quiz/index.js`
- `services/quiz.ts`
- serviços existentes de leads/WhatsApp;
- tabelas `leads`, `quiz_submissions` e novas tabelas de execução.

Atividades:

- Mapear variáveis Typebot para nome, telefone, e-mail, imóvel, intenção, orçamento e prazo.
- Criar/atualizar lead com deduplicação por organização e telefone.
- Registrar respostas completas e score sem expor dados sensíveis no frontend público.
- Encaminhar lead qualificado para o pipeline configurado.
- Gerar CTA de WhatsApp com contexto do quiz e imóvel.
- Criar métricas de início, conclusão, abandono, qualificação e conversão.
- Adicionar logs estruturados via `logger`, sem `console.log` no frontend.

Critério: uma execução concluída produz uma única submissão, um lead corretamente vinculado ao imóvel/organização e uma transição mensurável no funil.

### 8. Migração gradual, qualidade e entrega

Atividades:

- Liberar Typebot atrás de feature flag por organização.
- Rodar piloto com uma organização e funis de teste.
- Manter rota pública legacy até confirmar equivalência funcional.
- Criar plano de rollback para desativar Typebot sem perder respostas.
- Atualizar `DEV/WORKLOG.md`, documentação de variáveis e runbook de operação.
- Só remover o motor antigo depois de um período de estabilidade definido e exportação dos dados validada.

## Critérios de aceitação

- [ ] Builder e Viewer white-label sob domínio Imobzy funcionando em ambiente local e homologação.
- [ ] Todos os blocos suportados pelo build aparecem no catálogo do Imobzy.
- [ ] Funis são isolados por organização e não aceitam acesso cruzado.
- [ ] Criar, editar, publicar, pausar e abrir um funil funcionam sem quebrar rotas atuais.
- [ ] Quiz gerado por imóvel exige revisão antes de publicar.
- [ ] IA não adiciona fatos que não estejam no contexto do imóvel; casos sem informação são tratados explicitamente.
- [ ] Webhook autenticado é idempotente e registra falhas/reprocessamentos.
- [ ] Resposta pública cria/atualiza um único lead e uma única submissão.
- [ ] Lead qualificado é encaminhado para o pipeline/WhatsApp configurado.
- [ ] Campanhas antigas continuam abrindo e recebendo respostas durante a migração.
- [ ] RLS, typecheck, lint, build e testes automatizados passam.
- [ ] Testes E2E cobrem criação, publicação, execução pública e recebimento de resposta.

## Riscos e mitigações

| Risco | Mitigação |
|---|---|
| Fork do Typebot divergir da versão do WooChat | Fixar commit/imagem por versão e documentar upgrade controlado. |
| Rebranding quebrar após atualização | Manter patches/scripts versionados e teste visual de builder/viewer. |
| Acesso cruzado entre tenants | Validar `organization_id` no backend, webhook e banco; testes negativos obrigatórios. |
| Respostas duplicadas por retry de webhook | Chave idempotente por evento/run e transação única para lead/submissão. |
| IA inventar dados do imóvel | Contexto estruturado, prompt restritivo, schema Zod e revisão humana obrigatória. |
| Typebot e quiz legacy divergirem | Adapter de leitura e rollout por feature flag antes da migração definitiva. |
| Crescimento do banco Typebot | Backup, retenção de eventos e monitoramento de volume/latência. |
| Recursos pagos alterados em upgrades | Tratar o build customizado/licenciamento como responsabilidade do Imobzy e registrar a versão habilitada. |

## Verificação

### Unitária

- Conversão imóvel -> contexto seguro de IA.
- Validação e normalização do JSON gerado.
- Conversão campanha/quiz -> flow Typebot.
- Cálculo de score e normalização de respostas.
- Idempotência de eventos.

### Integração

- API Imobzy -> Builder.
- Viewer -> webhook Imobzy.
- Webhook -> lead/submissão/pipeline.
- Feature flag e isolamento de organizações.
- Fallback para campanha legacy.

### E2E

- Criar funil a partir de template.
- Criar quiz selecionando imóvel.
- Revisar e publicar.
- Responder quiz público.
- Ver lead e respostas no CRM.
- Repetir o mesmo webhook e confirmar ausência de duplicidade.

### Gates do projeto

```text
npm run lint
npm run type-check
npm run test
npm run build
```

Também executar smoke test dos containers Typebot e teste visual do Builder/Viewer em homologação.

## Ordem recomendada de execução

1. Contrato e schema de integração.
2. Docker/Typebot self-hosted white-label.
3. Backend, migrations e webhook seguro.
4. Tela Funis e catálogo de blocos.
5. Adapter do Quiz atual para Typebot.
6. Geração de quiz com IA por imóvel.
7. CRM, WhatsApp, métricas e idempotência.
8. Piloto, testes, documentação e rollout gradual.

## Decisões que precisam ser confirmadas antes da implementação

- Domínios finais do Builder e Viewer, ou uso de subrotas no domínio do Imobzy.
- Estratégia de autenticação entre Imobzy e Builder: sessão compartilhada, token de integração ou iframe controlado.
- Fonte oficial dos imóveis: tabela atual de imóveis urbanos/rurais ou uma camada de normalização.
- Modelo de IA padrão e política de custo/limite por organização.
- Se o painel deve permitir edição avançada diretamente no Builder ou apenas no editor simplificado do Imobzy.
