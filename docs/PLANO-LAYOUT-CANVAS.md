# Plano: layout do Regente parecido com o do Maestri

Data: 2026-11-26. Complementa o PLANO.md (que reservava o canvas para a Fase 2) e o antecipa.
Legenda: **[F]** fato observado · **[I]** inferência · **[D]** decisão proposta.

## 1. Estado atual do projeto [F]

Git limpo, 8 commits, M1 concluído (tarefas 1 a 10). Funciona de ponta a ponta: daemon com PTY, espelho de tela, barramento de mensagens, máquina de estados, CLI `regente`, adaptador e skill do Claude Code, janela Electron.

A janela (`apps/desktop/src/renderer/`, ~680 linhas, TypeScript puro, sem framework):

- Barra superior com formulário "Adicionar" (nome, tipo, pasta, modelo) e indicador de conexão.
- **Grade** de painéis de terminal (xterm) com contorno na cor do estado e cabeçalho (ponto, nome, tipo, pasta, estado, "Parar").
- **Coluna fixa à direita** (380 px) com a lista de mensagens e um compositor (Perguntar / Avisar).
- Tema escuro azulado único (`#0f1115`), fonte do sistema.

O que **não existe** e o layout do Maestri exige:

| Falta | Onde pesa |
|---|---|
| Posição/tamanho de nós e viewport salvos | `UiNode` não tem posição; `workspace.json` só tem "layout: grade" no plano |
| Conexões como dado (quem fala com quem) | o diretório do barramento hoje deixa todos falarem com todos; não há aresta |
| Notas, formas, desenho | não há tipo de nó além de terminal |
| Workspaces e andares na UI | o daemon é de uma raiz só |
| Framework de UI e build de renderer | o renderer é `app.ts` + esbuild; sem React/Vite |

O motor (daemon, protocolo, CLI) não precisa mudar para a primeira etapa. A mudança é quase toda no `apps/desktop` e em dois campos novos no protocolo.

## 2. Anatomia da referência (capturas públicas do site) [F]

Vi cinco imagens oficiais de recurso (canvas, conexões, compositor, portais de dispositivo, formas). Não tenho acesso ao app, então tudo abaixo vem de marketing, não de uso real.

1. **Janela única, canvas ocupando tudo.** Sem coluna lateral de mensagens. O conteúdo é o canvas.
2. **Canvas claro com grade de pontos/quadriculado suave**; também existe versão escura (grade escura, janelas de terminal escuras).
3. **Barra de ferramentas flutuante no topo, centralizada**: seta (selecionar), terminal, nota, anexo/arquivo, `Aa` texto, lápis (desenho). Em outra captura há também portal (globo) e mais ícones, e uma segunda barrinha de ações do nó selecionado.
4. **Canto superior esquerdo**: botão de barra lateral + seletor do workspace/andar atual (ex.: "App", "Floors"). Canto superior direito: ícones de painéis (`{}`, `</>` com menu, compartilhar, `>>`).
5. **Trilho vertical de ícones coloridos à esquerda** (lista de workspaces/andares), visível na captura de andares.
6. **Canto inferior direito**: controle de zoom (`−  36%  +`) e botão de enquadrar tudo. Canto inferior esquerdo: indicador de andar/branch.
7. **Nós de terminal como "janelas"**: cantos arredondados, sombra suave, barra de título pequena com ícone do agente + nome, rodapé com a pasta de trabalho e ícone. Nó selecionado = contorno **azul tracejado**.
8. **Conexões**: linha **tracejada curva** entre nós; azul e destacada quando ativa; cinza quando ociosa. Setas/formas desenhadas à mão e diagramas (Mermaid) convivem no mesmo canvas.
9. **Notas adesivas amarelas** (monoespaçadas) no canvas, ligáveis a agentes.
10. **Compositor de prompt flutuante** sobre o terminal, com "chips": menção a agente (`Claude Refiner`), a nota, imagem inline, ações "New Note"/"New Portal", botão azul redondo de enviar. Visual de cartão bege/branco arredondado.
11. **Portais** (navegador/dispositivo) como nós com moldura do aparelho.
12. Tipografia **Geist** no site; app com tipografia de sistema (SF no Mac) e terminal monoespaçado.

