# ADR-001 — Como os agentes se comunicam no Regente

- **Status:** Aceita
- **Data:** 2026-11-25
- **Decisor:** responsável pelo produto (você), com proposta do líder técnico
- **Escopo:** MVP (M1–M5). Vale para Claude Code; outras CLIs seguem o caminho genérico descrito aqui.
- **Relacionados:** [PLANO.md](../../PLANO.md), seções 2.3, 3, 5.3, 6.1 e 9.1

Legenda: **[F]** fato validado nesta máquina · **[I]** inferência ainda não validada · **[D]** decisão.

---

## Contexto

O Regente precisa que um agente de IA rodando num terminal real (PTY) mande uma mensagem a outro agente e **receba a resposta certa de volta**, mesmo com o destino ocupado, sem MCP e sem depender de uma CLI específica. O humano precisa continuar vendo e usando cada terminal normalmente.

Havia três caminhos:

- **(a)** digitar no terminal do destino e raspar a tela para obter a resposta;
- **(b)** uma CLI que fala com um daemon local, que guarda e entrega as mensagens;
- **(c)** recursos nativos do Claude Code: hooks, `--resume`, modo headless/SDK.

O produto de referência usa essencialmente (a): o `ask` devolve a última tela do agente. Para tarefas longas, ele recomenda que o agente rode outro `ask` de volta ao remetente [F, skill instalada nesta máquina]. Esse padrão é frágil: a resposta vem truncada pelo redesenho do TUI, e a correlação depende de o agente lembrar de rodar esse `ask` de volta.

Restrições: Windows 11 primeiro; o agente só precisa saber executar comandos de shell; segurança desde o início.

## Decisão

Adotamos um **híbrido de (b) com (a)**. O (c) entra só para sinais de estado e para carregar a skill.

1. **Barramento no daemon [D].** Toda mensagem passa pelo `regented` com envelope `{id ULID, kind, thread, corr, from, to, body, hops, max_hops, ttl_ms, status}` e fila FIFO por destino. A resposta é um comando explícito, **`regente reply <id>`**, e o daemon a entrega ao `ask` que está esperando (correlação por `corr`).

2. **Entrega por injeção no PTY, só no momento seguro [D].** O daemon cola a mensagem no terminal do destino (bracketed paste + Enter) apenas quando:
   - o nó está `idle`;
   - não há rascunho do humano (`human_draft`);
   - houve pelo menos 300 ms sem saída.

   O cabeçalho é `[regente msg=<id> from=<Nome>]`. Corpos com mais de ~1.500 caracteres ou com anexos vão como **ponteiro** para `regente inbox read <id>`. O texto é sanitizado: sem ESC/C0 e sem quebras de linha no cabeçalho.

3. **Estado por hooks do Claude Code [D].** Ao lançar o nó, o adaptador passa `--settings <arquivo gerado>` com os hooks `SessionStart`, `UserPromptSubmit`, `Stop` e `Notification` apontando para `regente hook <evento>`. Mapeamento:

   | Hook | Efeito no Regente |
   |---|---|
   | `SessionStart` | nó passa a `idle` |
   | `UserPromptSubmit` | nó passa a `busy`; o campo `prompt` contendo o id confirma a entrega (`delivered`) |
   | `Stop` | nó passa a `idle`; dispara a próxima entrega |
   | `Notification` | nó passa a `waiting_input` |

   Se o agente terminar sem `reply`, depois de 10 s o daemon gera uma resposta com `inferred: true` a partir de `last_assistant_message`, que vem no payload do `Stop`.

4. **Caminho genérico para outras CLIs [D].** O mesmo barramento e a mesma injeção. O estado vem da regex de prompt do adaptador, lida no espelho `@xterm/headless`, mais 1,5 s de silêncio, ou de `regente status` declarado pelo próprio agente. A resposta inferida vem das últimas linhas do espelho.

5. **Skill carregada por processo [D].** Para Claude Code, a skill vai num plugin do próprio Regente, passado com `--plugin-dir <~/.regente/runtime/claude-plugin>`. Nada é escrito em `~/.claude` nem no projeto. Para outras CLIs, o mesmo texto vai como mensagem de bootstrap no primeiro `idle`.

6. **Token obrigatório no canal local [D].** O daemon escuta em `\\.\pipe\regente-<usuário>-<sufixo aleatório>` (Windows) ou num socket `0600` (Unix). Cada nó recebe no env `REGENTE_NODE_ID` e `REGENTE_TOKEN` (256 bits, válido só para aquele nó e aquela execução). **Nenhuma requisição é atendida sem token válido.** `reply` só é aceito se vier do destinatário original do `ask`. No M5, um helper nativo passa a criar o pipe com DACL explícita só para o usuário e o SYSTEM, e com `PIPE_REJECT_REMOTE_CLIENTS`.

7. **Fora do MVP [D].** Ficam para a Fase 2: o modo headless (`claude -p --input-format stream-json`), como tipo de nó "worker", e a entrega pelo hook `Stop` com "continue com este texto" (E2). O headless esconde o terminal, e o hook `Stop` deixa a mensagem invisível como prompt; os dois contrariam o requisito de PTY real com intervenção humana.

