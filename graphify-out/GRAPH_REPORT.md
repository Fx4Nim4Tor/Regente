# Graph Report - Maestri  (2026-11-29)

## Corpus Check
- 265 files · ~282,907 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 7 file(s) not represented in the graph (top: (none) 4, .dex 1, .ico 1)

## Summary
- 3443 nodes · 9101 edges · 137 communities (119 shown, 18 thin omitted)
- Extraction: 95% EXTRACTED · 5% INFERRED · 0% AMBIGUOUS · INFERRED: 499 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `5175a87c`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- ref_node_child_process
- bus.test.ts
- Compartilhamento: host e convidado
- adapters/src/index.ts
- canvas-file.ts
- Terminais, skills e layout do canvas
- Sessão da tela e bloco Android
- Espelho de tela e PTY
- emulator.ts
- Runtime e máquina de estados do nó
- Convites de compartilhamento
- Portais (navegadores) na tela
- Screenshot.tsx
- Documentos de plano e arquitetura
- PortalLayer.tsx
- Envelope e envio do barramento
- Gerenciador do Android
- bus.property.test.ts
- Shell
- Comandos do Android
- delivery.ts
- Workspaces remotos (convidado)
- Tipos da UI e ids do protocolo
- Dependências do app desktop
- Daemon
- Despacho de RPC e erros
- build-cli.ts
- Automações (rotinas)
- Comandos da CLI
- Icon
- RPC e códigos de saída
- portals.ts
- FakeAgent
- Bloco dos editores (CraftNode)
- Imagens do SDK Android
- Processo principal e bandeja
- Desempenho do emulador
- Atualização automática
- drawing.ts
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
- protocol/src/index.ts
- input.ts
- server.ts
- Conexão da UI (UiServer)
- Loja de notas
- skills/src/index.ts
- Publicação de versões
- ui-server.ts
- Composer e menções
- store.ts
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
- portal-store.ts
- Arquivos AGENT.md
- install.ts
- envelope.ts
- folders.ts
- pty/manager.ts
- browser/commands.ts
- Downloads do portal
- CraftRunner
- PtyHarness
- Autoatualização da CLI
- storage/src/index.ts
- electron
- FolderNode.tsx
- agent.test.ts
- ui-server.test.ts
- ref_node_fs
- Scripts npm
- share.test.ts
- session
- Agrupador de saída do PTY
- daemon/src/index.ts
- Dependências do storage
- Dependências do testkit
- Atualizar catálogo de skills
- CraftStore
- browser/commands.ts
- StaticDirectory
- CraftApp
- Configuração TS do renderer
- Dependências dos adaptadores
- Dependências do protocolo
- daemon/src/team.ts
- protocol/src/team.ts
- Organizar blocos (arrange)
- template-file.ts
- Dependências das skills
- ApiContext
- PortalStore
- Ícone e mascote do Regente
- tsconfig raiz
- Ícone do PhotoCraft
- CLI falsa (stub)
- Ícone do FilmCraft
- Tela de abertura (splash)
- workspace-index.ts
- Tipos de CSS
- notes.ts
- Tipos do postject
- attachments.ts
- floors.ts
- ref_node_crypto
- build-desktop.ts
- .stop
- test.mjs
- BrowserManager
- cli.test.ts
- UiCraft
- Emulator
- .graphicsMode
- framing.ts
- errorResponse

## God Nodes (most connected - your core abstractions)
1. `Daemon` - 167 edges
2. `vitest` - 68 edges
3. `Shell()` - 61 edges
4. `MessageBus` - 60 edges
5. `newId()` - 54 edges
6. `Icon()` - 47 edges
7. `AndroidManager` - 43 edges
8. `Envelope` - 43 edges
9. `session` - 42 edges
10. `NodeRuntime` - 42 edges

## Surprising Connections (you probably didn't know these)
- `L0 throwaway prototype page (xyflow + xterm)` --semantically_similar_to--> `Renderer index.html (CSP, #root, app.js)`  [INFERRED] [semantically similar]
  proto/l0/index.html → apps/desktop/src/renderer/index.html
