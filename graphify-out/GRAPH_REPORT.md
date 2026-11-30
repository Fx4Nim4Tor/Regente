# Graph Report - Maestri  (2026-11-30)

## Corpus Check
- 268 files · ~288,365 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 7 file(s) not represented in the graph (top: (none) 4, .dex 1, .ico 1)

## Summary
- 3484 nodes · 9245 edges · 135 communities (114 shown, 21 thin omitted)
- Extraction: 94% EXTRACTED · 6% INFERRED · 0% AMBIGUOUS · INFERRED: 512 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `21388dae`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- client.test.ts
- skills/src/index.ts
- Compartilhamento: host e convidado
- adapters/src/index.ts
- storage/src/index.ts
- Terminais, skills e layout do canvas
- Sessão da tela e bloco Android
- Espelho de tela e PTY
- ApiContext
- pty/manager.ts
- host.ts
- PortalLayer.tsx
- Screenshot.tsx
- Documentos de plano e arquitetura
- CraftStore
- Envelope e envio do barramento
- AndroidManager
- DeviceAgent
- App.tsx
- Comandos do Android
- delivery.ts
- Workspaces remotos (convidado)
- ui.ts
- Dependências do app desktop
- Daemon
- dispatch.ts
- ref_node_child_process
- Automações (rotinas)
- src/commands.ts
- Icon
- self-update.ts
- FakePty
- FakeAgent
- Bloco dos editores (CraftNode)
- Imagens do SDK Android
- Processo principal e bandeja
- android.ts
- Atualização automática
- protocol/src/team.ts
- .addNode
- vault.ts
- NodeRuntime e progresso de entrega
- Dependências do daemon
- testkit/src/index.ts
- desktop.e2e.test.ts
- Agente Java do Android
- Página de navegador (CDP)
- Visão do portal no Electron
- session
- Empacotamento do desktop
- mcp.ts
- NdjsonDecoder
- daemon.ts
- input.ts
- rpc.ts
- UiConnection
- Loja de notas
- SkillLibrary
- Publicação de versões
- PtyBatcher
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
- daemon/src/index.ts
- build-android-agent.ts
- thread-log.ts
- attachments.ts
- bus.ts
- demo-daemon.ts
- install.ts
- browser/commands.ts
- ref_node_fs
- bench-daemon-cpu.ts
- PtyHarness
- Toolbar.tsx
- arrange.test.ts
- runtime.test.ts
- AndroidNode.tsx
- ui-server.ts
- src/catalog.ts
- .start
- Scripts npm
- dependencies
- MdPanel.tsx
- daemon/src/main.ts
- daemon-process.ts
- Dependências do storage
- Dependências do testkit
- page.ts
- ui-server.test.ts
- share.test.ts
- .constructor
- browser/manager.ts
- Configuração TS do renderer
- Dependências dos adaptadores
- Dependências do protocolo
- daemon/src/team.ts
- workspace-index.ts
- CraftApp
- NodePtyProcess
- Dependências das skills
- src/client.ts
- .trashItem
- Ícone e mascote do Regente
- tsconfig raiz
- Ícone do PhotoCraft
- CLI falsa (stub)
- Ícone do FilmCraft
- Tela de abertura (splash)
- eslint.config.js
- Tipos de CSS
- engines
- Tipos do postject
- CraftRunner
- update-skill-catalog.ts
- ref_node_crypto
- dependencies
- cli.test.ts
- agent.test.ts
- .handle
- UiCraft
- notes.ts
- UsageTally
- .stop
- UiServer

## God Nodes (most connected - your core abstractions)
1. `Daemon` - 177 edges
2. `vitest` - 69 edges
3. `Shell()` - 61 edges
4. `MessageBus` - 60 edges
5. `newId()` - 55 edges
6. `Icon()` - 47 edges
7. `AndroidManager` - 43 edges
8. `session` - 43 edges
9. `Envelope` - 43 edges
10. `NodeRuntime` - 42 edges

## Surprising Connections (you probably didn't know these)
- `L0 throwaway prototype page (xyflow + xterm)` --semantically_similar_to--> `Renderer index.html (CSP, #root, app.js)`  [INFERRED] [semantically similar]
  proto/l0/index.html → apps/desktop/src/renderer/index.html