## 3. Decisões de design [D]

1. **Canvas é a tela principal; a grade e a coluna de mensagens deixam de ser o layout.** A grade fica como atalho "Organizar" (auto-arranjo), não como modo.
2. **Mensagens entre agentes saem da coluna fixa** e viram (a) a própria **aresta animada** no canvas, com um selo de contagem/estado, e (b) um **painel de conversas** que abre sob demanda (o botão `{}`/painel do canto direito). Isso preserva o M3 do plano (painel de threads) sem ocupar a tela.
3. **Biblioteca do canvas: `@xyflow/react` (MIT)**, como o PLANO.md já previa. Nós customizados para terminal, nota, portal; arestas customizadas tracejadas. Desenho livre com `perfect-freehand` em camada própria. **tldraw está fora** (licença).
4. **React + Vite entram agora** (o PLANO.md §687 já dizia que entrariam "quando a UI crescer"). O build atual com esbuild passa a ser Vite só para o renderer; o resto do monorepo não muda.
5. **Tema com tokens e dois temas (claro e escuro)**, escolhidos pelo sistema, com chave manual. O claro com grade de pontos é a cara do Maestri; o escuro atual é a base do que já existe.
6. **Moldura da janela**: no Windows, janela sem moldura com `titleBarOverlay` e botões nativos do Windows. **Não** desenhar semáforo vermelho/amarelo/verde do macOS: não é nativo aqui e seria cópia de aparência, não de função.
7. **Identidade própria**: mesma estrutura e comportamento, mas ícones, cores de marca, textos e tipografia nossos (não usar `app-icon` nem imagens deles). Fonte: Geist é livre (OFL), pode ser usada.
8. **Terminais no zoom**: só nós visíveis com zoom alto usam xterm vivo; os outros viram miniatura estática do espelho headless (já previsto no PLANO §217; o limite de ~16 contextos WebGL [I] faz disso requisito).

## 4. Risco técnico principal, a validar antes de tudo [I]

**xterm.js dentro de um container escalado por CSS** (o zoom do canvas aplica `transform: scale`). Pode quebrar a seleção com mouse, o posicionamento do cursor/IME e a medição do `fit`. Isso é conhecido em teoria, mas **eu não testei neste projeto**. Por isso a etapa L0 é um protótipo descartável.

Plano B se falhar: zoom semântico. Em vez de escalar o xterm, mudar `fontSize` e tamanho do nó, mantendo escala 1 dentro do terminal; abaixo de ~50% troca para miniatura.

### Resultado da L0 (2026-11-26) [F, medido]

Protótipo descartável em `proto/l0/` (xyflow 12.12 + xterm 6.0, Electron real via Playwright, eco local no lugar de PTY). Cada caso digita, arrasta o mouse para selecionar `CDEFGHIJK` (esperado exato), gira a roda sobre o terminal e checa se o nó se moveu. Zoom 0,5 / 1 / 1,5, renderizador DOM e WebGL.

| Abordagem | Zoom 1 | Zoom 0,5 | Zoom 1,5 | Veredito |
|---|---|---|---|---|
| **A. xterm dentro do nó escalado** (padrão do xyflow) | seleção certa | selecionou `BCDE` | selecionou `DEFGHIJKLMNOP` | **Quebra.** O xterm calcula a célula pelo mouse sem descontar o `scale`; seleção sai errada em qualquer zoom diferente de 1 (DOM e WebGL iguais) |
| **B. Camada overlay** (xyflow desenha só a janela; o xterm fica fora do transform, em pixels de tela; o zoom muda só `fontSize`) | certa | certa | certa | **Passa.** Seleção exata, digitação ok, cols/rows constantes (66×19 DOM, 72×19 WebGL), roda e arrasto não movem o nó nem dão zoom |

