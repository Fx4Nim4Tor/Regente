# Graph Report - Maestri  (2026-11-29)

## Corpus Check
- 263 files · ~266,802 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 7 file(s) not represented in the graph (top: (none) 4, .dex 1, .ico 1)

## Summary
- 3302 nodes · 8650 edges · 123 communities (108 shown, 15 thin omitted)
- Extraction: 94% EXTRACTED · 6% INFERRED · 0% AMBIGUOUS · INFERRED: 486 edges (avg confidence: 0.85)
- Token cost: 346,265 input · 0 output

## Community Hubs (Navigation)
- Canvas e posicionamento (App)
- Barramento de mensagens e diretório
- Compartilhamento: host e convidado
- Adaptadores de agentes (Claude, Codex, MCP)
- Armazenamento do canvas e workspaces
- Terminais, skills e layout do canvas
- Sessão da tela e bloco Android
- Espelho de tela e PTY
- Daemon: nós e gravação
- Runtime e máquina de estados do nó
- Convites de compartilhamento
- Portais (navegadores) na tela
- Desenhos e capturas de tela
- Documentos de plano e arquitetura
- Blocos de nota, pasta e automação
- Envelope e envio do barramento
- Gerenciador do Android
- Testes com fs e vitest
- PTY falso e testes de integração
- Comandos do Android
- Entrega de mensagens e ids
- Workspaces remotos (convidado)
- Tipos da UI e ids do protocolo
- Dependências do app desktop
- Diretório estático e conexões
- Despacho de RPC e erros
- Scripts de build e processo do daemon
- Automações (rotinas)
- Comandos da CLI
- Agente Android via adb
- RPC e códigos de saída
- Portais no daemon
- Agente falso de teste
- Bloco dos editores (CraftNode)
- Imagens do SDK Android
- Processo principal e bandeja
- Desempenho do emulador
- Atualização automática
- Hook useSession e painéis
- Andares (floors) e opções do daemon
- Protocolo: anexos e pastas
- NodeRuntime e progresso de entrega
- Dependências do daemon
- Skills do Regente e guias
- Testes e2e do desktop
- Agente Java do Android
- Página de navegador (CDP)
- Visão do portal no Electron
- Modelo de mensagens e pares ativos
- Empacotamento do desktop
- Kit de testes de PTY e cenários
- Entrada do renderer e tema
- Loja de anexos
- Servidor da UI e cliente
- Servidor RPC e framing NDJSON
- Conexão da UI (UiServer)
- Loja de notas
- Biblioteca de skills
- Publicação de versões
- Comandos do navegador
- Composer e menções
- Catálogo e loja dos editores
- Comandos de página do navegador
- Janela dos editores (Catcher)
- Configuração base do TypeScript
- Dependências da CLI
- Loja de pastas
- Dependências do protótipo L0
- Navegador falso de teste
- Pacote raiz
- Dependências de desenvolvimento
- Cliente da UI (WebSocket)
- Tokens e identidade
- Arquivos AGENT.md
- Instalador dos editores
- Execução dos editores (CraftRunner)
- Loja dos editores (CraftStore)
- Benchmark de CPU do daemon
- Snapshot de página e console
- Downloads do portal
- Painel de Markdown
- Relógio falso do runtime
- Autoatualização da CLI
- Teste de compartilhamento ponta a ponta
- Biblioteca e frontmatter de skills
- Catálogo de skills (pt)
- Cliente da sessão e notificações
- Modo gráfico dos editores
- Parser de entrada do agente falso
- Scripts npm
- Build do agente Android
- Versão e protocolo da CLI
- Agrupador de saída do PTY
- Persistência do barramento (ThreadLog)
- Dependências do storage
- Dependências do testkit
- Atualizar catálogo de skills
- Shell do Electron e ícones
- Testes do servidor da UI
- Workspaces na UI
- Entrada do daemon (main)
- Configuração TS do renderer
- Dependências dos adaptadores
- Dependências do protocolo
- Main do agente falso
- Console do emulador
- Organizar blocos (arrange)
- Editores na UI
- Dependências das skills
- Daemon de demonstração
- Editor falso de teste
- Ícone e mascote do Regente
- tsconfig raiz
- Ícone do PhotoCraft
- CLI falsa (stub)
- Ícone do FilmCraft
- Tela de abertura (splash)
- Configuração do ESLint
- Tipos de CSS
- Versão do Node
- Tipos do postject

