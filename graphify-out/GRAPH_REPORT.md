# Graph Report - Maestri  (2026-11-30)

## Corpus Check
- 270 files · ~299,526 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 7 file(s) not represented in the graph (top: (none) 4, .dex 1, .ico 1)

## Summary
- 3538 nodes · 9437 edges · 138 communities (118 shown, 20 thin omitted)
- Extraction: 94% EXTRACTED · 6% INFERRED · 0% AMBIGUOUS · INFERRED: 530 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `88c3f0cc`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- client.test.ts
- mcp.ts
- storage/src/index.ts
- adapters/src/index.ts
- session
- skills-store.ts
- Sessão da tela e bloco Android
- Espelho de tela e PTY
- .applyTeam
- Placement.tsx
- host.ts
- PortalLayer.tsx
- Screenshot.tsx
- Documentos de plano e arquitetura
- Daemon
- Envelope e envio do barramento
- ui.ts
- src/client.ts
- Icon
- Comandos do Android
- delivery.ts
- RemoteLink
- rpc.ts
- Dependências do app desktop
- agent-md.ts
- dispatch.ts
- .start
- Automações (rotinas)
- src/commands.ts
- NodeRuntime
- self-update.ts
- protocol/src/team.ts
- FakeAgent
- Bloco dos editores (CraftNode)
- Imagens do SDK Android
- Processo principal e bandeja
- locate.ts
- Atualização automática
- model.ts
- attachments.ts
- vault.ts
- .exec
- Dependências do daemon
- android.ts
- desktop.e2e.test.ts
- Agente Java do Android
- Página de navegador (CDP)
- Visão do portal no Electron
- daemon/src/team.test.ts
- Empacotamento do desktop
- PortalStore
- NdjsonDecoder
- bench-daemon-cpu.ts
- newId
- page.ts
- UiConnection
- Loja de notas
- skills/src/index.ts
- Publicação de versões
- daemon.ts
- Composer e menções
- store.ts
- Browser
- Janela dos editores (Catcher)
- Configuração base do TypeScript
- Dependências da CLI
- .constructor
- Dependências do protótipo L0
- Navegador falso de teste
- Pacote raiz
- Dependências de desenvolvimento
- daemon/src/index.ts
- ui-server.ts
- FakePty
- testkit/src/index.ts
- bus.ts
- RemoteShares
- daemon/src/team.ts
- install.ts
- ref_node_fs
- CraftStore
- VaultPanel.tsx
- canvas-file.ts
- electron
- CraftApp
- AndroidNode.tsx
- CraftRunner
- McpClient
- stub-cli.ts
- Scripts npm
- cli/src/index.ts
- cli.test.ts
- runtime.test.ts
- daemon-process.ts
- Dependências do storage
- Dependências do testkit
- Emulator
- .#handle
- share.test.ts
- .removeWorkspace
- ref_xyflow_react
- Configuração TS do renderer
- Dependências dos adaptadores
- Dependências do protocolo
- .addNode
- browser/commands.ts
- PtyHarness
- App.tsx
- Dependências das skills
- agent.test.ts
- emulator.ts
- Ícone e mascote do Regente
- tsconfig raiz
- Ícone do PhotoCraft
- build-android-agent.ts
- Ícone do FilmCraft
- Tela de abertura (splash)
- PtyBatcher
- Tipos de CSS
- dependencies
- Tipos do postject
- server.ts
- SessionState
- build-cli.ts
- ApiContext
- build-desktop.ts
- input.ts
- .handle
- persist.ts
- NodePtyProcess
- test.mjs
- UiServer
- ref_node_crypto
- canvas-file.test.ts
- mcp.test.ts
- fake-craft.ts

## God Nodes (most connected - your core abstractions)
1. `Daemon` - 182 edges
2. `vitest` - 71 edges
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

## Communities (138 total, 20 thin omitted)

### Community 0 - "client.test.ts"
Cohesion: 0.11
Nodes (13): ClientStatus, Pending, SocketFactory, SocketLike, client(), clients, daemons, UiClient (+5 more)

### Community 1 - "mcp.ts"
Cohesion: 0.23
Nodes (6): McpTool, CraftBackend, CraftTools, McpServeOptions, serveMcp(), CraftInfo

