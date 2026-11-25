# Prompt de planejamento: reconstruir um sistema equivalente ao Maestri

> Cole tudo abaixo da linha em uma sessão nova do Claude Code (de preferência em modo plano).
> Base: análise de themaestri.app/pt-br (home, docs, changelog, Wire, Remote, Box), versão 0.61.1.
> Aviso: a análise vem do site público (marketing + docs). Detalhes de implementação interna (ex.: como exatamente um agente "digita" no terminal do outro) são inferidos, não documentados.

---

## PAPEL

Você é um arquiteto de software sênior e líder técnico. Quero que você **planeje** (ainda não implemente) a construção de um produto próprio, equivalente em função ao Maestri: um **canvas infinito que orquestra vários agentes de IA de código (Claude Code, Codex, OpenCode, qualquer CLI), onde cada agente roda em um terminal real, pode conversar com os outros, e eu consigo administrar todos os chats e comunicações num só lugar**.

Quero que **você, Claude**, seja um dos agentes conectáveis: eu abro o sistema, você é executado como um nó e consegue enviar mensagens a outros agentes, ler as respostas, criar/recrutar novos agentes e acompanhar tudo.

Não copie nome, marca, código, assets ou textos do Maestri. O objetivo é replicar **capacidades**, com identidade e código próprios. Dê ao produto um nome provisório (ex.: "Regente") e use-o em todo o plano.

## O QUE O PRODUTO ORIGINAL FAZ (resumo da análise)

1. **Workspaces**: projeto com diretório, ícone e layout salvo; grátis = 1, pago = ilimitados. "Spaces" agrupam workspaces locais e de outras máquinas.
2. **Canvas infinito** (zoom, pan, desenho à mão, setas, Mermaid, LaTeX, tabelas) com render acelerado por GPU.
3. **Nós de terminal**: PTY real por nó, com preset de agente (Claude Code, Codex, OpenCode, shell, CLI customizada via JSON). Nome, ícone, cor, tema, fonte. Múltiplas contas por agente (ex.: pessoal/trabalho); chaves no cofre do SO.
4. **Conexões ("cordas")** entre nós: terminal↔terminal, terminal↔nota, terminal↔portal, nota↔nota, entre workspaces e entre máquinas ("Nome @ Workspace"). Ao conectar, o sistema **instala uma skill/instruções de comunicação no agente**, independente de qual CLI ele seja.
5. **CLI própria (`maestri`)** que os agentes chamam por dentro do terminal: `recruit`, `ask`, `check`, `say`, `dismiss`, `notify`, `note ...`, `floor ...`, `portal ...`, `computer ...`, `band`, `arrange`, `preset`, `partitura`. **Sem MCP**: o agente só precisa saber rodar comandos de shell.
6. **Responsabilidades (roles)**: instruções reutilizáveis (Líder, Dev, Revisor, Testador) injetadas via `CLAUDE.md`/`AGENTS.md` em subdiretório + sidecar `role.json`.
7. **Modo Maestro**: um agente líder recruta, configura, conecta e dispensa outros agentes sozinho (skill `maestri-manager`).
8. **Bandas**: agrupam terminais em um nó; conectar à banda conecta todos os membros.
9. **Partituras**: arranjos salvos e exportáveis (terminais + comandos de init, roles, notas, portais, conexões) em JSON; importar executa comandos, então exige confiança/assinatura.
10. **Chat por terminal** ("Maestri Chat"): interface de chat sobre o terminal, 7 threads por terminal, markdown, anexos, menções a outros agentes. **Compositor de prompts** com `@` (menciona nó conectado) e `$` (prompts salvos).
11. **Notas markdown** no canvas, lidas/escritas por agentes via CLI; fichários (pilhas).
12. **Portais**: navegador embutido isolado por nó, controlável por um agente conectado (clicar, digitar, screenshot, JS, DOM, console, viewport); Modo Design (desenhar sobre a página e enviar o recorte). Portais de dispositivo: simulador iOS, emulador Android, celular real, lendo a árvore de acessibilidade.
13. **Computer Use**: agente controla apps do desktop em segundo plano, com permissão por app (negar / permitir / 1 hora), parada de emergência (Esc x3), helper separado com permissões de acessibilidade/gravação de tela.
14. **Andares (floors)**: cópia isolada do workspace via `git worktree` em branch própria (copy-on-write quando o FS permite), hooks Setup/Run/Teardown, status publicado pelos agentes (working/blocked/review/done), "pousar" por merge local ou PR (`gh`/`glab`).
15. **Rotinas**: prompts agendados para terminais, encadeáveis (`&&`), cada passo só após o anterior terminar.
16. **Ambientes**: workspace rodando local, SSH, Docker, sandbox ou runtime custom; tmux para sessões persistentes (agente sobrevive ao fechar o app).
17. **Atenção**: indicador quando o terminal para de produzir saída; atalho para pular ao próximo; notificação do SO.
18. **Uso dos agentes**: anéis de limite de plano (janela de 5 h/semana) lidos via CLI de cada agente.
19. **Remoto**: protocolo "Wire" (HTTPS/WSS na porta 7434, TLS autoassinado com pin de SPKI SHA-256, pareamento por código de 6 dígitos/5 min, token Bearer, papéis owner/guest, feed WebSocket por workspace + stream de bytes do PTY, capabilities anunciadas em `/api/info`), clientes mobile (iOS/Android) e uma edição **headless para Linux (Box)** que roda em VPS.
20. Privacidade: zero telemetria, sem conta obrigatória, config em JSON, notas em Markdown, dados em `~/.maestri/`.
21. Modelo comercial: freemium (1 workspace) + compra única Pro + licença por assentos.

