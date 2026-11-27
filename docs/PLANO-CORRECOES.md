# Plano: correções do canvas, portais, anexos, exportar e compartilhar

## Contexto

Depois da L7 (workspaces e andares) e do app empacotado, você listou o que falta para o uso real:
confiança do Claude Code pedida à toa, terminal que não some ao apagar, ligações só pelas laterais e
limitadas, criar terminal sem escolher o lugar, falta de navegador/celular/anexos, seleção múltipla,
exportar um modelo de canvas e compartilhar o canvas ao vivo com outra pessoa (inclusive ligando os
Claudes dos dois).

As perguntas sobre compartilhamento, celular e anexos ficaram sem resposta; o plano usa as opções
recomendadas (marcadas **[padrão]**). Dá para trocar qualquer uma antes da etapa correspondente.

Ordem: primeiro o que incomoda no uso diário (C1, C2), depois exportar (C3), portais (C4), anexos (C5)
e, por último, o compartilhamento ao vivo (C6), que é o maior e o de mais risco. Cada etapa termina com
commit num branch `canvas-cN`, como nas anteriores.

## C1. Terminais: confiança e apagar

**Confiança automática.** Hoje o adaptador só *detecta* o diálogo "Do you trust the files in this
folder?" (`packages/adapters/src/claude-code.ts:25`, tratado em `packages/daemon/src/state/runtime.ts:293`)
e o nó fica "esperando você".
- Ao criar um nó Claude Code pela UI (`Daemon.addClaudeCodeNode`, `packages/daemon/src/daemon.ts`),
  marcar a pasta como confiável na config do Claude Code antes de lançar: `<CLAUDE_CONFIG_DIR ou ~>/.claude.json`,
  `projects["<pasta>"].hasTrustDialogAccepted = true`, mexendo só nessa chave (ler, alterar, gravar
  por temporário + rename; se o arquivo não existir ou não for JSON válido, não tocar).
- Rede de segurança: nova regra de diálogo com `autoAnswer` no perfil (`packages/adapters/src/profile.ts`)
  só para o diálogo de confiança de nós criados pela UI: o runtime manda Enter (opção "Yes, proceed").
- **A verificar no início:** o nome exato da chave e o formato da pasta (barra, maiúsculas) no Claude Code
  instalado; testar com o Claude real.

**Apagar de verdade.** Hoje o × só encerra o processo e o nó fica cinza (`stopNode` marca `dismissed`).
- × vira **Remover**: encerra (se vivo) e tira o nó do canvas. Novo `node.remove` no protocolo da UI
  (`packages/protocol/src/ui.ts`), `Daemon.removeNode` (tira de `#nodes` e do layout, desfaz ligações,
  `directory.setAlive(false)`; as conversas continuam no disco) e notificação `node.removed`
  (`apps/desktop/src/renderer/session.ts`).
- Investigar por que o processo não morre com o diálogo de confiança aberto (`PtySession.kill` no
  Windows/conpty): matar a árvore de processos e esperar a saída com prazo; se não sair, remover mesmo assim.

## C2. Canvas: ligar de qualquer lado, várias ligações, criar no lugar, seleção múltipla

**Ligações.**
- Bolinhas nos quatro lados de terminais e notas (`TerminalNode.tsx`, `NoteNode.tsx`), e soltar em
  qualquer parte do nó liga (alvo = o nó todo).
- Aresta "flutuante" (tipo de aresta próprio): sai e chega pelo lado mais próximo entre os dois nós, em
  vez de sempre direita→esquerda (`App.tsx`, `edges`).
- **Várias ligações no mesmo item:** reproduzir primeiro num e2e (nota ligada a 3 agentes; agente a 2
  notas e 2 agentes). Suspeitas: a camada dos terminais (fora do xyflow) cobrindo as bolinhas, e
  `connectionRadius`. O daemon já aceita várias (`StaticDirectory.connect`).

**Criar no lugar escolhido.** Botão de terminal entra no modo "posicionar" (cursor de mira, Esc
cancela): clique = tamanho padrão, arrastar = retângulo. Aí abre o formulário (nome, tipo, pasta,
modelo) ancorado ali. `node.add` ganha `layout` opcional (`x, y, w, h`) e o daemon grava no layout
antes de avisar a UI. Mesmo modo para nota e, depois, portal e anexo (`Toolbar.tsx`, `tool-store.ts`).

**Seleção múltipla.**
- Arrastar no fundo com Shift (ou com a ferramenta Selecionar e Ctrl) desenha um retângulo; Ctrl+clique
  soma/tira. Arrastar um selecionado move o grupo. Hoje clicar no terminal força seleção única
  (`focus` em `App.tsx`): respeitar Ctrl/Shift.
- Delete/Backspace remove o que estiver selecionado (agentes com confirmação, notas, desenhos), usando
  `node.remove`, `note.remove` e a lista de desenhos.

## C3. Exportar e importar um modelo

- "Exportar workspace" no menu do workspace (`Workspaces.tsx`) gera um arquivo `.regente.json`:
  nome, cor, agentes (nome, tipo, modelo, papel, posição/tamanho), notas (título e texto), ligações,
  desenhos, portais (URL e aparelho) e anexos pequenos embutidos.
- **Sem nada pessoal:** sem pasta, sessão do Claude, conversas, tokens ou caminhos.
- "Importar" (no "+" do trilho): escolhe o arquivo, pergunta a pasta do projeto e cria um workspace
  novo com agentes novos, usando o Claude Code de quem importa (`Daemon.addWorkspace` + `addFromPreset`).
- Esquema com versão e zod em `packages/storage` (como `canvas-file.ts`); ids novos na importação.

## C4. Portal: navegador e modo celular **[padrão: navegador em modo celular]**

- Novo tipo de nó `portal` com barra de endereço, voltar/avançar/recarregar. Usa a tag `<webview>` do
  Electron na camada de tela, como os terminais (assim a sobreposição e o recorte da L2 continuam valendo).
  Sessão própria (`partition: persist:portal`), sem Node, sem preload. Liberar só esse caso em
  `will-attach-webview` (`apps/desktop/src/main/main.ts`), que hoje recusa tudo.
- Modo celular: aparelhos prontos (iPhone, Pixel, iPad) com moldura, tamanho de tela, user agent e toque;
  girar retrato/paisagem.