## God Nodes (most connected - your core abstractions)
1. `Daemon` - 153 edges
2. `vitest` - 64 edges
3. `MessageBus` - 60 edges
4. `Shell()` - 57 edges
5. `newId()` - 53 edges
6. `Icon()` - 45 edges
7. `AndroidManager` - 43 edges
8. `NodeRuntime` - 42 edges
9. `session` - 40 edges
10. `Envelope` - 40 edges

## Surprising Connections (you probably didn't know these)
- `TLS-PSK invite (regente:<base64url>, ECDHE-PSK)` --semantically_similar_to--> `Maestri Wire remote protocol (HTTPS/WSS, SPKI pin, pairing)`  [INFERRED] [semantically similar]
  docs/ADR-002-compartilhar.md → PROMPT-PLANEJAMENTO-MAESTRI-CLONE.md
- `L0 throwaway prototype page (xyflow + xterm)` --semantically_similar_to--> `Renderer index.html (CSP, #root, app.js)`  [INFERRED] [semantically similar]
  proto/l0/index.html → apps/desktop/src/renderer/index.html
- `msg()` --calls--> `newId()`  [EXTRACTED]
  apps/desktop/src/shared/model.test.ts → packages/protocol/src/ids.ts
- `launch()` --indirect_call--> `app()`  [INFERRED]
  e2e/desktop.e2e.test.ts → packages/testkit/src/fake-craft.ts
- `readUiConnection()` --calls--> `daemonInfoFile()`  [EXTRACTED]
  apps/desktop/src/main/daemon-process.ts → packages/storage/src/paths.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **ask/reply delivery flow (CLI -> daemon bus -> safe PTY injection -> hooks -> reply)** — plano_regente_cli, plano_message_bus, plano_delivery_rule, plano_node_state_machine, docs_adr_adr_001_comunicacao_entre_agentes_claude_hooks, plano_pty_manager [EXTRACTED 1.00]
- **Canvas terminal rendering approach (xyflow frame + overlay xterm + clip-path)** — docs_plano_layout_canvas_xyflow_canvas, docs_plano_layout_canvas_overlay_terminal_layer, docs_plano_layout_canvas_clip_path_overlap, proto_l0_index_page [EXTRACTED 1.00]
- **Live share security model (TLS-PSK invite, roles, external node, connection-as-permission)** — docs_adr_002_compartilhar_tls_psk_invite, docs_adr_002_compartilhar_roles, docs_adr_002_compartilhar_guest_claude_external_node, docs_plano_layout_canvas_l3_connections_as_permission [INFERRED 0.85]

## Communities (123 total, 15 thin omitted)

### Community 0 - "Canvas e posicionamento (App)"
Cohesion: 0.06
Nodes (70): ATTACHMENT_SIZE, CanvasNode, edgeTypes, FIT, keepNode(), NO_DRAWINGS, nodeTypes, NONE (+62 more)

### Community 1 - "Barramento de mensagens e diretório"
Cohesion: 0.04
Nodes (53): BusEvent, BusOptions, DEFAULT_MAX_QUEUE, DEFAULT_RATE_LIMIT, InboxQuery, HUMAN, idx, NODES (+45 more)

### Community 2 - "Compartilhamento: host e convidado"
Cohesion: 0.05
Nodes (19): SessionState, toUiMessage(), attachmentSize(), GuestConnection, hostName(), Invite, localAddresses(), publicWorkspace() (+11 more)

### Community 3 - "Adaptadores de agentes (Claude, Codex, MCP)"
Cohesion: 0.06
Nodes (43): CLAUDE_CODE_PROFILE, CLAUDE_HOOK_EVENTS, claudeArgs(), ClaudeArgsOptions, claudeEnv(), claudeProjectKey(), claudeSettings(), ClaudeSettingsOptions (+35 more)

### Community 4 - "Armazenamento do canvas e workspaces"
Cohesion: 0.05
Nodes (50): NoteEvent, NOTE_MAX_CHARS, WorkspaceId, MAX_DRAWINGS, PortalDeviceId, atomicWrite(), atomicWriteAsync(), canvasFile (+42 more)

### Community 5 - "Terminais, skills e layout do canvas"
Cohesion: 0.06
Nodes (57): bodyRect(), CanvasNode, FOOT_H, grow(), HEAD_H, MIN_H, MIN_W, NODE_H (+49 more)

### Community 6 - "Sessão da tela e bloco Android"
Cohesion: 0.03
Nodes (25): ANDROID_H, ANDROID_W, AndroidNode(), deviceLabel(), gb(), KEYS, mb(), PerfPopover() (+17 more)