Também passou nos dois renderizadores: digitar, `nodrag nowheel nopan` impedindo arrasto/zoom do canvas sobre o terminal, e nenhum erro de página.

**Decisão [D]: abordagem B.** O "zoom semântico" que citei como plano B no §4 é a solução, não o plano B. Consequências para L1 e L2:
- O nó do xyflow é só a moldura (título, rodapé, selecionado tracejado). O terminal é um componente-irmão numa camada absoluta acima do canvas, posicionado por `viewport.x/y/zoom` e pela posição/tamanho do nó.
- cols/rows são fixos por nó e só mudam quando o usuário **redimensiona o nó** (aí sim `fit` + `pty.resize`). Zoom nunca redimensiona o PTY.
- Abaixo de ~50% (a definir) troca para miniatura estática; WebGL só nos visíveis.
- Terminais ficam sempre acima de notas/desenho (um terminal não pode ser coberto por um desenho).
- O que **não** testei: PTY real do daemon por trás (só eco local), IME/acentos compostos e colar, arrasto do nó com a camada em movimento (latência de acompanhar o viewport durante pan rápido) e muitos terminais ao mesmo tempo. Entram como critérios de L2.
- Pequeno efeito visual: cantos inferiores do terminal ficam retos contra a moldura arredondada; resolvido com `border-radius` e `overflow: hidden` na camada.

## 5. Etapas

Cada etapa termina com algo visível e um critério testável. Ordem pensada para ver o "visual Maestri" cedo e deixar o difícil (persistência, desenho) para depois.

| Etapa | Entrega | Pronto quando |
|---|---|---|
| **L0 — Protótipo de risco** (descartável, 1 dia) | Página com xyflow + 2 nós com xterm real (um ligado a um PTY do daemon), zoom e pan | Selecionar texto, digitar, redimensionar e colar funcionam a 50%, 100% e 150% de zoom. Decide entre escalar e "zoom semântico" |
| **L1 — Casca e tema** | Vite + React no renderer; tokens claro/escuro; janela sem moldura com overlay; canvas de grade de pontos; barra flutuante superior (seta, terminal; outros desabilitados); zoom inferior direito; seletor de workspace superior esquerdo (por ora fixo) | Captura do app lado a lado com a referência: mesma disposição de elementos nos 4 cantos e no topo. Sem formulário "Adicionar" na barra |
| **L2 — Nós de terminal** | Nó-janela: título com ícone/nome, rodapé com pasta, selecionado = tracejado azul, arrastar e redimensionar, estado (cor/pulso) no título em vez de contorno grosso; criar terminal pelo botão da barra com popover (tipo, nome, pasta, modelo) | Criar 3 agentes pelo canvas, arrastar, redimensionar, cada terminal encaixa no tamanho (PTY recebe `pty.resize`) |
| **L3 — Conexões como dado** | Arrastar de um nó a outro cria aresta tracejada curva; aresta guarda `from/to`; ativa (azul, animada) enquanto há `ask` pendente entre os dois; clicar na aresta abre as mensagens dela | Protocolo ganha `connection.add/remove`; barramento **recusa** `ask` entre nós sem conexão (decisão: ver pergunta 1 abaixo). Teste: Líder só fala com quem está ligado |
| **L4 — Persistência do layout** | `workspace.json` guarda posição, tamanho, viewport e conexões; restaura ao abrir; mudanças vão ao daemon (fonte única) | Fechar e abrir o app devolve o mesmo canvas, inclusive com o zoom e a posição |
| **L5 — Compositor flutuante e painel de conversas** | Compositor sobre o terminal selecionado com `@` (chip de menção a agente conectado) e botão azul de enviar; painel lateral deslizante com as threads (ex-coluna de mensagens), aberto pelo ícone do canto direito | Enviar pergunta de um nó a outro pelo compositor; menção vira chip; painel mostra o mesmo histórico de hoje |
| **L6 — Notas e desenho** | Nota adesiva amarela (markdown simples, lida/escrita por CLI), seta e forma livres com `perfect-freehand`, texto `Aa` | Nota conectada a um agente é legível por `regente note` (depende da CLI; comandos de nota entram aqui) |
| **L7 — Workspaces e andares** | Trilho vertical de ícones, seletor superior, "Organizar" automático, atalho "enquadrar tudo" | Trocar de workspace sem parar os agentes; andar = worktree do git; reabrir volta no mesmo workspace |