## O QUE EU QUERO (escopo do meu produto)

**Prioridade absoluta (MVP): "hub de agentes que conversam".**
- Abrir vários terminais/agentes (Claude Code como primeiro suportado) lado a lado, cada um com PTY real.
- Conectar agentes entre si e enviar mensagens de um para o outro **com resposta de volta** (request/response correlacionado), com fila quando o destino está ocupado.
- Uma CLI própria que os agentes executam por dentro do terminal, mais uma **skill do Claude Code** gerada automaticamente ao conectar.
- Painel único com todas as conversas/threads, histórico persistido, busca e menções entre agentes.
- Eu (humano) posso intervir em qualquer terminal e ver o estado de todos de relance (ocupado, ocioso, bloqueado, esperando input).
- Claude (esta sessão) pode ser conectado como nó e orquestrar os demais (recrutar, delegar, coletar resultados, dispensar).

**Fase 2:** canvas infinito visual, notas, roles, bandas, partituras, floors com git worktree, rotinas.
**Fase 3:** portais de navegador, computer use, ambientes SSH/Docker, mobile/remoto, Box headless.
**Fora de escopo por ora:** simuladores/dispositivos físicos, assistente on-device, licenciamento/pagamento.

## RESTRIÇÕES E PREFERÊNCIAS

- Sistema operacional principal: **Windows 11** (PowerShell), com portabilidade desejada para macOS/Linux depois. WSL deve funcionar.
- Prefiro stack que eu consiga manter sozinho. Compare **pelo menos duas** opções (ex.: Electron/Tauri + TypeScript + xterm.js + node-pty, versus app nativo) e recomende uma, com justificativa (esforço, performance do canvas, suporte a PTY no Windows/ConPTY, empacotamento).
- Dados locais em JSON/Markdown legível, sem telemetria, sem conta obrigatória.
- Segurança desde o início: tokens/credenciais fora dos arquivos de projeto, partituras e comandos importados exigem confirmação, permissão por ação sensível, modo somente leitura para convidados remotos.
- A comunicação entre agentes deve ser **agnóstica de CLI** e **não depender de MCP**.

## O QUE VOCÊ DEVE ENTREGAR NO PLANO

1. **Visão e princípios** em meia página, mais os casos de uso de ponta a ponta (ex.: "Líder recruta Dev + Revisor, delega tarefa, coleta resposta, encerra").
2. **Arquitetura**: diagrama de componentes (UI/canvas, gerenciador de PTY, barramento de mensagens, CLI, gerador de skills/roles, armazenamento, servidor remoto) e fluxo de dados. Defina o protocolo de mensagens (envelope, ids de correlação, ack, timeout, fila, estados do agente).
3. **Mecânica de comunicação entre agentes**, decidida e justificada. Avalie as alternativas: (a) injetar texto no PTY do destino e ler a saída, (b) CLI que fala com um daemon local por socket/named pipe e entrega via hook/arquivo, (c) uso de recursos nativos do Claude Code (hooks, subagents, `--resume`, modo headless/SDK). Aponte riscos: detectar "agente terminou", saída ANSI, mensagens que chegam durante o trabalho, prompt injection entre agentes.
4. **Modelo de dados** (workspace, nó, conexão, thread, mensagem, role, partitura, floor, rotina) com esquemas JSON.
5. **Especificação da CLI** (comandos, flags, códigos de saída, exemplos) e **da skill** que será instalada no agente.
6. **Modelo de segurança e permissões**, incluindo ameaças (agente malicioso, partitura maliciosa, injeção via conteúdo de página/arquivo, vazamento de token) e mitigações.
7. **Roadmap em fases** (MVP, 2, 3) com marcos testáveis, estimativa de esforço relativa e **ordem de construção** que entregue valor em dias, não meses.
8. **Estratégia de testes**: PTY simulado, testes de protocolo, e um cenário de aceitação em que dois agentes Claude Code conversam e resolvem uma tarefa.
9. **Riscos, incógnitas e decisões que dependem de mim**, em lista curta.
10. **Estrutura de repositório sugerida** e primeiras 10 tarefas concretas para começar.

## COMO TRABALHAR

- Entre em modo plano. **Não escreva código de produto nesta etapa**; só o plano e, se ajudar, pequenos protótipos descartáveis para validar riscos (ex.: provar que um processo consegue injetar texto no PTY de outro e detectar a resposta no Windows).
- Se algo for crítico e ambíguo, faça **no máximo 5 perguntas objetivas** no começo, com sua recomendação padrão em cada uma, e siga com a recomendação se eu não responder.
- Seja direto: recomende, não faça listas exaustivas de opções. Marque claramente o que é **fato da análise**, o que é **inferência** e o que é **decisão sua**.
- Ao final, entregue o plano em um arquivo `PLANO.md` no repositório e um resumo de 10 linhas.
