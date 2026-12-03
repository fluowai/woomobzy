# Contexto Ralph — agentes autônomos Imobzy

## Tarefa
Executar todas as melhorias necessárias para transformar o módulo de agentes em atendimento autônomo imobiliário para venda, locação, imóveis urbanos e rurais.

## Resultado desejado
Runtime único e seguro, operação multiagente, ferramentas reais e idempotentes, memória/handoff, canais, testes, publicação controlada, observabilidade e documentação verificável.

## Evidências conhecidas
- Existem `AgentRuntime` e `AgentOrchestrator` concorrentes.
- O Workforce Builder já possui migrations, Architect, Policy Engine, estado de conversa, handoffs, testes e red team.
- O `ConversationGuard` foi parcialmente corrigido para bloquear pré-geração e respostas pós-geração críticas.
- O repositório possui alterações prévias do usuário em Typebot/funis/quiz; devem ser preservadas.
- `node --check` passou nos três arquivos de IA alterados.
- Vitest e lint não concluíram no ambiente atual; dependências/execução precisam ser revalidadas.

## Restrições
- Não reverter alterações existentes.
- Não fazer commit, push, deploy ou migração destrutiva automaticamente.
- Preservar isolamento multi-tenant e UTF-8/PT-BR.
- Só declarar conclusão após testes/build/lint e revisão arquitetural.

## Pontos prováveis de alteração
- `server/services/ai/*`
- `server/api/ai/agents.routes.js`
- `server/routes/aiConversations.js`
- `server/routes/aiChannels.js`
- `migrations/`
- `apps/attendance/src/lib/ai/*`
- testes de IA e documentação `DEV/`

## Fases
1. Consolidar runtime e contratos.
2. Segurança, permissões, idempotência e estado durável.
3. Roteamento, ferramentas e atendimento urbano/rural.
4. Follow-up, workflows, canais e handoff humano.
5. Testes, observabilidade, publicação/rollback e documentação.
