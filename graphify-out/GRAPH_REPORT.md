# Graph Report - Maestri  (2026-11-30)

## Corpus Check
- 267 files · ~284,876 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 7 file(s) not represented in the graph (top: (none) 4, .dex 1, .ico 1)

## Summary
- 3513 nodes · 8934 edges · 138 communities (121 shown, 17 thin omitted)
- Extraction: 94% EXTRACTED · 6% INFERRED · 0% AMBIGUOUS · INFERRED: 500 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `d2c08bdd`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- daemonInfoFile
- bus.test.ts
- Compartilhamento: host e convidado
- adapters/src/index.ts
- storage/src/index.ts
- Terminais, skills e layout do canvas
- Sessão da tela e bloco Android
- Espelho de tela e PTY
- ref_node_fs
- Runtime e máquina de estados do nó
- Convites de compartilhamento
- PortalLayer.tsx
- Screenshot.tsx
- Documentos de plano e arquitetura
- SkillLibrary
- Envelope e envio do barramento
- Gerenciador do Android
- android/agent.ts
- Shell
- Comandos do Android
- delivery.ts
- Workspaces remotos (convidado)
- Tipos da UI e ids do protocolo
- Dependências do app desktop
- Daemon
- Despacho de RPC e erros
- ref_node_child_process
- Automações (rotinas)
- src/commands.ts
- Icon
- RPC e códigos de saída
- portals.ts
- FakeAgent
- Bloco dos editores (CraftNode)
- Imagens do SDK Android
- Processo principal e bandeja
- Desempenho do emulador
- Atualização automática
- RemoteShares
- daemon.ts
- vault.ts
- NodeRuntime e progresso de entrega
- Dependências do daemon
- fakeagent/agent.ts
- desktop.e2e.test.ts
- Agente Java do Android
- Página de navegador (CDP)
- Visão do portal no Electron
- session
- Empacotamento do desktop
- tokens.ts
- theme.ts
- FakePty
- input.ts
- server.ts
- Conexão da UI (UiServer)
- Loja de notas
- skills/src/index.ts
- Publicação de versões
- ui-server.ts
- Composer e menções
- CraftStore
- Comandos de página do navegador
- Janela dos editores (Catcher)
- Configuração base do TypeScript
- Dependências da CLI
- AttachmentStore
- Dependências do protótipo L0
- Navegador falso de teste
- Pacote raiz
- Dependências de desenvolvimento
- client.test.ts
- session
- Arquivos AGENT.md
- VaultPanel.tsx
- bus.ts
- folders.ts
- pty/manager.ts
- browser/commands.ts
- Downloads do portal
- mcp.test.ts
- PtyHarness
- Autoatualização da CLI
- storage/src/index.ts
- electron
- AndroidNode.tsx
- agent.test.ts
- ui-server.test.ts
- thread-log.test.ts
- Scripts npm
- share.test.ts
- MdPanel.tsx
- Agrupador de saída do PTY
- daemon/src/index.ts
- Dependências do storage
- Dependências do testkit
- Atualizar catálogo de skills
- PortalStore
- share.test.ts
- src/client.ts
- Configuração TS do renderer
- Dependências dos adaptadores
- Dependências do protocolo
- daemon/src/team.ts
- protocol/src/team.ts
- dependencies
- NodePtyProcess
- Dependências das skills
- ApiContext
- PortalStore
- Ícone e mascote do Regente
- tsconfig raiz
- Ícone do PhotoCraft
- CLI falsa (stub)
- Ícone do FilmCraft
- Tela de abertura (splash)
- daemon/src/main.ts
- Tipos de CSS
- cli/src/index.ts
- Tipos do postject
- attachments.ts
- floors.ts
- ref_node_crypto
- dependencies
- UiServer
- devDependencies
- BrowserManager
- cli.test.ts
- demo-daemon.ts
- fake-craft.ts
- skill-markdown.ts
- eslint.config.js
- dispatch
- engines

## God Nodes (most connected - your core abstractions)
1. `Daemon` - 169 edges
2. `vitest` - 69 edges
3. `Shell()` - 61 edges
4. `MessageBus` - 60 edges
5. `Icon()` - 47 edges
6. `newId()` - 47 edges
7. `AndroidManager` - 43 edges
8. `session` - 43 edges
9. `NodeRuntime` - 42 edges
10. `Envelope` - 37 edges