### Resultado da L1 (2026-11-26) [F]

Feita. O renderer virou React + `@xyflow/react` (TypeScript sem framework saiu: `app.ts` → `main.tsx`, `App.tsx`, `TerminalNode.tsx`, `Toolbar.tsx`, `ChatPanel.tsx`, `session.ts`, `theme.ts`, `Icon.tsx`).

- Canvas com grade de pontos ocupando a janela; temas claro (padrão do sistema) e escuro, com tokens em `styles.css` e paleta própria do xterm para o claro.
- Janela sem moldura (`titleBarStyle: 'hidden'` + `titleBarOverlay` no Windows/Linux); cor dos botões nativos acompanha o tema por IPC (`regente:theme`).
- Barra flutuante no topo: selecionar e terminal funcionam; nota, anexo, texto, desenho e portal aparecem desabilitados ("Em breve"). O formulário "Adicionar" virou um popover do botão terminal.
- Workspace fixo no canto superior esquerdo; conversas, tema e conexão no direito; zoom (enquadrar, −, %, +) no inferior direito.
- Terminais já usam a abordagem B da L0 (moldura no xyflow, xterm na camada de tela); por isso parte da L2 (nó-janela com título/rodapé, selecionado tracejado, arrastar pelo título) já veio junto. Falta da L2: redimensionar o nó e os critérios ainda não testados da L0.
- A coluna de mensagens virou painel deslizante (botão de conversas), com o mesmo conteúdo.

Desvio do plano: **esbuild em vez de Vite**. O build já usava esbuild e ele resolve JSX e CSS; Vite só traria servidor de desenvolvimento, que não é preciso agora.

Verificado: `pnpm check` (lint, tipos, 278 testes) e `pnpm test:e2e` (agente simulado: terminal ao vivo, cor do estado, rascunho, pergunta respondida pelo painel) passaram; capturas com 3 agentes no claro e no escuro com zoom 59%, moldura e terminal alinhados (diferença ≤ 1,2 px, a borda de 1 px). **Não verificado:** o M1 com Claude Code real na janela nova (`REGENTE_REAL_CLAUDE=1`) e os botões nativos da janela, que não aparecem nas capturas do Playwright.

### Resultado da L2 (2026-11-26) [F]

Feita. Nós redimensionáveis pelas alças (só no selecionado; mínimo 320×200). O tamanho do PTY sai de uma medida em escala 1 (independe do zoom) e vai ao daemon 120 ms depois que o arrasto para.

Critérios pendentes da L0, medidos no Electron real (scripts de medição fora do repositório; o essencial virou e2e e teste de unidade):

| Critério | Resultado |
|---|---|
| PTY real por trás | PowerShell (preset Terminal): `$Host.UI.RawUI.WindowSize` foi de 71×19 para 97×27 ao redimensionar e ficou 97×27 com zoom em 80% |
| Acentos e colar | `ação-çãõé` digitado e `colado-ñü` colado (evento de colar) chegaram certos ao PowerShell. Composição com tecla morta de verdade (´ + a) não dá para simular no Playwright: **não testada** |
| Pan rápido | Moldura e terminal ficaram a ≤ 1 px um do outro em todos os quadros de um arrasto do canvas |
| 12 terminais | Pan: 16,7 ms por quadro (60 fps). Zoom animado: era p95 100 ms / máx. 134 ms; **corrigido** para p95 33–50 ms / máx. 67–100 ms |