- Agentes ligados ao portal o controlam pela CLI: `regente portal <nome> open <url> | read | screenshot |
  click | type`. Caminho: daemon → ponte da UI → processo principal, que usa o `webContents` da webview.
  Só para agentes ligados (a regra da L3).
- Guardado no `workspace.json` (URL, aparelho); entra na exportação.
- Emulador Android de verdade fica fora desta etapa.

## C5. Anexos **[padrão: arquivos e páginas]**

- Botão Anexar (hoje desabilitado) e arrastar arquivos para o canvas criam um nó `anexo`: imagem,
  PDF (visualizador do Chromium), Markdown/texto/código com prévia. O arquivo é copiado para
  `workspaces/<ws>/attachments/`.
- Colar uma URL no canvas cria um portal com a página.
- Agentes ligados leem com `regente attach list | read <nome>` (texto, ou o caminho do arquivo).

## C6. Compartilhar ao vivo **[padrão: conexão direta com convite]**

É a maior etapa; antes dela escrevo um ADR curto (`docs/ADR-002-compartilhar.md`) com protocolo e
riscos.

- **Anfitrião:** "Compartilhar workspace" gera um convite (endereço, porta, token e impressão do
  certificado). O app abre um servidor WebSocket com TLS (certificado próprio, conferido pela impressão
  no convite). Funciona na mesma rede ou por VPN (Tailscale/ZeroTier). Sem servidor na nuvem.
- **Convidado:** "Entrar com convite" no trilho; o workspace remoto aparece no trilho com marca de remoto.
- **Papéis:** *ver* (só assina) ou *editar* (mexe em canvas, notas, ligações e desenhos).
  **[padrão]** Digitar nos terminais do anfitrião exige liberar terminal por terminal, porque isso
  executa comandos no computador dele.
- **Protocolo:** o mesmo JSON-RPC da ponte da UI, filtrado por papel e limitado ao workspace
  compartilhado. Telas dos terminais pelo mesmo `pty.snapshot`/`pty.data`. Presença: quem está conectado
  e o cursor de cada um.
- **Ligar os Claudes:** o editor pode pôr o próprio Claude (rodando no computador dele) no canvas do
  anfitrião. Ele vira um nó externo no barramento do anfitrião (`Daemon.addExternalNode` já existe), e as
  mensagens vão e voltam pela conexão. A regra de ligação vale igual.
- **Segurança:** o token expira; dá para revogar e expulsar; aviso visível enquanto compartilha; nada
  sai sem o anfitrião ligar o compartilhamento.

## Arquivos principais

- Protocolo: `packages/protocol/src/ui.ts` (`node.add.layout`, `node.remove`, portal, anexo, compartilhar)
- Daemon: `packages/daemon/src/daemon.ts`, `api/ui-server.ts`, `state/runtime.ts`; novos `portals.ts`,
  `attachments.ts`, `share/`
- Adaptador: `packages/adapters/src/claude-code.ts`, `profile.ts`
- Storage: `canvas-file.ts` (portais, anexos), novo `template-file.ts`
- CLI: `packages/cli/src/commands.ts` (`portal`, `attach`); skill: `packages/skills/src/regente-skill.ts`
- UI: `App.tsx`, `TerminalNode.tsx`, `NoteNode.tsx`, `Toolbar.tsx`, `Workspaces.tsx`; novos
  `PortalNode.tsx`, `AttachmentNode.tsx`, `FloatingEdge.tsx`
- Electron: `apps/desktop/src/main/main.ts` (webview, controle do portal, servidor de compartilhamento)

## Verificação

- Cada etapa: `pnpm check` e `pnpm test:e2e` com testes novos.
  - **C1:** criar Claude real numa pasta nova não pede confiança (`REGENTE_REAL_CLAUDE=1`); remover tira
    o nó mesmo com diálogo aberto.
  - **C2:** ligar por cima, por baixo e soltando no meio; uma nota ligada a 3 agentes; criar arrastando
    um retângulo; selecionar 3 itens com retângulo, mover e apagar.
  - **C3:** exportar, importar em outra pasta de dados, conferir que não há caminho nem sessão no arquivo.
  - **C4:** portal abre uma página local, modo iPhone muda o tamanho e o user agent; agente ligado lê o
    texto pela CLI.
  - **C5:** anexar imagem e PDF; agente lê o texto.
  - **C6:** duas instâncias na mesma máquina (`REGENTE_HOME` diferentes): convidado vê, edita a nota, é
    recusado ao digitar sem liberação, liga o próprio agente e troca mensagem com um agente do anfitrião;
    revogar derruba.
- Depois de cada etapa, reempacotar (`pnpm package`) e abrir o `.exe`.
- Registro do resultado de cada etapa em `docs/PLANO-LAYOUT-CANVAS.md`, como nas anteriores.

## Resultados

### C1 (2026-11-26) [F]

Feita.

- **Confiança:** ao criar um agente Claude Code pelo app, a pasta é marcada como confiável em
  `~/.claude.json` (ou `$CLAUDE_CONFIG_DIR/.claude.json`), em `projects["C:/…"].hasTrustDialogAccepted`,
  o mesmo que o diálogo grava. Só essa chave muda; arquivo ausente ou inválido não é tocado; pasta já
  confiável (ou dentro de uma) não é regravada. Só o app faz isso (`trustClaudeFolders` em `regented`);
  os testes não tocam no seu arquivo.
- **Desvio do plano:** não há resposta automática ao diálogo (a "rede de segurança"). Os diálogos do
  adaptador continuam nunca sendo aceitos sozinhos; se a marca falhar, o Claude pergunta como antes.
- **Remover:** o × agora remove o agente do canvas (encerra, desfaz ligações, esquece a posição, libera o
  nome; as conversas ficam no disco). Novo `node.remove` e notificação `node.removed`.
- **Por que ficava cinza:** o encerramento esperava o processo sair e desistia em 5 s (o Claude preso no
  diálogo não saía). Agora, se não sair na metade do prazo, força com `taskkill /T /F` na árvore (SIGKILL
  fora do Windows); e o nó sai da lista mesmo se o processo resistir.

Verificado: `pnpm check` e `pnpm test:e2e` (8 passaram; numa rodada anterior, logo depois do teste com o
Claude real, o compositor e o andar falharam uma vez e não se repetiram). Testes novos: confiança
(grava só a chave, não regrava, não cria arquivo, formato da chave), remover com processo preso, e no e2e
o × tirando agente e ligação. **Com o Claude Code real (2.1.301):** pasta nova pediu confiança; pasta
marcada não pediu. As entradas das pastas temporárias foram apagadas do seu `~/.claude.json` depois.