## Surprising Connections (you probably didn't know these)
- `L0 throwaway prototype page (xyflow + xterm)` --semantically_similar_to--> `Renderer index.html (CSP, #root, app.js)`  [INFERRED] [semantically similar]
  proto/l0/index.html → apps/desktop/src/renderer/index.html
- `TLS-PSK invite (regente:<base64url>, ECDHE-PSK)` --semantically_similar_to--> `Maestri Wire remote protocol (HTTPS/WSS, SPKI pin, pairing)`  [INFERRED] [semantically similar]
  docs/ADR-002-compartilhar.md → PROMPT-PLANEJAMENTO-MAESTRI-CLONE.md
- `launch()` --indirect_call--> `app()`  [INFERRED]
  e2e/desktop.e2e.test.ts → packages/testkit/src/fake-craft.ts
- `daemon` --calls--> `FakePty`  [EXTRACTED]
  scripts/bench-daemon-cpu.ts → packages/daemon/src/pty/fake-pty.ts
- `Folder` --references--> `VaultPage`  [EXTRACTED]
  apps/desktop/src/renderer/VaultPanel.tsx → packages/protocol/src/rpc.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **ask/reply delivery flow (CLI -> daemon bus -> safe PTY injection -> hooks -> reply)** — plano_regente_cli, plano_message_bus, plano_delivery_rule, plano_node_state_machine, docs_adr_adr_001_comunicacao_entre_agentes_claude_hooks, plano_pty_manager [EXTRACTED 1.00]
- **Canvas terminal rendering approach (xyflow frame + overlay xterm + clip-path)** — docs_plano_layout_canvas_xyflow_canvas, docs_plano_layout_canvas_overlay_terminal_layer, docs_plano_layout_canvas_clip_path_overlap, proto_l0_index_page [EXTRACTED 1.00]
- **Live share security model (TLS-PSK invite, roles, external node, connection-as-permission)** — docs_adr_002_compartilhar_tls_psk_invite, docs_adr_002_compartilhar_roles, docs_adr_002_compartilhar_guest_claude_external_node, docs_plano_layout_canvas_l3_connections_as_permission [INFERRED 0.85]

## Communities (138 total, 17 thin omitted)

### Community 0 - "daemonInfoFile"
Cohesion: 0.17
Nodes (10): Connection, DaemonSupervisor, isAlive(), readUiConnection(), SupervisorOptions, MAIN, REPO, supervisor() (+2 more)

### Community 1 - "bus.test.ts"
Cohesion: 0.06
Nodes (31): BusEvent, HUMAN, idx, NODES, Op, opArb, ops, pick (+23 more)

### Community 2 - "Compartilhamento: host e convidado"
Cohesion: 0.06
Nodes (10): attachmentSize(), GuestConnection, hostName(), localAddresses(), publicWorkspace(), Refused, ShareHost, errorResponse (+2 more)

### Community 3 - "adapters/src/index.ts"
Cohesion: 0.06
Nodes (42): CLAUDE_CODE_PROFILE, CLAUDE_HOOK_EVENTS, claudeArgs(), ClaudeArgsOptions, claudeEnv(), claudeProjectKey(), claudeSettings(), ClaudeSettingsOptions (+34 more)

### Community 4 - "storage/src/index.ts"
Cohesion: 0.06
Nodes (38): NoteEvent, NOTE_MAX_CHARS, atomicWriteAsync(), CANVAS_SCHEMA_VERSION, canvasFile, CanvasFileInput, Finite, Linkable (+30 more)

### Community 5 - "Terminais, skills e layout do canvas"
Cohesion: 0.06
Nodes (62): AgentModelButton(), choosesModel(), CLAUDE_MODELS, CODEX_EFFORTS, effortLabel(), EFFORTS, modelLabel(), ModelPicker() (+54 more)

### Community 6 - "Sessão da tela e bloco Android"
Cohesion: 0.04
Nodes (17): craftArm(), openCraft(), PortalRunner, PtySink, Queued, REMOVALS, run(), SessionState (+9 more)

### Community 7 - "Espelho de tela e PTY"
Cohesion: 0.05
Nodes (10): draftOf(), joinCells(), ScreenMirror, screen(), idlePrompt(), forceKill(), Listener, PtyExitInfo (+2 more)

### Community 8 - "ref_node_fs"
Cohesion: 0.11
Nodes (13): ADB_PORT, AvdInfo, consoleCommand(), consoleToken(), listAvds(), parseIni(), readIni(), RunningEmulator (+5 more)