- `TLS-PSK invite (regente:<base64url>, ECDHE-PSK)` --semantically_similar_to--> `Maestri Wire remote protocol (HTTPS/WSS, SPKI pin, pairing)`  [INFERRED] [semantically similar]
  docs/ADR-002-compartilhar.md → PROMPT-PLANEJAMENTO-MAESTRI-CLONE.md
- `launch()` --indirect_call--> `app()`  [INFERRED]
  e2e/desktop.e2e.test.ts → packages/testkit/src/fake-craft.ts
- `daemon` --calls--> `FakePty`  [EXTRACTED]
  scripts/bench-daemon-cpu.ts → packages/daemon/src/pty/fake-pty.ts
- `readUiConnection()` --calls--> `daemonInfoFile()`  [EXTRACTED]
  apps/desktop/src/main/daemon-process.ts → packages/storage/src/paths.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **ask/reply delivery flow (CLI -> daemon bus -> safe PTY injection -> hooks -> reply)** — plano_regente_cli, plano_message_bus, plano_delivery_rule, plano_node_state_machine, docs_adr_adr_001_comunicacao_entre_agentes_claude_hooks, plano_pty_manager [EXTRACTED 1.00]
- **Canvas terminal rendering approach (xyflow frame + overlay xterm + clip-path)** — docs_plano_layout_canvas_xyflow_canvas, docs_plano_layout_canvas_overlay_terminal_layer, docs_plano_layout_canvas_clip_path_overlap, proto_l0_index_page [EXTRACTED 1.00]
- **Live share security model (TLS-PSK invite, roles, external node, connection-as-permission)** — docs_adr_002_compartilhar_tls_psk_invite, docs_adr_002_compartilhar_roles, docs_adr_002_compartilhar_guest_claude_external_node, docs_plano_layout_canvas_l3_connections_as_permission [INFERRED 0.85]

## Communities (135 total, 21 thin omitted)

### Community 0 - "client.test.ts"
Cohesion: 0.11
Nodes (14): ClientStatus, Pending, SocketFactory, SocketLike, client(), clients, daemons, startDaemon() (+6 more)

### Community 1 - "skills/src/index.ts"
Cohesion: 0.18
Nodes (23): ANDROID_SKILL_DESCRIPTION, ANDROID_SKILL_NAME, androidConnectedNotice(), androidGuide(), androidProfile(), PROFILES, BROWSER_SKILL_DESCRIPTION, BROWSER_SKILL_NAME (+15 more)

### Community 2 - "Compartilhamento: host e convidado"
Cohesion: 0.06
Nodes (13): toUiMessage(), attachmentSize(), GuestConnection, hostName(), Invite, localAddresses(), publicWorkspace(), Refused (+5 more)

### Community 3 - "adapters/src/index.ts"
Cohesion: 0.06
Nodes (59): CLAUDE_CODE_PROFILE, CLAUDE_HOOK_EVENTS, claudeArgs(), ClaudeArgsOptions, claudeEnv(), claudeProjectKey(), claudeSettings(), ClaudeSettingsOptions (+51 more)

### Community 4 - "storage/src/index.ts"
Cohesion: 0.07
Nodes (34): atomicWrite(), CANVAS_SCHEMA_VERSION, CanvasFileInput, Finite, Linkable, noteFile(), readCanvas(), readNoteText() (+26 more)

### Community 5 - "Terminais, skills e layout do canvas"
Cohesion: 0.08
Nodes (51): choosesModel(), openComposer(), addToNote(), imageFiles(), isImageName(), nameOf(), pathOfImage(), quotePath() (+43 more)

### Community 6 - "Sessão da tela e bloco Android"
Cohesion: 0.03
Nodes (25): ANDROID_H, ANDROID_W, AndroidNode(), deviceLabel(), gb(), KEYS, mb(), PerfPopover() (+17 more)

### Community 7 - "Espelho de tela e PTY"
Cohesion: 0.06
Nodes (6): draftOf(), joinCells(), ScreenMirror, screen(), idlePrompt(), PtySession

