# Análise dos agentes autônomos do Imobzy

**Data:** 2026-11-26  
**Escopo:** atendimento imobiliário para venda, locação, imóveis urbanos e rurais.

## Conclusão executiva

O projeto já possui uma base avançada para uma força de trabalho de IA, mas ainda não possui um único caminho confiável de atendimento autônomo. Há duas arquiteturas concorrentes: o `AgentRuntime`/`PolicyEngine`/`ConversationStateManager`, que é a direção correta, e o `AgentOrchestrator`, legado, com ferramentas e regras próprias. Enquanto os dois continuarem ativos, o comportamento dependerá da rota que chamou o agente.

O sistema pode ser considerado **parcialmente funcional para protótipo e sandbox**, mas **não pronto para operação autônoma 24/7**. Os maiores riscos são: guardrail desativado, ferramentas com contratos inconsistentes, estados/estágios divergentes, ausência de um supervisor de tarefas e publicação baseada em score sem uma prova operacional completa.

## O que existe hoje

- Workforce Builder e Agent Architect com operações, agentes, versões imutáveis, ferramentas, permissões, handoffs, workflows, conhecimento, testes, red team, regras de canal, auditoria e métricas.
- Runtime unificado em `server/services/ai/agentRuntime.js`, com memória de conversa, carregamento da versão ativa, tool calling limitado a três iterações e Policy Engine.
- Estado estruturado em `ai_conversation_states`, slots, memória do lead, deduplicação de perguntas, pausa humana, retomada, fechamento e handoff.
- Base de atendimento com busca de imóveis, qualificação, CRM, agenda e simulação de financiamento.
- App de atendimento separado (`apps/attendance`) com auto-reply, conhecimento, automações e canais.
- Contextos de segmento já previstos: imobiliária urbana, imobiliária rural, incorporadora, construtora e loteadora.

## O que funciona ou está bem encaminhado

1. **Modelagem multiagente:** o schema e o Architect suportam agentes especializados, versões, permissões e handoffs.
2. **Isolamento por organização:** as rotas e queries principais filtram `organization_id`; as tabelas novas possuem RLS e trilha de auditoria.
3. **Memória e continuidade:** o `ConversationStateManager` mantém histórico, slots, respostas e dados vinculados ao CRM.
4. **Qualidade antes de publicar:** a publicação exige versão ativa e evidência de teste com score mínimo.
5. **Observabilidade prevista:** existem logs de execução, custos, tokens, latência, métricas, histórico e red team.
6. **Domínio imobiliário:** o Architect diferencia os dados necessários para urbano, rural, lançamento e loteamento.

## Problemas e lacunas confirmados

### Críticos

- `server/services/ai/agentRuntime.js:92-101`: o bloqueio de segurança é detectado, mas a resposta de bloqueio está comentada. O agente continua gerando resposta após um risco identificado.
- `server/services/ai/agentRuntime.js` e `server/services/ai/agentOrchestrator.js`: existem dois runtimes e dois catálogos de ferramentas. O legado usa Gemini diretamente; o novo usa o LLM orchestrator e o Policy Engine.
- `server/services/ai/agentOrchestrator.js:228`: busca imóveis filtra `status = 'ativo'`, enquanto outras partes usam `status = 'active'`. Isso pode produzir falsos “nenhum imóvel encontrado”.
- `server/services/ai/agentOrchestrator.js:370` e `server/services/ai/toolGateway.js`: há `console.*`, contrariando o padrão do projeto e dificultando correlação/auditoria.
- `server/services/ai/toolGateway.js:39-48`: o gateway de voz autoriza por `voice_agent_tools`, enquanto o Workforce Builder autoriza por `ai_agent_tools`. A permissão pode existir em uma camada e ser negada em outra.
- As ferramentas alteradoras ainda não têm um modelo uniforme de idempotência, aprovação, compensação e confirmação. Agendar, mover funil, criar lead e enviar mensagens precisam ser seguros contra repetição de webhook e retry.

### Altos

- O runtime não apresenta um supervisor de tarefa durável: há limite de três iterações, mas não há job/outbox para continuar uma tarefa interrompida, reprocessar falhas ou acompanhar SLA.
- Handoffs são persistidos, mas a decisão de roteamento ainda depende principalmente do prompt e das regras; falta um roteador determinístico com confiança, prioridade e fallback humano.
- O agente não deve apenas conversar: precisa executar ciclo completo de atendimento (capturar lead, descobrir intenção, consultar inventário real, qualificar, reservar/agendar, registrar CRM, fazer follow-up e escalar). Hoje essas capacidades estão fragmentadas em rotas e ferramentas diferentes.
- A publicação verifica score de teste, mas precisa bloquear também falhas críticas de red team, ferramentas não homologadas, conhecimento desatualizado, canal não conectado e ausência de política de handoff.
- Não há contrato único de imóveis para urbano/rural. Campos como aluguel, disponibilidade, área rural, documentação, geolocalização e finalidade devem ser normalizados antes da busca.