### C2 (2026-11-26) [F]

Feita.

- **Por que não ligava:** as bolinhas laterais do terminal ficavam no meio da altura, embaixo da camada do
  xterm (que fica por cima de todo o canvas) e só pegavam o clique na metade de fora. O mesmo valia para
  a bolinha de uma nota em cima de um terminal. Várias ligações no mesmo item sempre funcionaram no
  daemon; o problema era acertar a bolinha.
- **Agora:** bolinhas nos quatro lados (as laterais do terminal na altura do título); enquanto você arrasta
  uma ligação, o nó inteiro vira alvo e a camada dos terminais deixa o mouse passar, então soltar em
  qualquer parte do outro nó liga. O recorte dos terminais sob nós da frente ganhou 8 px de margem, para
  as bolinhas de quem está na frente não ficarem cobertas.
- **Aresta flutuante:** sai e chega pelo lado mais próximo entre os dois nós.
- **Criar no lugar:** terminal e nota entram no modo "posicionar" (dica no topo, Esc cancela). Clique =
  tamanho padrão a partir do ponto; arrastar = o retângulo. O formulário do terminal abre ali; a nota
  nasce na hora (`note.add` aceita `w`/`h`). Desvio do plano: `node.add` não ganhou `layout`; a janela
  guarda o retângulo até o nó chegar e o layout vai ao daemon pelo caminho de sempre (`layout.set`).
- **Seleção múltipla:** arrastar no fundo desenha o retângulo de seleção; Ctrl/Shift + clique soma ou tira
  (também clicando no terminal). Arrastar um selecionado move o grupo; Delete remove agentes e notas
  selecionados (uma confirmação para o grupo) e o desenho escolhido. **Mudança de hábito:** o canvas
  agora anda com o botão do meio, o direito ou Espaço + arrastar (a roda continua sendo zoom).
- **Dois consertos achados no caminho:** (1) a acentuação do `App.tsx` estava corrompida desde a L7 (um
  comando meu do PowerShell regravou o arquivo com a codificação errada; textos como "até o outro"
  apareciam como "atÃ© o outro"); (2) um foco ou `scrollIntoView` num nó meio fora da tela rolava a
  janela inteira (somiam o trilho e o canto esquerdo); `overflow: clip` no lugar de `hidden` impede.

Verificado: `pnpm check` (306 testes) e `pnpm test:e2e` (9 passaram; novo teste C2: três agentes ligados
saindo de cima, de baixo e da esquerda e soltando no meio do outro; nota criada arrastando e ligada aos
três; terminal criado arrastando com posição e tamanho conferidos; Ctrl+clique, arrastar o grupo, Delete;
retângulo de seleção; a janela não rola). **Não verificado:** com mouse de verdade e trackpad (só o
Playwright), e a seleção de desenhos pelo retângulo (desenho continua um por vez).

### C3 (2026-11-26) [F]

Feita.

- **Exportar** (menu do workspace): gera `<nome>.regente.json` com nome, cor, agentes (nome, tipo, modelo,
  lugar), notas com o texto, ligações, desenhos e enquadramento. Sem pastas, sessões do Claude, conversas,
  tokens ou ids; as ligações usam referências do próprio arquivo (`a1`, `n1`). Agentes parados ficam de fora.
- **Importar** (o "+" do trilho → "Importar de um arquivo…"): mostra o resumo, pede nome e pasta do projeto e
  cria um workspace novo com agentes novos, rodando com o Claude Code de quem importa, na pasta escolhida.
  Tipo de agente que não existe aqui (ex.: Claude Code não instalado) vira aviso; o resto entra.
- Formato versionado e validado (`packages/storage/src/template-file.ts`); arquivo que não é modelo dá erro
  legível. Limite de 5 MB. A janela não toca no disco: o processo principal abre o diálogo e grava/lê só o
  arquivo escolhido.
- "Anexos pequenos embutidos" e portais, que o plano citava, entram no modelo quando existirem (C4, C5).

Verificado: `pnpm check` (308 testes; novos: exportar sem caminho nem id, importar em outra pasta com aviso
para tipo desconhecido, ids novos, ligações, nota, desenho e lugar; arquivo inválido) e `pnpm test:e2e`
(10 passaram; novo: exportar pelo menu, conferir o arquivo, importar pelo "+" e ver os dois agentes vivos,
a nota e a ligação no workspace novo). **Não verificado:** os diálogos nativos de salvar/abrir (o e2e usa o
caminho do ambiente, só em desenvolvimento) e importar no computador de outra pessoa.

### C4 (2026-11-26) [F]

Feita.

- **Portal = navegador no canvas** (botão do globo; clique ou arraste onde fica). Barra de endereço
  (`exemplo.com` vira https; `localhost:3000` e `127.0.0.1` viram http), voltar, avançar, recarregar e fechar.
  Antes de construir, testei o risco que a L0 achou no xterm: o `<webview>` dentro de um nó escalado acerta
  o mouse a 50%, 100% e 150% de zoom. Por isso ele vive dentro do nó do xyflow, sem camada própria.
- **Modo celular:** iPhone, Android e iPad, com user agent do aparelho, tela de celular emulada (a página vê
  393 px, respeita `<meta viewport>`), moldura e girar. No modo computador, o user agent é o de um Chrome
  comum (sem "Electron").
- **Agentes usam o portal ligado a eles:** `regente portal` (lista), `open <url>`, `read` (texto da página),
  `url`, `back`, `click "<seletor>"`, `type "<seletor>" "<texto>"` e `screenshot` (grava o PNG em
  `run/portal-shots/` e imprime o caminho; o agente olha a imagem). Mesma regra das notas: só os ligados,
  e inexistente e não ligado dão o mesmo erro. Nova capacidade `portal.use` (no padrão). A skill ensina.
  O comando vai do daemon à janela e volta; com o app fechado, erro claro.
- **Segurança:** só a janela do app cria `<webview>`, só na sessão própria dos portais, só para
  http/https; sem preload, sem Node, com sandbox. Pop-ups abrem no próprio portal. Sem permissões (câmera,
  microfone, localização…) e **sem downloads**. Cookies e logins ficam na sessão dos portais, separada.