### Community 7 - "Espelho de tela e PTY"
Cohesion: 0.04
Nodes (14): draftOf(), joinCells(), ScreenMirror, screen(), NodePtyProcess, NodePtySpawnOptions, spawnNodePty(), idlePrompt() (+6 more)

### Community 8 - "Daemon: nós e gravação"
Cohesion: 0.07
Nodes (13): startDaemon(), open(), MdEntry, MdPlace, NodeInfo, TokenRegistry, open(), claudeSessionExists() (+5 more)

### Community 9 - "Runtime e máquina de estados do nó"
Cohesion: 0.07
Nodes (40): Clock, CHECK_DEFAULT_LINES, CHECK_MAX_LINES, CheckOptions, checkScreen(), REDACTED, redactSecrets(), SECRET_PATTERNS (+32 more)

### Community 10 - "Convites de compartilhamento"
Cohesion: 0.06
Nodes (30): Pending, ATTACHMENT_SIZE, Json, Tagged, ADR-0002, AgentJoin, AgentLeave, AttachmentUpload (+22 more)

### Community 11 - "Portais (navegadores) na tela"
Cohesion: 0.07
Nodes (37): emit(), EMPTY, folderPicked, listeners, noticeTimers, onDownloadFolder(), portalOfContents(), portalUi (+29 more)

### Community 12 - "Desenhos e capturas de tela"
Cohesion: 0.08
Nodes (47): linkInBox(), DrawCapture(), DrawingLayer(), freehand(), Shape, sharpShot(), capture(), COLORS (+39 more)