Dois problemas achados e corrigidos:
- **Zoom travando com muitos terminais.** Trocar a fonte de todos os xterm a cada quadro custa caro. Agora, durante o zoom, o terminal é só escalado por CSS; 150 ms depois de o zoom parar, a fonte é trocada uma vez e a escala volta a 1 (e com ela a seleção exata do mouse). O pico que resta é esse quadro de troca.
- **Nós sobrepostos.** A camada dos terminais fica acima de todo o canvas, então o terminal de um nó de trás aparecia por cima da moldura do nó da frente. Agora cada terminal segue a ordem do xyflow (o selecionado vem para a frente) e ganha um `clip-path` com buracos onde há nós na frente (inclusive o contorno do selecionado). O recorte vale também para o mouse. Regra em `canvas-layout.ts`, com teste de unidade.

E um bug: as alças de redimensionar não respondiam porque uma classe CSS minha (`.handle`, das futuras conexões) tinha o mesmo nome de uma classe do xyflow; renomeada para `.conn-handle`.

Verificado: `pnpm check` (281 testes) e `pnpm test:e2e` (novo teste: redimensionar aumenta as linhas do terminal, zoom não muda, moldura e terminal alinhados). **Não verificado:** tecla morta real, M1 com Claude real e miniaturas abaixo de ~50% de zoom (não foram necessárias para o desempenho com 12 terminais; ficam para quando houver muitos mais).

### Resultado da L3 (2026-11-26) [F]

Feita, com a decisão da pergunta 1: **a ligação é a permissão**. No app, só agentes ligados conversam; o humano continua falando com todos. Testes, a demonstração da CLI e o `Daemon` sem a opção seguem sem a regra.

- O barramento já tinha a regra pronta e desligada (`StaticDirectory({ requireConnections })`, erro `not_connected`). O app agora liga (`packages/daemon/src/main.ts`).
- Daemon: `connect`/`disconnect`/`connections` e aviso de mudança. Protocolo da UI: `connection.add`/`connection.remove`, `connections` na assinatura e na notificação, `connectionsRequired` no `ui.hello`. Conexões vivem em memória (a L4 persiste).
- Canvas: bolinhas nas laterais de cada nó; arrastar de uma até outro nó liga. Aresta tracejada curva, cinza parada; **azul e andando** enquanto há pergunta em andamento entre os dois. Clicar na aresta abre o painel de conversas filtrado nesse par, com **Desligar**. Dica no rodapé quando há agentes e nenhuma ligação.
- Skill dos agentes: `regente list` mostra só os conectados; para falar com outro, pedir ao humano que ligue no canvas.

Verificado: `pnpm check` (284 testes; novo teste na ponte da UI cobre recusa sem ligação, humano livre, ligar, desligar e notificações; testes de unidade de par ativo e filtro) e `pnpm test:e2e` (novo: ligar arrastando, filtro do painel, desligar). No app, com dois terminais PowerShell e a CLI de verdade: sem ligação, `regente list` respondeu "no connected agents" e `regente ask` saiu com código 4, "alvo não conectado"; depois de ligar, código 0 e a aresta ficou ativa. **Não verificado:** M1 com Claude real (o teste agora liga Líder e Dev antes de perguntar).

### Resultado da L4 (2026-11-26) [F]

Feita. Fechar e abrir o app devolve o mesmo canvas.

- Antes, o daemon não guardava nós: ao reabrir, o canvas vinha vazio. Agora o app grava `workspaces/<ws>/workspace.json` (`packages/storage/src/canvas-file.ts`, esquema v1 com zod, gravação por arquivo temporário + rename). Ele guarda por nó id, nome, preset, pasta, modelo, sessão do Claude Code e posição/tamanho; guarda também as ligações e o enquadramento. Nada de token ou segredo.
- Ao subir, o daemon recria cada nó com o **mesmo id** (as threads e as ligações continuam valendo) e o mesmo nome. O Claude Code volta com `--resume <sessão>` se a conversa ainda existe em `~/.claude/projects/*/<sessão>.jsonl` (ou `CLAUDE_CONFIG_DIR`); senão, abre uma sessão nova em vez de falhar. Nó que não dá para recriar (preset que sumiu) vira aviso, e o resto abre.
- O que você para com × não volta ao reabrir; um agente que caiu sozinho volta. O desligamento do app grava antes de encerrar os agentes.
- A UI manda o layout ao daemon 400 ms depois de o arrasto, o redimensionamento ou o zoom parar (`layout.set`); o daemon grava 400 ms depois da última mudança. Ao abrir, a UI usa as posições salvas e volta ao enquadramento salvo em vez de enquadrar tudo.
- Só o app grava (`persistCanvas` em `regented`); testes e a demonstração da CLI não.