### Community 9 - "Runtime e máquina de estados do nó"
Cohesion: 0.08
Nodes (29): AgentProfile, DialogRule, Clock, applyHumanInput(), submitsPrompt(), nextState(), PASSIVE_NOTIFICATIONS, SELF_TO_STATE (+21 more)

### Community 10 - "Convites de compartilhamento"
Cohesion: 0.05
Nodes (32): toUiMessage(), Pending, ATTACHMENT_SIZE, Invite, Json, ShareSnapshot, Tagged, ADR-0002 (+24 more)

### Community 11 - "PortalLayer.tsx"
Cohesion: 0.06
Nodes (37): emit(), EMPTY, FOLDER_CHANGED, folderPicked, listeners, noticeTimers, onDownloadFolder(), portalOfContents() (+29 more)

### Community 12 - "Screenshot.tsx"
Cohesion: 0.07
Nodes (56): linkInBox(), ZoomControls(), onStage(), DrawCapture(), DrawingLayer(), freehand(), Shape, sharpShot() (+48 more)

### Community 13 - "Documentos de plano e arquitetura"
Cohesion: 0.06
Nodes (36): CI check job (Windows/Ubuntu/macOS matrix), Renderer index.html (CSP, #root, app.js), graphify usage rules for Claude, ADR-002: share a live workspace (C6), Guest Claude as remote external node (addExternalNode), ADR-001: how agents communicate in Regente, Claude Code hooks for state (SessionStart, UserPromptSubmit, Stop, Notification), Inferred reply fallback (last_assistant_message, inferred:true) (+28 more)

### Community 14 - "SkillLibrary"
Cohesion: 0.15
Nodes (10): GITHUB, Manifest, RepoHit, safeRel(), sha256(), SkillDetail, SkillFile, SkillLibrary (+2 more)

### Community 15 - "Envelope e envio do barramento"
Cohesion: 0.14
Nodes (7): MessageBus, participantKey(), execute(), deliver(), BusError, Envelope, isTerminal()

### Community 16 - "Gerenciador do Android"
Cohesion: 0.10
Nodes (5): AndroidManager, alive(), killTree(), touch(), Emulator

### Community 17 - "android/agent.ts"
Cohesion: 0.14
Nodes (9): Adb, AdbStream, Reader, AGENT_IDLE_MS, decodeXml(), DeviceAgent, freePort(), parseUiXml() (+1 more)

### Community 18 - "Shell"
Cohesion: 0.05
Nodes (65): ATTACHMENT_SIZE, CanvasNode, edgeTypes, FIT, keepNode(), NO_DRAWINGS, nodeTypes, NONE (+57 more)

### Community 19 - "Comandos do Android"
Cohesion: 0.09
Nodes (31): UiNode, APP_ALIASES, CHANGE_WAIT_MS, Device, DeviceSession, findApp(), IMAGE_MARK(), KEYS (+23 more)

### Community 20 - "delivery.ts"
Cohesion: 0.07
Nodes (40): deliverUntilEnter(), AUTOMATION_SENDER_PREFIX, INLINE_BODY_MAX_CHARS, ParsedHeader, renderDelivery(), RenderedDelivery, renderHeader(), RenderOptions (+32 more)

### Community 21 - "Workspaces remotos (convidado)"
Cohesion: 0.12
Nodes (7): RemoteLink, ShareNotification, BridgeDelivery, Invite, RemoteInfo, UiNotification, UiParamsOf

### Community 22 - "Tipos da UI e ids do protocolo"
Cohesion: 0.08
Nodes (31): MessageKind, AttachmentId, AutomationId, ConnectionId, CraftId, FolderId, ID_PREFIXES, IdKind (+23 more)

### Community 23 - "Dependências do app desktop"
Cohesion: 0.09
Nodes (22): description, node-pty, react, react-dom, @regente/adapters, @regente/daemon, @regente/protocol, @regente/storage (+14 more)

### Community 24 - "Daemon"
Cohesion: 0.07
Nodes (9): startDaemon(), NodeInfo, close(), claudeSessionExists(), Daemon, isClaude(), roleText(), safeFileName() (+1 more)

### Community 25 - "Despacho de RPC e erros"
Cohesion: 0.08
Nodes (14): ALL_CAPABILITIES, Caller, canUseNote(), Handler, HANDLERS, interruptAllowed(), linkedCrafts(), NODE_ONLY (+6 more)

### Community 26 - "ref_node_child_process"
Cohesion: 0.06
Nodes (33): sdkDir(), esbuild, postject, androidJar, jdks, OUT, platform, ROOT (+25 more)

### Community 27 - "Automações (rotinas)"
Cohesion: 0.10
Nodes (14): AUTOMATION_DEFAULTS, AutomationDeps, AutomationEvent, AutomationStore, DEV, NAMES, QA, REV (+6 more)

### Community 28 - "src/commands.ts"
Cohesion: 0.14
Nodes (23): CliError, resolveIdentity(), ANDROID_COMMANDS, askBatch(), bodyText(), BROWSER_COMMANDS, Command, COMMANDS (+15 more)

### Community 29 - "Icon"
Cohesion: 0.14
Nodes (28): ChatPanel(), ChatPanelProps, PairFilter, Icon(), IconName, PATHS, useSession(), Cursors() (+20 more)

### Community 30 - "RPC e códigos de saída"
Cohesion: 0.07
Nodes (29): AttachmentInfo, AttachmentRef, Capability, DEFAULT_CAPABILITIES, Empty, EXIT_FOR_ERROR, FolderInfo, isMethodName() (+21 more)

### Community 31 - "portals.ts"
Cohesion: 0.20
Nodes (3): PortalBroker, PortalEvent, Sink

### Community 32 - "FakeAgent"
Cohesion: 0.14
Nodes (3): AgentIO, burst(), FakeAgent

### Community 33 - "Bloco dos editores (CraftNode)"
Cohesion: 0.11
Nodes (28): Attached, attachQueue, attachScreen(), blankAsked, CAPTURE, CRAFT_ABOUT, CRAFT_H, CRAFT_HEAD (+20 more)

### Community 34 - "Imagens do SDK Android"
Cohesion: 0.14
Nodes (26): createPhone(), PHONE_SPEC, phoneConfig(), phoneDir(), phoneExists(), PhoneSpec, REGENTE_PHONE, WARM_MARK (+18 more)

### Community 35 - "Processo principal e bandeja"
Cohesion: 0.08
Nodes (32): AndroidInput, forgetPortalView(), setPortalViewLog(), android, browsers, busyAgents(), craftLog(), craftWatched (+24 more)

### Community 36 - "Desempenho do emulador"
Cohesion: 0.13
Nodes (26): AndroidFrame, androidVersion(), AvdEntry, BootKind, Client, freePort(), AndroidPerf, clampPerf() (+18 more)

### Community 37 - "Atualização automática"
Cohesion: 0.11
Nodes (28): splashProgress(), splashStatus(), startUpdateWatch(), updateBeforeStart(), updateConfig(), blobPath(), changedFiles(), downloadFiles() (+20 more)

### Community 39 - "daemon.ts"
Cohesion: 0.03
Nodes (9): AddClaudeCodeInput, ATTACHMENT_SIZE, AUTO_COMPACT_DEFAULT, FOLDER_SIZE, NodeNameTaken, NodeRestore, TRASH_ORDER, TrashEntry (+1 more)

### Community 40 - "vault.ts"
Cohesion: 0.11
Nodes (21): oneLine(), Parsed, parseFrontmatter(), plain(), quote(), slug(), summaryOf(), open() (+13 more)

### Community 42 - "Dependências do daemon"
Cohesion: 0.10
Nodes (19): description, devDependencies, @regente/testkit, @types/ws, exports, ./testing, node-pty, @regente/adapters (+11 more)

### Community 43 - "fakeagent/agent.ts"
Cohesion: 0.28
Nodes (14): AskAction, DEFAULT_SCENARIO, isScenarioName(), resolveScenario(), Scenario, ScenarioName, SCENARIOS, FAKEAGENT_MAIN (+6 more)

### Community 44 - "desktop.e2e.test.ts"
Cohesion: 0.08
Nodes (15): addNode(), APP, ELECTRON, getAttribute(), launch(), link(), mainWindow(), openChat() (+7 more)

### Community 46 - "Página de navegador (CDP)"
Cohesion: 0.11
Nodes (3): BrowserPage, keyInfo(), agentSizedPortalView()

### Community 47 - "Visão do portal no Electron"
Cohesion: 0.15
Nodes (24): agentSized, applied, apply(), cdp(), check(), CHECK_AT_MS, checking, checkNow() (+16 more)

### Community 48 - "session"
Cohesion: 0.10
Nodes (18): find(), activePairs(), between(), clip(), describeNode(), FAILED, gridShape(), KIND_LABEL (+10 more)

### Community 49 - "Empacotamento do desktop"
Cohesion: 0.07
Nodes (21): cases, ELECTRON, out, ZOOMS, APP, appDir, build, cli (+13 more)

### Community 50 - "tokens.ts"
Cohesion: 0.29
Nodes (4): newToken(), Principal, same(), ADR-0001

### Community 51 - "theme.ts"
Cohesion: 0.11
Nodes (15): App(), DARK, initTheme(), LIGHT, listeners, setTheme(), Theme, useTheme() (+7 more)

### Community 52 - "FakePty"
Cohesion: 0.07
Nodes (23): open(), running, ws, open(), running, ws, CraftCommand, COMPACT_FOCUS (+15 more)

### Community 53 - "input.ts"
Cohesion: 0.21
Nodes (9): AgentOptions, AgentState, CliResult, SPINNER, InputEvent, InputParser, partialSuffix(), readEscape() (+1 more)

### Community 54 - "server.ts"
Cohesion: 0.13
Nodes (9): defaultSocketPath(), RpcServer, DecodedFrame, DEFAULT_MAX_FRAME_CHARS, encodeFrame(), NdjsonDecoder, parse(), enc (+1 more)

### Community 55 - "Conexão da UI (UiServer)"
Cohesion: 0.20
Nodes (4): toUiConnections(), toUiNode(), UiConnection, UiFailure

### Community 56 - "Loja de notas"
Cohesion: 0.22
Nodes (4): NoteError, NoteStore, NoteImage, UiNote

### Community 57 - "skills/src/index.ts"
Cohesion: 0.05
Nodes (50): arrange(), ARRANGE_GAP, ArrangeItem, parseFrontmatter(), calls, fakeFetch, GH, repos (+42 more)

### Community 58 - "Publicação de versões"
Cohesion: 0.09
Nodes (18): args, auth, body, DIST, FileEntry, have, keep, key (+10 more)

### Community 59 - "ui-server.ts"
Cohesion: 0.15
Nodes (4): HUMAN_METHODS, isAllowedOrigin(), Json, LOCAL

### Community 60 - "Composer e menções"
Cohesion: 0.17
Nodes (18): Composer(), ComposerCard(), drafts, NBSP, OpenComposer(), placeCaretAtEnd(), queryAtCaret(), serialize() (+10 more)

### Community 61 - "CraftStore"
Cohesion: 0.06
Nodes (31): CRAFT, CRAFT_APPS, CraftDef, GraphicsMode, appsDir(), CraftInstall, CraftInstaller, CraftSettings (+23 more)

### Community 62 - "Comandos de página do navegador"
Cohesion: 0.19
Nodes (4): Browser, num(), runOne(), DownloadEntry

### Community 63 - "Janela dos editores (Catcher)"
Cohesion: 0.15
Nodes (5): CRAFT_MIN_PX, CraftWindowInfo, CraftWindows, killCraftProcess(), SCRIPT

### Community 64 - "Configuração base do TypeScript"
Cohesion: 0.10
Nodes (20): compilerOptions, allowImportingTsExtensions, erasableSyntaxOnly, exactOptionalPropertyTypes, forceConsistentCasingInFileNames, isolatedModules, lib, module (+12 more)

### Community 65 - "Dependências da CLI"
Cohesion: 0.11
Nodes (18): dependencies, @regente/adapters, @regente/protocol, @regente/storage, description, devDependencies, @regente/daemon, @regente/testkit (+10 more)

### Community 66 - "AttachmentStore"
Cohesion: 0.26
Nodes (3): AttachmentStore, UiAttachment, attachmentDir()

### Community 67 - "Dependências do protótipo L0"
Cohesion: 0.11
Nodes (18): dependencies, react, react-dom, @xterm/addon-fit, @xterm/addon-webgl, @xterm/xterm, @xyflow/react, description (+10 more)

### Community 69 - "Pacote raiz"
Cohesion: 0.11
Nodes (17): description, @regente/adapters, @regente/daemon, @regente/protocol, @regente/storage, @regente/testkit, name, packageManager (+9 more)

### Community 70 - "Dependências de desenvolvimento"
Cohesion: 0.11
Nodes (18): devDependencies, esbuild, eslint, @eslint/js, fast-check, playwright-core, postject, rcedit (+10 more)

### Community 71 - "client.test.ts"
Cohesion: 0.11
Nodes (11): Pending, SocketFactory, SocketLike, client(), clients, daemons, UiClient, UiClientOptions (+3 more)

### Community 72 - "session"
Cohesion: 0.23
Nodes (10): addToNote(), imageFiles(), isImageName(), nameOf(), pathOfImage(), toBase64(), NoteData, NoteFlowNode (+2 more)

### Community 73 - "Arquivos AGENT.md"
Cohesion: 0.14
Nodes (17): agentRulesDir(), ancestors(), importsOf(), isFile(), isLazyRule(), listAgentMd(), MD_MAX_BYTES, mdAllowed() (+9 more)

### Community 74 - "VaultPanel.tsx"
Cohesion: 0.19
Nodes (13): md, renderVaultMarkdown(), splitFrontmatter(), wikilink, WikiToken, fmtDate(), Folder, FOLDER_LABEL (+5 more)

### Community 75 - "bus.ts"
Cohesion: 0.06
Nodes (26): BusOptions, DEFAULT_MAX_QUEUE, DEFAULT_RATE_LIMIT, InboxQuery, realClock, ReplyInput, SendInput, open() (+18 more)

### Community 76 - "folders.ts"
Cohesion: 0.18
Nodes (9): ATTACHMENT_READ_MAX, kindOf(), FOLDER_LIST_MAX, FolderError, FolderEvent, folderName(), listFolder(), dirs (+1 more)

### Community 77 - "pty/manager.ts"
Cohesion: 0.17
Nodes (11): AddNodeInput, buildNodeEnv(), Env, NodeIdentity, ADR-0001, nodePtySpawner, PtyManager, PtyManagerOptions (+3 more)

### Community 78 - "browser/commands.ts"
Cohesion: 0.13
Nodes (24): RunResult, BrowserSession, downloadLine(), netLine(), PASSIVE, Point, problems(), readPage() (+16 more)

### Community 79 - "Downloads do portal"
Cohesion: 0.21
Nodes (7): DownloadHooks, fileIn(), freePath(), listDownloads(), PortalDownloads, safeName(), dirs

### Community 80 - "mcp.test.ts"
Cohesion: 0.17
Nodes (7): RpcClient, hook(), releaseVersion(), run(), cli(), CLI_MAIN, WS

### Community 82 - "Autoatualização da CLI"
Cohesion: 0.22
Nodes (7): inside(), realSwapDeps, selfUpdate(), swap(), SwapDeps, SwapPlan, dirs

### Community 83 - "storage/src/index.ts"
Cohesion: 0.11
Nodes (16): ThreadId, runDir(), safeSegment(), threadFile(), workspaceDir(), LoadResult, MessageLine, parseThreadFile() (+8 more)

### Community 84 - "electron"
Cohesion: 0.40
Nodes (3): { app, BrowserWindow }, path, electron

### Community 85 - "AndroidNode.tsx"
Cohesion: 0.06
Nodes (52): ANDROID_H, ANDROID_W, AndroidNode(), deviceLabel(), gb(), KEYS, mb(), PerfPopover() (+44 more)

### Community 86 - "agent.test.ts"
Cohesion: 0.22
Nodes (6): Call, DEV, LIDER, send(), setup(), WS

### Community 87 - "ui-server.test.ts"
Cohesion: 0.27
Nodes (6): Client, connected(), ParamsOf, sockets, start(), DaemonInfo

### Community 88 - "thread-log.test.ts"
Cohesion: 0.20
Nodes (8): openBus(), OpenedBus, persistTo(), A, B, fresh(), WS, ThreadLog

### Community 89 - "Scripts npm"
Cohesion: 0.15
Nodes (13): scripts, build:cli, build:desktop, check, desktop, desktop:demo, lint, package (+5 more)

### Community 90 - "share.test.ts"
Cohesion: 0.11
Nodes (14): BUSY, busyTimer, c0, c1, client, daemon, IDLE, ptys (+6 more)

### Community 91 - "MdPanel.tsx"
Cohesion: 0.20
Nodes (13): listeners, toggleMdPanel(), useMdPanel(), Entry, fileName(), fmt(), folderOf(), GROUPS (+5 more)

### Community 92 - "Agrupador de saída do PTY"
Cohesion: 0.24
Nodes (5): PTY_BATCH_DELAY_MS, PTY_BATCH_MAX_BYTES, PtyBatcher, PtyBatchOptions, batcher()

### Community 93 - "daemon/src/index.ts"
Cohesion: 0.12
Nodes (22): RateLimit, CHECK_DEFAULT_LINES, CHECK_MAX_LINES, CheckOptions, checkScreen(), REDACTED, redactSecrets(), SECRET_PATTERNS (+14 more)

### Community 94 - "Dependências do storage"
Cohesion: 0.17
Nodes (11): dependencies, @regente/protocol, zod, description, exports, @regente/protocol, zod, name (+3 more)

### Community 95 - "Dependências do testkit"
Cohesion: 0.17
Nodes (11): dependencies, node-pty, @regente/protocol, description, exports, node-pty, @regente/protocol, name (+3 more)

### Community 96 - "Atualizar catálogo de skills"
Cohesion: 0.17
Nodes (10): collected, headers, json(), OUT, ranked, REPO_ROOT, repos, Source (+2 more)

### Community 97 - "PortalStore"
Cohesion: 0.14
Nodes (4): PortalStore, titleFor(), PortalDevice, UiPortal

### Community 98 - "share.test.ts"
Cohesion: 0.25
Nodes (7): Client, daemons, pair(), ParamsOf, roots, sockets, start()

### Community 100 - "src/client.ts"
Cohesion: 0.18
Nodes (9): Identity, Pending, rpcCraftBackend(), targetNotice(), Auth, buildRequest(), exitCodeForError(), ParamsOf (+1 more)

### Community 101 - "Configuração TS do renderer"
Cohesion: 0.20
Nodes (9): compilerOptions, jsx, lib, module, moduleResolution, types, extends, include (+1 more)

### Community 102 - "Dependências dos adaptadores"
Cohesion: 0.20
Nodes (9): dependencies, @regente/protocol, description, exports, @regente/protocol, name, private, type (+1 more)

### Community 103 - "Dependências do protocolo"
Cohesion: 0.20
Nodes (9): dependencies, zod, description, exports, zod, name, private, type (+1 more)

### Community 104 - "daemon/src/team.ts"
Cohesion: 0.15
Nodes (7): Apply, Sink, TeamBroker, TeamError, TeamResult, TeamDecision, TeamProposal

### Community 105 - "protocol/src/team.ts"
Cohesion: 0.13
Nodes (16): NoteTitle, AgentRef, checkTeamSpec(), LinkEnd, NoteRef, TEAM_MAX_AGENTS, TEAM_MAX_LINKS, TEAM_MAX_NOTES (+8 more)

### Community 106 - "dependencies"
Cohesion: 0.15
Nodes (13): dependencies, @grpc/grpc-js, @grpc/proto-loader, marked, node-pty, perfect-freehand, react, react-dom (+5 more)

### Community 107 - "NodePtyProcess"
Cohesion: 0.21
Nodes (3): NodePtyProcess, NodePtySpawnOptions, spawnNodePty()

### Community 108 - "Dependências das skills"
Cohesion: 0.25
Nodes (7): dependencies, description, exports, name, private, type, version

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

### Community 117 - "daemon/src/main.ts"
Cohesion: 0.16
Nodes (13): ExtraPreset, defaultWorkspace(), FAKEAGENT_PROFILE, isAlive(), main(), runningDaemon(), WorkspaceId, atomicWrite() (+5 more)

### Community 120 - "cli/src/index.ts"
Cohesion: 0.26
Nodes (6): Env, CliIO, USAGE, versionText(), PROTOCOL_VERSION, REGENTE_VERSION

### Community 123 - "attachments.ts"
Cohesion: 0.20
Nodes (6): AttachmentError, AttachmentEvent, IMAGE, TEXT, ATTACHMENT_MAX_BYTES, AttachmentKind

### Community 124 - "floors.ts"
Cohesion: 0.42
Nodes (8): branchExists(), createFloor(), floorDirty(), FloorError, floorRepo(), git(), removeFloor(), slugify()

### Community 125 - "ref_node_crypto"
Cohesion: 0.53
Nodes (4): argValue(), commandFor(), main(), runCli()

### Community 126 - "dependencies"
Cohesion: 0.20
Nodes (10): dependencies, node-pty, @regente/adapters, @regente/protocol, @regente/skills, @regente/storage, ws, @xterm/addon-serialize (+2 more)

### Community 129 - "devDependencies"
Cohesion: 0.25
Nodes (8): devDependencies, electron, @regente/adapters, @regente/daemon, @regente/storage, @regente/testkit, @types/react, @types/react-dom

### Community 131 - "cli.test.ts"
Cohesion: 0.14
Nodes (10): EXE, FAKEAGENT, REPO, agentEnv(), answerOnce(), cli(), CLI_MAIN, Result (+2 more)

### Community 132 - "demo-daemon.ts"
Cohesion: 0.25
Nodes (7): daemon, exe, PROFILE, ROOT, rootArg, stop(), ws

### Community 133 - "fake-craft.ts"
Cohesion: 0.38
Nodes (6): app(), FAKE_CRAFT, FAKE_CRAFT_WINDOW, log(), mcp(), TOOLS

### Community 134 - "skill-markdown.ts"
Cohesion: 0.40
Nodes (3): md, renderSkillMarkdown(), marked

### Community 136 - "dispatch"
Cohesion: 0.33
Nodes (4): callerFor(), clip(), dispatch(), orderInfo()

## Ambiguous Edges - Review These
- `graphify usage rules for Claude` → `Regente README (requirements, commands, structure)`  [AMBIGUOUS]
  CLAUDE.md · relation: conceptually_related_to

## Knowledge Gaps
- **74 isolated node(s):** `ADR-0001`, `ADR-0001`, `ADR-0002`, `ADR-0002`, `../../tsconfig.base.json` (+69 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1184 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **17 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `vitest` connect `skills/src/index.ts` to `daemonInfoFile`, `bus.test.ts`, `adapters/src/index.ts`, `cli.test.ts`, `Terminais, skills e layout do canvas`, `skill-markdown.ts`, `storage/src/index.ts`, `ref_node_fs`, `Runtime e máquina de estados do nó`, `Screenshot.tsx`, `Comandos do Android`, `delivery.ts`, `Tipos da UI e ids do protocolo`, `Automações (rotinas)`, `RPC e códigos de saída`, `Bloco dos editores (CraftNode)`, `Imagens do SDK Android`, `Desempenho do emulador`, `Atualização automática`, `vault.ts`, `desktop.e2e.test.ts`, `session`, `FakePty`, `input.ts`, `server.ts`, `Composer e menções`, `Pacote raiz`, `client.test.ts`, `Arquivos AGENT.md`, `folders.ts`, `pty/manager.ts`, `browser/commands.ts`, `Downloads do portal`, `mcp.test.ts`, `Autoatualização da CLI`, `agent.test.ts`, `ui-server.test.ts`, `thread-log.test.ts`, `Agrupador de saída do PTY`, `daemon/src/index.ts`, `share.test.ts`, `protocol/src/team.ts`, `cli/src/index.ts`?**
  _High betweenness centrality (0.098) - this node is a cross-community bridge._
- **What connects `ADR-0001`, `ADR-0001`, `ADR-0002` to the rest of the system?**
  _74 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `bus.test.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.05990338164251208 - nodes in this community are weakly interconnected._
- **Why does `Daemon` connect `Daemon` to `.connect`, `Compartilhamento: host e convidado`, `cli.test.ts`, `demo-daemon.ts`, `dispatch`, `Convites de compartilhamento`, `SkillLibrary`, `Envelope e envio do barramento`, `Workspaces remotos (convidado)`, `Automações (rotinas)`, `RemoteShares`, `daemon.ts`, `FakePty`, `server.ts`, `Conexão da UI (UiServer)`, `Loja de notas`, `ui-server.ts`, `CraftStore`, `AttachmentStore`, `client.test.ts`, `Arquivos AGENT.md`, `bus.ts`, `pty/manager.ts`, `mcp.test.ts`, `ui-server.test.ts`, `share.test.ts`, `daemon/src/index.ts`, `PortalStore`, `share.test.ts`, `.constructor`, `daemon/src/team.ts`, `ApiContext`, `PortalStore`, `daemon/src/main.ts`, `floors.ts`, `UiServer`?**
  _High betweenness centrality (0.086) - this node is a cross-community bridge._
- **Should `Compartilhamento: host e convidado` be split into smaller, more focused modules?**
  _Cohesion score 0.06377204884667571 - nodes in this community are weakly interconnected._
- **Why does `SkillLibrary` connect `SkillLibrary` to `Daemon`, `skills/src/index.ts`, `.constructor`, `daemon.ts`?**
  _High betweenness centrality (0.024) - this node is a cross-community bridge._

### Low-confidence Hints
_AMBIGUOUS edges — the extractor was unsure. Verify before acting on these._

- **What is the exact relationship between `graphify usage rules for Claude` and `Regente README (requirements, commands, structure)`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._