### Médios

- A lista de agentes da especificação (Zya, Otto, Nexus, Max, Íris e Eco) é uma estratégia de produto, enquanto o Builder cria agentes por operação. Falta mapear claramente persona comercial para capacidade técnica.
- O Architect recebe `funnels: []` e usa `crmConfiguration: { enabled: true }` no endpoint de arquitetura; parte do desenho ainda é inferido, não descoberto da operação real.
- A simulação financeira usa uma taxa fixa e deve ser explicitamente apresentada como estimativa; nunca deve ser usada como proposta bancária.
- O TTS/áudio aparece como ferramenta, mas o legado retorna erro informando que não está configurado.

## Arquitetura proposta

Adotar **um único runtime de atendimento**, mantendo o Agent Architect apenas como ferramenta de configuração. O fluxo deve ser:

```text
Canal → Ingestion/Idempotência → Conversation Router → Supervisor de tarefa
     → Agente especialista → Tools com Policy Engine → Verificador de resultado
     → CRM/agenda/mensagem → Memória + auditoria + métricas
```

### Papéis recomendados

- **Router/Supervisor:** identifica intenção, segmento, operação (comprar, vender, alugar, arrendar, captar, pós-venda), confiança e próximo estado.
- **Atendimento/SDR:** acolhe, cria ou localiza lead e coleta somente os slots necessários.
- **Matching de imóveis:** consulta inventário publicado e disponibilidade real; nunca inventa preço, endereço ou característica.
- **Especialista de venda:** visita, proposta, financiamento estimado e passagem para corretor.
- **Especialista de locação:** renda, garantia, análise, visita e contrato.
- **Especialista rural:** hectares, aptidão, água, acesso, CAR/CCIR/SIGEF, due diligence e visita técnica.
- **Agenda/Operações:** horários, confirmação, cancelamento, lembretes e reencaixe.
- **Follow-up:** cadências baseadas em eventos e consentimento, com limite e opt-out.
- **Supervisor humano/compliance:** baixa confiança, negociação, documento, reclamação, pedido de humano, risco jurídico ou falha de ferramenta.

## Ajustes necessários

### Fase 1 — estabilização

1. Escolher `AgentRuntime` como único caminho e colocar o legado em modo compatibilidade/remoção.
2. Criar contrato tipado único para mensagens, tool calls, resultados, erros, slots e handoffs.
3. Reativar bloqueios de `ConversationGuard` e implementar pós-geração (PII, preço inexistente, promessa indevida, conteúdo jurídico/financeiro).
4. Unificar status de imóveis e etapas do CRM por enums/constantes compartilhadas.
5. Unificar permissões em `ai_agent_tools`; deixar `toolGateway` como adaptador do mesmo Policy Engine.
6. Adicionar idempotency key, timeout, retry controlado, outbox e auditoria para toda tool que altera estado.

### Fase 2 — autonomia operacional

1. Criar `task_runs`/`task_steps` para tarefas duráveis: cada tarefa tem objetivo, estado, tentativas, próxima ação, prazo e dono.
2. Criar roteamento determinístico por intenção, segmento, canal, horário, carteira e confiança.
3. Criar catálogo normalizado de inventário com suporte a venda, locação, rural, arrendamento, lote e lançamento.
4. Implementar confirmação humana configurável para reserva, proposta, alteração contratual, envio documental e ações financeiras.
5. Criar follow-up orientado a eventos: visita não confirmada, proposta sem resposta, imóvel novo compatível, documentação pendente e lead inativo.
6. Integrar conhecimento com validade, fonte, versão, escopo e alerta de desatualização.

### Fase 3 — inteligência e escala

1. Testes de regressão gerados por segmento, com cenários reais anonimizados e avaliação de tool calls.
2. Shadow mode e canary por organização/canal antes da ativação completa.
3. Score operacional: taxa de resposta útil, qualificação correta, agendamento confirmado, erro de inventário, handoff, opt-out, custo e conversão.
4. Painel de “por que o agente decidiu”: intenção, evidências consultadas, ferramenta, política aplicada e resultado.
5. Aprendizado com revisão humana, sem alterar prompt de produção automaticamente; toda mudança deve gerar nova versão e rollback.

## Critério de autonomia real

Um agente só deve ser considerado autônomo quando conseguir, em ambiente controlado, completar o ciclo abaixo com dados reais e auditáveis:

`mensagem recebida → lead identificado/criado → intenção e operação classificadas → preferências coletadas → imóveis reais consultados → resposta com evidência → visita agendada ou handoff → CRM atualizado → follow-up programado → encerramento/continuidade`.

Para produção, exigir: zero falha crítica no red team, 100% das ações mutáveis idempotentes, isolamento multi-tenant validado, fallback humano funcional, observabilidade completa e aprovação explícita da imobiliária.

## Verificação executada

