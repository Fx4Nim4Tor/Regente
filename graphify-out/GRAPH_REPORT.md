# Graph Report - Maestri  (2026-11-30)

## Corpus Check
- 268 files · ~289,209 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 7 file(s) not represented in the graph (top: (none) 4, .dex 1, .ico 1)

## Summary
- 3486 nodes · 9259 edges · 122 communities (109 shown, 13 thin omitted)
- Extraction: 94% EXTRACTED · 6% INFERRED · 0% AMBIGUOUS · INFERRED: 512 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `81f8c20c`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- client.test.ts
- mcp.ts
- .#handle
- adapters/src/index.ts
- storage/src/index.ts
- TerminalNode.tsx
- Sessão da tela e bloco Android
- Espelho de tela e PTY
- PortalStore
- PtyManager
- host.ts
- PortalLayer.tsx
- Screenshot.tsx
- Documentos de plano e arquitetura
- McpClient
- Envelope e envio do barramento
- AndroidManager
- DeviceAgent
- App.tsx
- Comandos do Android
- runtime.test.ts
- Workspaces remotos (convidado)
- rpc.ts
- Dependências do app desktop
- Daemon
- dispatch.ts
- ref_node_child_process
- Automações (rotinas)
- src/commands.ts
- drawing.ts
- self-update.ts
- protocol/src/team.ts
- testkit/src/index.ts
- Bloco dos editores (CraftNode)
- Imagens do SDK Android
- Processo principal e bandeja
- android.ts
- Atualização automática
- Placement.tsx
- StaticDirectory
- vault.ts
- NodeRuntime e progresso de entrega
- Dependências do daemon
- mcp.test.ts
- desktop.e2e.test.ts
- Agente Java do Android
- Página de navegador (CDP)
- Visão do portal no Electron
- protocol/src/index.ts
- Empacotamento do desktop
- UiWorkspace
- NdjsonDecoder
- daemon.ts
- UiClient
- update-skill-catalog.ts
- ui-server.ts
- Loja de notas
- skills/src/index.ts
- Publicação de versões
- PtyBatcher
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
- runtime.ts
- locate.ts
- claude-code.ts
- arrange.test.ts
- bus.ts
- demo-daemon.ts
- src/client.ts
- agent-md.ts
- ref_node_fs
- bench-daemon-cpu.ts
- SocketLike
- Toolbar.tsx
- daemon/src/index.ts
- AndroidNode.tsx
- VaultPanel.tsx
- .start
- Scripts npm
- MdPanel.tsx
- newId
- daemon-process.ts
- Dependências do storage
- Dependências do testkit
- browser/commands.ts
- FakePty
- share.test.ts
- BrowserManager
- Configuração TS do renderer
- Dependências dos adaptadores
- Dependências do protocolo
- daemon/src/team.ts
- electron
- NodePtyProcess
- Dependências das skills
- src/client.ts
- attachments.ts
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
- dependencies
- cli.test.ts
- .handle

## God Nodes (most connected - your core abstractions)
1. `Daemon` - 178 edges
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
- `Folder` --references--> `VaultPage`  [EXTRACTED]
  apps/desktop/src/renderer/VaultPanel.tsx → packages/protocol/src/rpc.ts
- `msg()` --calls--> `newId()`  [EXTRACTED]
  apps/desktop/src/shared/model.test.ts → packages/protocol/src/ids.ts
- `launch()` --indirect_call--> `app()`  [INFERRED]
  e2e/desktop.e2e.test.ts → packages/testkit/src/fake-craft.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **ask/reply delivery flow (CLI -> daemon bus -> safe PTY injection -> hooks -> reply)** — plano_regente_cli, plano_message_bus, plano_delivery_rule, plano_node_state_machine, docs_adr_adr_001_comunicacao_entre_agentes_claude_hooks, plano_pty_manager [EXTRACTED 1.00]
- **Canvas terminal rendering approach (xyflow frame + overlay xterm + clip-path)** — docs_plano_layout_canvas_xyflow_canvas, docs_plano_layout_canvas_overlay_terminal_layer, docs_plano_layout_canvas_clip_path_overlap, proto_l0_index_page [EXTRACTED 1.00]
- **Live share security model (TLS-PSK invite, roles, external node, connection-as-permission)** — docs_adr_002_compartilhar_tls_psk_invite, docs_adr_002_compartilhar_roles, docs_adr_002_compartilhar_guest_claude_external_node, docs_plano_layout_canvas_l3_connections_as_permission [INFERRED 0.85]