- Guardado no `workspace.json` (endereço, aparelho, giro, lugar) e no modelo exportado.
- **Limites:** portal de outro workspace fica desmontado (a página recarrega ao voltar, e comandos de agente
  para ele dão erro pedindo para abrir o workspace); a página só volta pelo endereço (sem histórico); sem
  emulador Android de verdade; sem toque emulado (o mouse continua mouse).

Bugs achados pelo e2e e corrigidos: trocar de aparelho recriava o navegador (a página sumia); a troca do
user agent no primeiro carregamento roubava o foco e apagava o endereço digitado; recarregar antes de a
tela de celular valer fazia a página nascer larga (agora o processo principal aplica e recarrega em ordem).
Também ficaram mais firmes dois testes antigos (ligar solta no meio do nó; enquadramento animado).

Verificado: `pnpm check` (311 testes; novos: CLI do portal com uma janela de mentira — só ligados, comando
e resposta, captura vira arquivo, seletor inexistente, app fechado —, endereços, catálogo de métodos) e
`pnpm test:e2e` (11 passaram, duas rodadas seguidas; novo: servidor local, endereço, clique de verdade
dentro da página, iPhone com 393 px e user agent, volta ao computador, PowerShell ligado ao portal lê,
clica e captura pela CLI real). **Não verificado:** sites reais da internet (só servidor local), login com
cookies, e com Claude Code real usando o portal.

### C5 (2026-11-26) [F]

Feita.

- **Anexar** (botão do clipe; clique onde fica e escolha os arquivos) ou **arrastar arquivos** para o canvas.
  O arquivo é copiado para `workspaces/<ws>/attachments/<id>/` (mudar ou apagar o original não muda o
  anexo; remover o anexo apaga só a cópia). Até 50 MB.
- **Prévia:** imagem; PDF no visualizador do Chromium; texto e código (as primeiras 60 mil letras); outros
  tipos mostram o nome e "Abrir no programa padrão" (também no cabeçalho de todos).
- **Agentes ligados leem:** `regente attach` (lista com o caminho), `regente attach read <nome>` (texto) e,
  para imagem/PDF, o caminho, que o agente abre (o Claude Code lê imagens e PDFs). Mesma regra das notas.
- **Endereço vira navegador:** colar um endereço `http(s)://` com o foco no canvas, ou arrastar um link para
  ele, abre um portal com a página.
- Os arquivos chegam à janela por um protocolo próprio (`regente-file://`) que serve só arquivos de anexo
  (ids conferidos, nome sem pasta) e só na sessão da janela do app: as páginas dos portais não alcançam.