### Community 2 - "storage/src/index.ts"
Cohesion: 0.10
Nodes (28): WorkspaceId, atomicWrite(), atomicWriteAsync(), canvasFile, noteFile(), removeNoteFile(), serializeCanvas(), writeCanvas() (+20 more)

### Community 3 - "adapters/src/index.ts"
Cohesion: 0.14
Nodes (25): CLAUDE_CODE_PROFILE, CLAUDE_HOOK_EVENTS, claudeArgs(), ClaudeArgsOptions, claudeEnv(), claudeProjectKey(), claudeSettings(), ClaudeSettingsOptions (+17 more)

### Community 4 - "session"
Cohesion: 0.11
Nodes (13): AUTOMATION_H, AUTOMATION_W, AutomationData, AutomationFlowNode, AutomationForm(), AutomationNode(), clock(), describeAutomation() (+5 more)

### Community 5 - "skills-store.ts"
Cohesion: 0.06
Nodes (58): bodyRect(), CanvasNode, FOOT_H, grow(), HEAD_H, MIN_H, MIN_W, NODE_H (+50 more)

### Community 6 - "Sessão da tela e bloco Android"
Cohesion: 0.03
Nodes (17): PortalRunner, PtySink, Queued, REMOVALS, Window, CRAFT_TITLE, edgeTypes, Mark (+9 more)

### Community 7 - "Espelho de tela e PTY"
Cohesion: 0.06
Nodes (8): draftOf(), joinCells(), ScreenMirror, screen(), idlePrompt(), forceKill(), PtyProcess, PtySession

### Community 9 - "Placement.tsx"
Cohesion: 0.07
Nodes (44): AgentModelButton(), choosesModel(), CLAUDE_MODELS, CODEX_EFFORTS, effortLabel(), EFFORTS, modelLabel(), ModelPicker() (+36 more)

### Community 10 - "host.ts"
Cohesion: 0.05
Nodes (31): Pending, ATTACHMENT_SIZE, attachmentSize(), Json, Tagged, ADR-0002, AgentJoin, AgentLeave (+23 more)

### Community 11 - "PortalLayer.tsx"
Cohesion: 0.06
Nodes (38): emit(), EMPTY, folderPicked, listeners, noticeTimers, onDownloadFolder(), portalOfContents(), portalUi (+30 more)

### Community 12 - "Screenshot.tsx"
Cohesion: 0.10
Nodes (39): DrawCapture(), DrawingLayer(), freehand(), Shape, sharpShot(), capture(), COLORS, contentOf() (+31 more)