## Communities (122 total, 13 thin omitted)

### Community 0 - "client.test.ts"
Cohesion: 0.23
Nodes (8): ClientStatus, Pending, SocketFactory, clients, daemons, UiClientOptions, UiHelloResult, UiSubscribeResult

### Community 1 - "mcp.ts"
Cohesion: 0.24
Nodes (7): McpCallResult, McpTool, CraftBackend, CraftTools, McpServeOptions, serveMcp(), CraftInfo

### Community 2 - ".#handle"
Cohesion: 0.08
Nodes (9): toUiConnections(), GuestConnection, hostName(), localAddresses(), publicWorkspace(), Refused, ShareHost, PresenceView (+1 more)

### Community 3 - "adapters/src/index.ts"
Cohesion: 0.22
Nodes (16): CODEX_MODELS, CODEX_PROFILE, codexArgs(), CodexArgsOptions, CodexCommand, codexEnv(), codexNotify(), codexNotifyPayload() (+8 more)

### Community 4 - "storage/src/index.ts"
Cohesion: 0.04
Nodes (60): close(), NoteEvent, NOTE_MAX_CHARS, atomicWrite(), atomicWriteAsync(), CANVAS_SCHEMA_VERSION, canvasFile, CanvasFileInput (+52 more)

### Community 5 - "TerminalNode.tsx"
Cohesion: 0.06
Nodes (64): AgentModelButton(), choosesModel(), CLAUDE_MODELS, CODEX_EFFORTS, effortLabel(), EFFORTS, modelLabel(), ModelPicker() (+56 more)

### Community 6 - "Sessão da tela e bloco Android"
Cohesion: 0.03
Nodes (25): ANDROID_H, ANDROID_W, AndroidNode(), deviceLabel(), gb(), KEYS, mb(), PerfPopover() (+17 more)

### Community 7 - "Espelho de tela e PTY"
Cohesion: 0.05
Nodes (11): draftOf(), joinCells(), ScreenMirror, screen(), idlePrompt(), forceKill(), Listener, PtyExitInfo (+3 more)

### Community 8 - "PortalStore"
Cohesion: 0.11
Nodes (9): PortalBroker, PortalEvent, PortalReply, PortalStore, Sink, titleFor(), PortalCommand, PortalDevice (+1 more)

### Community 9 - "PtyManager"
Cohesion: 0.25
Nodes (4): PtyManager, setup(), startAgent(), start()

### Community 10 - "host.ts"
Cohesion: 0.06
Nodes (33): toUiMessage(), Pending, ATTACHMENT_SIZE, attachmentSize(), Invite, Json, ShareSnapshot, Tagged (+25 more)

### Community 11 - "PortalLayer.tsx"
Cohesion: 0.06
Nodes (40): Stacking, emit(), EMPTY, folderPicked, listeners, noticeTimers, onDownloadFolder(), portalOfContents() (+32 more)

### Community 12 - "Screenshot.tsx"
Cohesion: 0.14
Nodes (25): sharpShot(), capture(), COLORS, contentOf(), coverWith(), EditTool, frames(), grabRegion() (+17 more)