Verificado: `pnpm check` (290 testes; novos: arquivo do canvas, reabrir o daemon com nós, ligações, layout e enquadramento, nó parado que não volta, nó impossível que vira aviso, detecção da sessão do Claude) e `pnpm test:e2e` (novo: criar, ligar, arrastar e dar zoom, fechar, abrir na mesma pasta de dados; volta tudo, com posições a menos de 2 px). **Não verificado:** a retomada real de uma conversa do Claude Code (o caminho do arquivo da sessão é o que observei no Claude Code; o teste usa um arquivo falso). A tela do terminal não é restaurada: o agente recomeça, e só a conversa do Claude Code continua.

### Resultado da L5 (2026-11-26) [F]

Feita. O painel de conversas deslizante já vinha da L1 (com o filtro por ligação da L3); a novidade é o **compositor de prompt**.

- Abre pelo ícone de lápis no título do nó ou por **Ctrl+K** com o foco no terminal (o atalho não chega ao agente). Flutua sobre a parte de baixo do terminal, na camada de tela (fora do zoom), com cantos arredondados e botão azul redondo de enviar.
- **`@` menciona outro agente** e vira um chip. A lista mostra os outros agentes vivos, os ligados primeiro; filtra pelo começo do nome, sem diferenciar acento nem maiúscula; setas, Enter/Tab e clique escolhem. Agente ainda não ligado aparece como "liga ao enviar" (chip tracejado): ao enviar, o Regente liga os dois, porque sem ligação o agente não conseguiria falar com ele (L3).
- **Enviar** = colar o texto no terminal (respeitando o bracketed paste do TUI) e dar Enter 400 ms depois, como o adaptador do Claude Code já fazia. Chips viram `@Nome` no texto; Shift+Enter quebra a linha; colar no compositor entra só como texto.
- **Rascunho por terminal**: fechar (Esc ou clique fora) guarda o que estava escrito; reabrir no mesmo terminal devolve.
- Ficou de fora o `$` para prompts salvos (não há biblioteca de prompts ainda).

Verificado: `pnpm check` (292 testes; novos de unidade para o `@` e a lista de agentes) e `pnpm test:e2e` (novo: lista com ligados primeiro, filtro, chip "liga ao enviar", envio aparece no terminal do Líder, Líder e Dev ficam ligados, Ctrl+K no terminal do Dev, rascunho volta). **Não verificado:** com o Claude Code real (o envio usa o mesmo caminho de colar + Enter que o M1 já provou, mas pelo compositor não testei) e IME/tecla morta dentro do compositor.

### Resultado da L6 (2026-11-26) [F]

Feita. Desvio pedido por você: a nota **não é amarela**; segue o tema (branca no claro, preta no escuro), com título em maiúsculas e texto monoespaçado.