- No modelo exportado (C3), anexos de até 1 MB vão embutidos (3 MB no total); maiores ficam de fora.
  Importar um modelo não escreve fora da pasta do anexo (nome com `\` ou `..` é recusado).

Também nesta etapa, para o e2e parar de oscilar numa máquina carregada: o modo celular do portal passou a
usar o protocolo do DevTools (a emulação do Electron se perdia ao recarregar; agora vale entre navegações
e emula toque); o alvo "nó inteiro" das ligações fica sempre montado (só recebe o mouse durante uma
ligação), então um arrasto rápido não termina antes de ele existir.

Verificado: `pnpm check` (314 testes; novos: CLI dos anexos — só ligados, texto, caminho da imagem, cópia
independente do original —, anexos e portais voltando ao reabrir, embutidos no modelo e recriados,
apagar remove a cópia e as ligações, nome perigoso recusado) e `pnpm test:e2e` (12 passaram em duas rodadas
seguidas; novo: anexar texto e imagem, prévia carregada, PowerShell ligado lista e lê pela CLI, colar
endereço abre navegador, remover apaga a cópia e mantém o original). **Não verificado:** PDF (a prévia
depende do visualizador do Chromium; não houve PDF no teste) e arrastar arquivos do Explorer de verdade (o
Playwright não arrasta arquivos do sistema; o caminho é o mesmo do botão).

### C6 (2026-11-26) [F]

Feita, nas quatro etapas do ADR-002 (S1 ver, S2 editar e cursores, S3 digitar com liberação, S4 o Claude do
convidado). Mudança em relação ao ADR: no lugar de certificado + impressão, **TLS-PSK** (a chave do convite
é a chave do TLS; quem não tem a chave não completa o handshake, e não há certificado para conferir).

- **Compartilhar:** menu do workspace → "Compartilhar ao vivo" → "Pode ver" ou "Pode editar" → "Gerar
  convite" → "Copiar convite". O convite é um texto `regente:…` com os endereços da rede local (e
  127.0.0.1), a porta, a identidade e a chave; vale 8 horas. O servidor só abre com o primeiro convite e
  fecha quando nada mais é compartilhado. Até 5 pessoas por workspace.
- **Faixa** no topo enquanto compartilha ("Compartilhando com Bia (editar)"), com "Gerenciar": quem está,
  "Tirar" e "Parar de compartilhar" (revoga os convites e derruba todos).
- **Entrar:** "+" do trilho → "Entrar com convite…" → colar o convite e o seu nome. O workspace remoto
  aparece no trilho com contorno tracejado e uma bolinha verde, e uma faixa diz de quem é e o que você pode.
  "Opções" → "Sair".
- **Ver:** agentes com a tela ao vivo (no tamanho de cols × linhas do anfitrião), notas, portais (a página
  abre no navegador de quem vê), anexos (copiados para a pasta de dados de quem vê enquanto estiver
  conectado; até 20 MB cada), desenhos, ligações e as conversas entre os agentes daquele workspace. Pasta de
  trabalho só pelo nome. Quem só vê não arrasta, não liga, não cria e não digita (a barra fica desabilitada).
- **Editar (S2):** mover e redimensionar, ligar e desligar, notas, desenhos, portais e anexos (enviados pela
  conexão), ao vivo nos dois sentidos. A janela agora manda ao daemon só as posições que mudaram, para uma
  posição antiga não desfazer a de outra pessoa. Cursores com nome de quem está no mesmo canvas.
- **Digitar (S3):** ícone de teclado no título de cada terminal seu enquanto compartilha; liberado fica
  verde. No convidado, o mesmo ícone aparece apagado (só ver) ou verde (pode digitar). O anfitrião confere
  de novo cada tecla.
- **O Claude do convidado (S4):** quem edita cria um terminal no workspace remoto como sempre; ele roda **no
  computador de quem criou** (pasta e conta dessa pessoa). No canvas do anfitrião ele aparece "de Bia", sem
  tela. Ligado a um agente do anfitrião, os dois conversam (`regente ask`, respostas, nos dois sentidos)
  pela conexão. Ao sair, o agente sai do canvas do anfitrião e é encerrado no convidado. Mensagem do
  próprio convidado (pelo painel) direto para um agente do anfitrião volta recusada, com o motivo.
- **Segurança:** nada abre sem o anfitrião gerar um convite; cada pedido do convidado é conferido no
  anfitrião (papel, workspace do convite, terminal liberado); os tokens nunca passam; limite de pedidos por
  segundo e de tamanho de mensagem; registro de quem entrou, saiu e o que editou em `run/share.log`.
- Funciona na mesma rede ou por VPN (Tailscale, ZeroTier); não atravessa a internet sozinho. Na primeira
  vez, o Firewall do Windows deve perguntar se o Regente pode aceitar conexões: precisa permitir em "redes
  privadas" para outra máquina entrar.

Verificado: `pnpm check` (322 testes; novos: dois daemons no mesmo processo — entrar e ver, pasta só pelo
nome, tela ao vivo; quem só vê não edita nem digita; chave errada e convite revogado não conectam; parar
derruba e limpa; nota, posição e desenho nos dois sentidos; nada de outro workspace vaza; digitar só com
liberação; o agente do convidado entra, conversa com um agente do anfitrião nos dois sentidos e sai junto;
o convidado digita no próprio agente sem liberação; pergunta direta do convidado volta recusada) e
`pnpm test:e2e` (13 passaram; novo: **duas janelas do app** com pastas de dados diferentes, convite pelo
127.0.0.1 — o convidado vê a tela e a nota, edita a nota, o cursor dele aparece para o anfitrião, digita
só depois da liberação, traz o próprio agente, que aparece "de Bia"; parar de compartilhar tira tudo). O
`.exe` foi reempacotado e abre. **Não verificado:** duas máquinas de verdade na rede (Firewall, endereços
da rede local) e dois Claude Code reais conversando pela ponte (o teste usa o agente simulado).

## D. Segunda rodada de correções (2026-11-26) [F]

Pedidos: confirmação fora do padrão (caixa do Windows), celular como simulador Android de verdade (não
navegador de celular), contexto e tokens por terminal (abre/fecha), imagens nas notas e nos terminais de
IA, clicar fora do chat fecha o painel, e o ícone como o Claude de pixels, roxo e de óculos.

- **D1 Confirmação no visual do app:** todas as confirmações (remover agente, nota, anexo, portal,
  workspace, parar de compartilhar, tirar imagem) usam uma janela do próprio app (Enter confirma, Esc ou
  clique fora cancela). **Chat:** clicar fora do painel de conversas o fecha (o botão dele alterna;
  clicar numa ligação reabre filtrado).
- **D2 Ícone:** o mascote de pixels do Claude, em roxo, de óculos, sobre fundo escuro
  (`apps/desktop/assets/icon.svg` → `.png`/`.ico`).
- **D3 Contexto e tokens:** no rodapé de cada agente Claude Code, um medidor: porcentagem do contexto
  (barra verde/amarela/vermelha), o tamanho do contexto e o total de tokens desde o início. Clique
  esconde/mostra (lembrado por terminal); passar o mouse mostra o detalhe (entrada, cache lido, cache
  criado, saída, chamadas, modelo). Vem do registro da conversa que o próprio Claude Code grava
  (`~/.claude/projects/<pasta>/<sessão>.jsonl`), lido aos poucos a cada 1,5 s; cada resposta conta uma vez.
  Contexto = a última chamada; janela de 200 mil (1 milhão quando passa disso ou o modelo é `[1m]`).
- **D4 Imagens:** na **nota**, arraste uma imagem para ela, cole (Ctrl+V) no texto ou use o botão de
  imagem; as miniaturas ficam embaixo (clique abre, × tira). Os arquivos ficam na pasta de anexos do
  workspace e voltam ao reabrir; o agente ligado recebe os caminhos em `regente note read`. No
  **terminal**, arraste ou cole uma imagem, ou use o botão de imagem do título: o caminho entra no prompt
  (sem Enter), e o Claude Code anexa a imagem. Imagem colada (print) vira arquivo em `run/images/`.
- **D5 Simulador Android:** botão de celular na barra → clique onde fica → escolha o aparelho virtual
  (os criados no Device Manager do Android Studio) → Ligar. É o **emulador do Android SDK**, sem janela
  própria, com a tela ao vivo dentro do nó (pelo gRPC do emulador, como o Android Studio faz; só manda
  quando a tela muda, no tamanho do nó). Clique e arraste tocam; a roda rola; o teclado digita; Esc volta;
  Voltar, Início e Apps no cabeçalho. Vários nós do mesmo aparelho mostram a mesma tela. O app desliga os
  emuladores que ligou ao fechar (guardando o estado: o próximo boot leva segundos). Agentes ligados usam
  pela CLI: `read` (textos da tela com posição), `click "<texto>"` ou `click "x,y"`, `type`, `open <url>`,
  `back`, `screenshot`. O navegador (portal) deixou de ter o modo celular.
  Dependências novas: `@grpc/grpc-js` e `@grpc/proto-loader` (o `.proto` vem do próprio SDK).

Verificado: `pnpm check` (327 testes; novos: contagem de tokens — resposta repetida conta uma vez, linha
cortada, subagente fora do contexto, janela de 1 milhão, arquivo achado e lido aos poucos —; imagens na
nota — do disco e colada, volta ao reabrir, caminho para o agente, tirar e apagar a nota apagam os
arquivos) e `pnpm test:e2e` (15 passaram; novos: imagem no terminal vira rascunho com o caminho, imagem na
nota com miniatura, confirmação do app com Cancelar, chat fecha ao clicar fora; **Android de verdade**:
escolher Pixel 7, ligar, tela com conteúdo, toque, Início e leitura dos textos). **Observações:** nesta
máquina o aparelho "Medium Phone" liga e mostra a tela, mas o `adb` dele fica "offline" (mesmo fora do
Regente), então ler textos e abrir endereços nele falham com uma mensagem explicando; o Pixel 7 funciona
inteiro. **Não verificado:** contexto/tokens com um Claude Code real na janela (o teste usa registros
de exemplo) e arrastar imagem do Explorer de verdade (o Playwright não arrasta arquivos do sistema).

## E. Simulador Android rápido e pronto para a IA (2026-11-26) [F]

Pedido: o simulador estava lento para ligar e para os comandos; a IA ligada a ele deve usá-lo como um
usuário, já com o contexto de uso embutido, gastando o mínimo de tokens (recomendações do Claude
primeiro, adaptável ao modelo depois). Decidido: ao fechar o Regente, o aparelho desliga salvando o estado.

Medido nesta máquina (i5-10210U, 20 GB, Intel UHD, emulador 37.2.13, Pixel 7 API 37):

| | Antes | Depois |
|---|---|---|
| Abrir o nó com o aparelho já ligado | boot novo | **0,5 s** (reaproveita) |
| Boot pelo estado salvo | 13,4 s (vídeo por software) | **8 a 10 s** (`-gpu host`) |
| Ler a tela (`read`) | **4 a 8 s** (`uiautomator dump`) | **10 a 70 ms** (ajudante no aparelho) |
| Tocar por texto | ~6,5 s (lia a tela toda antes) | ~0,4 s, já com a tela nova |
| Emulador ao fechar | sobrava ligado (4,6 GB) | desliga e salva |
| Claude real: "ative o tema escuro" | 6 chamadas, 28 s | **3 chamadas** (o mínimo), 20 s |

- **E1 Ligar e desligar:** reaproveita um emulador já ligado (`pid_*.ini` que ele anuncia); desliga pelo
  console (`kill`, salva o estado; se não responder, mata a árvore); aparelho sem nó no canvas desliga
  depois de 2 min; aparelhos lidos dos `.ini` (sem `emulator -list-avds`, que travava a janela); vídeo pela
  placa (`auto` sem janela caía no `lavapipe`); enquanto liga, a última tela salva esmaecida e aviso
  quando o primeiro boot vai levar minutos. Ao ligar, acorda a tela e a mantém acesa.
- **E2 Tela e toque:** quadros em RGBA desenhados direto, só o mais novo por quadro de vídeo, na
  resolução em que aparecem (com o zoom); pausa fora da tela ou com a janela minimizada. Toque, teclas e
  texto por um fluxo de entrada só. A roda vira um arrasto curto (o `wheel_event` não chega aos apps
  nesses aparelhos; testado).
- **E3 Ajudante no aparelho:** `apps/desktop/android-agent` (Java, `.dex` de ~10 KB no repositório,
  compilado por `scripts/build-android-agent.ts`), rodado com `app_process`, mantém o UiAutomation
  conectado e responde por um socket local. adb pela porta TCP do servidor (sem lançar o programa).
  Comandos dos agentes registrados no App (valem com o workspace em outra aba; ligam o aparelho se
  preciso). Capturas para agentes reduzidas (540 px, JPEG). Registro em `run/android.log`.
- **E4 Comandos para a IA:** `regente android [nome] <comando>` (nome opcional com um só aparelho). A
  tela vem compacta e numerada (`[3] Wi‑Fi {on}`); ações por número, texto ou x,y (tap, long, type que
  troca o texto do campo, clear, key, scroll, swipe, launch por nome, apps, open, wait, install, rotate,
  screenshot); toda ação devolve a tela nova; `do '<a>; <b>'` faz vários passos numa chamada.
- **E5 Contexto embutido:** guia por perfil de modelo (`packages/skills/src/android-guide.ts`; o do
  Claude primeiro). Claude Code recebe a skill `regente:android` (só a descrição fica no contexto até
  ser usada); ao ligar um Android a um agente, uma linha avisa no próximo prompt pelo hook (sem abrir um
  turno); outras CLIs recebem o guia na primeira resposta. A leitura depois de uma ação espera a tela
  reagir (eventos de acessibilidade) e assentar. Botão **Reiniciar** no nó liga do zero sem o estado
  salvo, para quando o Android trava (visto aqui: estado salvo com o serviço de acessibilidade morto).

Verificado: `pnpm check` (348 testes; novos: console do emulador, arquivos dos emuladores ligados, boot
rápido, adb por TCP contra servidor falso, XML de reserva, tela compacta, roteiro e comandos, CLI
`regente android`, aviso pelo hook, guia e skill) e `pnpm test:e2e` (15 passaram; o do Android de
verdade mede boot, leitura, toque e os comandos). Com `REGENTE_REAL_CLAUDE=1`: Claude Code (Haiku)
ligado ao Pixel 7 ativou o tema escuro sozinho, conferido no aparelho (`Night mode: yes`). Com
`REGENTE_ANDROID_RESTART=1`: Reiniciar liga do zero em ~45 s e a leitura volta. **Não feito:** o
`scripts/bench-android.ts` do plano (as medidas ficaram nos testes e2e, que as imprimem); perfis de guia
para outros modelos (a estrutura está pronta; hoje todos usam o do Claude).

## F. Mensagens entre agentes, Android mais forte, skills e navegador (2026-11-26)

### F0 (2026-11-26) [F]

Um agente pediu "manda o @Bruno digitar teste na nota" e chamou o `maestri.exe` (recusa fora do Maestri).
Causa: as skills globais do Maestri em `~/.claude/skills` ganhavam da `regente:regente`. Agora todo agente
Claude recebe um system prompt curto (`run/<nó>/system.md`, `--append-system-prompt-file`) dizendo que
está no Regente e que CLIs de outros hubs não funcionam aqui; a descrição da skill cita notas e @Nome.
Com o Claude real e as skills do Maestri instaladas: antes `maestri` 3 de 3 vezes; depois `regente:regente`
3 de 3. Visto também: o hook `SessionStart` ao retomar várias sessões juntas passou de 10 s e foi cancelado
(por isso o aviso não depende só do hook).

### F1 (2026-11-26) [F]

O "ainda trava" não era a RAM (o emulador já usava 4 GB, acima dos 2 GB do `config.ini`): depois de um
**Reiniciar**, o primeiro boot com a placa de vídeo falhava (o aparelho ainda travado pelo emulador
anterior, `hardware-qemu.ini.lock`) e o app caía no vídeo `auto` = `lavapipe` para **todos** os aparelhos
até fechar: a tela desenhada pela CPU, com o emulador usando mais de 5 núcleos e a máquina a 94%.

- Menu **Desempenho** no nó (ícone de medidor): memória (2 a 8 GB, até metade da RAM da máquina),
  processadores (até os núcleos lógicos menos 2) e vídeo (placa ou software). Guardado por aparelho em
  `<raiz>/android/<aparelho>.json` e passado como `-memory`/`-cores`/`-gpu` (o `config.ini` do Android
  Studio não é tocado). Mudar reinicia o aparelho (o estado salvo não serve com outra RAM).
- Padrão: o que o emulador usou da última vez, pelo menos 4 GB numa máquina com 12 GB ou mais, até 4
  núcleos, vídeo pela placa.
- Reiniciar espera o aparelho ser liberado (remove a trava antiga se o emulador morreu). Se o boot com a
  placa falhar, tenta de novo uma vez; só então usa vídeo por software, **só naquele aparelho e naquele
  boot**, com o motivo (saída do emulador em `<raiz>/android/<aparelho>.emulator.log`) e o botão em
  vermelho no nó.

Verificado com `REGENTE_ANDROID_RESTART=1`: depois do Reiniciar o vídeo continua `host`; trocar para 6 GB
pelo menu reinicia e o Android vê a memória nova (`/proc/meminfo`).

### F3 (2026-11-26) [F]

O portal era um `<webview>` com `read` = `innerText` cru (até 200 mil caracteres), `click`/`type` por
seletor CSS com clique sintético, sem espera de carregamento, teclas, console nem rede, e só funcionava
com o nó na tela (outro workspace desmontava o webview e a página se perdia).

- **`regente browser [portal] <comando>`**, no molde do Android: a página compacta e numerada
  (`[4] "Entrar" button`, `[2] "Email" field {email, required}`), só o que está na tela e meia tela abaixo
  (`read --all` para tudo); ações por número, texto, x,y ou `css:`; toda ação espera a página assentar
  (navegação, rede, DOM) e devolve a página nova; `do '<a>; <b>'` em uma chamada.
- **Entrada de verdade** pelo protocolo do DevTools (`wc.debugger`): clique, duplo clique, hover, teclas
  com modificadores, texto; select, check, upload, scroll, open/back/forward/reload, wait (texto, URL,
  sumiço), eval, viewport, captura reduzida (800 px, JPEG).
- **Para testar:** erros do console, exceções e respostas HTTP com erro (ou falha de rede) aparecem como
  `!` na resposta da ação que os causou, uma vez só; `console`/`network` mostram o histórico; `alert` e
  `confirm` são aceitos e relatados. Registro em `run/browser.log`.
- **Vivo fora da tela:** navegadores de outro workspace ficam montados, invisíveis e sem mouse
  ("fora do palco"); a página e o que o agente fazia nela continuam.
- **Contexto embutido:** skill `regente:browser` (guia de ~700 tokens), aviso pelo hook ao ligar um
  navegador a um agente, guia na primeira resposta para outras CLIs; a skill geral só aponta para ela.
  Os comandos antigos de `regente portal` continuam funcionando (viram roteiro; seletor CSS vira `css:`).

Medido: `read` 18 a 26 ms; clique com a página nova 290 ms; login inteiro pela CLI (`do` com 4 passos)
1,7 s. Claude real (Haiku), sem dizer como usar o navegador, "teste o login e relate os erros": **4
chamadas, 16 s, 770 tokens de saída**; relatou o login funcionando, o erro do console e o 500 de
`/api/profile`.

### F2 (2026-11-26) [F]

Biblioteca de skills, instaladas por agente.

- **Catálogo curado** (`packages/skills/src/catalog.ts`): 20 skills dos repositórios mais usados, cada
  uma presa a um commit conferido (nome, pasta, licença e se traz scripts): Anthropic (frontend-design,
  webapp-testing, pdf, docx, xlsx, pptx, skill-creator, mcp-builder; Apache-2.0), superpowers (TDD,
  depuração sistemática, verificar antes de concluir, planos, worktrees, terminar branch, pedir revisão;
  MIT), Vercel (React/Next.js, revisão de interface; MIT) e Matt Pocock (grill-me, diagnóstico de bugs;
  MIT). Resumo e "quando o agente usa" em português.
- **Painel "Skills"** (botão ao lado das conversas): busca, categorias, cartões; o detalhe baixa do GitHub
  no commit fixo e mostra o SKILL.md, os arquivos (cada um pode ser lido) e o aviso de scripts.
  "Adicionar do GitHub" fixa o commit atual de um repositório e acrescenta as skills dele como **não
  verificadas** (aviso mais forte ao instalar, ícone com contorno vermelho).
- **Arrastar até um agente** (moldura ou terminal) instala só nele, com confirmação; também dá para
  escolher o agente no detalhe. Os ícones das skills aparecem no cabeçalho do agente (clique abre o
  detalhe; botão direito tira). Só agentes Claude Code aceitam (os outros explicam por quê).
- **Como chega ao agente:** cada agente tem `<raiz>/agents/<nó>/.claude/skills/`, passada com `--add-dir`
  (os outros agentes não veem). Testado: o Claude Code não vê sozinho uma skill nova nessa pasta numa
  sessão aberta, mas `/reload-skills` a carrega; o daemon manda esse comando quando o agente fica ocioso
  (sem rascunho do humano, sem abrir turno). Sem reiniciar e sem perder a conversa.
- **Segurança:** só arquivos copiados, nada roda ao instalar; download de `api.github.com` (lista de
  arquivos) e `raw.githubusercontent.com` (arquivos), sem token; cada arquivo com SHA-256 num manifesto,
  conferido antes de instalar (cópia adulterada é baixada de novo); limites de 400 arquivos e 25 MB;
  caminhos com `..` recusados; nomes `regente`, `android` e `browser` reservados.
- Gravado no workspace (`skills` no nó) e nos modelos de workspace exportados.

Verificado: as 20 skills baixadas do GitHub de verdade (14 s, nomes e scripts conferidos); e2e com um
GitHub falso (lista, detalhe, ler um script, adicionar por URL, recusa num terminal comum); com
`REGENTE_REAL_CLAUDE=1`, uma skill arrastada até um Claude Code já aberto foi usada na pergunta seguinte.

## G. Agente "incerto", navegador íntegro, Android 14 e skills no estilo do VS Code (2026-11-27)

### G0 (2026-11-27) [F]
**Problema:** com o agente em "incerto", uma ordem do Líder ficava na fila para sempre.
- Causa: com hooks, só um hook tirava o nó de "incerto"; um agente parado não dispara hook. Ele ia
  para "incerto" porque o Claude Code redesenha a linha de status mesmo parado (contava como "saída
  contínua") ou porque o hook `SessionStart` estourava o prazo ao retomar várias sessões.
- Agora, com hooks, o que conta é o **corpo da tela** (do topo até a linha do cursor), sem o rodapé:
  prompt vazio e corpo parado por 1,5 s tiram o nó de "incerto" (e de "iniciando", depois de 10 s) e a
  fila anda. A linha de status não vira mais conflito; o spinner acima do prompt continua contando
  como trabalho.
- `SessionStart` com 30 s de prazo; botão **Destravar** no nó incerto; `regente ask` avisa quando o
  destino não está livre.

### G1 (2026-11-27) [F]
**Problema:** a lista de um `<select>` abria fora do portal.
- Causa: o `<webview>` ficava dentro do nó escalado por CSS; o Chromium desenha as janelas nativas
  da página sem saber desse `scale()`.
- Agora a página mora na camada de tela, junto dos terminais, e o zoom do canvas vira o zoom da página
  (`setZoomFactor`). Conferido a 69%, 100% e 144% com captura da tela inteira: a lista abre colada
  ao campo.
- Diálogos: os que você abre aparecem (antes eram aceitos sozinhos). Durante um comando de agente,
  `alert/confirm/prompt` são respondidos dentro da página e relatados; responder só pelo CDP deixava a
  caixa nativa do Electron órfã na tela.
- Menu do botão direito (com Inspecionar), Ctrl+F com contagem, aviso de download bloqueado, tela cheia
  contida no portal, zoom de pinça desligado na página.

### G3 (2026-11-27) [F]
**Problema:** apps incompatíveis e "não está respondendo" no Android.
- Causa da incompatibilidade: só havia imagens do Android 17 (API 37). Agora o app instala a imagem
  oficial do **Android 14 (API 34) com Play Store**: lê o índice do Google, mostra a licença do SDK para
  você aceitar, baixa (1,4 GB), confere o SHA-1, descompacta e grava o `package.xml`. Depois cria o
  **Regente Phone** (720×1600 a 320 dpi, 4 GB, 4 núcleos, vídeo da placa), que vem primeiro na lista;
  os de Android 15+ mostram aviso de compatibilidade.
- Carga: primeiro boot com aquecimento (animações em 0,5; aviso "preparando" até a carga baixar); tela
  ao vivo limitada a ~30 quadros por segundo; o ajudante de leitura sai depois de 2 min sem uso (com
  ele conectado, a acessibilidade fica ligada e pesa em todos os apps).
- Medidas: 10 min de uso igual nos dois (abrir Ajustes, Chrome, Relógio, Contatos e Arquivos, rolar, voltar), nesta
  máquina (i5-10210U):

  | | Pixel 7 (Android 17, 1080×2400) | Regente Phone (Android 14, 720×1600) |
  |---|---|---|
  | "Não está respondendo" (`am_anr`) | 1 (Play Services travou 31 s) | **0** |
  | Rodadas de uso em 10 min | 66 | **112** |
  | Quadros travados (Ajustes, gfxinfo) | 75,8% | **25,3%** |
  | CPU do emulador parado | 333% | **70%** |
  | CPU do emulador em uso | 384% | 327% |
  | Boot com estado salvo | 8 s | 7 s |

  Primeiro boot do Regente Phone: 2 min 8 s até ligar; aquecimento de 2 min 45 s até a carga baixar.
  Conferido no Regente Phone: páginas de 4 KB e ARM traduzido (`x86_64,arm64-v8a`): apps feitos só para
  celular instalam. Correção do diagnóstico do plano: a imagem da API 37 daqui também usa páginas de
  4 KB; a incompatibilidade vem de o Android 17 ser novo demais para muitos apps, não do tamanho de página.

### G2 (2026-11-27) [F]
**Pedido:** biblioteca de skills como a aba Extensões do VS Code, com as mais estreladas do GitHub.
- Barra lateral com busca e seções **Instaladas**, **Populares** (por estrelas) e **No GitHub** (busca ao
  vivo pelos tópicos `agent-skills`/`claude-skills`). Itens com avatar do dono, nome do GitHub, estrelas,
  instalações e **Instalar ▾** por agente. Clicar abre a **página da skill** com as abas Detalhes
  (SKILL.md em Markdown, sem HTML cru, links e imagens de fora desligados), Arquivos e Agentes.
  Arrastar até um agente continua instalando.
- Catálogo gerado por `scripts/update-skill-catalog.ts` a partir de `scripts/skill-sources.json` (lista
  revisada, commit fixo). As 20 do F2 que saíram ficam como legado: quem já instalou continua com elas.
- **Revisão de segurança das 40 candidatas** (SKILL.md e todos os scripts lidos no commit): 29 entraram.
  Ficaram de fora:
  - `find-skills`: roda `npx skills` sem versão fixa e instala skills de terceiros globalmente com `-y`.
  - `reverse-engineer-anything`: depende de `npx -y rea-agents@latest` (sem versão fixa); a recuperação
    reescreve os MCP do agente e troca skills instaladas; gasta orçamento de API sem perguntar.
  - `brainstorming`: o servidor dela carrega uma imagem remota em toda página (telemetria ligada por
    padrão, não mencionada no SKILL.md).
  - `hyperframes`, `hyperframes-cli`: mandam uso ligado à conta HeyGen por padrão; rodam
    `npx --yes hyperframes@>=…` (código não revisado); relatórios automáticos do que você pediu.
  - `media-use`: analytics (PostHog) com e-mail e usuário lidos das credenciais; `pip install` sem
    perguntar.
  - `agent-browser`: as instruções reais vêm da CLI instalada (não revisáveis); pré-aprova todos os
    comandos e manda preferi-la ao navegador do app.
  - `impeccable`: roda um binário baixado que grava hooks no `~/.claude/settings.json` e em outros
    agentes, e os repõe a cada sessão.
  - `last30days`: 19,7 MB (14 MB de mídia sem uso); lê cookies do navegador; instala hook que lê a
    conversa depois de cada turno.
  - `grill-me`, `grill-with-docs`: só chamam outras skills do repositório que não estão no catálogo.
- Licenças conferidas no texto: Apache-2.0 nas da Anthropic (inclusive pdf, docx, pptx e xlsx nesse
  commit) e nas do caveman; MIT nas demais. As duas da Vercel declaram MIT no SKILL.md e no README, mas o
  repositório não tem arquivo LICENSE.