### Community 8 - "ApiContext"
Cohesion: 0.08
Nodes (11): ApiContext, PortalBroker, PortalEvent, PortalReply, PortalStore, Sink, titleFor(), PortalCommand (+3 more)

### Community 9 - "pty/manager.ts"
Cohesion: 0.17
Nodes (11): buildNodeEnv(), Env, NodeIdentity, ADR-0001, nodePtySpawner, PtyManager, PtyManagerOptions, SpawnSpec (+3 more)

### Community 10 - "host.ts"
Cohesion: 0.06
Nodes (31): Pending, ATTACHMENT_SIZE, Json, Tagged, ADR-0002, AgentJoin, AgentLeave, AgentPty (+23 more)

### Community 11 - "PortalLayer.tsx"
Cohesion: 0.06
Nodes (39): Stacking, emit(), EMPTY, FOLDER_CHANGED, folderPicked, listeners, noticeTimers, portalOfContents() (+31 more)

### Community 12 - "Screenshot.tsx"
Cohesion: 0.07
Nodes (55): linkInBox(), ZoomControls(), onStage(), DrawCapture(), DrawingLayer(), freehand(), Shape, sharpShot() (+47 more)

### Community 13 - "Documentos de plano e arquitetura"
Cohesion: 0.06
Nodes (36): CI check job (Windows/Ubuntu/macOS matrix), Renderer index.html (CSP, #root, app.js), graphify usage rules for Claude, ADR-002: share a live workspace (C6), Guest Claude as remote external node (addExternalNode), ADR-001: how agents communicate in Regente, Claude Code hooks for state (SessionStart, UserPromptSubmit, Stop, Notification), Inferred reply fallback (last_assistant_message, inferred:true) (+28 more)

### Community 14 - "CraftStore"
Cohesion: 0.19
Nodes (3): freePort(), CraftStore, UiCraftCatalogEntry

### Community 15 - "Envelope e envio do barramento"
Cohesion: 0.14
Nodes (9): Clock, MessageBus, participantKey(), execute(), deliver(), BusError, Envelope, isTerminal() (+1 more)

### Community 16 - "AndroidManager"
Cohesion: 0.09
Nodes (9): AndroidManager, alive(), killTree(), runningEmulators(), AndroidPerf, gpuInUse(), isSoftwareGpu(), touch() (+1 more)

### Community 17 - "DeviceAgent"
Cohesion: 0.13
Nodes (10): Adb, ADB_PORT, AdbStream, Reader, AGENT_IDLE_MS, decodeXml(), DeviceAgent, freePort() (+2 more)

### Community 18 - "App.tsx"
Cohesion: 0.06
Nodes (61): ATTACHMENT_SIZE, CanvasNode, edgeTypes, FIT, keepNode(), NO_DRAWINGS, nodeTypes, NONE (+53 more)

### Community 19 - "Comandos do Android"
Cohesion: 0.10
Nodes (31): UiDump, APP_ALIASES, CHANGE_WAIT_MS, Device, DeviceSession, findApp(), IMAGE_MARK(), KEYS (+23 more)

### Community 20 - "delivery.ts"
Cohesion: 0.07
Nodes (38): deliverUntilEnter(), AUTOMATION_SENDER_PREFIX, INLINE_BODY_MAX_CHARS, ParsedHeader, renderDelivery(), RenderedDelivery, renderHeader(), RenderOptions (+30 more)

### Community 21 - "Workspaces remotos (convidado)"
Cohesion: 0.10
Nodes (4): RemoteLink, RemoteShares, ShareNotification, ShareSnapshot

### Community 22 - "ui.ts"
Cohesion: 0.07
Nodes (33): SessionState, msg(), AttachmentId, AutomationId, ConnectionId, CraftId, FolderId, ID_PREFIXES (+25 more)

### Community 23 - "Dependências do app desktop"
Cohesion: 0.06
Nodes (30): description, devDependencies, electron, @regente/adapters, @regente/daemon, @regente/storage, @regente/testkit, @types/react (+22 more)

### Community 24 - "Daemon"
Cohesion: 0.05
Nodes (12): MdEntry, MdPlace, NodeInfo, claudeSessionExists(), Daemon, isClaude(), roleText(), TeamResult (+4 more)

### Community 25 - "dispatch.ts"
Cohesion: 0.05
Nodes (28): ALL_CAPABILITIES, Caller, callerFor(), canUseNote(), clip(), Handler, HANDLERS, interruptAllowed() (+20 more)

### Community 26 - "ref_node_child_process"
Cohesion: 0.07
Nodes (24): CRAFT_MIN_PX, CraftWindowInfo, SCRIPT, esbuild, postject, BLOB, BUNDLE, bundleSha (+16 more)

### Community 27 - "Automações (rotinas)"
Cohesion: 0.10
Nodes (14): AUTOMATION_DEFAULTS, AutomationDeps, AutomationEvent, AutomationStore, DEV, NAMES, QA, REV (+6 more)

### Community 28 - "src/commands.ts"
Cohesion: 0.08
Nodes (34): CliError, resolveIdentity(), RpcClient, ANDROID_COMMANDS, askBatch(), bodyText(), BROWSER_COMMANDS, Command (+26 more)

### Community 29 - "Icon"
Cohesion: 0.10
Nodes (37): ChatPanel(), ChatPanelProps, Icon(), PATHS, useSession(), Cursors(), JoinForm(), LiveCursors() (+29 more)

### Community 30 - "self-update.ts"
Cohesion: 0.22
Nodes (7): inside(), realSwapDeps, selfUpdate(), swap(), SwapDeps, SwapPlan, dirs

### Community 31 - "FakePty"
Cohesion: 0.08
Nodes (18): open(), running, ws, open(), running, ws, COMPACT_FOCUS, start() (+10 more)

### Community 32 - "FakeAgent"
Cohesion: 0.15
Nodes (3): AgentIO, burst(), FakeAgent

### Community 33 - "Bloco dos editores (CraftNode)"
Cohesion: 0.08
Nodes (33): Attached, attachQueue, attachScreen(), blankAsked, CAPTURE, CRAFT_ABOUT, CRAFT_H, CRAFT_HEAD (+25 more)

### Community 34 - "Imagens do SDK Android"
Cohesion: 0.14
Nodes (26): createPhone(), PHONE_SPEC, phoneConfig(), phoneDir(), phoneExists(), PhoneSpec, REGENTE_PHONE, WARM_MARK (+18 more)

### Community 35 - "Processo principal e bandeja"
Cohesion: 0.09
Nodes (31): android, browsers, busyAgents(), craftLog(), craftWatched, craftWindows, createSplash(), createTray() (+23 more)

### Community 36 - "android.ts"
Cohesion: 0.10
Nodes (30): AndroidFrame, AndroidInput, androidVersion(), AvdEntry, BootKind, Client, AvdInfo, consoleCommand() (+22 more)

### Community 37 - "Atualização automática"
Cohesion: 0.11
Nodes (28): splashProgress(), splashStatus(), startUpdateWatch(), updateBeforeStart(), updateConfig(), blobPath(), changedFiles(), downloadFiles() (+20 more)

### Community 38 - "protocol/src/team.ts"
Cohesion: 0.13
Nodes (15): NoteTitle, AgentRef, checkTeamSpec(), LinkEnd, NoteRef, TEAM_MAX_AGENTS, TEAM_MAX_LINKS, TEAM_MAX_NOTES (+7 more)

### Community 40 - "vault.ts"
Cohesion: 0.10
Nodes (22): Folder, oneLine(), Parsed, parseFrontmatter(), plain(), quote(), slug(), summaryOf() (+14 more)

### Community 41 - "NodeRuntime e progresso de entrega"
Cohesion: 0.15
Nodes (3): start(), NodeRuntime, NodeState

### Community 42 - "Dependências do daemon"
Cohesion: 0.10
Nodes (19): description, devDependencies, @regente/testkit, @types/ws, exports, ./testing, node-pty, @regente/adapters (+11 more)

### Community 43 - "testkit/src/index.ts"
Cohesion: 0.27
Nodes (13): AskAction, DEFAULT_SCENARIO, isScenarioName(), resolveScenario(), Scenario, ScenarioName, SCENARIOS, FAKEAGENT_MAIN (+5 more)

### Community 44 - "desktop.e2e.test.ts"
Cohesion: 0.09
Nodes (15): addNode(), APP, ELECTRON, getAttribute(), launch(), link(), mainWindow(), openChat() (+7 more)

### Community 46 - "Página de navegador (CDP)"
Cohesion: 0.11
Nodes (3): BrowserPage, keyInfo(), agentSizedPortalView()

### Community 47 - "Visão do portal no Electron"
Cohesion: 0.13
Nodes (26): agentSized, applied, apply(), cdp(), check(), CHECK_AT_MS, checking, checkNow() (+18 more)

### Community 48 - "session"
Cohesion: 0.07
Nodes (23): find(), session, PRESET_LABEL, ProposalCard(), TeamProposalDialog(), activePairs(), between(), clip() (+15 more)

### Community 49 - "Empacotamento do desktop"
Cohesion: 0.07
Nodes (21): cases, ELECTRON, out, ZOOMS, APP, appDir, build, cli (+13 more)

### Community 50 - "mcp.ts"
Cohesion: 0.24
Nodes (7): McpCallResult, McpTool, CraftBackend, CraftTools, McpServeOptions, serveMcp(), CraftInfo

### Community 51 - "NdjsonDecoder"
Cohesion: 0.13
Nodes (8): RpcServer, DecodedFrame, DEFAULT_MAX_FRAME_CHARS, encodeFrame(), NdjsonDecoder, parse(), enc, RpcResponse

### Community 52 - "daemon.ts"
Cohesion: 0.11
Nodes (21): CraftCommand, ATTACHMENT_SIZE, AUTO_COMPACT_DEFAULT, DaemonOptions, ExtraPreset, FOLDER_SIZE, NodeNameTaken, NodeRestore (+13 more)

### Community 53 - "input.ts"
Cohesion: 0.21
Nodes (9): AgentOptions, AgentState, CliResult, SPINNER, InputEvent, InputParser, partialSuffix(), readEscape() (+1 more)

### Community 54 - "rpc.ts"
Cohesion: 0.07
Nodes (33): dispatch(), ExitCode, AttachmentInfo, AttachmentRef, DEFAULT_CAPABILITIES, Empty, errorResponse, EXIT_FOR_ERROR (+25 more)

### Community 55 - "UiConnection"
Cohesion: 0.25
Nodes (3): toUiNode(), UiConnection, UiMethod

### Community 56 - "Loja de notas"
Cohesion: 0.17
Nodes (5): safeFileName(), NoteError, NoteStore, NoteImage, UiNote

### Community 57 - "SkillLibrary"
Cohesion: 0.12
Nodes (16): GITHUB, Manifest, parseFrontmatter(), RepoHit, safeRel(), sha256(), SkillDetail, SkillFile (+8 more)

### Community 58 - "Publicação de versões"
Cohesion: 0.09
Nodes (18): args, auth, body, DIST, FileEntry, have, keep, key (+10 more)

### Community 59 - "PtyBatcher"
Cohesion: 0.24
Nodes (5): PTY_BATCH_DELAY_MS, PTY_BATCH_MAX_BYTES, PtyBatcher, PtyBatchOptions, batcher()

### Community 60 - "Composer e menções"
Cohesion: 0.10
Nodes (29): bodyRect(), CanvasNode, FOOT_H, grow(), HEAD_H, MIN_H, MIN_W, NODE_H (+21 more)

### Community 61 - "store.ts"
Cohesion: 0.11
Nodes (13): CRAFT, CRAFT_APPS, CraftDef, GraphicsMode, CraftSession, panicOf(), realDeps, RunnerDeps (+5 more)

### Community 62 - "Comandos de página do navegador"
Cohesion: 0.22
Nodes (3): Browser, runOne(), DownloadEntry

### Community 64 - "Configuração base do TypeScript"
Cohesion: 0.10
Nodes (20): compilerOptions, allowImportingTsExtensions, erasableSyntaxOnly, exactOptionalPropertyTypes, forceConsistentCasingInFileNames, isolatedModules, lib, module (+12 more)

### Community 65 - "Dependências da CLI"
Cohesion: 0.11
Nodes (18): dependencies, @regente/adapters, @regente/protocol, @regente/storage, description, devDependencies, @regente/daemon, @regente/testkit (+10 more)

### Community 66 - "AttachmentStore"
Cohesion: 0.24
Nodes (4): AttachmentStore, kindOf(), UiAttachment, attachmentDir()

### Community 67 - "Dependências do protótipo L0"
Cohesion: 0.07
Nodes (25): dependencies, react, react-dom, @xterm/addon-fit, @xterm/addon-webgl, @xterm/xterm, @xyflow/react, description (+17 more)

### Community 69 - "Pacote raiz"
Cohesion: 0.11
Nodes (17): description, @regente/adapters, @regente/daemon, @regente/protocol, @regente/storage, @regente/testkit, name, packageManager (+9 more)

### Community 70 - "Dependências de desenvolvimento"
Cohesion: 0.11
Nodes (18): devDependencies, esbuild, eslint, @eslint/js, fast-check, playwright-core, postject, rcedit (+10 more)

### Community 71 - "daemon/src/index.ts"
Cohesion: 0.05
Nodes (55): AgentProfile, DialogRule, realClock, BusErrorReason, CODE, AddNodeInput, CHECK_DEFAULT_LINES, CHECK_MAX_LINES (+47 more)

### Community 72 - "build-android-agent.ts"
Cohesion: 0.15
Nodes (11): androidJar, jdks, OUT, platform, ROOT, sdk, sources, SRC (+3 more)

### Community 73 - "thread-log.ts"
Cohesion: 0.11
Nodes (11): DaemonInfo, ThreadId, LoadResult, MessageLine, Participant, ReadLine, StatusLine, THREAD_SCHEMA_VERSION (+3 more)

### Community 74 - "attachments.ts"
Cohesion: 0.20
Nodes (6): AttachmentError, AttachmentEvent, IMAGE, TEXT, ATTACHMENT_MAX_BYTES, AttachmentKind

### Community 75 - "bus.ts"
Cohesion: 0.04
Nodes (45): BusEvent, BusOptions, DEFAULT_MAX_QUEUE, DEFAULT_RATE_LIMIT, InboxQuery, HUMAN, idx, NODES (+37 more)

### Community 76 - "demo-daemon.ts"
Cohesion: 0.13
Nodes (13): app(), FAKE_CRAFT, FAKE_CRAFT_WINDOW, log(), mcp(), TOOLS, daemon, exe (+5 more)

### Community 77 - "install.ts"
Cohesion: 0.10
Nodes (14): Principal, same(), ADR-0001, appsDir(), CraftInstall, CraftSettings, ENTITIES, extractZip() (+6 more)

### Community 78 - "browser/commands.ts"
Cohesion: 0.17
Nodes (14): downloadLine(), netLine(), num(), PASSIVE, Point, problems(), readPage(), runBrowserScript() (+6 more)

### Community 79 - "ref_node_fs"
Cohesion: 0.08
Nodes (19): big, small, fileIn(), freePath(), listDownloads(), safeName(), dirs, dirs (+11 more)

### Community 80 - "bench-daemon-cpu.ts"
Cohesion: 0.11
Nodes (14): BUSY, busyTimer, c0, c1, client, daemon, IDLE, ptys (+6 more)

### Community 82 - "Toolbar.tsx"
Cohesion: 0.09
Nodes (22): AgentModelButton(), CLAUDE_MODELS, CODEX_EFFORTS, effortLabel(), EFFORTS, modelLabel(), ModelPicker(), App() (+14 more)

### Community 83 - "arrange.test.ts"
Cohesion: 0.36
Nodes (3): arrange(), ARRANGE_GAP, ArrangeItem

### Community 84 - "runtime.test.ts"
Cohesion: 0.16
Nodes (9): setup(), FakeClock, RuntimeTimings, DEV, GENERIC, HOOKED, LIDER, readyHooked() (+1 more)

### Community 85 - "AndroidNode.tsx"
Cohesion: 0.11
Nodes (31): AttachmentData, AttachmentNode(), fileUrl(), formatSize(), AUTOMATION_H, AUTOMATION_W, AutomationData, AutomationFlowNode (+23 more)

### Community 86 - "ui-server.ts"
Cohesion: 0.13
Nodes (9): HUMAN_METHODS, isAllowedOrigin(), Json, LOCAL, toUiConnections(), isUiMethod(), UiConnection, UiParams (+1 more)

### Community 87 - "src/catalog.ts"
Cohesion: 0.15
Nodes (12): ANTHROPIC, CATEGORY_LABELS, F2_CATALOG, GENERATED, GeneratedSkill, POCOCK, POPULAR, PT (+4 more)

### Community 88 - ".start"
Cohesion: 0.17
Nodes (6): openBus(), OpenedBus, persistTo(), parseThreadFile(), fresh(), ThreadLog

### Community 89 - "Scripts npm"
Cohesion: 0.15
Nodes (13): scripts, build:cli, build:desktop, check, desktop, desktop:demo, lint, package (+5 more)

### Community 90 - "dependencies"
Cohesion: 0.15
Nodes (13): dependencies, @grpc/grpc-js, @grpc/proto-loader, marked, node-pty, perfect-freehand, react, react-dom (+5 more)

### Community 91 - "MdPanel.tsx"
Cohesion: 0.17
Nodes (13): listeners, useMdPanel(), Entry, fileName(), fmt(), folderOf(), GROUPS, Info (+5 more)

### Community 92 - "daemon/src/main.ts"
Cohesion: 0.23
Nodes (11): defaultWorkspace(), FAKEAGENT_PROFILE, isAlive(), main(), runningDaemon(), WorkspaceId, daemonInfoFile(), runDir() (+3 more)

### Community 93 - "daemon-process.ts"
Cohesion: 0.16
Nodes (10): Connection, DaemonSupervisor, isAlive(), readUiConnection(), SupervisorOptions, MAIN, REPO, supervisor() (+2 more)

### Community 94 - "Dependências do storage"
Cohesion: 0.17
Nodes (11): dependencies, @regente/protocol, zod, description, exports, @regente/protocol, zod, name (+3 more)

### Community 95 - "Dependências do testkit"
Cohesion: 0.17
Nodes (11): dependencies, node-pty, @regente/protocol, description, exports, node-pty, @regente/protocol, name (+3 more)

### Community 96 - "page.ts"
Cohesion: 0.24
Nodes (9): HOME, LOGIN, ConsoleEntry, Msg, NAMED, NetEntry, PageItem, PageSnapshot (+1 more)

### Community 97 - "ui-server.test.ts"
Cohesion: 0.35
Nodes (5): Client, connected(), ParamsOf, sockets, start()

### Community 98 - "share.test.ts"
Cohesion: 0.25
Nodes (7): Client, daemons, pair(), ParamsOf, roots, sockets, start()

### Community 100 - "browser/manager.ts"
Cohesion: 0.20
Nodes (6): RunResult, BrowserSession, BrowserManager, { app, BrowserWindow }, path, electron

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
Nodes (6): Apply, Sink, TeamBroker, TeamError, TeamDecision, TeamProposal

### Community 105 - "workspace-index.ts"
Cohesion: 0.21
Nodes (7): atomicWriteAsync(), canvasFile, readWorkspaceIndex(), serializeWorkspaceIndex(), WorkspaceIndex, workspaceIndexFile(), writeWorkspaceIndex()

### Community 107 - "NodePtyProcess"
Cohesion: 0.17
Nodes (4): NodePtyProcess, NodePtySpawnOptions, spawnNodePty(), PtyProcess

### Community 108 - "Dependências das skills"
Cohesion: 0.25
Nodes (7): dependencies, description, exports, name, private, type, version

### Community 109 - "src/client.ts"
Cohesion: 0.15
Nodes (9): Env, Identity, Pending, CliIO, USAGE, versionText(), Auth, MethodName (+1 more)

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

### Community 124 - "update-skill-catalog.ts"
Cohesion: 0.17
Nodes (10): collected, headers, json(), OUT, ranked, REPO_ROOT, repos, Source (+2 more)

### Community 125 - "ref_node_crypto"
Cohesion: 0.43
Nodes (4): argValue(), commandFor(), main(), runCli()

### Community 126 - "dependencies"
Cohesion: 0.20
Nodes (10): dependencies, node-pty, @regente/adapters, @regente/protocol, @regente/skills, @regente/storage, ws, @xterm/addon-serialize (+2 more)

### Community 127 - "cli.test.ts"
Cohesion: 0.13
Nodes (10): EXE, FAKEAGENT, REPO, agentEnv(), answerOnce(), cli(), CLI_MAIN, Result (+2 more)

### Community 128 - "agent.test.ts"
Cohesion: 0.22
Nodes (7): ask(), Call, DEV, LIDER, send(), setup(), WS

## Ambiguous Edges - Review These
- `graphify usage rules for Claude` → `Regente README (requirements, commands, structure)`  [AMBIGUOUS]
  CLAUDE.md · relation: conceptually_related_to

## Knowledge Gaps
- **74 isolated node(s):** `@regente/protocol`, `@xterm/addon-fit`, `@xterm/addon-unicode11`, `@xterm/xterm`, `@xyflow/react` (+69 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1118 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **21 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `vitest` connect `ref_node_fs` to `client.test.ts`, `skills/src/index.ts`, `agent.test.ts`, `adapters/src/index.ts`, `storage/src/index.ts`, `pty/manager.ts`, `Screenshot.tsx`, `Comandos do Android`, `delivery.ts`, `ui.ts`, `Automações (rotinas)`, `src/commands.ts`, `self-update.ts`, `FakePty`, `Bloco dos editores (CraftNode)`, `Imagens do SDK Android`, `android.ts`, `Atualização automática`, `protocol/src/team.ts`, `vault.ts`, `desktop.e2e.test.ts`, `session`, `NdjsonDecoder`, `input.ts`, `rpc.ts`, `SkillLibrary`, `PtyBatcher`, `Composer e menções`, `Pacote raiz`, `daemon/src/index.ts`, `bus.ts`, `install.ts`, `arrange.test.ts`, `runtime.test.ts`, `daemon-process.ts`, `page.ts`, `ui-server.test.ts`, `share.test.ts`, `src/client.ts`, `cli.test.ts`?**
  _High betweenness centrality (0.072) - this node is a cross-community bridge._
- **What connects `@regente/protocol`, `@xterm/addon-fit`, `@xterm/addon-unicode11` to the rest of the system?**
  _74 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `client.test.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.10606060606060606 - nodes in this community are weakly interconnected._
- **Why does `Daemon` connect `Daemon` to `client.test.ts`, `skills/src/index.ts`, `UiCraft`, `adapters/src/index.ts`, `Compartilhamento: host e convidado`, `.stop`, `UiServer`, `ApiContext`, `pty/manager.ts`, `host.ts`, `CraftStore`, `Envelope e envio do barramento`, `Workspaces remotos (convidado)`, `Automações (rotinas)`, `src/commands.ts`, `FakePty`, `.addNode`, `NodeRuntime e progresso de entrega`, `NdjsonDecoder`, `daemon.ts`, `rpc.ts`, `UiConnection`, `Loja de notas`, `SkillLibrary`, `AttachmentStore`, `daemon/src/index.ts`, `bus.ts`, `demo-daemon.ts`, `bench-daemon-cpu.ts`, `ui-server.ts`, `.start`, `daemon/src/main.ts`, `ui-server.test.ts`, `share.test.ts`, `.constructor`, `workspace-index.ts`, `.trashItem`, `cli.test.ts`?**
  _High betweenness centrality (0.052) - this node is a cross-community bridge._
- **Should `Compartilhamento: host e convidado` be split into smaller, more focused modules?**
  _Cohesion score 0.05649122807017544 - nodes in this community are weakly interconnected._
- **Why does `CraftWindows` connect `Janela dos editores (Catcher)` to `ref_node_child_process`, `Processo principal e bandeja`?**
  _High betweenness centrality (0.032) - this node is a cross-community bridge._

### Low-confidence Hints
_AMBIGUOUS edges — the extractor was unsure. Verify before acting on these._

- **What is the exact relationship between `graphify usage rules for Claude` and `Regente README (requirements, commands, structure)`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._