**Notas**
- Botão "Nova nota" cria a nota no meio da tela. Arrasta pelo cabeçalho; duplo clique no título renomeia; × apaga (com confirmação). Redimensionável quando selecionada. Rodapé mostra quem escreveu por último.
- Ligar uma nota a um agente usa as mesmas bolinhas das ligações entre agentes. **A ligação é a permissão**: o agente só vê, lê e escreve as notas ligadas a ele; o humano vê todas. Nota inexistente e nota não ligada dão o mesmo erro (não revela o que não é dele).
- CLI: `regente note` (lista as ligadas), `regente note read <título|id>`, `regente note write|append <título|id> [texto] [--stdin|--file]`. Texto começando com "- " (item de lista) é texto, não opção. Nova capacidade `note.write` vem no padrão dos agentes. A skill ensina os comandos.
- O que o agente escreve aparece na nota na hora (se você não estiver digitando nela); o que você digita vai ao daemon 400 ms depois de parar.
- Guardado: texto em `workspaces/<ws>/notes/<id>.md` (legível fora do app), título, lugar e ligações no `workspace.json`. Apagar a nota apaga o arquivo e as ligações dela.

**Desenho**
- Lápis com três formas (Livre, Seta, Retângulo) e "Aa" para texto. Traço livre com `perfect-freehand` (MIT). Esc volta a selecionar.
- Os desenhos ficam por baixo dos nós e acompanham pan e zoom. No modo selecionar, clicar num desenho o escolhe (acerto por geometria) e Delete apaga.
- Guardados no `workspace.json` (lista inteira, enviada 400 ms depois da última mudança).

Bugs achados pelo e2e e corrigidos antes de fechar: o título como campo ocupava o cabeçalho e impedia arrastar a nota; o traço era descartado ao soltar o mouse (ref zerado antes do uso); o campo de texto perdia o foco logo ao aparecer; e `regente note append Plano "- item"` era lido como opção.

Verificado: `pnpm check` (297 testes; novos: catálogo de métodos, notas na CLI com acesso só às ligadas, geometria do desenho) e `pnpm test:e2e` (novo: criar, renomear e ligar nota a um PowerShell; o agente lê e acrescenta pela CLI real e a nota atualiza; traço, seta e texto; escolher e apagar; tudo volta ao reabrir). **Não verificado:** com Claude Code real; tema escuro das notas só pela cor de fundo (não houve captura no escuro). **Atenção:** `pnpm desktop` só monta a CLI se ela faltar; depois de mudar a CLI, rode `pnpm build:cli` (aconteceu neste e2e).

### Resultado da L7 (2026-11-26) [F]

Feita. O daemon passou a ter **vários workspaces**, cada um com o próprio canvas; um **andar** é um workspace filho que trabalha numa cópia isolada do projeto (worktree do git).

**Workspaces**
- Trilho vertical à esquerda com um ícone colorido por workspace (iniciais) e os andares logo abaixo do pai (ícone de branch). Um pontinho mostra agente trabalhando (azul, pulsando) ou esperando você (âmbar). O botão de barra lateral do canto esquerdo esconde e mostra o trilho (lembrado entre aberturas). "+" cria um workspace (nome e pasta do projeto, opcional).
- O seletor do canto superior esquerdo mostra o aberto (num andar: `Pai / Andar` e o branch) e abre as opções: renomear, cor (8), pasta do projeto, novo andar, remover.
- Cada workspace tem seus agentes, notas, desenhos e enquadramento; trocar volta ao enquadramento de cada um. O mesmo nome de agente pode existir em dois workspaces. Ligações só dentro do mesmo workspace (o daemon recusa entre workspaces), e o `@` do compositor e o destinatário do painel só mostram agentes do workspace aberto.
- Os agentes dos outros workspaces **continuam rodando**: os nós ficam `hidden` no xyflow e o xterm fica montado com `visibility: hidden`, então a tela segue viva e trocar é instantâneo.
- Terminal novo sem pasta nasce na pasta do projeto do workspace (num andar, no worktree).
- Remover um workspace encerra os agentes dele e o tira da lista; conversas, notas e canvas ficam no disco. Não remove o único, nem um que ainda tem andares.
- Guardado: `workspaces.json` (lista, cores, pastas, andares e qual estava aberto) e um `workspaces/<ws>/workspace.json` por workspace. Quem já tinha um canvas da L4 continua com ele: vira o workspace "Regente".