- `TLS-PSK invite (regente:<base64url>, ECDHE-PSK)` --semantically_similar_to--> `Maestri Wire remote protocol (HTTPS/WSS, SPKI pin, pairing)`  [INFERRED] [semantically similar]
  docs/ADR-002-compartilhar.md → PROMPT-PLANEJAMENTO-MAESTRI-CLONE.md
- `android` --calls--> `regenteHome()`  [EXTRACTED]
  apps/desktop/src/main/main.ts → packages/storage/src/paths.ts
- `browsers` --calls--> `regenteHome()`  [EXTRACTED]
  apps/desktop/src/main/main.ts → packages/storage/src/paths.ts
- `msg()` --calls--> `newId()`  [EXTRACTED]
  apps/desktop/src/shared/model.test.ts → packages/protocol/src/ids.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **ask/reply delivery flow (CLI -> daemon bus -> safe PTY injection -> hooks -> reply)** — plano_regente_cli, plano_message_bus, plano_delivery_rule, plano_node_state_machine, docs_adr_adr_001_comunicacao_entre_agentes_claude_hooks, plano_pty_manager [EXTRACTED 1.00]
- **Canvas terminal rendering approach (xyflow frame + overlay xterm + clip-path)** — docs_plano_layout_canvas_xyflow_canvas, docs_plano_layout_canvas_overlay_terminal_layer, docs_plano_layout_canvas_clip_path_overlap, proto_l0_index_page [EXTRACTED 1.00]
- **Live share security model (TLS-PSK invite, roles, external node, connection-as-permission)** — docs_adr_002_compartilhar_tls_psk_invite, docs_adr_002_compartilhar_roles, docs_adr_002_compartilhar_guest_claude_external_node, docs_plano_layout_canvas_l3_connections_as_permission [INFERRED 0.85]

## Communities (137 total, 18 thin omitted)

### Community 0 - "ref_node_child_process"
Cohesion: 0.07
Nodes (23): CRAFT_MIN_PX, CraftWindowInfo, SCRIPT, Connection, DaemonSupervisor, isAlive(), readUiConnection(), SupervisorOptions (+15 more)

### Community 1 - "bus.test.ts"
Cohesion: 0.07
Nodes (23): Clock, DEV, FORA, HUMAN, LIDER, QA, REV, setup() (+15 more)

### Community 2 - "Compartilhamento: host e convidado"
Cohesion: 0.06
Nodes (14): NodeInfo, toUiMessage(), attachmentSize(), GuestConnection, hostName(), Invite, localAddresses(), publicWorkspace() (+6 more)

### Community 3 - "adapters/src/index.ts"
Cohesion: 0.06
Nodes (42): CLAUDE_CODE_PROFILE, CLAUDE_HOOK_EVENTS, claudeArgs(), ClaudeArgsOptions, claudeEnv(), claudeProjectKey(), claudeSettings(), ClaudeSettingsOptions (+34 more)

### Community 4 - "canvas-file.ts"
Cohesion: 0.09
Nodes (17): atomicWriteAsync(), CANVAS_SCHEMA_VERSION, CanvasFileInput, Finite, Linkable, readCanvas(), SavedAttachment, SavedCraft (+9 more)

### Community 5 - "Terminais, skills e layout do canvas"
Cohesion: 0.08
Nodes (46): openComposer(), IconName, PATHS, quotePath(), toggleMdPanel(), Detail, Tab, acceptsSkills() (+38 more)

### Community 6 - "Sessão da tela e bloco Android"
Cohesion: 0.03
Nodes (31): ANDROID_H, ANDROID_W, AndroidNode(), deviceLabel(), gb(), KEYS, mb(), PerfPopover() (+23 more)

### Community 7 - "Espelho de tela e PTY"
Cohesion: 0.06
Nodes (8): draftOf(), joinCells(), ScreenMirror, screen(), idlePrompt(), forceKill(), PtySession, RuntimeOptions

### Community 8 - "emulator.ts"
Cohesion: 0.15
Nodes (11): alive(), avdHome(), AvdInfo, consoleCommand(), consoleToken(), killTree(), listAvds(), readIni() (+3 more)

### Community 9 - "Runtime e máquina de estados do nó"
Cohesion: 0.09
Nodes (24): DialogRule, PromptMatch, applyHumanInput(), submitsPrompt(), nextState(), PASSIVE_NOTIFICATIONS, SELF_TO_STATE, StateSignal (+16 more)