### Community 13 - "Documentos de plano e arquitetura"
Cohesion: 0.06
Nodes (36): CI check job (Windows/Ubuntu/macOS matrix), Renderer index.html (CSP, #root, app.js), graphify usage rules for Claude, ADR-002: share a live workspace (C6), Guest Claude as remote external node (addExternalNode), ADR-001: how agents communicate in Regente, Claude Code hooks for state (SessionStart, UserPromptSubmit, Stop, Notification), Inferred reply fallback (last_assistant_message, inferred:true) (+28 more)

### Community 14 - "McpClient"
Cohesion: 0.18
Nodes (7): claudeMcpConfig(), McpClient, McpClientOptions, McpError, REGENTE_MCP_ENV_VARS, regenteMcpServer(), stillStarting()

### Community 15 - "Envelope e envio do barramento"
Cohesion: 0.13
Nodes (8): MessageBus, participantKey(), execute(), deliver(), BusError, Envelope, isTerminal(), MessageStatus

### Community 16 - "AndroidManager"
Cohesion: 0.10
Nodes (8): AndroidManager, alive(), killTree(), AndroidPerf, gpuInUse(), isSoftwareGpu(), touch(), Emulator

### Community 17 - "DeviceAgent"
Cohesion: 0.18
Nodes (4): Adb, Reader, DeviceAgent, freePort()

### Community 18 - "App.tsx"
Cohesion: 0.07
Nodes (58): ATTACHMENT_SIZE, CanvasNode, edgeTypes, FIT, keepNode(), NO_DRAWINGS, nodeTypes, NONE (+50 more)

### Community 19 - "Comandos do Android"
Cohesion: 0.09
Nodes (31): UiNode, APP_ALIASES, CHANGE_WAIT_MS, Device, DeviceSession, findApp(), IMAGE_MARK(), KEYS (+23 more)

### Community 20 - "runtime.test.ts"
Cohesion: 0.09
Nodes (22): setup(), FakeClock, deliverUntilEnter(), DEV, GENERIC, HOOKED, LIDER, readyHooked() (+14 more)

### Community 21 - "Workspaces remotos (convidado)"
Cohesion: 0.07
Nodes (7): RemoteLink, RemoteShares, ShareNotification, BridgeDelivery, Invite, RemoteInfo, UiNotification

### Community 22 - "rpc.ts"
Cohesion: 0.04
Nodes (69): DaemonInfo, Body, HumanRef, LIMITS, MessageKind, NewEnvelopeInput, StatusEntry, Timestamp (+61 more)

### Community 23 - "Dependências do app desktop"
Cohesion: 0.05
Nodes (43): dependencies, @grpc/grpc-js, @grpc/proto-loader, marked, node-pty, perfect-freehand, react, react-dom (+35 more)

### Community 24 - "Daemon"
Cohesion: 0.05
Nodes (13): open(), MdEntry, MdPlace, NodeInfo, open(), claudeSessionExists(), Daemon, isClaude() (+5 more)

### Community 25 - "dispatch.ts"
Cohesion: 0.05
Nodes (20): ALL_CAPABILITIES, ApiContext, Caller, callerFor(), canUseNote(), clip(), dispatch(), Handler (+12 more)

### Community 26 - "ref_node_child_process"
Cohesion: 0.05
Nodes (36): sdkDir(), CRAFT_MIN_PX, CraftWindowInfo, SCRIPT, esbuild, postject, androidJar, jdks (+28 more)

### Community 27 - "Automações (rotinas)"
Cohesion: 0.10
Nodes (14): AUTOMATION_DEFAULTS, AutomationDeps, AutomationEvent, AutomationStore, DEV, NAMES, QA, REV (+6 more)

### Community 28 - "src/commands.ts"
Cohesion: 0.10
Nodes (29): CliError, resolveIdentity(), ANDROID_COMMANDS, askBatch(), bodyText(), BROWSER_COMMANDS, Command, COMMANDS (+21 more)

### Community 29 - "drawing.ts"
Cohesion: 0.20
Nodes (15): linkInBox(), Box, distToSegment(), drawingInBox(), hitDrawing(), inBox(), moveDrawing(), pickDrawing() (+7 more)

### Community 30 - "self-update.ts"
Cohesion: 0.22
Nodes (7): inside(), realSwapDeps, selfUpdate(), swap(), SwapDeps, SwapPlan, dirs

### Community 31 - "protocol/src/team.ts"
Cohesion: 0.13
Nodes (15): NoteTitle, AgentRef, checkTeamSpec(), LinkEnd, NoteRef, TEAM_MAX_AGENTS, TEAM_MAX_LINKS, TEAM_MAX_NOTES (+7 more)

### Community 32 - "testkit/src/index.ts"
Cohesion: 0.05
Nodes (38): AgentIO, AgentOptions, AgentState, burst(), CliResult, FakeAgent, SPINNER, Call (+30 more)

### Community 33 - "Bloco dos editores (CraftNode)"
Cohesion: 0.09
Nodes (31): Attached, attachQueue, attachScreen(), blankAsked, CAPTURE, CRAFT_ABOUT, CRAFT_H, CRAFT_HEAD (+23 more)

### Community 34 - "Imagens do SDK Android"
Cohesion: 0.14
Nodes (26): createPhone(), PHONE_SPEC, phoneConfig(), phoneDir(), phoneExists(), PhoneSpec, REGENTE_PHONE, WARM_MARK (+18 more)

### Community 35 - "Processo principal e bandeja"
Cohesion: 0.08
Nodes (34): AndroidInput, forgetPortalView(), setPortalViewLog(), android, browsers, busyAgents(), craftLog(), craftWatched (+26 more)

### Community 36 - "android.ts"
Cohesion: 0.10
Nodes (32): UiDump, AndroidFrame, androidVersion(), AvdEntry, BootKind, Client, AvdInfo, consoleCommand() (+24 more)

### Community 37 - "Atualização automática"
Cohesion: 0.11
Nodes (28): splashProgress(), splashStatus(), startUpdateWatch(), updateBeforeStart(), updateConfig(), blobPath(), changedFiles(), downloadFiles() (+20 more)

### Community 38 - "Placement.tsx"
Cohesion: 0.08
Nodes (49): craftMinSize(), DrawCapture(), DrawingLayer(), freehand(), Shape, NOTE_H, NOTE_W, PlaceCapture() (+41 more)

### Community 39 - "StaticDirectory"
Cohesion: 0.11
Nodes (7): newToken(), Principal, same(), TokenRegistry, ADR-0001, StaticDirectory, NodeNameTaken

### Community 40 - "vault.ts"
Cohesion: 0.11
Nodes (21): oneLine(), Parsed, parseFrontmatter(), plain(), quote(), slug(), summaryOf(), open() (+13 more)

### Community 42 - "Dependências do daemon"
Cohesion: 0.10
Nodes (19): description, devDependencies, @regente/testkit, @types/ws, exports, ./testing, node-pty, @regente/adapters (+11 more)

### Community 43 - "mcp.test.ts"
Cohesion: 0.13
Nodes (7): EXE, FAKEAGENT, REPO, craftParams(), cli(), CLI_MAIN, WS

### Community 44 - "desktop.e2e.test.ts"
Cohesion: 0.09
Nodes (15): addNode(), APP, ELECTRON, getAttribute(), launch(), link(), mainWindow(), openChat() (+7 more)

### Community 46 - "Página de navegador (CDP)"
Cohesion: 0.11
Nodes (3): BrowserPage, keyInfo(), agentSizedPortalView()

### Community 47 - "Visão do portal no Electron"
Cohesion: 0.15
Nodes (24): agentSized, applied, apply(), cdp(), check(), CHECK_AT_MS, checking, checkNow() (+16 more)

### Community 48 - "protocol/src/index.ts"
Cohesion: 0.07
Nodes (20): craftArm(), openCraft(), session, activePairs(), clip(), describeNode(), FAILED, gridShape() (+12 more)

### Community 49 - "Empacotamento do desktop"
Cohesion: 0.07
Nodes (21): cases, ELECTRON, out, ZOOMS, APP, appDir, build, cli (+13 more)

### Community 50 - "UiWorkspace"
Cohesion: 0.19
Nodes (4): SessionState, UiLayout, UiRect, UiWorkspace

### Community 51 - "NdjsonDecoder"
Cohesion: 0.13
Nodes (9): defaultSocketPath(), RpcServer, DecodedFrame, DEFAULT_MAX_FRAME_CHARS, encodeFrame(), NdjsonDecoder, parse(), enc (+1 more)

### Community 52 - "daemon.ts"
Cohesion: 0.10
Nodes (23): CraftCommand, ATTACHMENT_SIZE, AUTO_COMPACT_DEFAULT, COMPACT_FOCUS, DaemonOptions, ExtraPreset, FOLDER_SIZE, NodeRestore (+15 more)

### Community 53 - "UiClient"
Cohesion: 0.23
Nodes (3): client(), UiClient, UiRpcError

### Community 54 - "update-skill-catalog.ts"
Cohesion: 0.17
Nodes (10): collected, headers, json(), OUT, ranked, REPO_ROOT, repos, Source (+2 more)

### Community 55 - "ui-server.ts"
Cohesion: 0.09
Nodes (15): HUMAN_METHODS, isAllowedOrigin(), Json, LOCAL, toUiNode(), UiConnection, UiFailure, UiServer (+7 more)

### Community 56 - "Loja de notas"
Cohesion: 0.19
Nodes (4): NoteError, NoteStore, NoteImage, UiNote

### Community 57 - "skills/src/index.ts"
Cohesion: 0.06
Nodes (51): GITHUB, Manifest, parseFrontmatter(), RepoHit, safeRel(), sha256(), SkillDetail, SkillFile (+43 more)

### Community 58 - "Publicação de versões"
Cohesion: 0.07
Nodes (24): app(), FAKE_CRAFT, FAKE_CRAFT_WINDOW, log(), mcp(), TOOLS, args, auth (+16 more)

### Community 59 - "PtyBatcher"
Cohesion: 0.24
Nodes (5): PTY_BATCH_DELAY_MS, PTY_BATCH_MAX_BYTES, PtyBatcher, PtyBatchOptions, batcher()

### Community 60 - "Composer e menções"
Cohesion: 0.17
Nodes (18): Composer(), ComposerCard(), drafts, NBSP, OpenComposer(), placeCaretAtEnd(), queryAtCaret(), serialize() (+10 more)

### Community 61 - "CraftStore"
Cohesion: 0.06
Nodes (31): CRAFT, CRAFT_APPS, CraftDef, GraphicsMode, appsDir(), CraftInstall, CraftInstaller, CraftSettings (+23 more)

### Community 62 - "Comandos de página do navegador"
Cohesion: 0.19
Nodes (4): Browser, num(), runOne(), DownloadEntry

### Community 64 - "Configuração base do TypeScript"
Cohesion: 0.10
Nodes (20): compilerOptions, allowImportingTsExtensions, erasableSyntaxOnly, exactOptionalPropertyTypes, forceConsistentCasingInFileNames, isolatedModules, lib, module (+12 more)

### Community 65 - "Dependências da CLI"
Cohesion: 0.11
Nodes (18): dependencies, @regente/adapters, @regente/protocol, @regente/storage, description, devDependencies, @regente/daemon, @regente/testkit (+10 more)

### Community 66 - "AttachmentStore"
Cohesion: 0.15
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

### Community 71 - "runtime.ts"
Cohesion: 0.08
Nodes (26): Clock, realClock, applyHumanInput(), submitsPrompt(), nextState(), PASSIVE_NOTIFICATIONS, SELF_TO_STATE, StateSignal (+18 more)

### Community 72 - "locate.ts"
Cohesion: 0.40
Nodes (9): claudeLoggedIn(), codexLoggedIn(), commonBinDirs(), envGet(), envKey(), expand(), registryPath(), runQuick() (+1 more)

### Community 73 - "claude-code.ts"
Cohesion: 0.20
Nodes (15): CLAUDE_CODE_PROFILE, CLAUDE_HOOK_EVENTS, claudeArgs(), ClaudeArgsOptions, claudeEnv(), claudeProjectKey(), claudeSettings(), ClaudeSettingsOptions (+7 more)

### Community 74 - "arrange.test.ts"
Cohesion: 0.36
Nodes (3): arrange(), ARRANGE_GAP, ArrangeItem

### Community 75 - "bus.ts"
Cohesion: 0.04
Nodes (49): BusEvent, BusOptions, DEFAULT_MAX_QUEUE, DEFAULT_RATE_LIMIT, InboxQuery, HUMAN, idx, NODES (+41 more)

### Community 76 - "demo-daemon.ts"
Cohesion: 0.25
Nodes (7): daemon, exe, PROFILE, ROOT, rootArg, stop(), ws

### Community 77 - "src/client.ts"
Cohesion: 0.24
Nodes (5): Identity, Pending, RpcClient, Auth, MethodName

### Community 78 - "agent-md.ts"
Cohesion: 0.24
Nodes (15): agentRulesDir(), ancestors(), importsOf(), isFile(), isLazyRule(), listAgentMd(), MD_MAX_BYTES, mdAllowed() (+7 more)

### Community 79 - "ref_node_fs"
Cohesion: 0.06
Nodes (27): ADB_PORT, AdbStream, AGENT_IDLE_MS, decodeXml(), parseUiXml(), running, ws, running (+19 more)

### Community 80 - "bench-daemon-cpu.ts"
Cohesion: 0.11
Nodes (13): BUSY, busyTimer, c0, c1, client, IDLE, ptys, root (+5 more)

### Community 82 - "Toolbar.tsx"
Cohesion: 0.17
Nodes (8): App(), DARK, initTheme(), LIGHT, listeners, setTheme(), Theme, useTheme()

### Community 83 - "daemon/src/index.ts"
Cohesion: 0.11
Nodes (24): AddClaudeCodeInput, AddNodeInput, CHECK_DEFAULT_LINES, CHECK_MAX_LINES, CheckOptions, checkScreen(), REDACTED, redactSecrets() (+16 more)

### Community 85 - "AndroidNode.tsx"
Cohesion: 0.08
Nodes (41): AttachmentData, AttachmentFlowNode, AttachmentNode(), fileUrl(), formatSize(), AUTOMATION_H, AUTOMATION_W, AutomationData (+33 more)

### Community 87 - "VaultPanel.tsx"
Cohesion: 0.19
Nodes (13): md, renderVaultMarkdown(), splitFrontmatter(), wikilink, WikiToken, fmtDate(), Folder, FOLDER_LABEL (+5 more)

### Community 88 - ".start"
Cohesion: 0.29
Nodes (5): open(), openBus(), OpenedBus, persistTo(), ThreadLog

### Community 89 - "Scripts npm"
Cohesion: 0.15
Nodes (13): scripts, build:cli, build:desktop, check, desktop, desktop:demo, lint, package (+5 more)

### Community 91 - "MdPanel.tsx"
Cohesion: 0.17
Nodes (14): listeners, toggleMdPanel(), useMdPanel(), Entry, fileName(), fmt(), folderOf(), GROUPS (+6 more)

### Community 92 - "newId"
Cohesion: 0.16
Nodes (18): defaultWorkspace(), FAKEAGENT_PROFILE, isAlive(), main(), runningDaemon(), HOSTILE, multi, single (+10 more)

### Community 93 - "daemon-process.ts"
Cohesion: 0.16
Nodes (10): Connection, DaemonSupervisor, isAlive(), readUiConnection(), SupervisorOptions, MAIN, REPO, supervisor() (+2 more)

### Community 94 - "Dependências do storage"
Cohesion: 0.17
Nodes (11): dependencies, @regente/protocol, zod, description, exports, @regente/protocol, zod, name (+3 more)

### Community 95 - "Dependências do testkit"
Cohesion: 0.17
Nodes (11): dependencies, node-pty, @regente/protocol, description, exports, node-pty, @regente/protocol, name (+3 more)

### Community 96 - "browser/commands.ts"
Cohesion: 0.13
Nodes (24): RunResult, BrowserSession, downloadLine(), netLine(), PASSIVE, Point, problems(), readPage() (+16 more)

### Community 97 - "FakePty"
Cohesion: 0.08
Nodes (21): startDaemon(), Client, connected(), ParamsOf, sockets, start(), start(), open() (+13 more)

### Community 98 - "share.test.ts"
Cohesion: 0.23
Nodes (7): Client, daemons, pair(), ParamsOf, roots, sockets, start()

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

### Community 105 - "electron"
Cohesion: 0.18
Nodes (5): { app, BrowserWindow }, path, electron, DIR, SIZES

### Community 107 - "NodePtyProcess"
Cohesion: 0.21
Nodes (3): NodePtyProcess, NodePtySpawnOptions, spawnNodePty()

### Community 108 - "Dependências das skills"
Cohesion: 0.25
Nodes (7): dependencies, description, exports, name, private, type, version

### Community 109 - "src/client.ts"
Cohesion: 0.23
Nodes (7): Env, CliIO, parseDuration(), USAGE, versionText(), PROTOCOL_VERSION, REGENTE_VERSION

### Community 110 - "attachments.ts"
Cohesion: 0.10
Nodes (15): ATTACHMENT_READ_MAX, AttachmentError, AttachmentEvent, IMAGE, TEXT, FOLDER_LIST_MAX, FolderError, FolderEvent (+7 more)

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

### Community 126 - "dependencies"
Cohesion: 0.20
Nodes (10): dependencies, node-pty, @regente/adapters, @regente/protocol, @regente/skills, @regente/storage, ws, @xterm/addon-serialize (+2 more)

### Community 127 - "cli.test.ts"
Cohesion: 0.22
Nodes (7): agentEnv(), answerOnce(), cli(), CLI_MAIN, Result, WS, MAESTRO_CAPABILITIES

### Community 129 - ".handle"
Cohesion: 0.21
Nodes (7): DownloadHooks, fileIn(), freePath(), listDownloads(), PortalDownloads, safeName(), dirs

## Ambiguous Edges - Review These
- `graphify usage rules for Claude` → `Regente README (requirements, commands, structure)`  [AMBIGUOUS]
  CLAUDE.md · relation: conceptually_related_to

## Knowledge Gaps
- **74 isolated node(s):** `@regente/protocol`, `@xterm/addon-fit`, `@xterm/addon-unicode11`, `@xterm/xterm`, `@xyflow/react` (+69 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1118 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **13 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `vitest` connect `ref_node_fs` to `client.test.ts`, `.handle`, `adapters/src/index.ts`, `storage/src/index.ts`, `TerminalNode.tsx`, `Screenshot.tsx`, `Comandos do Android`, `runtime.test.ts`, `rpc.ts`, `Automações (rotinas)`, `drawing.ts`, `self-update.ts`, `protocol/src/team.ts`, `testkit/src/index.ts`, `Bloco dos editores (CraftNode)`, `Imagens do SDK Android`, `android.ts`, `Atualização automática`, `vault.ts`, `mcp.test.ts`, `desktop.e2e.test.ts`, `protocol/src/index.ts`, `NdjsonDecoder`, `skills/src/index.ts`, `PtyBatcher`, `Composer e menções`, `Pacote raiz`, `runtime.ts`, `claude-code.ts`, `arrange.test.ts`, `bus.ts`, `agent-md.ts`, `daemon/src/index.ts`, `newId`, `daemon-process.ts`, `browser/commands.ts`, `FakePty`, `share.test.ts`, `src/client.ts`, `cli.test.ts`?**
  _High betweenness centrality (0.064) - this node is a cross-community bridge._
- **What connects `@regente/protocol`, `@xterm/addon-fit`, `@xterm/addon-unicode11` to the rest of the system?**
  _74 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `.#handle` be split into smaller, more focused modules?**
  _Cohesion score 0.0807909604519774 - nodes in this community are weakly interconnected._
- **Why does `Daemon` connect `Daemon` to `client.test.ts`, `.#handle`, `adapters/src/index.ts`, `storage/src/index.ts`, `PortalStore`, `PtyManager`, `host.ts`, `Envelope e envio do barramento`, `Workspaces remotos (convidado)`, `dispatch.ts`, `Automações (rotinas)`, `StaticDirectory`, `NodeRuntime e progresso de entrega`, `mcp.test.ts`, `UiWorkspace`, `NdjsonDecoder`, `daemon.ts`, `ui-server.ts`, `Loja de notas`, `skills/src/index.ts`, `CraftStore`, `AttachmentStore`, `claude-code.ts`, `bus.ts`, `demo-daemon.ts`, `ref_node_fs`, `bench-daemon-cpu.ts`, `daemon/src/index.ts`, `newId`, `FakePty`, `share.test.ts`, `.constructor`, `attachments.ts`, `cli.test.ts`?**
  _High betweenness centrality (0.051) - this node is a cross-community bridge._
- **Should `storage/src/index.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.042776998597475455 - nodes in this community are weakly interconnected._
- **Why does `CraftWindows` connect `Janela dos editores (Catcher)` to `ref_node_child_process`, `Processo principal e bandeja`?**
  _High betweenness centrality (0.032) - this node is a cross-community bridge._

### Low-confidence Hints
_AMBIGUOUS edges — the extractor was unsure. Verify before acting on these._

- **What is the exact relationship between `graphify usage rules for Claude` and `Regente README (requirements, commands, structure)`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._