**Andares**
- "Novo andar" (precisa da pasta do projeto num repositório git com pelo menos um commit) roda `git worktree add -b regente/<nome>` em `<raiz>/floors/<id>`, a partir do commit atual. Nome repetido ganha sufixo (`-2`). Pasta do projeto numa subpasta do repositório: o andar usa a mesma subpasta dentro do worktree.
- Remover o andar: recusa se houver mudanças não salvas no git (inclusive arquivos novos), para não perder trabalho; senão encerra os agentes e roda `git worktree remove` (tenta de novo por alguns segundos, porque no Windows a pasta fica presa logo depois de o processo sair). **O branch fica** no repositório.
- **Não há "juntar ao principal"**: o merge do branch do andar é com você, pelo git. Também não há andar de andar.

**Organizar e enquadrar**
- Botão **Organizar** (canto inferior direito): agentes em grade (até 4 colunas, na ordem de leitura, colunas alinhadas pelo maior), notas numa coluna à direita na ordem dos agentes a que estão ligadas; depois enquadra. Regra em `shared/arrange.ts`, com teste.
- **Shift+1** enquadra tudo (fora de campos de texto e terminais), além do botão.

Verificado: `pnpm check` (302 testes; novos: dois workspaces com nós, notas, desenhos, enquadramento e ligações que voltam ao reabrir no workspace aberto, ligação entre workspaces recusada, remover; andar com git de verdade, com branch, subpasta, sufixo, recusa com mudança e branch mantido; Organizar) e `pnpm test:e2e` (8 passaram; novos: criar workspace, agente escondido mas vivo, mesmo nome em dois, Organizar sem sobrepor, voltar ao primeiro com a tela viva, renomear e cor, reabrir no último aberto; andar pelo menu, terminal nascendo no worktree, remover apagando o worktree e mantendo o branch). Capturas claro e escuro conferidas. **Não verificado:** remover um andar com um Claude Code real rodando nele (o teste usa PowerShell); muitos workspaces com muitos terminais escondidos ao mesmo tempo (todos seguem montados). **Atenção:** numa das rodadas completas do e2e, o teste antigo das notas falhou uma vez ao ligar a nota ao terminal pelo mouse; não se repetiu em outras cinco rodadas.

L1 a L2 já dão a **aparência** do Maestri. L3 a L5 dão o **comportamento**. Quem quiser só "parecer", pode parar em L2 e ainda ter o hub funcionando.

## 6. Mudanças por pacote

- `apps/desktop`: reescrever o renderer (React + xyflow + tokens), trocar `BrowserWindow` para sem moldura com overlay, build Vite.
- `packages/protocol`: tipos de `layout` (posição/tamanho/viewport), `connection.*` e, depois, `note.*`. Nenhuma mudança nas mensagens atuais.
- `packages/daemon`: guardar layout e conexões; aplicar conexões como regra de entrega (L3); sem mudança no PTY, espelho ou estados.
- `packages/storage`: esquema de `workspace.json` com versão.
- `packages/cli`, `packages/skills`: só em L3 (listar apenas conectados) e L6 (notas).
- `e2e`: reaproveitar o harness Playwright; trocar os seletores do formulário/grade pelos do canvas e adicionar capturas de tela de referência por etapa.

## 7. Perguntas que dependem de você

1. **Conexão é regra ou só desenho?** No Maestri, só quem está ligado conversa (e a skill lista só os conectados). Recomendo igual: aresta = permissão. Isso é mudança de comportamento do barramento, não só de aparência.
2. **Claro, escuro ou os dois?** Recomendo os dois, claro como padrão visual de referência.
3. **Parar em L2 (só aparência) ou ir até L6?** Recomendo executar L0 e decidir com o resultado.

## 8. O que não foi verificado

- Só vi imagens de marketing. Atalhos, animações, comportamento de arrastar e detalhes finos de espaçamento exigiriam o app (ou os vídeos do site: `demo.mp4`, `feature-terminals.mp4`, `feature-chat.mp4`) e eu não os assisti.
- O risco do xterm sob `transform: scale` é inferência, por isso L0 vem primeiro.