### Community 13 - "Documentos de plano e arquitetura"
Cohesion: 0.06
Nodes (36): CI check job (Windows/Ubuntu/macOS matrix), Renderer index.html (CSP, #root, app.js), graphify usage rules for Claude, ADR-002: share a live workspace (C6), Guest Claude as remote external node (addExternalNode), ADR-001: how agents communicate in Regente, Claude Code hooks for state (SessionStart, UserPromptSubmit, Stop, Notification), Inferred reply fallback (last_assistant_message, inferred:true) (+28 more)

### Community 14 - "Daemon"
Cohesion: 0.08
Nodes (9): open(), MdPlace, NodeInfo, open(), Daemon, isClaude(), NodeUsage, UiWorkspace (+1 more)

### Community 15 - "Envelope e envio do barramento"
Cohesion: 0.14
Nodes (7): MessageBus, participantKey(), execute(), deliver(), BusError, Envelope, isTerminal()

### Community 16 - "ui.ts"
Cohesion: 0.11
Nodes (24): AttachmentId, AutomationId, ConnectionId, CraftId, FolderId, ID_PREFIXES, IdKind, idTime() (+16 more)

### Community 17 - "src/client.ts"
Cohesion: 0.13
Nodes (9): Identity, Pending, newToken(), Principal, same(), ADR-0001, Auth, MethodName (+1 more)

### Community 18 - "Icon"
Cohesion: 0.09
Nodes (39): ZoomControls(), ChatPanel(), ChatPanelProps, PairFilter, Icon(), listeners, toggleMdPanel(), useMdPanel() (+31 more)

### Community 19 - "Comandos do Android"
Cohesion: 0.06
Nodes (40): Adb, AdbStream, Reader, AGENT_IDLE_MS, decodeXml(), DeviceAgent, freePort(), parseUiXml() (+32 more)

### Community 20 - "delivery.ts"
Cohesion: 0.16
Nodes (15): matchesDelivery(), deliverUntilEnter(), AUTOMATION_SENDER_PREFIX, INLINE_BODY_MAX_CHARS, ParsedHeader, parseHeader(), renderDelivery(), RenderedDelivery (+7 more)

### Community 21 - "RemoteLink"
Cohesion: 0.20
Nodes (3): RemoteLink, ShareNotification, Invite

### Community 22 - "rpc.ts"
Cohesion: 0.08
Nodes (29): AttachmentInfo, AttachmentRef, DEFAULT_CAPABILITIES, Empty, EXIT_FOR_ERROR, exitCodeForError(), FolderInfo, isMethodName() (+21 more)

### Community 23 - "Dependências do app desktop"
Cohesion: 0.05
Nodes (43): dependencies, @grpc/grpc-js, @grpc/proto-loader, marked, node-pty, perfect-freehand, react, react-dom (+35 more)

### Community 24 - "agent-md.ts"
Cohesion: 0.25
Nodes (14): agentRulesDir(), ancestors(), importsOf(), isFile(), isLazyRule(), listAgentMd(), mdAllowed(), mdFileName() (+6 more)

### Community 25 - "dispatch.ts"
Cohesion: 0.07
Nodes (16): ALL_CAPABILITIES, Caller, canUseNote(), clip(), Handler, HANDLERS, interruptAllowed(), linkedCrafts() (+8 more)

### Community 26 - ".start"
Cohesion: 0.14
Nodes (18): killTree(), AndroidPerf, clampPerf(), CORE_CHOICES, defaultPerf(), gpuInUse(), GpuMode, ini() (+10 more)

### Community 27 - "Automações (rotinas)"
Cohesion: 0.10
Nodes (14): AUTOMATION_DEFAULTS, AutomationDeps, AutomationEvent, AutomationStore, DEV, NAMES, QA, REV (+6 more)

### Community 28 - "src/commands.ts"
Cohesion: 0.11
Nodes (30): CliError, resolveIdentity(), RpcClient, ANDROID_COMMANDS, askBatch(), bodyText(), BROWSER_COMMANDS, Command (+22 more)

### Community 30 - "self-update.ts"
Cohesion: 0.22
Nodes (7): inside(), realSwapDeps, selfUpdate(), swap(), SwapDeps, SwapPlan, dirs

### Community 31 - "protocol/src/team.ts"
Cohesion: 0.09
Nodes (27): previewGraph(), NoteTitle, AgentRef, checkTeamSpec(), CraftRef, ExistingRef, isExistingRef(), LinkEnd (+19 more)

### Community 32 - "FakeAgent"
Cohesion: 0.14
Nodes (3): AgentIO, burst(), FakeAgent

### Community 33 - "Bloco dos editores (CraftNode)"
Cohesion: 0.09
Nodes (31): Attached, attachQueue, attachScreen(), blankAsked, CAPTURE, CRAFT_ABOUT, CRAFT_H, CRAFT_HEAD (+23 more)

### Community 34 - "Imagens do SDK Android"
Cohesion: 0.21
Nodes (16): acceptLicense(), decode(), download(), fetchImageInfo(), fetchText(), imageDir(), imageInstalled(), INDEXES (+8 more)

### Community 35 - "Processo principal e bandeja"
Cohesion: 0.09
Nodes (34): AndroidInput, android, appIcon(), browsers, busyAgents(), craftAnchor(), craftLog(), craftWatched (+26 more)

### Community 36 - "locate.ts"
Cohesion: 0.14
Nodes (26): CODEX_MODELS, CODEX_PROFILE, codexArgs(), CodexArgsOptions, codexNotify(), codexNotifyPayload(), findCodex(), findOnPath() (+18 more)

### Community 37 - "Atualização automática"
Cohesion: 0.11
Nodes (28): splashProgress(), splashStatus(), startUpdateWatch(), updateBeforeStart(), updateConfig(), blobPath(), changedFiles(), downloadFiles() (+20 more)

### Community 38 - "model.ts"
Cohesion: 0.12
Nodes (18): activePairs(), between(), clip(), describeNode(), FAILED, gridShape(), KIND_LABEL, MessageLog (+10 more)

### Community 39 - "attachments.ts"
Cohesion: 0.13
Nodes (9): ATTACHMENT_READ_MAX, FOLDER_LIST_MAX, FolderError, FolderEvent, folderName(), FolderStore, listFolder(), FolderFile (+1 more)

### Community 40 - "vault.ts"
Cohesion: 0.11
Nodes (21): oneLine(), Parsed, parseFrontmatter(), plain(), quote(), slug(), summaryOf(), open() (+13 more)

### Community 41 - ".exec"
Cohesion: 0.16
Nodes (3): AndroidManager, alive(), touch()

### Community 42 - "Dependências do daemon"
Cohesion: 0.10
Nodes (19): description, devDependencies, @regente/testkit, @types/ws, exports, ./testing, node-pty, @regente/adapters (+11 more)

### Community 43 - "android.ts"
Cohesion: 0.13
Nodes (19): AndroidFrame, androidVersion(), createPhone(), PHONE_SPEC, phoneConfig(), phoneDir(), phoneExists(), PhoneSpec (+11 more)

### Community 44 - "desktop.e2e.test.ts"
Cohesion: 0.09
Nodes (15): addNode(), APP, ELECTRON, getAttribute(), launch(), link(), mainWindow(), openChat() (+7 more)

### Community 47 - "Visão do portal no Electron"
Cohesion: 0.13
Nodes (26): agentSized, applied, apply(), cdp(), check(), CHECK_AT_MS, checking, checkNow() (+18 more)

### Community 48 - "daemon/src/team.test.ts"
Cohesion: 0.14
Nodes (11): close(), defaultWorkspace(), FAKEAGENT_PROFILE, isAlive(), main(), runningDaemon(), open(), running (+3 more)

### Community 49 - "Empacotamento do desktop"
Cohesion: 0.11
Nodes (17): APP, appDir, build, cli, commit, electronDir, files, manifest (+9 more)

### Community 50 - "PortalStore"
Cohesion: 0.10
Nodes (9): PortalBroker, PortalEvent, PortalReply, PortalStore, Sink, titleFor(), PortalCommand, PortalDevice (+1 more)

### Community 51 - "NdjsonDecoder"
Cohesion: 0.23
Nodes (6): DecodedFrame, DEFAULT_MAX_FRAME_CHARS, encodeFrame(), NdjsonDecoder, parse(), enc

### Community 52 - "bench-daemon-cpu.ts"
Cohesion: 0.11
Nodes (14): BUSY, busyTimer, c0, c1, client, daemon, IDLE, ptys (+6 more)

### Community 53 - "newId"
Cohesion: 0.13
Nodes (25): HOSTILE, multi, single, Body, canTransition(), createEnvelope(), HumanRef, LIMITS (+17 more)

### Community 54 - "page.ts"
Cohesion: 0.18
Nodes (11): HOME, LOGIN, ConsoleEntry, keyInfo(), Msg, NAMED, NetEntry, agentSizedPortalView() (+3 more)

### Community 55 - "UiConnection"
Cohesion: 0.22
Nodes (5): toUiConnections(), toUiNode(), UiConnection, isUiMethod(), UiMethod

### Community 56 - "Loja de notas"
Cohesion: 0.14
Nodes (8): NoteError, NoteEvent, NoteStore, NOTE_MAX_CHARS, NoteImage, UiNote, readNoteText(), writeNoteText()

### Community 57 - "skills/src/index.ts"
Cohesion: 0.06
Nodes (51): GITHUB, Manifest, parseFrontmatter(), RepoHit, safeRel(), sha256(), SkillDetail, SkillFile (+43 more)

### Community 58 - "Publicação de versões"
Cohesion: 0.09
Nodes (18): args, auth, body, DIST, FileEntry, have, keep, key (+10 more)

### Community 59 - "daemon.ts"
Cohesion: 0.07
Nodes (32): CodexCommand, codexEnv(), MD_MAX_BYTES, MdEntry, CraftCommand, ATTACHMENT_SIZE, AUTO_COMPACT_DEFAULT, claudeSessionExists() (+24 more)

### Community 60 - "Composer e menções"
Cohesion: 0.17
Nodes (18): Composer(), ComposerCard(), drafts, NBSP, OpenComposer(), placeCaretAtEnd(), queryAtCaret(), serialize() (+10 more)

### Community 61 - "store.ts"
Cohesion: 0.11
Nodes (13): CRAFT, CRAFT_APPS, CraftDef, GraphicsMode, CraftSession, panicOf(), realDeps, RunnerDeps (+5 more)

### Community 62 - "Browser"
Cohesion: 0.17
Nodes (4): Browser, runOne(), target(), findItem()

### Community 63 - "Janela dos editores (Catcher)"
Cohesion: 0.13
Nodes (5): CRAFT_MIN_PX, CraftWindowInfo, CraftWindows, killCraftProcess(), SCRIPT

### Community 64 - "Configuração base do TypeScript"
Cohesion: 0.10
Nodes (20): compilerOptions, allowImportingTsExtensions, erasableSyntaxOnly, exactOptionalPropertyTypes, forceConsistentCasingInFileNames, isolatedModules, lib, module (+12 more)

### Community 65 - "Dependências da CLI"
Cohesion: 0.11
Nodes (18): dependencies, @regente/adapters, @regente/protocol, @regente/storage, description, devDependencies, @regente/daemon, @regente/testkit (+10 more)

### Community 66 - ".constructor"
Cohesion: 0.09
Nodes (11): defaultSocketPath(), AttachmentError, AttachmentEvent, AttachmentStore, IMAGE, kindOf(), TEXT, ATTACHMENT_MAX_BYTES (+3 more)

### Community 67 - "Dependências do protótipo L0"
Cohesion: 0.11
Nodes (18): dependencies, react, react-dom, @xterm/addon-fit, @xterm/addon-webgl, @xterm/xterm, @xyflow/react, description (+10 more)

### Community 69 - "Pacote raiz"
Cohesion: 0.09
Nodes (21): description, engines, node, @regente/adapters, @regente/daemon, @regente/protocol, @regente/storage, @regente/testkit (+13 more)

### Community 70 - "Dependências de desenvolvimento"
Cohesion: 0.11
Nodes (18): devDependencies, esbuild, eslint, @eslint/js, fast-check, playwright-core, postject, rcedit (+10 more)

### Community 71 - "daemon/src/index.ts"
Cohesion: 0.06
Nodes (43): Clock, realClock, AddClaudeCodeInput, AddNodeInput, CHECK_DEFAULT_LINES, CHECK_MAX_LINES, CheckOptions, checkScreen() (+35 more)

### Community 72 - "ui-server.ts"
Cohesion: 0.20
Nodes (6): HUMAN_METHODS, Json, LOCAL, UiFailure, RpcErrorCode, UiParams

### Community 73 - "FakePty"
Cohesion: 0.06
Nodes (33): startDaemon(), running, ws, isAllowedOrigin(), Client, connected(), ParamsOf, sockets (+25 more)

### Community 74 - "testkit/src/index.ts"
Cohesion: 0.25
Nodes (14): AskAction, DEFAULT_SCENARIO, isScenarioName(), resolveScenario(), Scenario, ScenarioName, SCENARIOS, FAKEAGENT_MAIN (+6 more)

### Community 75 - "bus.ts"
Cohesion: 0.04
Nodes (52): BusEvent, BusOptions, DEFAULT_MAX_QUEUE, DEFAULT_RATE_LIMIT, InboxQuery, HUMAN, idx, NODES (+44 more)

### Community 77 - "daemon/src/team.ts"
Cohesion: 0.15
Nodes (6): Apply, Sink, TeamBroker, TeamError, TeamDecision, TeamProposal

### Community 78 - "install.ts"
Cohesion: 0.14
Nodes (11): appsDir(), CraftInstall, CraftSettings, ENTITIES, extractZip(), InstallerOptions, readmeText(), releaseNotes() (+3 more)

### Community 79 - "ref_node_fs"
Cohesion: 0.04
Nodes (38): ADB_PORT, EXE, FAKEAGENT, REPO, dirs, DEV, LIDER, startAgent() (+30 more)

### Community 81 - "VaultPanel.tsx"
Cohesion: 0.19
Nodes (13): md, renderVaultMarkdown(), splitFrontmatter(), wikilink, WikiToken, fmtDate(), Folder, FOLDER_LABEL (+5 more)

### Community 82 - "canvas-file.ts"
Cohesion: 0.06
Nodes (24): MAX_DRAWINGS, PortalDeviceId, PortalUrl, CanvasFileInput, Finite, Linkable, SavedAttachment, SavedCraft (+16 more)

### Community 83 - "electron"
Cohesion: 0.18
Nodes (5): { app, BrowserWindow }, path, electron, DIR, SIZES

### Community 85 - "AndroidNode.tsx"
Cohesion: 0.06
Nodes (51): ANDROID_H, ANDROID_W, AndroidNode(), deviceLabel(), gb(), KEYS, mb(), PerfPopover() (+43 more)

### Community 86 - "CraftRunner"
Cohesion: 0.18
Nodes (3): CraftRunner, freePort(), killCraftPid()

### Community 88 - "stub-cli.ts"
Cohesion: 0.83
Nodes (3): json(), main(), readStdin()

### Community 89 - "Scripts npm"
Cohesion: 0.15
Nodes (13): scripts, build:cli, build:desktop, check, desktop, desktop:demo, lint, package (+5 more)

### Community 90 - "cli/src/index.ts"
Cohesion: 0.26
Nodes (6): Env, CliIO, USAGE, versionText(), PROTOCOL_VERSION, REGENTE_VERSION

### Community 91 - "cli.test.ts"
Cohesion: 0.18
Nodes (8): agentEnv(), answerOnce(), cli(), CLI_MAIN, Result, WS, parseDuration(), ExitCode

### Community 92 - "runtime.test.ts"
Cohesion: 0.21
Nodes (7): FakeClock, DEV, GENERIC, HOOKED, LIDER, readyHooked(), setup()

### Community 93 - "daemon-process.ts"
Cohesion: 0.14
Nodes (11): Connection, DaemonSupervisor, isAlive(), readUiConnection(), SupervisorOptions, MAIN, REPO, supervisor() (+3 more)

### Community 94 - "Dependências do storage"
Cohesion: 0.17
Nodes (11): dependencies, @regente/protocol, zod, description, exports, @regente/protocol, zod, name (+3 more)

### Community 95 - "Dependências do testkit"
Cohesion: 0.17
Nodes (11): dependencies, node-pty, @regente/protocol, description, exports, node-pty, @regente/protocol, name (+3 more)

### Community 97 - ".#handle"
Cohesion: 0.06
Nodes (14): toUiMessage(), GuestConnection, hostName(), Invite, localAddresses(), publicWorkspace(), Refused, ShareHost (+6 more)

### Community 98 - "share.test.ts"
Cohesion: 0.25
Nodes (7): Client, daemons, pair(), ParamsOf, roots, sockets, start()

### Community 100 - "ref_xyflow_react"
Cohesion: 0.10
Nodes (15): App(), DARK, initTheme(), LIGHT, listeners, setTheme(), Theme, useTheme() (+7 more)

### Community 101 - "Configuração TS do renderer"
Cohesion: 0.20
Nodes (9): compilerOptions, jsx, lib, module, moduleResolution, types, extends, include (+1 more)

### Community 102 - "Dependências dos adaptadores"
Cohesion: 0.20
Nodes (9): dependencies, @regente/protocol, description, exports, @regente/protocol, name, private, type (+1 more)

### Community 103 - "Dependências do protocolo"
Cohesion: 0.20
Nodes (9): dependencies, zod, description, exports, zod, name, private, type (+1 more)

### Community 105 - "browser/commands.ts"
Cohesion: 0.16
Nodes (15): RunResult, BrowserSession, downloadLine(), netLine(), num(), PASSIVE, Point, problems() (+7 more)

### Community 107 - "App.tsx"
Cohesion: 0.07
Nodes (44): ATTACHMENT_SIZE, CanvasNode, edgeTypes, FIT, keepNode(), linkInBox(), NO_DRAWINGS, nodeTypes (+36 more)

### Community 108 - "Dependências das skills"
Cohesion: 0.25
Nodes (7): dependencies, description, exports, name, private, type, version

### Community 109 - "agent.test.ts"
Cohesion: 0.18
Nodes (7): Call, delivered(), DEV, LIDER, send(), setup(), WS

### Community 110 - "emulator.ts"
Cohesion: 0.26
Nodes (8): AvdInfo, consoleCommand(), consoleToken(), listAvds(), parseIni(), readIni(), RunningEmulator, runningEmulators()

### Community 111 - "Ícone e mascote do Regente"
Cohesion: 0.40
Nodes (6): Regente App Icon (icon.png), Regente App Icon (PNG), Purple Pixel Claude Mascot with Glasses, Regente App Icon (SVG), Regente Desktop App, Regente Pixel-Art Mascot (purple creature with glasses)

### Community 112 - "tsconfig raiz"
Cohesion: 0.40
Nodes (4): exclude, extends, include, ./tsconfig.base.json

### Community 113 - "Ícone do PhotoCraft"
Cohesion: 0.50
Nodes (4): Criacao Catalog (Regente Desktop), PhotoCraft App Icon (Nine-Tailed Fox), Kitsune Engraving Illustration Style, PhotoCraft Photo Editor

### Community 114 - "build-android-agent.ts"
Cohesion: 0.14
Nodes (12): sdkDir(), androidJar, jdks, OUT, platform, ROOT, sdk, sources (+4 more)

### Community 115 - "Ícone do FilmCraft"
Cohesion: 0.67
Nodes (3): Regente Criacao catalog, FilmCraft video editor, FilmCraft App Icon (engraved owl on purple)

### Community 116 - "Tela de abertura (splash)"
Cohesion: 0.67
Nodes (3): Splash screen (H17), window.setProgress (H23 download progress), window.setStatus

### Community 117 - "PtyBatcher"
Cohesion: 0.27
Nodes (5): PTY_BATCH_DELAY_MS, PTY_BATCH_MAX_BYTES, PtyBatcher, PtyBatchOptions, batcher()

### Community 120 - "dependencies"
Cohesion: 0.20
Nodes (10): dependencies, node-pty, @regente/adapters, @regente/protocol, @regente/skills, @regente/storage, ws, @xterm/addon-serialize (+2 more)

### Community 123 - "server.ts"
Cohesion: 0.20
Nodes (5): dispatch(), RpcServer, errorResponse, resultResponse(), RpcResponse

### Community 124 - "SessionState"
Cohesion: 0.27
Nodes (7): SessionState, CanvasNow, CraftError, UiConnection, UiCraft, UiLayout, UiRect

### Community 125 - "build-cli.ts"
Cohesion: 0.15
Nodes (12): postject, BLOB, BUNDLE, bundleSha, EXE, KEEP, mb, OUT (+4 more)

### Community 127 - "build-desktop.ts"
Cohesion: 0.20
Nodes (9): esbuild, APP, args, CLI, NATIVE, node, OUT, require (+1 more)

### Community 128 - "input.ts"
Cohesion: 0.23
Nodes (8): AgentOptions, AgentState, SPINNER, InputEvent, InputParser, partialSuffix(), readEscape(), parse()

### Community 129 - ".handle"
Cohesion: 0.20
Nodes (8): DownloadHooks, fileIn(), freePath(), listDownloads(), PortalDownloads, safeName(), dirs, DownloadEntry

### Community 130 - "persist.ts"
Cohesion: 0.39
Nodes (4): openBus(), OpenedBus, persistTo(), ThreadLog

### Community 132 - "test.mjs"
Cohesion: 0.25
Nodes (4): cases, ELECTRON, out, ZOOMS

### Community 134 - "ref_node_crypto"
Cohesion: 0.36
Nodes (5): CliResult, argValue(), commandFor(), main(), runCli()

### Community 135 - "canvas-file.test.ts"
Cohesion: 0.33
Nodes (4): CANVAS_SCHEMA_VERSION, a, b, ws

### Community 136 - "mcp.test.ts"
Cohesion: 0.22
Nodes (4): cli(), CLI_MAIN, WS, GPU_CRASH_RULE

### Community 137 - "fake-craft.ts"
Cohesion: 0.38
Nodes (6): app(), FAKE_CRAFT, FAKE_CRAFT_WINDOW, log(), mcp(), TOOLS

## Ambiguous Edges - Review These
- `graphify usage rules for Claude` → `Regente README (requirements, commands, structure)`  [AMBIGUOUS]
  CLAUDE.md · relation: conceptually_related_to

## Knowledge Gaps
- **74 isolated node(s):** `@regente/protocol`, `@xterm/addon-fit`, `@xterm/addon-unicode11`, `@xterm/xterm`, `@xyflow/react` (+69 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1135 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **20 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `vitest` connect `ref_node_fs` to `client.test.ts`, `.handle`, `input.ts`, `adapters/src/index.ts`, `skills-store.ts`, `canvas-file.test.ts`, `mcp.test.ts`, `Screenshot.tsx`, `ui.ts`, `Comandos do Android`, `rpc.ts`, `agent-md.ts`, `.start`, `Automações (rotinas)`, `self-update.ts`, `protocol/src/team.ts`, `Bloco dos editores (CraftNode)`, `Imagens do SDK Android`, `locate.ts`, `Atualização automática`, `model.ts`, `vault.ts`, `desktop.e2e.test.ts`, `daemon/src/team.test.ts`, `NdjsonDecoder`, `newId`, `page.ts`, `skills/src/index.ts`, `Composer e menções`, `Pacote raiz`, `daemon/src/index.ts`, `FakePty`, `bus.ts`, `install.ts`, `canvas-file.ts`, `cli/src/index.ts`, `cli.test.ts`, `runtime.test.ts`, `daemon-process.ts`, `share.test.ts`, `App.tsx`, `agent.test.ts`, `emulator.ts`, `PtyBatcher`?**
  _High betweenness centrality (0.078) - this node is a cross-community bridge._
- **What connects `@regente/protocol`, `@xterm/addon-fit`, `@xterm/addon-unicode11` to the rest of the system?**
  _74 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `client.test.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.1051693404634581 - nodes in this community are weakly interconnected._
- **Why does `Daemon` connect `Daemon` to `client.test.ts`, `storage/src/index.ts`, `adapters/src/index.ts`, `UiServer`, `Espelho de tela e PTY`, `mcp.test.ts`, `.applyTeam`, `host.ts`, `Envelope e envio do barramento`, `RemoteLink`, `agent-md.ts`, `Automações (rotinas)`, `NodeRuntime`, `attachments.ts`, `daemon/src/team.test.ts`, `PortalStore`, `bench-daemon-cpu.ts`, `UiConnection`, `Loja de notas`, `skills/src/index.ts`, `daemon.ts`, `.constructor`, `daemon/src/index.ts`, `ui-server.ts`, `FakePty`, `bus.ts`, `RemoteShares`, `ref_node_fs`, `CraftStore`, `canvas-file.ts`, `cli.test.ts`, `.#handle`, `share.test.ts`, `.removeWorkspace`, `.addNode`, `server.ts`, `SessionState`, `ApiContext`?**
  _High betweenness centrality (0.041) - this node is a cross-community bridge._
- **Should `storage/src/index.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.10256410256410256 - nodes in this community are weakly interconnected._
- **Why does `FakeAgent` connect `FakeAgent` to `input.ts`, `testkit/src/index.ts`, `agent.test.ts`, `ref_node_crypto`?**
  _High betweenness centrality (0.031) - this node is a cross-community bridge._

### Low-confidence Hints
_AMBIGUOUS edges — the extractor was unsure. Verify before acting on these._

- **What is the exact relationship between `graphify usage rules for Claude` and `Regente README (requirements, commands, structure)`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._