### Community 13 - "Documentos de plano e arquitetura"
Cohesion: 0.06
Nodes (36): CI check job (Windows/Ubuntu/macOS matrix), Renderer index.html (CSP, #root, app.js), graphify usage rules for Claude, ADR-002: share a live workspace (C6), Guest Claude as remote external node (addExternalNode), ADR-001: how agents communicate in Regente, Claude Code hooks for state (SessionStart, UserPromptSubmit, Stop, Notification), Inferred reply fallback (last_assistant_message, inferred:true) (+28 more)

### Community 14 - "Blocos de nota, pasta e automação"
Cohesion: 0.08
Nodes (42): AttachmentData, AttachmentFlowNode, AttachmentNode(), fileUrl(), formatSize(), AUTOMATION_H, AUTOMATION_W, AutomationData (+34 more)

### Community 15 - "Envelope e envio do barramento"
Cohesion: 0.13
Nodes (7): MessageBus, participantKey(), execute(), deliver(), BusError, Envelope, isTerminal()

### Community 16 - "Gerenciador do Android"
Cohesion: 0.10
Nodes (8): AndroidManager, alive(), killTree(), listAvds(), readIni(), runningEmulators(), touch(), Emulator

### Community 17 - "Testes com fs e vitest"
Cohesion: 0.07
Nodes (20): EXE, FAKEAGENT, REPO, agentEnv(), answerOnce(), cli(), CLI_MAIN, WS (+12 more)

### Community 18 - "PTY falso e testes de integração"
Cohesion: 0.07
Nodes (24): running, ws, start(), running, ws, start(), buildNodeEnv(), Env (+16 more)

### Community 19 - "Comandos do Android"
Cohesion: 0.09
Nodes (32): UiDump, UiNode, APP_ALIASES, CHANGE_WAIT_MS, Device, DeviceSession, findApp(), IMAGE_MARK() (+24 more)

### Community 20 - "Entrega de mensagens e ids"
Cohesion: 0.08
Nodes (35): AUTOMATION_SENDER_PREFIX, INLINE_BODY_MAX_CHARS, ParsedHeader, renderDelivery(), RenderedDelivery, renderHeader(), RenderOptions, sanitizeForPty() (+27 more)

### Community 21 - "Workspaces remotos (convidado)"
Cohesion: 0.09
Nodes (6): close(), RemoteLink, RemoteShares, ShareNotification, ShareSnapshot, UiNode

### Community 22 - "Tipos da UI e ids do protocolo"
Cohesion: 0.07
Nodes (36): DaemonInfo, Body, canTransition(), HumanRef, MessageKind, NewEnvelopeInput, StatusEntry, Timestamp (+28 more)

### Community 23 - "Dependências do app desktop"
Cohesion: 0.05
Nodes (43): dependencies, @grpc/grpc-js, @grpc/proto-loader, marked, node-pty, perfect-freehand, react, react-dom (+35 more)

### Community 24 - "Diretório estático e conexões"
Cohesion: 0.09
Nodes (4): pairKey(), StaticDirectory, SavedLink, TemplateFile

### Community 25 - "Despacho de RPC e erros"
Cohesion: 0.06
Nodes (21): ALL_CAPABILITIES, Caller, callerFor(), canUseNote(), clip(), dispatch(), Handler, HANDLERS (+13 more)

### Community 26 - "Scripts de build e processo do daemon"
Cohesion: 0.06
Nodes (30): Connection, DaemonSupervisor, isAlive(), readUiConnection(), SupervisorOptions, MAIN, REPO, supervisor() (+22 more)

### Community 27 - "Automações (rotinas)"
Cohesion: 0.12
Nodes (9): AUTOMATION_DEFAULTS, AutomationDeps, AutomationEvent, AutomationStore, setup(), AutomationConfig, AutomationRun, UiAutomation (+1 more)

### Community 28 - "Comandos da CLI"
Cohesion: 0.10
Nodes (33): CliError, resolveIdentity(), RpcClient, ANDROID_COMMANDS, askBatch(), bodyText(), BROWSER_COMMANDS, Command (+25 more)

### Community 29 - "Agente Android via adb"
Cohesion: 0.13
Nodes (9): Adb, ADB_PORT, AdbStream, Reader, AGENT_IDLE_MS, decodeXml(), DeviceAgent, freePort() (+1 more)

### Community 30 - "RPC e códigos de saída"
Cohesion: 0.07
Nodes (32): Result, ExitCode, AttachmentInfo, AttachmentRef, buildRequest(), DEFAULT_CAPABILITIES, Empty, EXIT_FOR_ERROR (+24 more)

### Community 31 - "Portais no daemon"
Cohesion: 0.09
Nodes (10): ApiContext, PortalBroker, PortalEvent, PortalReply, PortalStore, Sink, titleFor(), PortalCommand (+2 more)

### Community 32 - "Agente falso de teste"
Cohesion: 0.13
Nodes (4): AgentIO, burst(), FakeAgent, setup()

### Community 33 - "Bloco dos editores (CraftNode)"
Cohesion: 0.09
Nodes (29): Attached, attachQueue, attachScreen(), CAPTURE, CRAFT_ABOUT, CRAFT_H, CRAFT_HEAD, CRAFT_MIN (+21 more)

### Community 34 - "Imagens do SDK Android"
Cohesion: 0.15
Nodes (25): createPhone(), PHONE_SPEC, phoneConfig(), phoneDir(), phoneExists(), PhoneSpec, REGENTE_PHONE, WARM_MARK (+17 more)

### Community 35 - "Processo principal e bandeja"
Cohesion: 0.09
Nodes (28): busyAgents(), craftLog(), craftWatched, craftWindows, createSplash(), createTray(), createWindow(), downloads (+20 more)

### Community 36 - "Desempenho do emulador"
Cohesion: 0.12
Nodes (28): AndroidFrame, AndroidInput, androidVersion(), AvdEntry, BootKind, Client, parseIni(), freePort() (+20 more)

### Community 37 - "Atualização automática"
Cohesion: 0.11
Nodes (28): splashProgress(), splashStatus(), startUpdateWatch(), updateBeforeStart(), updateConfig(), blobPath(), changedFiles(), downloadFiles() (+20 more)

### Community 38 - "Hook useSession e painéis"
Cohesion: 0.14
Nodes (25): ChatPanel(), ChatPanelProps, Icon(), session, useSession(), Cursors(), JoinForm(), LiveCursors() (+17 more)

### Community 39 - "Andares (floors) e opções do daemon"
Cohesion: 0.10
Nodes (27): MD_MAX_BYTES, CraftCommand, AddClaudeCodeInput, AddNodeInput, ATTACHMENT_SIZE, AUTO_COMPACT_DEFAULT, COMPACT_FOCUS, DaemonOptions (+19 more)

### Community 40 - "Protocolo: anexos e pastas"
Cohesion: 0.08
Nodes (20): ATTACHMENT_READ_MAX, AttachmentError, AttachmentEvent, IMAGE, TEXT, DEV, NAMES, QA (+12 more)

### Community 42 - "Dependências do daemon"
Cohesion: 0.07
Nodes (29): dependencies, node-pty, @regente/adapters, @regente/protocol, @regente/skills, @regente/storage, ws, @xterm/addon-serialize (+21 more)

### Community 43 - "Skills do Regente e guias"
Cohesion: 0.18
Nodes (22): ANDROID_SKILL_DESCRIPTION, ANDROID_SKILL_NAME, androidConnectedNotice(), androidGuide(), androidProfile(), PROFILES, BROWSER_SKILL_DESCRIPTION, BROWSER_SKILL_NAME (+14 more)

### Community 44 - "Testes e2e do desktop"
Cohesion: 0.09
Nodes (14): addNode(), APP, ELECTRON, getAttribute(), launch(), link(), mainWindow(), openChat() (+6 more)

### Community 47 - "Visão do portal no Electron"
Cohesion: 0.13
Nodes (26): agentSized, applied, apply(), cdp(), check(), CHECK_AT_MS, checking, checkNow() (+18 more)

### Community 48 - "Modelo de mensagens e pares ativos"
Cohesion: 0.13
Nodes (18): activePairs(), between(), clip(), describeNode(), FAILED, gridShape(), KIND_LABEL, MessageLog (+10 more)

### Community 49 - "Empacotamento do desktop"
Cohesion: 0.07
Nodes (21): cases, ELECTRON, out, ZOOMS, APP, appDir, build, cli (+13 more)

### Community 50 - "Kit de testes de PTY e cenários"
Cohesion: 0.15
Nodes (14): AskAction, DEFAULT_SCENARIO, isScenarioName(), resolveScenario(), Scenario, ScenarioName, SCENARIOS, PtyExit (+6 more)

### Community 51 - "Entrada do renderer e tema"
Cohesion: 0.10
Nodes (15): App(), DARK, initTheme(), LIGHT, listeners, setTheme(), Theme, useTheme() (+7 more)

### Community 52 - "Loja de anexos"
Cohesion: 0.15
Nodes (4): AttachmentStore, kindOf(), UiAttachment, attachmentDir()

### Community 53 - "Servidor da UI e cliente"
Cohesion: 0.13
Nodes (14): ClientStatus, Pending, SocketFactory, clients, daemons, UiClientOptions, HUMAN_METHODS, Json (+6 more)

### Community 54 - "Servidor RPC e framing NDJSON"
Cohesion: 0.13
Nodes (9): defaultSocketPath(), RpcServer, DecodedFrame, DEFAULT_MAX_FRAME_CHARS, encodeFrame(), NdjsonDecoder, parse(), enc (+1 more)

### Community 55 - "Conexão da UI (UiServer)"
Cohesion: 0.17
Nodes (6): toUiConnections(), toUiNode(), UiConnection, UiServer, UiMethod, parseTemplate()

### Community 56 - "Loja de notas"
Cohesion: 0.19
Nodes (4): NoteError, NoteStore, NoteImage, UiNote

### Community 57 - "Biblioteca de skills"
Cohesion: 0.23
Nodes (3): SkillLibrary, CatalogSkill, validSkillName()

### Community 58 - "Publicação de versões"
Cohesion: 0.09
Nodes (18): args, auth, body, DIST, FileEntry, have, keep, key (+10 more)

### Community 59 - "Comandos do navegador"
Cohesion: 0.16
Nodes (15): RunResult, BrowserSession, downloadLine(), netLine(), num(), PASSIVE, Point, problems() (+7 more)

### Community 60 - "Composer e menções"
Cohesion: 0.17
Nodes (18): Composer(), ComposerCard(), drafts, NBSP, OpenComposer(), placeCaretAtEnd(), queryAtCaret(), serialize() (+10 more)

### Community 61 - "Catálogo e loja dos editores"
Cohesion: 0.12
Nodes (11): CRAFT, CRAFT_APPS, CraftDef, GraphicsMode, CraftSession, realDeps, RunnerDeps, RunnerEvent (+3 more)

### Community 62 - "Comandos de página do navegador"
Cohesion: 0.17
Nodes (4): Browser, runOne(), target(), findItem()

### Community 63 - "Janela dos editores (Catcher)"
Cohesion: 0.15
Nodes (5): CRAFT_MIN_PX, CraftWindowInfo, CraftWindows, killCraftProcess(), SCRIPT

### Community 64 - "Configuração base do TypeScript"
Cohesion: 0.10
Nodes (20): compilerOptions, allowImportingTsExtensions, erasableSyntaxOnly, exactOptionalPropertyTypes, forceConsistentCasingInFileNames, isolatedModules, lib, module (+12 more)

### Community 65 - "Dependências da CLI"
Cohesion: 0.11
Nodes (18): dependencies, @regente/adapters, @regente/protocol, @regente/storage, description, devDependencies, @regente/daemon, @regente/testkit (+10 more)

### Community 67 - "Dependências do protótipo L0"
Cohesion: 0.11
Nodes (18): dependencies, react, react-dom, @xterm/addon-fit, @xterm/addon-webgl, @xterm/xterm, @xyflow/react, description (+10 more)

### Community 69 - "Pacote raiz"
Cohesion: 0.11
Nodes (17): description, @regente/adapters, @regente/daemon, @regente/protocol, @regente/storage, @regente/testkit, name, packageManager (+9 more)

### Community 70 - "Dependências de desenvolvimento"
Cohesion: 0.11
Nodes (18): devDependencies, esbuild, eslint, @eslint/js, fast-check, playwright-core, postject, rcedit (+10 more)

### Community 71 - "Cliente da UI (WebSocket)"
Cohesion: 0.17
Nodes (4): SocketLike, client(), UiClient, UiRpcError

### Community 72 - "Tokens e identidade"
Cohesion: 0.14
Nodes (8): Identity, Pending, newToken(), Principal, same(), ADR-0001, Auth, MethodName

### Community 73 - "Arquivos AGENT.md"
Cohesion: 0.26
Nodes (14): agentRulesDir(), ancestors(), importsOf(), isFile(), isLazyRule(), listAgentMd(), mdAllowed(), mdFileName() (+6 more)

### Community 74 - "Instalador dos editores"
Cohesion: 0.14
Nodes (11): appsDir(), CraftInstall, CraftSettings, ENTITIES, extractZip(), InstallerOptions, readmeText(), releaseNotes() (+3 more)

### Community 75 - "Execução dos editores (CraftRunner)"
Cohesion: 0.16
Nodes (4): CraftRunner, killCraftPid(), panicOf(), CraftStoreOptions

### Community 76 - "Loja dos editores (CraftStore)"
Cohesion: 0.24
Nodes (3): freePort(), CraftStore, UiCraftCatalogEntry

### Community 77 - "Benchmark de CPU do daemon"
Cohesion: 0.12
Nodes (13): BUSY, busyTimer, c0, c1, client, IDLE, ptys, root (+5 more)

### Community 78 - "Snapshot de página e console"
Cohesion: 0.18
Nodes (11): HOME, LOGIN, ConsoleEntry, keyInfo(), Msg, NAMED, NetEntry, agentSizedPortalView() (+3 more)

### Community 79 - "Downloads do portal"
Cohesion: 0.20
Nodes (8): DownloadHooks, fileIn(), freePath(), listDownloads(), PortalDownloads, safeName(), dirs, DownloadEntry

### Community 80 - "Painel de Markdown"
Cohesion: 0.18
Nodes (13): listeners, toggleMdPanel(), useMdPanel(), Entry, fileName(), fmt(), folderOf(), GROUPS (+5 more)

### Community 81 - "Relógio falso do runtime"
Cohesion: 0.16
Nodes (9): setup(), FakeClock, deliverUntilEnter(), DEV, GENERIC, HOOKED, LIDER, readyHooked() (+1 more)

### Community 82 - "Autoatualização da CLI"
Cohesion: 0.22
Nodes (7): inside(), realSwapDeps, selfUpdate(), swap(), SwapDeps, SwapPlan, dirs

### Community 83 - "Teste de compartilhamento ponta a ponta"
Cohesion: 0.25
Nodes (7): Client, daemons, pair(), ParamsOf, roots, sockets, start()

### Community 84 - "Biblioteca e frontmatter de skills"
Cohesion: 0.15
Nodes (13): GITHUB, Manifest, parseFrontmatter(), RepoHit, safeRel(), sha256(), SkillDetail, SkillFile (+5 more)

### Community 85 - "Catálogo de skills (pt)"
Cohesion: 0.15
Nodes (12): ANTHROPIC, CATEGORY_LABELS, F2_CATALOG, GENERATED, GeneratedSkill, POCOCK, POPULAR, PT (+4 more)

### Community 88 - "Parser de entrada do agente falso"
Cohesion: 0.23
Nodes (8): AgentOptions, AgentState, SPINNER, InputEvent, InputParser, partialSuffix(), readEscape(), parse()

### Community 89 - "Scripts npm"
Cohesion: 0.15
Nodes (13): scripts, build:cli, build:desktop, check, desktop, desktop:demo, lint, package (+5 more)

### Community 90 - "Build do agente Android"
Cohesion: 0.15
Nodes (11): androidJar, jdks, OUT, platform, ROOT, sdk, sources, SRC (+3 more)

### Community 91 - "Versão e protocolo da CLI"
Cohesion: 0.26
Nodes (6): Env, CliIO, USAGE, versionText(), PROTOCOL_VERSION, REGENTE_VERSION

### Community 92 - "Agrupador de saída do PTY"
Cohesion: 0.24
Nodes (5): PTY_BATCH_DELAY_MS, PTY_BATCH_MAX_BYTES, PtyBatcher, PtyBatchOptions, batcher()

### Community 93 - "Persistência do barramento (ThreadLog)"
Cohesion: 0.26
Nodes (7): open(), openBus(), OpenedBus, persistTo(), parseThreadFile(), fresh(), ThreadLog

### Community 94 - "Dependências do storage"
Cohesion: 0.17
Nodes (11): dependencies, @regente/protocol, zod, description, exports, @regente/protocol, zod, name (+3 more)

### Community 95 - "Dependências do testkit"
Cohesion: 0.17
Nodes (11): dependencies, node-pty, @regente/protocol, description, exports, node-pty, @regente/protocol, name (+3 more)

### Community 96 - "Atualizar catálogo de skills"
Cohesion: 0.17
Nodes (10): collected, headers, json(), OUT, ranked, REPO_ROOT, repos, Source (+2 more)

### Community 97 - "Shell do Electron e ícones"
Cohesion: 0.18
Nodes (5): { app, BrowserWindow }, path, electron, DIR, SIZES

### Community 98 - "Testes do servidor da UI"
Cohesion: 0.35
Nodes (5): isAllowedOrigin(), Client, connected(), ParamsOf, sockets

### Community 100 - "Entrada do daemon (main)"
Cohesion: 0.29
Nodes (8): android, browsers, defaultWorkspace(), FAKEAGENT_PROFILE, isAlive(), main(), runningDaemon(), regenteHome()

### Community 101 - "Configuração TS do renderer"
Cohesion: 0.20
Nodes (9): compilerOptions, jsx, lib, module, moduleResolution, types, extends, include (+1 more)

### Community 102 - "Dependências dos adaptadores"
Cohesion: 0.20
Nodes (9): dependencies, @regente/protocol, description, exports, @regente/protocol, name, private, type (+1 more)

### Community 103 - "Dependências do protocolo"
Cohesion: 0.20
Nodes (9): dependencies, zod, description, exports, zod, name, private, type (+1 more)

### Community 104 - "Main do agente falso"
Cohesion: 0.27
Nodes (6): CliResult, send(), argValue(), commandFor(), main(), runCli()

### Community 105 - "Console do emulador"
Cohesion: 0.29
Nodes (6): avdHome(), AvdInfo, consoleCommand(), consoleToken(), RunningEmulator, sdkDir()

### Community 106 - "Organizar blocos (arrange)"
Cohesion: 0.36
Nodes (3): arrange(), ARRANGE_GAP, ArrangeItem

### Community 108 - "Dependências das skills"
Cohesion: 0.25
Nodes (7): dependencies, description, exports, name, private, type, version

### Community 109 - "Daemon de demonstração"
Cohesion: 0.25
Nodes (7): daemon, exe, PROFILE, ROOT, rootArg, stop(), ws

### Community 110 - "Editor falso de teste"
Cohesion: 0.38
Nodes (6): app(), FAKE_CRAFT, FAKE_CRAFT_WINDOW, log(), mcp(), TOOLS

### Community 111 - "Ícone e mascote do Regente"
Cohesion: 0.40
Nodes (6): Regente App Icon (icon.png), Regente App Icon (PNG), Purple Pixel Claude Mascot with Glasses, Regente App Icon (SVG), Regente Desktop App, Regente Pixel-Art Mascot (purple creature with glasses)

### Community 112 - "tsconfig raiz"
Cohesion: 0.40
Nodes (4): exclude, extends, include, ./tsconfig.base.json

### Community 113 - "Ícone do PhotoCraft"
Cohesion: 0.50
Nodes (4): Criacao Catalog (Regente Desktop), PhotoCraft App Icon (Nine-Tailed Fox), Kitsune Engraving Illustration Style, PhotoCraft Photo Editor

### Community 114 - "CLI falsa (stub)"
Cohesion: 0.83
Nodes (3): json(), main(), readStdin()

### Community 115 - "Ícone do FilmCraft"
Cohesion: 0.67
Nodes (3): Regente Criacao catalog, FilmCraft video editor, FilmCraft App Icon (engraved owl on purple)

### Community 116 - "Tela de abertura (splash)"
Cohesion: 0.67
Nodes (3): Splash screen (H17), window.setProgress (H23 download progress), window.setStatus

## Ambiguous Edges - Review These
- `graphify usage rules for Claude` → `Regente README (requirements, commands, structure)`  [AMBIGUOUS]
  CLAUDE.md · relation: conceptually_related_to

## Knowledge Gaps
- **74 isolated node(s):** `@regente/protocol`, `@xterm/addon-fit`, `@xterm/addon-unicode11`, `@xterm/xterm`, `@xyflow/react` (+69 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1070 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **15 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `vitest` connect `Testes com fs e vitest` to `Barramento de mensagens e diretório`, `Adaptadores de agentes (Claude, Codex, MCP)`, `Terminais, skills e layout do canvas`, `Runtime e máquina de estados do nó`, `Desenhos e capturas de tela`, `PTY falso e testes de integração`, `Comandos do Android`, `Entrega de mensagens e ids`, `Tipos da UI e ids do protocolo`, `Scripts de build e processo do daemon`, `Agente Android via adb`, `RPC e códigos de saída`, `Bloco dos editores (CraftNode)`, `Imagens do SDK Android`, `Desempenho do emulador`, `Atualização automática`, `Protocolo: anexos e pastas`, `Skills do Regente e guias`, `Testes e2e do desktop`, `Modelo de mensagens e pares ativos`, `Servidor da UI e cliente`, `Servidor RPC e framing NDJSON`, `Composer e menções`, `Pacote raiz`, `Arquivos AGENT.md`, `Instalador dos editores`, `Snapshot de página e console`, `Downloads do portal`, `Relógio falso do runtime`, `Autoatualização da CLI`, `Teste de compartilhamento ponta a ponta`, `Biblioteca e frontmatter de skills`, `Parser de entrada do agente falso`, `Versão e protocolo da CLI`, `Agrupador de saída do PTY`, `Testes do servidor da UI`, `Organizar blocos (arrange)`?**
  _High betweenness centrality (0.084) - this node is a cross-community bridge._
- **What connects `@regente/protocol`, `@xterm/addon-fit`, `@xterm/addon-unicode11` to the rest of the system?**
  _74 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Canvas e posicionamento (App)` be split into smaller, more focused modules?**
  _Cohesion score 0.057124310288867254 - nodes in this community are weakly interconnected._
- **Why does `Daemon` connect `Daemon: nós e gravação` to `Compartilhamento: host e convidado`, `Adaptadores de agentes (Claude, Codex, MCP)`, `Armazenamento do canvas e workspaces`, `Runtime e máquina de estados do nó`, `Convites de compartilhamento`, `Envelope e envio do barramento`, `Testes com fs e vitest`, `PTY falso e testes de integração`, `Workspaces remotos (convidado)`, `Diretório estático e conexões`, `Despacho de RPC e erros`, `Automações (rotinas)`, `Portais no daemon`, `Andares (floors) e opções do daemon`, `NodeRuntime e progresso de entrega`, `Skills do Regente e guias`, `Loja de anexos`, `Servidor da UI e cliente`, `Servidor RPC e framing NDJSON`, `Conexão da UI (UiServer)`, `Loja de notas`, `Biblioteca de skills`, `Loja de pastas`, `Loja dos editores (CraftStore)`, `Benchmark de CPU do daemon`, `Teste de compartilhamento ponta a ponta`, `Testes do servidor da UI`, `Workspaces na UI`, `Entrada do daemon (main)`, `Editores na UI`, `Daemon de demonstração`?**
  _High betweenness centrality (0.065) - this node is a cross-community bridge._
- **Should `Barramento de mensagens e diretório` be split into smaller, more focused modules?**
  _Cohesion score 0.03894839337877313 - nodes in this community are weakly interconnected._
- **Why does `CraftWindows` connect `Janela dos editores (Catcher)` to `Processo principal e bandeja`?**
  _High betweenness centrality (0.032) - this node is a cross-community bridge._

### Low-confidence Hints
_AMBIGUOUS edges — the extractor was unsure. Verify before acting on these._

- **What is the exact relationship between `graphify usage rules for Claude` and `Regente README (requirements, commands, structure)`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._