### Community 10 - "Convites de compartilhamento"
Cohesion: 0.06
Nodes (30): Pending, ATTACHMENT_SIZE, Json, Tagged, ADR-0002, AgentJoin, AgentLeave, AttachmentUpload (+22 more)

### Community 11 - "Portais (navegadores) na tela"
Cohesion: 0.12
Nodes (7): portalOfContents(), registerSharpShot(), registerView(), WebviewEl, applyDevice(), parseOpen(), PortalView()

### Community 12 - "Screenshot.tsx"
Cohesion: 0.12
Nodes (29): ZoomControls(), onStage(), sharpShot(), capture(), COLORS, contentOf(), coverWith(), EditTool (+21 more)

### Community 13 - "Documentos de plano e arquitetura"
Cohesion: 0.06
Nodes (36): CI check job (Windows/Ubuntu/macOS matrix), Renderer index.html (CSP, #root, app.js), graphify usage rules for Claude, ADR-002: share a live workspace (C6), Guest Claude as remote external node (addExternalNode), ADR-001: how agents communicate in Regente, Claude Code hooks for state (SessionStart, UserPromptSubmit, Stop, Notification), Inferred reply fallback (last_assistant_message, inferred:true) (+28 more)

### Community 14 - "PortalLayer.tsx"
Cohesion: 0.17
Nodes (17): Stacking, usePortalUi(), viewOf(), DESKTOP_UA, Props, q(), toScript(), PORTAL_BODY_INSET (+9 more)

### Community 15 - "Envelope e envio do barramento"
Cohesion: 0.13
Nodes (7): MessageBus, participantKey(), execute(), deliver(), BusError, Envelope, isTerminal()

### Community 16 - "Gerenciador do Android"
Cohesion: 0.15
Nodes (4): AndroidManager, freePort(), portFree(), touch()

### Community 17 - "bus.property.test.ts"
Cohesion: 0.12
Nodes (15): BusEvent, HUMAN, idx, NODES, Op, opArb, ops, pick (+7 more)

### Community 18 - "Shell"
Cohesion: 0.06
Nodes (68): ATTACHMENT_SIZE, CanvasNode, edgeTypes, FIT, keepNode(), NO_DRAWINGS, nodeTypes, NONE (+60 more)

### Community 19 - "Comandos do Android"
Cohesion: 0.06
Nodes (39): Adb, AdbStream, Reader, AGENT_IDLE_MS, decodeXml(), DeviceAgent, freePort(), parseUiXml() (+31 more)

### Community 20 - "delivery.ts"
Cohesion: 0.12
Nodes (24): deliverUntilEnter(), AUTOMATION_SENDER_PREFIX, INLINE_BODY_MAX_CHARS, ParsedHeader, renderDelivery(), RenderedDelivery, renderHeader(), RenderOptions (+16 more)

### Community 21 - "Workspaces remotos (convidado)"
Cohesion: 0.10
Nodes (5): claudeSessionExists(), RemoteLink, RemoteShares, ShareNotification, ShareSnapshot

### Community 22 - "Tipos da UI e ids do protocolo"
Cohesion: 0.10
Nodes (24): AttachmentId, AutomationId, ConnectionId, CraftId, FolderId, ID_PREFIXES, IdKind, idTime() (+16 more)

### Community 23 - "Dependências do app desktop"
Cohesion: 0.05
Nodes (43): dependencies, @grpc/grpc-js, @grpc/proto-loader, marked, node-pty, perfect-freehand, react, react-dom (+35 more)

### Community 24 - "Daemon"
Cohesion: 0.06
Nodes (13): startDaemon(), CodexCommand, open(), open(), Daemon, isClaude(), TeamResult, open() (+5 more)

### Community 25 - "Despacho de RPC e erros"
Cohesion: 0.07
Nodes (16): ALL_CAPABILITIES, Caller, canUseNote(), clip(), Handler, HANDLERS, interruptAllowed(), linkedCrafts() (+8 more)

### Community 26 - "build-cli.ts"
Cohesion: 0.15
Nodes (12): postject, BLOB, BUNDLE, bundleSha, EXE, KEEP, mb, OUT (+4 more)

### Community 27 - "Automações (rotinas)"
Cohesion: 0.10
Nodes (14): AUTOMATION_DEFAULTS, AutomationDeps, AutomationEvent, AutomationStore, DEV, NAMES, QA, REV (+6 more)

### Community 28 - "Comandos da CLI"
Cohesion: 0.06
Nodes (47): Result, CliError, Env, Identity, Pending, resolveIdentity(), RpcClient, ANDROID_COMMANDS (+39 more)

### Community 29 - "Icon"
Cohesion: 0.08
Nodes (43): ask(), choose(), ConfirmDialog(), emit(), listeners, Pending, settle(), CraftPage() (+35 more)

### Community 30 - "RPC e códigos de saída"
Cohesion: 0.08
Nodes (27): NodeStatus, AttachmentInfo, AttachmentRef, DEFAULT_CAPABILITIES, Empty, EXIT_FOR_ERROR, FolderInfo, METHOD_NAMES (+19 more)

### Community 31 - "portals.ts"
Cohesion: 0.16
Nodes (6): PortalBroker, PortalEvent, PortalReply, Sink, PortalCommand, PortalDevice

### Community 32 - "FakeAgent"
Cohesion: 0.14
Nodes (3): AgentIO, burst(), FakeAgent

### Community 33 - "Bloco dos editores (CraftNode)"
Cohesion: 0.08
Nodes (29): Attached, attachQueue, attachScreen(), blankAsked, CAPTURE, CRAFT_ABOUT, CRAFT_H, CRAFT_HEAD (+21 more)

### Community 34 - "Imagens do SDK Android"
Cohesion: 0.15
Nodes (25): createPhone(), PHONE_SPEC, phoneConfig(), phoneDir(), phoneExists(), PhoneSpec, REGENTE_PHONE, WARM_MARK (+17 more)

### Community 35 - "Processo principal e bandeja"
Cohesion: 0.09
Nodes (29): android, browsers, busyAgents(), craftLog(), craftWatched, craftWindows, createSplash(), createTray() (+21 more)

### Community 36 - "Desempenho do emulador"
Cohesion: 0.13
Nodes (26): AndroidFrame, AndroidInput, androidVersion(), AvdEntry, BootKind, Client, parseIni(), AndroidPerf (+18 more)

### Community 37 - "Atualização automática"
Cohesion: 0.11
Nodes (28): splashProgress(), splashStatus(), startUpdateWatch(), updateBeforeStart(), updateConfig(), blobPath(), changedFiles(), downloadFiles() (+20 more)

### Community 38 - "drawing.ts"
Cohesion: 0.15
Nodes (23): linkInBox(), DrawCapture(), DrawingLayer(), freehand(), Shape, isPlaceTool(), arrowHeadPath(), Box (+15 more)

### Community 39 - "daemon.ts"
Cohesion: 0.12
Nodes (16): MD_MAX_BYTES, CraftCommand, ATTACHMENT_SIZE, AUTO_COMPACT_DEFAULT, COMPACT_FOCUS, DaemonOptions, ExtraPreset, FOLDER_SIZE (+8 more)

### Community 40 - "vault.ts"
Cohesion: 0.08
Nodes (34): md, renderVaultMarkdown(), splitFrontmatter(), wikilink, WikiToken, fmtDate(), Folder, FOLDER_LABEL (+26 more)

### Community 42 - "Dependências do daemon"
Cohesion: 0.07
Nodes (29): dependencies, node-pty, @regente/adapters, @regente/protocol, @regente/skills, @regente/storage, ws, @xterm/addon-serialize (+21 more)

### Community 43 - "fakeagent/agent.ts"
Cohesion: 0.27
Nodes (13): AskAction, DEFAULT_SCENARIO, isScenarioName(), resolveScenario(), Scenario, ScenarioName, SCENARIOS, PtyExit (+5 more)

### Community 44 - "desktop.e2e.test.ts"
Cohesion: 0.07
Nodes (21): addNode(), APP, ELECTRON, getAttribute(), launch(), link(), mainWindow(), openChat() (+13 more)

### Community 46 - "Página de navegador (CDP)"
Cohesion: 0.11
Nodes (3): BrowserPage, keyInfo(), agentSizedPortalView()

### Community 47 - "Visão do portal no Electron"
Cohesion: 0.13
Nodes (26): agentSized, applied, apply(), cdp(), check(), CHECK_AT_MS, checking, checkNow() (+18 more)

### Community 48 - "session"
Cohesion: 0.07
Nodes (22): ChatPanel(), ChatPanelProps, PairFilter, craftArm(), openCraft(), session, activePairs(), between() (+14 more)

### Community 49 - "Empacotamento do desktop"
Cohesion: 0.11
Nodes (17): APP, appDir, build, cli, commit, electronDir, files, manifest (+9 more)

### Community 50 - "tokens.ts"
Cohesion: 0.22
Nodes (5): newToken(), Principal, same(), TokenRegistry, ADR-0001

### Community 51 - "theme.ts"
Cohesion: 0.17
Nodes (8): App(), DARK, initTheme(), LIGHT, listeners, setTheme(), Theme, useTheme()

### Community 52 - "protocol/src/index.ts"
Cohesion: 0.08
Nodes (26): running, ws, running, ws, start(), defaultWorkspace(), FAKEAGENT_PROFILE, isAlive() (+18 more)

### Community 53 - "input.ts"
Cohesion: 0.21
Nodes (9): AgentOptions, AgentState, CliResult, SPINNER, InputEvent, InputParser, partialSuffix(), readEscape() (+1 more)

### Community 54 - "server.ts"
Cohesion: 0.18
Nodes (5): defaultSocketPath(), RpcServer, NdjsonDecoder, parse(), RpcResponse

### Community 55 - "Conexão da UI (UiServer)"
Cohesion: 0.23
Nodes (4): toUiConnections(), toUiNode(), UiConnection, UiMethod

### Community 56 - "Loja de notas"
Cohesion: 0.18
Nodes (5): safeFileName(), NoteError, NoteStore, NoteImage, UiNote

### Community 57 - "skills/src/index.ts"
Cohesion: 0.06
Nodes (51): GITHUB, Manifest, parseFrontmatter(), RepoHit, safeRel(), sha256(), SkillDetail, SkillFile (+43 more)

### Community 58 - "Publicação de versões"
Cohesion: 0.09
Nodes (18): args, auth, body, DIST, FileEntry, have, keep, key (+10 more)

### Community 59 - "ui-server.ts"
Cohesion: 0.11
Nodes (11): HUMAN_METHODS, isAllowedOrigin(), Json, LOCAL, UiFailure, BusErrorReason, CODE, MethodName (+3 more)

### Community 60 - "Composer e menções"
Cohesion: 0.10
Nodes (29): bodyRect(), CanvasNode, FOOT_H, grow(), HEAD_H, MIN_H, MIN_W, NODE_H (+21 more)

### Community 61 - "store.ts"
Cohesion: 0.11
Nodes (12): CRAFT, CRAFT_APPS, CraftDef, CraftSession, panicOf(), realDeps, RunnerDeps, RunnerEvent (+4 more)

### Community 62 - "Comandos de página do navegador"
Cohesion: 0.18
Nodes (4): Browser, readPage(), runOne(), target()

### Community 64 - "Configuração base do TypeScript"
Cohesion: 0.10
Nodes (20): compilerOptions, allowImportingTsExtensions, erasableSyntaxOnly, exactOptionalPropertyTypes, forceConsistentCasingInFileNames, isolatedModules, lib, module (+12 more)

### Community 65 - "Dependências da CLI"
Cohesion: 0.11
Nodes (18): dependencies, @regente/adapters, @regente/protocol, @regente/storage, description, devDependencies, @regente/daemon, @regente/testkit (+10 more)

### Community 66 - "AttachmentStore"
Cohesion: 0.18
Nodes (3): AttachmentStore, UiAttachment, attachmentDir()

### Community 67 - "Dependências do protótipo L0"
Cohesion: 0.07
Nodes (25): dependencies, react, react-dom, @xterm/addon-fit, @xterm/addon-webgl, @xterm/xterm, @xyflow/react, description (+17 more)

### Community 69 - "Pacote raiz"
Cohesion: 0.09
Nodes (21): description, engines, node, @regente/adapters, @regente/daemon, @regente/protocol, @regente/storage, @regente/testkit (+13 more)

### Community 70 - "Dependências de desenvolvimento"
Cohesion: 0.11
Nodes (18): devDependencies, esbuild, eslint, @eslint/js, fast-check, playwright-core, postject, rcedit (+10 more)

### Community 71 - "client.test.ts"
Cohesion: 0.08
Nodes (19): Pending, SocketFactory, SocketLike, client(), clients, daemons, UiClient, UiClientOptions (+11 more)

### Community 72 - "portal-store.ts"
Cohesion: 0.15
Nodes (16): emit(), EMPTY, FOLDER_CHANGED, folderPicked, listeners, noticeTimers, portalUi, setPortalUi() (+8 more)

### Community 73 - "Arquivos AGENT.md"
Cohesion: 0.22
Nodes (16): agentRulesDir(), ancestors(), importsOf(), isFile(), isLazyRule(), listAgentMd(), mdAllowed(), MdEntry (+8 more)

### Community 74 - "install.ts"
Cohesion: 0.14
Nodes (11): appsDir(), CraftInstall, CraftSettings, ENTITIES, extractZip(), InstallerOptions, readmeText(), releaseNotes() (+3 more)

### Community 75 - "envelope.ts"
Cohesion: 0.13
Nodes (15): ReplyInput, SendInput, Attachment, Body, HumanRef, LIMITS, MessageKind, NewEnvelopeInput (+7 more)

### Community 76 - "folders.ts"
Cohesion: 0.21
Nodes (8): kindOf(), FOLDER_LIST_MAX, FolderError, FolderEvent, folderName(), listFolder(), dirs, FolderFile

### Community 77 - "pty/manager.ts"
Cohesion: 0.08
Nodes (19): buildNodeEnv(), Env, NodeIdentity, ADR-0001, nodePtySpawner, PtyManager, PtyManagerOptions, SpawnerOptions (+11 more)

### Community 78 - "browser/commands.ts"
Cohesion: 0.19
Nodes (12): BrowserSession, HOME, LOGIN, ConsoleEntry, Msg, NAMED, NetEntry, findItem() (+4 more)

### Community 79 - "Downloads do portal"
Cohesion: 0.21
Nodes (7): DownloadHooks, fileIn(), freePath(), listDownloads(), PortalDownloads, safeName(), dirs

### Community 82 - "Autoatualização da CLI"
Cohesion: 0.22
Nodes (7): inside(), realSwapDeps, selfUpdate(), swap(), SwapDeps, SwapPlan, dirs

### Community 83 - "storage/src/index.ts"
Cohesion: 0.19
Nodes (14): canvasFile, safeSegment(), threadFile(), workspaceDir(), LoadResult, MessageLine, parseThreadFile(), Participant (+6 more)

### Community 84 - "electron"
Cohesion: 0.18
Nodes (5): { app, BrowserWindow }, path, electron, DIR, SIZES

### Community 85 - "FolderNode.tsx"
Cohesion: 0.13
Nodes (24): AttachmentData, AttachmentFlowNode, AttachmentNode(), fileUrl(), formatSize(), Entry, FolderData, FolderFlowNode (+16 more)

### Community 86 - "agent.test.ts"
Cohesion: 0.18
Nodes (7): ask(), Call, DEV, LIDER, send(), setup(), WS

### Community 87 - "ui-server.test.ts"
Cohesion: 0.30
Nodes (5): Client, connected(), ParamsOf, sockets, DaemonInfo

### Community 88 - "ref_node_fs"
Cohesion: 0.07
Nodes (19): ADB_PORT, EXE, FAKEAGENT, REPO, DEV, LIDER, WS, Call (+11 more)

### Community 89 - "Scripts npm"
Cohesion: 0.15
Nodes (13): scripts, build:cli, build:desktop, check, desktop, desktop:demo, lint, package (+5 more)

### Community 90 - "share.test.ts"
Cohesion: 0.08
Nodes (16): start(), FakePty, BUSY, busyTimer, c0, c1, client, daemon (+8 more)

### Community 91 - "session"
Cohesion: 0.22
Nodes (11): AUTOMATION_H, AUTOMATION_W, AutomationData, AutomationFlowNode, AutomationForm(), AutomationNode(), clock(), describeAutomation() (+3 more)

### Community 92 - "Agrupador de saída do PTY"
Cohesion: 0.24
Nodes (5): PTY_BATCH_DELAY_MS, PTY_BATCH_MAX_BYTES, PtyBatcher, PtyBatchOptions, batcher()

### Community 93 - "daemon/src/index.ts"
Cohesion: 0.06
Nodes (38): BusOptions, DEFAULT_MAX_QUEUE, DEFAULT_RATE_LIMIT, InboxQuery, RateLimit, realClock, open(), ThreadInfo (+30 more)

### Community 94 - "Dependências do storage"
Cohesion: 0.17
Nodes (11): dependencies, @regente/protocol, zod, description, exports, @regente/protocol, zod, name (+3 more)

### Community 95 - "Dependências do testkit"
Cohesion: 0.17
Nodes (11): dependencies, node-pty, @regente/protocol, description, exports, node-pty, @regente/protocol, name (+3 more)

### Community 96 - "Atualizar catálogo de skills"
Cohesion: 0.17
Nodes (10): collected, headers, json(), OUT, ranked, REPO_ROOT, repos, Source (+2 more)

### Community 98 - "browser/commands.ts"
Cohesion: 0.26
Nodes (11): parseScript(), downloadLine(), netLine(), num(), PASSIVE, Point, problems(), runBrowserScript() (+3 more)

### Community 99 - "StaticDirectory"
Cohesion: 0.09
Nodes (4): pairKey(), StaticDirectory, NodeRef, SavedLink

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
Cohesion: 0.12
Nodes (9): PRESET_LABEL, ProposalCard(), Apply, Sink, TeamBroker, TeamError, pruneTeamSpec(), TeamDecision (+1 more)

### Community 105 - "protocol/src/team.ts"
Cohesion: 0.13
Nodes (15): NoteTitle, AgentRef, checkTeamSpec(), LinkEnd, NoteRef, TEAM_MAX_AGENTS, TEAM_MAX_LINKS, TEAM_MAX_NOTES (+7 more)

### Community 106 - "Organizar blocos (arrange)"
Cohesion: 0.36
Nodes (3): arrange(), ARRANGE_GAP, ArrangeItem

### Community 107 - "template-file.ts"
Cohesion: 0.10
Nodes (14): MAX_DRAWINGS, PortalDeviceId, SavedViewport, parseTemplate(), Ref, TEMPLATE_ATTACHMENT_MAX, TEMPLATE_ATTACHMENTS_TOTAL, TEMPLATE_KIND (+6 more)

### Community 108 - "Dependências das skills"
Cohesion: 0.25
Nodes (7): dependencies, description, exports, name, private, type, version

### Community 110 - "PortalStore"
Cohesion: 0.11
Nodes (6): FolderStore, PortalStore, titleFor(), UiFolder, UiParamsOf, UiPortal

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

### Community 117 - "workspace-index.ts"
Cohesion: 0.36
Nodes (6): atomicWrite(), readWorkspaceIndex(), serializeWorkspaceIndex(), WorkspaceIndex, workspaceIndexFile(), writeWorkspaceIndex()

### Community 120 - "notes.ts"
Cohesion: 0.24
Nodes (6): NoteEvent, NOTE_MAX_CHARS, noteFile(), readNoteText(), removeNoteFile(), writeNoteText()

### Community 123 - "attachments.ts"
Cohesion: 0.18
Nodes (7): ATTACHMENT_READ_MAX, AttachmentError, AttachmentEvent, IMAGE, TEXT, ATTACHMENT_MAX_BYTES, AttachmentKind

### Community 124 - "floors.ts"
Cohesion: 0.42
Nodes (8): branchExists(), createFloor(), floorDirty(), FloorError, floorRepo(), git(), removeFloor(), slugify()

### Community 125 - "ref_node_crypto"
Cohesion: 0.43
Nodes (4): argValue(), commandFor(), main(), runCli()

### Community 126 - "build-desktop.ts"
Cohesion: 0.20
Nodes (9): esbuild, APP, args, CLI, NATIVE, node, OUT, require (+1 more)

### Community 129 - "test.mjs"
Cohesion: 0.25
Nodes (4): cases, ELECTRON, out, ZOOMS

### Community 130 - "BrowserManager"
Cohesion: 0.36
Nodes (3): RunResult, BrowserManager, DownloadEntry

### Community 131 - "cli.test.ts"
Cohesion: 0.32
Nodes (5): agentEnv(), answerOnce(), cli(), CLI_MAIN, WS

### Community 135 - "framing.ts"
Cohesion: 0.33
Nodes (4): DecodedFrame, DEFAULT_MAX_FRAME_CHARS, encodeFrame(), enc

### Community 136 - "errorResponse"
Cohesion: 0.33
Nodes (5): dispatch(), errorResponse, isMethodName(), parseRequest(), resultResponse()

## Ambiguous Edges - Review These
- `graphify usage rules for Claude` → `Regente README (requirements, commands, structure)`  [AMBIGUOUS]
  CLAUDE.md · relation: conceptually_related_to

## Knowledge Gaps
- **74 isolated node(s):** `@regente/protocol`, `@xterm/addon-fit`, `@xterm/addon-unicode11`, `@xterm/xterm`, `@xyflow/react` (+69 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1112 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **18 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `vitest` connect `ref_node_fs` to `ref_node_child_process`, `bus.test.ts`, `adapters/src/index.ts`, `cli.test.ts`, `canvas-file.ts`, `framing.ts`, `emulator.ts`, `Runtime e máquina de estados do nó`, `Screenshot.tsx`, `bus.property.test.ts`, `Comandos do Android`, `delivery.ts`, `Tipos da UI e ids do protocolo`, `Automações (rotinas)`, `Comandos da CLI`, `Bloco dos editores (CraftNode)`, `Imagens do SDK Android`, `Desempenho do emulador`, `Atualização automática`, `drawing.ts`, `vault.ts`, `desktop.e2e.test.ts`, `session`, `protocol/src/index.ts`, `input.ts`, `skills/src/index.ts`, `Composer e menções`, `Pacote raiz`, `client.test.ts`, `Arquivos AGENT.md`, `install.ts`, `folders.ts`, `pty/manager.ts`, `browser/commands.ts`, `Downloads do portal`, `Autoatualização da CLI`, `agent.test.ts`, `ui-server.test.ts`, `Agrupador de saída do PTY`, `daemon/src/index.ts`, `protocol/src/team.ts`, `Organizar blocos (arrange)`?**
  _High betweenness centrality (0.079) - this node is a cross-community bridge._
- **What connects `@regente/protocol`, `@xterm/addon-fit`, `@xterm/addon-unicode11` to the rest of the system?**
  _74 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `ref_node_child_process` be split into smaller, more focused modules?**
  _Cohesion score 0.06756756756756757 - nodes in this community are weakly interconnected._
- **Why does `Daemon` connect `Daemon` to `.connect`, `Compartilhamento: host e convidado`, `cli.test.ts`, `UiCraft`, `errorResponse`, `Convites de compartilhamento`, `Envelope e envio do barramento`, `Workspaces remotos (convidado)`, `Automações (rotinas)`, `Comandos da CLI`, `daemon.ts`, `NodeRuntime e progresso de entrega`, `protocol/src/index.ts`, `server.ts`, `Conexão da UI (UiServer)`, `Loja de notas`, `skills/src/index.ts`, `ui-server.ts`, `AttachmentStore`, `client.test.ts`, `pty/manager.ts`, `ui-server.test.ts`, `ref_node_fs`, `share.test.ts`, `daemon/src/index.ts`, `CraftStore`, `StaticDirectory`, `ApiContext`, `PortalStore`, `workspace-index.ts`, `floors.ts`, `.stop`?**
  _High betweenness centrality (0.050) - this node is a cross-community bridge._
- **Should `bus.test.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.07307692307692308 - nodes in this community are weakly interconnected._
- **Why does `CraftWindows` connect `Janela dos editores (Catcher)` to `ref_node_child_process`, `Processo principal e bandeja`?**
  _High betweenness centrality (0.032) - this node is a cross-community bridge._

### Low-confidence Hints
_AMBIGUOUS edges — the extractor was unsure. Verify before acting on these._

- **What is the exact relationship between `graphify usage rules for Claude` and `Regente README (requirements, commands, structure)`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._