- A leitura estática confirmou os dois runtimes, o guardrail desativado, a divergência de status e os dois modelos de autorização.
- `npm run lint` não executou porque `eslint` não está disponível no ambiente atual.
- `npm run type-check` iniciou, mas não concluiu de forma observável neste ambiente; não declarar o projeto aprovado sem repetir com dependências instaladas.
- Não foram feitas alterações de código ou banco nesta análise.

## Execução iniciada em 2026-11-26

- `AgentRuntime` passou a ser o caminho padrão do endpoint principal de conversa dos agentes.
- O caminho anterior permanece somente como rollback temporário via `AI_LEGACY_CONVERSATION_RUNTIME=true`.
- Criado o gate reproduzível `npm run verify:ai-runtime`, que valida os arquivos críticos, registra as duas migrations e executa os testes nativos.
- Adicionado roteador determinístico de intenção para compra, venda, locação, rural, financiamento, visita e solicitação de humano; o gate valida 11 arquivos e 8 testes nativos.
- O roteador também persiste `operation` e `segment` no contexto estruturado da conversa; testes e gate foram reexecutados com sucesso.
- Logs diretos foram removidos dos runtimes de LLM, voz, telefonia e TTS, usando `logger` estruturado sem registrar conteúdo sensível de áudio/conversa.
- `send_message` deixou de declarar entrega falsa: agora publica evento `communication.outbound.queued` e retorna `queued/delivered=false` até o adaptador do canal confirmar entrega.
- Limite conhecido: a entrega final precisa de consumidores/adaptadores por canal (WhatsApp, Instagram e WebChat); enquanto eles não estiverem homologados, o runtime não reporta `delivered=true`.
- Foi adicionada idempotência em memória e persistência opcional na tabela `ai_tool_idempotency` para chamadas de ferramentas com chave de execução.
- O limite de chamadas foi corrigido para não contar a mesma execução duas vezes.
- Foi criada a base de tarefas duráveis (`ai_task_runs` + `AITaskOrchestrator`) para retry, espera por entrada/aprovação e retomada.
- O `ToolRegistry` passou a priorizar a relação explícita `ai_agent_tools` para autorização de ferramentas, preservando compatibilidade apenas para versões legadas sem vínculos.
- O endpoint de conversa cria uma tarefa durável quando uma ferramenta exige aprovação humana.
- A avaliação de regras de canal passou a consultar o estado real da conversa, respeitar bloqueio humano, horários/timezone e `newContactOnly`.
- As tools de follow-up e visita passaram a validar lead/data, persistir o registro operacional e rejeitar duplicidade/conflito antes de atualizar o CRM.
- Os logs de execução do Policy Engine agora mascaram e-mails, telefones, CPF/CNPJ, tokens, senhas e campos sensíveis.
- O guardrail deixou de bloquear automaticamente endereços públicos de imóveis; continua bloqueando endereço residencial privado.
- Corrigido o carregamento de `guardrails`/`handoff_config` da versão ativa e o registro dos resultados das ferramentas no estado, permitindo que o supervisor valide evidências reais.
- O runtime agora executa handoffs detectados pelo supervisor, resolve o agente publicado de destino no mesmo tenant e retorna o resultado da transferência.
- Auditoria de referências não encontrou chamadas externas ao `AgentOrchestrator`; ele foi marcado como compatibilidade legada e o runtime unificado permanece o caminho ativo.
- Criado `AIHealthMonitor` com avaliação por agente/operação e endpoint `POST /api/ai/operations/:id/health/evaluate`, calculando erro, bloqueios, handoffs, latência, tokens, custo e score de saúde.
- As migrations `20261126_ai_tool_idempotency.sql` e `20261126_ai_task_runs.sql` foram adicionadas ao catálogo oficial de `scripts/run-migrations.mjs`.
- `AITaskOrchestrator` agora possui ciclo de execução `runNextTask`, com claim, executor, conclusão e falha com backoff/retry.
- Adicionadas APIs tenant-scoped para listar, aprovar e rejeitar tarefas de autorização humana; o runtime cria tarefas `WAITING_APPROVAL` vinculadas à operação.
- Aprovação/rejeição agora usam transição condicional por status, evitando corrida ou mutação de tarefa já encerrada.
- As transições também validam o `operation_id`, impedindo que uma ação de aprovação atravesse operações diferentes do mesmo tenant.
- O ciclo de tarefas agora possui uma matriz explícita de transições válidas; conclusão, espera, retry e aprovação usam estado esperado para evitar corridas.
- Criado contrato compartilhado de runtime (`runtimeContracts.js`) e suíte nativa Node com 3 testes aprovados para normalização de versão, idempotência e datas futuras.
- Roteamento de horário foi extraído para contrato testável; suíte nativa passou a cobrir timezone e dias bloqueados, totalizando 5/5 testes aprovados.

### Estado da entrega

Esta execução está em andamento. A fundação de segurança, runtime único, idempotência, permissões explícitas e tarefas duráveis foi implementada. Ainda faltam os gates de dependências, testes/build/lint, homologação de migrations e a expansão de follow-up/canais/monitoramento antes de declarar o atendimento autônomo pronto para produção.