## Evidências

Probes descartáveis executados em 2026-11-25, no Windows 11, com Node 24.21, node-pty 1.1.0 (prebuild win32-x64) e Claude Code 2.1.301:

| Probe | Resultado |
|---|---|
| P1 — ConPTY | PowerShell lançado num ConPTY; um comando injetado foi executado e a saída lida. [F] |
| P2 — barramento simulado | Três `ask` concorrentes para o mesmo destino foram enfileirados e entregues um por vez a cada `Stop`; cada um recebeu a **sua** resposta via `reply`. Um corpo hostil (`ESC[201~` + `\r` + `rm -rf /`) chegou como uma linha inerte. [F] |
| P3 / E1 — Claude Code real | Telas de primeiro uso (tema e aviso de segurança) → `SessionStart` 4,7 s → paste + Enter 6,2–6,6 s → `UserPromptSubmit` com o prompt completo 6,9 s → `Stop` 8,4 s, com `last_assistant_message` igual ao nonce pedido. Hooks passados só por `--settings`. [F] |
| P4 / E3 — skill por plugin | Com `--plugin-dir`, a skill apareceu como `regente:regente` e o corpo foi lido; sem a flag, a resposta foi `NONE`. Testado em `-p`. [F] O modo interativo usa o mesmo carregador [I, baixo risco]. |
| P5 / E6 — ACL do pipe | Pipe do Node com SDDL `D:(A;;FR;;;WD)(A;;FR;;;AN)(A;;FA;;;SY)(A;;FA;;;BA)(A;;FA;;;<usuário>)`: **Todos e Anônimo podem ler**; escrever é só para dono, Administradores e SYSTEM. [F] |

## Consequências

**Positivas**
- A resposta é exata e completa (texto do `reply`) e vem correlacionada por id. Não há raspagem de tela no caminho feliz.
- Mensagens que chegam durante o trabalho esperam na fila. Nada colide com o TUI nem com o humano digitando.
- O humano vê no terminal exatamente o que o agente recebeu e pode intervir a qualquer momento.
- Funciona com qualquer CLI que rode comandos de shell. Os hooks só melhoram a precisão no Claude Code.
- Timeout do chamador não perde mensagem: a resposta tardia chega depois pelo inbox.
- Nenhuma alteração na configuração global do usuário.

**Negativas e custos**
- **Dependência das CLIs:** os nomes e campos dos hooks, `--settings` e `--plugin-dir` são interfaces do Claude Code que podem mudar. Mitigação: adaptador isolado, testes de contrato `@real` e fallback genérico sempre disponível.
- **Telas de primeiro uso:** o adaptador precisa reconhecer as telas de tema e de aviso de segurança. Diálogos de confiança de pasta e de login **nunca** são aceitos automaticamente; o nó vai para `waiting_input`.
- **Estado genérico impreciso:** em CLIs sem hook, a detecção de `idle` é heurística (E4). Estado `unknown` vai para a fila de atenção.
- **Pipe padrão do Node amplo demais:** até o helper do M5, a proteção depende do token. Um usuário local diferente pode abrir o pipe para leitura e ocupar instâncias, mas não consegue executar nada.
- **Skill do agente:** o nome tem prefixo de plugin (`regente:regente`), o que precisa constar na skill e na documentação.
- **Dependência da skill:** o agente precisa seguir a skill e rodar `reply`. Quando não roda, a resposta inferida cobre o caso, marcada como tal na UI.

## Alternativas rejeitadas

- **Só (a), injeção + raspagem de tela:** respostas truncadas em TUIs que redesenham, sem correlação, sem fila. Rejeitada como mecanismo principal; continua só como fallback para inferir a resposta.
- **Só (c), headless/SDK do Claude Code:** estruturado e confiável, mas sem terminal visível, sem intervenção humana e preso a um fornecedor. Adiado para a Fase 2 como nó "worker".
- **MCP:** viola a restrição de não depender de MCP e exigiria suporte em cada CLI.
- **Instalar a skill globalmente em `~/.claude/skills`:** afeta todas as sessões do usuário, inclusive fora do Regente. Rejeitada a favor de `--plugin-dir`.
- **TCP em `127.0.0.1` em vez de named pipe:** qualquer processo local conecta, e firewalls e antivírus interferem. Fica reservado para WSL (E5) e remoto, sempre com token.

## Pendências que podem reabrir esta decisão

- **E2:** se a entrega via hook `Stop` se mostrar melhor que a injeção, a regra de entrega muda, mas o barramento não.
- **E4:** se a heurística genérica falhar demais, `regente status idle` passa a ser obrigatório no bootstrap das CLIs sem hook.
- **E5:** WSL pode exigir um transporte TCP com token.
- **Recusa de clientes remotos pelo libuv** (`PIPE_REJECT_REMOTE_CLIENTS`): não verificada. Se ausente, o helper nativo sobe do M5 para o M2.
