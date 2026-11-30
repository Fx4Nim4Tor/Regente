# Graph Report - Maestri  (2026-11-30)

## Corpus Check
- 269 files · ~292,551 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 7 file(s) not represented in the graph (top: (none) 4, .dex 1, .ico 1)

## Summary
- 3564 nodes · 9114 edges · 132 communities (115 shown, 17 thin omitted)
- Extraction: 94% EXTRACTED · 6% INFERRED · 0% AMBIGUOUS · INFERRED: 519 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `90d8c6e8`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- ui-server.test.ts
- mcp.ts
- .#handle
- adapters/src/index.ts
- template-file.ts
- TerminalNode.tsx
- Sessão da tela e bloco Android
- Espelho de tela e PTY
- portals.ts
- ShareHost
- host.ts
- PortalLayer.tsx
- Screenshot.tsx
- Documentos de plano e arquitetura
- daemon.ts
- Envelope e envio do barramento
- AndroidManager
- testkit/src/index.ts
- Icon
- Comandos do Android
- delivery.ts
- Workspaces remotos (convidado)
- rpc.ts
- Dependências do app desktop
- Daemon
- dispatch.ts
- build-android-agent.ts
- Automações (rotinas)
- src/commands.ts
- mcp.test.ts
- self-update.ts
- protocol/src/team.ts
- FakeAgent
- Bloco dos editores (CraftNode)
- Imagens do SDK Android
- Processo principal e bandeja
- .start
- Atualização automática
- Placement.tsx
- NodeInfo
- vault.ts
- NodeRuntime e progresso de entrega
- Dependências do daemon
- DeviceAgent
- desktop.e2e.test.ts
- Agente Java do Android
- Página de navegador (CDP)
- Visão do portal no Electron
- session
- Empacotamento do desktop
- PortalStore
- NdjsonDecoder
- floors.ts
- rpc.ts
- update-skill-catalog.ts
- ui-server.ts
- Loja de notas
- skills/src/index.ts
- Publicação de versões
- App.tsx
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
- daemon/src/index.ts
- NoteNode.tsx
- cli.test.ts
- arrange.test.ts
- bus.ts
- agent.test.ts
- link
- agent-md.ts
- ref_node_fs
- FakePty
- trayMenu
- storage/src/index.ts
- BrowserManager
- eslint.config.js
- AndroidNode.tsx
- build-cli.ts
- launch
- .start
- Scripts npm
- daemon/src/main.ts
- MdPanel.tsx
- engines
- daemon-process.ts
- Dependências do storage
- Dependências do testkit
- browser/commands.ts
- ref_node_child_process
- share.test.ts
- TeamProposal.tsx
- Configuração TS do renderer
- Dependências dos adaptadores
- Dependências do protocolo
- daemon.ts
- electron
- PtyHarness
- Dependências das skills
- src/client.ts
- folders.ts
- Ícone e mascote do Regente
- tsconfig raiz
- Ícone do PhotoCraft
- CLI falsa (stub)
- Ícone do FilmCraft
- Tela de abertura (splash)
- PtyBatcher
- Tipos de CSS
- runtime.test.ts
- Tipos do postject
- attachments.ts
- input.ts
- .handle
- ApiContext
- ref_node_url
- fakeagent/main.ts
- FolderStore
- test.mjs
- server.ts
- src/client.ts

## God Nodes (most connected - your core abstractions)
1. `Daemon` - 178 edges
2. `vitest` - 70 edges
3. `Shell()` - 61 edges
4. `MessageBus` - 60 edges
5. `Icon()` - 47 edges
6. `newId()` - 47 edges
7. `session` - 43 edges
8. `AndroidManager` - 43 edges
9. `NodeRuntime` - 42 edges
10. `Envelope` - 40 edges

## Surprising Connections (you probably didn't know these)
- `L0 throwaway prototype page (xyflow + xterm)` --semantically_similar_to--> `Renderer index.html (CSP, #root, app.js)`  [INFERRED] [semantically similar]
  proto/l0/index.html → apps/desktop/src/renderer/index.html
- `TLS-PSK invite (regente:<base64url>, ECDHE-PSK)` --semantically_similar_to--> `Maestri Wire remote protocol (HTTPS/WSS, SPKI pin, pairing)`  [INFERRED] [semantically similar]
  docs/ADR-002-compartilhar.md → PROMPT-PLANEJAMENTO-MAESTRI-CLONE.md
- `launch()` --indirect_call--> `app()`  [INFERRED]
  e2e/desktop.e2e.test.ts → packages/testkit/src/fake-craft.ts
- `msg()` --calls--> `newId()`  [EXTRACTED]
  apps/desktop/src/shared/model.test.ts → packages/protocol/src/ids.ts
- `startDaemon()` --calls--> `Daemon`  [EXTRACTED]
  apps/desktop/src/shared/client.test.ts → packages/daemon/src/daemon.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **ask/reply delivery flow (CLI -> daemon bus -> safe PTY injection -> hooks -> reply)** — plano_regente_cli, plano_message_bus, plano_delivery_rule, plano_node_state_machine, docs_adr_adr_001_comunicacao_entre_agentes_claude_hooks, plano_pty_manager [EXTRACTED 1.00]
- **Canvas terminal rendering approach (xyflow frame + overlay xterm + clip-path)** — docs_plano_layout_canvas_xyflow_canvas, docs_plano_layout_canvas_overlay_terminal_layer, docs_plano_layout_canvas_clip_path_overlap, proto_l0_index_page [EXTRACTED 1.00]
- **Live share security model (TLS-PSK invite, roles, external node, connection-as-permission)** — docs_adr_002_compartilhar_tls_psk_invite, docs_adr_002_compartilhar_roles, docs_adr_002_compartilhar_guest_claude_external_node, docs_plano_layout_canvas_l3_connections_as_permission [INFERRED 0.85]

## Communities (132 total, 17 thin omitted)

### Community 0 - "ui-server.test.ts"
Cohesion: 0.08
Nodes (17): Pending, SocketFactory, SocketLike, client(), clients, daemons, startDaemon(), UiClient (+9 more)

### Community 1 - "mcp.ts"
Cohesion: 0.24
Nodes (7): McpCallResult, McpTool, CraftBackend, CraftTools, McpServeOptions, serveMcp(), CraftInfo

### Community 3 - "adapters/src/index.ts"
Cohesion: 0.06
Nodes (60): CLAUDE_CODE_PROFILE, CLAUDE_HOOK_EVENTS, claudeArgs(), ClaudeArgsOptions, claudeEnv(), claudeProjectKey(), claudeSettings(), ClaudeSettingsOptions (+52 more)

### Community 4 - "template-file.ts"
Cohesion: 0.08
Nodes (16): NoteEvent, NOTE_MAX_CHARS, MAX_DRAWINGS, PortalDeviceId, SavedViewport, Ref, TEMPLATE_ATTACHMENT_MAX, TEMPLATE_ATTACHMENTS_TOTAL (+8 more)

### Community 5 - "TerminalNode.tsx"
Cohesion: 0.05
Nodes (67): AgentModelButton(), choosesModel(), CLAUDE_MODELS, CODEX_EFFORTS, effortLabel(), EFFORTS, modelLabel(), ModelPicker() (+59 more)

### Community 6 - "Sessão da tela e bloco Android"
Cohesion: 0.04
Nodes (9): PortalRunner, PtySink, Queued, REMOVALS, SessionState, Window, ClientStatus, Connection (+1 more)

### Community 7 - "Espelho de tela e PTY"
Cohesion: 0.06
Nodes (7): draftOf(), joinCells(), ScreenMirror, screen(), idlePrompt(), forceKill(), PtySession

### Community 8 - "portals.ts"
Cohesion: 0.16
Nodes (6): PortalBroker, PortalEvent, PortalReply, Sink, PortalCommand, PortalDevice

### Community 9 - "ShareHost"
Cohesion: 0.07
Nodes (8): toUiConnections(), toUiMessage(), GuestConnection, hostName(), localAddresses(), publicWorkspace(), ShareHost, ShareStatus

### Community 10 - "host.ts"
Cohesion: 0.05
Nodes (37): Pending, ATTACHMENT_SIZE, attachmentSize(), Invite, Json, ShareSnapshot, Tagged, ADR-0002 (+29 more)

### Community 11 - "PortalLayer.tsx"
Cohesion: 0.06
Nodes (41): Entry, FolderData, FolderFlowNode, emit(), EMPTY, FOLDER_CHANGED, folderPicked, listeners (+33 more)

### Community 12 - "Screenshot.tsx"
Cohesion: 0.14
Nodes (24): sharpShot(), capture(), COLORS, contentOf(), coverWith(), EditTool, frames(), grabRegion() (+16 more)

### Community 13 - "Documentos de plano e arquitetura"
Cohesion: 0.06
Nodes (36): CI check job (Windows/Ubuntu/macOS matrix), Renderer index.html (CSP, #root, app.js), graphify usage rules for Claude, ADR-002: share a live workspace (C6), Guest Claude as remote external node (addExternalNode), ADR-001: how agents communicate in Regente, Claude Code hooks for state (SessionStart, UserPromptSubmit, Stop, Notification), Inferred reply fallback (last_assistant_message, inferred:true) (+28 more)

### Community 14 - "daemon.ts"
Cohesion: 0.03
Nodes (14): ADR-0001, CraftCommand, ATTACHMENT_SIZE, AUTO_COMPACT_DEFAULT, COMPACT_FOCUS, DaemonOptions, ExtraPreset, FOLDER_SIZE (+6 more)

### Community 15 - "Envelope e envio do barramento"
Cohesion: 0.13
Nodes (7): MessageBus, participantKey(), execute(), deliver(), BusError, Envelope, isTerminal()

### Community 16 - "AndroidManager"
Cohesion: 0.10
Nodes (8): AndroidManager, alive(), killTree(), AndroidPerf, gpuInUse(), isSoftwareGpu(), touch(), Emulator

### Community 17 - "testkit/src/index.ts"
Cohesion: 0.25
Nodes (14): AskAction, DEFAULT_SCENARIO, isScenarioName(), resolveScenario(), Scenario, ScenarioName, SCENARIOS, FAKEAGENT_MAIN (+6 more)

### Community 18 - "Icon"
Cohesion: 0.18
Nodes (22): Icon(), useSession(), Cursors(), JoinForm(), LiveCursors(), RemotePanel(), ROLE, ShareBanner() (+14 more)

### Community 19 - "Comandos do Android"
Cohesion: 0.09
Nodes (31): UiNode, APP_ALIASES, CHANGE_WAIT_MS, Device, DeviceSession, findApp(), IMAGE_MARK(), KEYS (+23 more)

### Community 20 - "delivery.ts"
Cohesion: 0.07
Nodes (43): node(), DEV, LIDER, WS, deliverUntilEnter(), AUTOMATION_SENDER_PREFIX, INLINE_BODY_MAX_CHARS, ParsedHeader (+35 more)

### Community 21 - "Workspaces remotos (convidado)"
Cohesion: 0.09
Nodes (4): RemoteLink, RemoteShares, ShareNotification, Invite

### Community 22 - "rpc.ts"
Cohesion: 0.08
Nodes (30): MessageKind, AttachmentId, AutomationId, ConnectionId, CraftId, FolderId, ID_PREFIXES, IdKind (+22 more)

### Community 23 - "Dependências do app desktop"
Cohesion: 0.05
Nodes (43): dependencies, @grpc/grpc-js, @grpc/proto-loader, marked, node-pty, perfect-freehand, react, react-dom (+35 more)

### Community 24 - "Daemon"
Cohesion: 0.08
Nodes (4): close(), Daemon, isClaude(), open()

### Community 25 - "dispatch.ts"
Cohesion: 0.07
Nodes (17): ALL_CAPABILITIES, Caller, callerFor(), canUseNote(), clip(), Handler, HANDLERS, interruptAllowed() (+9 more)

### Community 26 - "build-android-agent.ts"
Cohesion: 0.14
Nodes (12): sdkDir(), androidJar, jdks, OUT, platform, ROOT, sdk, sources (+4 more)

### Community 27 - "Automações (rotinas)"
Cohesion: 0.10
Nodes (14): AUTOMATION_DEFAULTS, AutomationDeps, AutomationEvent, AutomationStore, DEV, NAMES, QA, REV (+6 more)

### Community 28 - "src/commands.ts"
Cohesion: 0.09
Nodes (30): CliError, resolveIdentity(), RpcClient, ANDROID_COMMANDS, askBatch(), bodyText(), BROWSER_COMMANDS, Command (+22 more)

### Community 29 - "mcp.test.ts"
Cohesion: 0.14
Nodes (6): EXE, FAKEAGENT, REPO, cli(), CLI_MAIN, WS

### Community 30 - "self-update.ts"
Cohesion: 0.22
Nodes (7): inside(), realSwapDeps, selfUpdate(), swap(), SwapDeps, SwapPlan, dirs

### Community 31 - "protocol/src/team.ts"
Cohesion: 0.11
Nodes (19): NoteTitle, AgentRef, checkTeamSpec(), CraftRef, LinkEnd, NoteRef, pruneTeamSpec(), TEAM_MAX_AGENTS (+11 more)

### Community 32 - "FakeAgent"
Cohesion: 0.14
Nodes (3): AgentIO, burst(), FakeAgent

### Community 33 - "Bloco dos editores (CraftNode)"
Cohesion: 0.09
Nodes (32): Attached, attachQueue, attachScreen(), blankAsked, CAPTURE, CRAFT_ABOUT, CRAFT_H, CRAFT_HEAD (+24 more)

### Community 34 - "Imagens do SDK Android"
Cohesion: 0.14
Nodes (26): createPhone(), PHONE_SPEC, phoneConfig(), phoneDir(), phoneExists(), PhoneSpec, REGENTE_PHONE, WARM_MARK (+18 more)

### Community 35 - "Processo principal e bandeja"
Cohesion: 0.09
Nodes (26): AndroidInput, forgetPortalView(), setPortalViewLog(), android, browsers, craftLog(), craftWatched, craftWindows (+18 more)

### Community 36 - ".start"
Cohesion: 0.10
Nodes (32): UiDump, AndroidFrame, androidVersion(), AvdEntry, BootKind, Client, AvdInfo, consoleCommand() (+24 more)

### Community 37 - "Atualização automática"
Cohesion: 0.11
Nodes (28): splashProgress(), splashStatus(), startUpdateWatch(), updateBeforeStart(), updateConfig(), blobPath(), changedFiles(), downloadFiles() (+20 more)

### Community 38 - "Placement.tsx"
Cohesion: 0.09
Nodes (42): craftMinSize(), NOTE_H, NOTE_W, PlaceCapture(), attachFiles(), expectAttachment(), expectAutomation(), expectCraft() (+34 more)

### Community 39 - "NodeInfo"
Cohesion: 0.10
Nodes (6): NodeInfo, claudeSessionExists(), installSpec(), isDir(), roleText(), safeFileName()

### Community 40 - "vault.ts"
Cohesion: 0.08
Nodes (34): md, renderVaultMarkdown(), splitFrontmatter(), wikilink, WikiToken, fmtDate(), Folder, FOLDER_LABEL (+26 more)

### Community 42 - "Dependências do daemon"
Cohesion: 0.07
Nodes (28): dependencies, node-pty, @regente/adapters, @regente/protocol, @regente/skills, @regente/storage, ws, @xterm/addon-serialize (+20 more)

### Community 43 - "DeviceAgent"
Cohesion: 0.18
Nodes (4): Adb, Reader, DeviceAgent, freePort()

### Community 44 - "desktop.e2e.test.ts"
Cohesion: 0.10
Nodes (5): APP, ELECTRON, Perf, REPO, SHOTS

### Community 46 - "Página de navegador (CDP)"
Cohesion: 0.11
Nodes (3): BrowserPage, keyInfo(), agentSizedPortalView()

### Community 47 - "Visão do portal no Electron"
Cohesion: 0.15
Nodes (24): agentSized, applied, apply(), cdp(), check(), CHECK_AT_MS, checking, checkNow() (+16 more)

### Community 48 - "session"
Cohesion: 0.17
Nodes (4): craftArm(), openCraft(), session, MessageLog

### Community 49 - "Empacotamento do desktop"
Cohesion: 0.11
Nodes (17): APP, appDir, build, cli, commit, electronDir, files, manifest (+9 more)

### Community 50 - "PortalStore"
Cohesion: 0.32
Nodes (3): PortalStore, titleFor(), UiPortal

### Community 51 - "NdjsonDecoder"
Cohesion: 0.23
Nodes (6): DecodedFrame, DEFAULT_MAX_FRAME_CHARS, encodeFrame(), NdjsonDecoder, parse(), enc

### Community 52 - "floors.ts"
Cohesion: 0.42
Nodes (8): branchExists(), createFloor(), floorDirty(), FloorError, floorRepo(), git(), removeFloor(), slugify()

### Community 53 - "rpc.ts"
Cohesion: 0.07
Nodes (30): Result, ExitCode, AttachmentInfo, AttachmentRef, Capability, DEFAULT_CAPABILITIES, Empty, EXIT_FOR_ERROR (+22 more)

### Community 54 - "update-skill-catalog.ts"
Cohesion: 0.17
Nodes (10): collected, headers, json(), OUT, ranked, REPO_ROOT, repos, Source (+2 more)

### Community 55 - "ui-server.ts"
Cohesion: 0.08
Nodes (15): HUMAN_METHODS, isAllowedOrigin(), Json, LOCAL, toUiNode(), UiConnection, UiFailure, UiServer (+7 more)

### Community 56 - "Loja de notas"
Cohesion: 0.20
Nodes (4): NoteError, NoteStore, NoteImage, UiNote

### Community 57 - "skills/src/index.ts"
Cohesion: 0.06
Nodes (51): GITHUB, Manifest, parseFrontmatter(), RepoHit, safeRel(), sha256(), SkillDetail, SkillFile (+43 more)

### Community 58 - "Publicação de versões"
Cohesion: 0.09
Nodes (18): args, auth, body, DIST, FileEntry, have, keep, key (+10 more)

### Community 59 - "App.tsx"
Cohesion: 0.05
Nodes (70): ATTACHMENT_SIZE, CanvasNode, edgeTypes, FIT, keepNode(), linkInBox(), NO_DRAWINGS, nodeTypes (+62 more)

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
Cohesion: 0.29
Nodes (3): AttachmentStore, UiAttachment, attachmentDir()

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
Cohesion: 0.06
Nodes (46): Clock, DEFAULT_RATE_LIMIT, RateLimit, realClock, AddClaudeCodeInput, CHECK_DEFAULT_LINES, CHECK_MAX_LINES, CheckOptions (+38 more)

### Community 72 - "NoteNode.tsx"
Cohesion: 0.40
Nodes (9): addToNote(), imageFiles(), isImageName(), nameOf(), pathOfImage(), toBase64(), NoteData, NoteFlowNode (+1 more)

### Community 73 - "cli.test.ts"
Cohesion: 0.24
Nodes (6): agentEnv(), answerOnce(), cli(), CLI_MAIN, WS, MAESTRO_CAPABILITIES

### Community 74 - "arrange.test.ts"
Cohesion: 0.36
Nodes (3): arrange(), ARRANGE_GAP, ArrangeItem

### Community 75 - "bus.ts"
Cohesion: 0.04
Nodes (47): BusEvent, DEFAULT_MAX_QUEUE, InboxQuery, HUMAN, idx, NODES, Op, opArb (+39 more)

### Community 76 - "agent.test.ts"
Cohesion: 0.22
Nodes (6): Call, DEV, LIDER, send(), setup(), WS

### Community 77 - "link"
Cohesion: 0.29
Nodes (8): addNode(), getAttribute(), link(), openChat(), panel(), pickFree(), settle(), term()

### Community 78 - "agent-md.ts"
Cohesion: 0.15
Nodes (17): agentRulesDir(), ancestors(), importsOf(), isFile(), isLazyRule(), listAgentMd(), MD_MAX_BYTES, mdAllowed() (+9 more)

### Community 79 - "ref_node_fs"
Cohesion: 0.07
Nodes (24): ADB_PORT, AdbStream, AGENT_IDLE_MS, decodeXml(), parseUiXml(), open(), running, ws (+16 more)

### Community 80 - "FakePty"
Cohesion: 0.07
Nodes (20): start(), FakePty, SpawnerOptions, open(), running, ws, BUSY, busyTimer (+12 more)

### Community 81 - "trayMenu"
Cohesion: 0.43
Nodes (7): busyAgents(), createTray(), quitFromTray(), refreshTray(), restartToUpdate(), showWindow(), trayMenu()

### Community 82 - "storage/src/index.ts"
Cohesion: 0.07
Nodes (37): atomicWriteAsync(), CANVAS_SCHEMA_VERSION, canvasFile, CanvasFileInput, Finite, Linkable, noteFile(), readNoteText() (+29 more)

### Community 85 - "AndroidNode.tsx"
Cohesion: 0.06
Nodes (46): ANDROID_H, ANDROID_W, AndroidNode(), deviceLabel(), gb(), KEYS, mb(), PerfPopover() (+38 more)

### Community 86 - "build-cli.ts"
Cohesion: 0.07
Nodes (24): MAIN, REPO, sups, esbuild, postject, BLOB, BUNDLE, bundleSha (+16 more)

### Community 88 - ".start"
Cohesion: 0.21
Nodes (8): BusOptions, open(), openBus(), OpenedBus, persistTo(), parseThreadFile(), fresh(), ThreadLog

### Community 89 - "Scripts npm"
Cohesion: 0.15
Nodes (13): scripts, build:cli, build:desktop, check, desktop, desktop:demo, lint, package (+5 more)

### Community 90 - "daemon/src/main.ts"
Cohesion: 0.19
Nodes (12): defaultWorkspace(), FAKEAGENT_PROFILE, isAlive(), main(), runningDaemon(), WorkspaceId, regenteHome(), readWorkspaceIndex() (+4 more)

### Community 91 - "MdPanel.tsx"
Cohesion: 0.18
Nodes (13): listeners, toggleMdPanel(), useMdPanel(), Entry, fileName(), fmt(), folderOf(), GROUPS (+5 more)

### Community 93 - "daemon-process.ts"
Cohesion: 0.15
Nodes (10): Connection, DaemonSupervisor, isAlive(), readUiConnection(), SupervisorOptions, supervisor(), uiReachable(), start() (+2 more)

### Community 94 - "Dependências do storage"
Cohesion: 0.17
Nodes (11): dependencies, @regente/protocol, zod, description, exports, @regente/protocol, zod, name (+3 more)

### Community 95 - "Dependências do testkit"
Cohesion: 0.17
Nodes (11): dependencies, node-pty, @regente/protocol, description, exports, node-pty, @regente/protocol, name (+3 more)

### Community 96 - "browser/commands.ts"
Cohesion: 0.13
Nodes (24): RunResult, BrowserSession, downloadLine(), netLine(), PASSIVE, Point, problems(), readPage() (+16 more)

### Community 97 - "ref_node_child_process"
Cohesion: 0.07
Nodes (21): AddNodeInput, running, ws, buildNodeEnv(), Env, NodeIdentity, ADR-0001, PtyManager (+13 more)

### Community 98 - "share.test.ts"
Cohesion: 0.21
Nodes (8): Client, daemons, pair(), ParamsOf, roots, sockets, start(), ws

### Community 100 - "TeamProposal.tsx"
Cohesion: 0.09
Nodes (20): App(), box(), FloatingEdge(), SIDES, sideToward(), CRAFT_TITLE, edgeTypes, nodeTypes (+12 more)

### Community 101 - "Configuração TS do renderer"
Cohesion: 0.20
Nodes (9): compilerOptions, jsx, lib, module, moduleResolution, types, extends, include (+1 more)

### Community 102 - "Dependências dos adaptadores"
Cohesion: 0.20
Nodes (9): dependencies, @regente/protocol, description, exports, @regente/protocol, name, private, type (+1 more)

### Community 103 - "Dependências do protocolo"
Cohesion: 0.20
Nodes (9): dependencies, zod, description, exports, zod, name, private, type (+1 more)

### Community 104 - "daemon.ts"
Cohesion: 0.13
Nodes (9): Apply, Sink, TeamBroker, TeamError, TeamResult, ResultOf, TeamDecision, TeamProposal (+1 more)

### Community 105 - "electron"
Cohesion: 0.18
Nodes (5): { app, BrowserWindow }, path, electron, DIR, SIZES

### Community 108 - "Dependências das skills"
Cohesion: 0.25
Nodes (7): dependencies, description, exports, name, private, type, version

### Community 109 - "src/client.ts"
Cohesion: 0.23
Nodes (7): Env, CliIO, parseDuration(), USAGE, versionText(), PROTOCOL_VERSION, REGENTE_VERSION

### Community 110 - "folders.ts"
Cohesion: 0.27
Nodes (7): kindOf(), FOLDER_LIST_MAX, FolderError, FolderEvent, folderName(), listFolder(), FolderFile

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

### Community 117 - "PtyBatcher"
Cohesion: 0.24
Nodes (5): PTY_BATCH_DELAY_MS, PTY_BATCH_MAX_BYTES, PtyBatcher, PtyBatchOptions, batcher()

### Community 120 - "runtime.test.ts"
Cohesion: 0.19
Nodes (8): setup(), FakeClock, DEV, GENERIC, HOOKED, LIDER, readyHooked(), setup()

### Community 124 - "attachments.ts"
Cohesion: 0.20
Nodes (7): ATTACHMENT_READ_MAX, AttachmentError, AttachmentEvent, IMAGE, TEXT, ATTACHMENT_MAX_BYTES, AttachmentKind

### Community 128 - "input.ts"
Cohesion: 0.23
Nodes (8): AgentOptions, AgentState, SPINNER, InputEvent, InputParser, partialSuffix(), readEscape(), parse()

### Community 129 - ".handle"
Cohesion: 0.21
Nodes (7): DownloadHooks, fileIn(), freePath(), listDownloads(), PortalDownloads, safeName(), dirs

### Community 132 - "ref_node_url"
Cohesion: 0.20
Nodes (9): CRAFT_MIN_PX, CraftWindowInfo, SCRIPT, app(), FAKE_CRAFT, FAKE_CRAFT_WINDOW, log(), mcp() (+1 more)

### Community 133 - "fakeagent/main.ts"
Cohesion: 0.43
Nodes (5): CliResult, argValue(), commandFor(), main(), runCli()

### Community 137 - "test.mjs"
Cohesion: 0.25
Nodes (4): cases, ELECTRON, out, ZOOMS

### Community 138 - "server.ts"
Cohesion: 0.17
Nodes (6): dispatch(), defaultSocketPath(), RpcServer, errorResponse, resultResponse(), RpcResponse

### Community 139 - "src/client.ts"
Cohesion: 0.13
Nodes (9): Identity, Pending, newToken(), Principal, same(), ADR-0001, Auth, exitCodeForError() (+1 more)

## Ambiguous Edges - Review These
- `graphify usage rules for Claude` → `Regente README (requirements, commands, structure)`  [AMBIGUOUS]
  CLAUDE.md · relation: conceptually_related_to

## Knowledge Gaps
- **74 isolated node(s):** `ADR-0002`, `ADR-0001`, `ADR-0002`, `ADR-0002`, `../../tsconfig.base.json` (+69 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1186 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **17 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Daemon` connect `Daemon` to `ui-server.test.ts`, `.#handle`, `ApiContext`, `adapters/src/index.ts`, `FolderStore`, `portals.ts`, `ShareHost`, `server.ts`, `host.ts`, `daemon.ts`, `Envelope e envio do barramento`, `Workspaces remotos (convidado)`, `Automações (rotinas)`, `mcp.test.ts`, `NodeInfo`, `NodeRuntime e progresso de entrega`, `PortalStore`, `floors.ts`, `ui-server.ts`, `Loja de notas`, `skills/src/index.ts`, `CraftStore`, `AttachmentStore`, `daemon/src/index.ts`, `cli.test.ts`, `bus.ts`, `agent-md.ts`, `ref_node_fs`, `FakePty`, `daemon/src/main.ts`, `daemon-process.ts`, `ref_node_child_process`, `share.test.ts`, `.constructor`, `daemon.ts`?**
  _High betweenness centrality (0.070) - this node is a cross-community bridge._
- **What connects `ADR-0002`, `ADR-0001`, `ADR-0002` to the rest of the system?**
  _74 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `ui-server.test.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.08080808080808081 - nodes in this community are weakly interconnected._
- **Why does `vitest` connect `ref_node_fs` to `ui-server.test.ts`, `.handle`, `input.ts`, `adapters/src/index.ts`, `TerminalNode.tsx`, `Screenshot.tsx`, `Comandos do Android`, `delivery.ts`, `rpc.ts`, `Automações (rotinas)`, `mcp.test.ts`, `self-update.ts`, `protocol/src/team.ts`, `Bloco dos editores (CraftNode)`, `Imagens do SDK Android`, `.start`, `Atualização automática`, `vault.ts`, `desktop.e2e.test.ts`, `NdjsonDecoder`, `rpc.ts`, `skills/src/index.ts`, `App.tsx`, `Composer e menções`, `Pacote raiz`, `daemon/src/index.ts`, `cli.test.ts`, `arrange.test.ts`, `bus.ts`, `agent.test.ts`, `agent-md.ts`, `FakePty`, `storage/src/index.ts`, `build-cli.ts`, `browser/commands.ts`, `ref_node_child_process`, `share.test.ts`, `src/client.ts`, `PtyBatcher`, `runtime.test.ts`?**
  _High betweenness centrality (0.068) - this node is a cross-community bridge._
- **Should `adapters/src/index.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.058544303797468354 - nodes in this community are weakly interconnected._
- **Why does `MessageBus` connect `Envelope e envio do barramento` to `ApiContext`, `daemon/src/index.ts`, `NodeRuntime e progresso de entrega`, `bus.ts`, `daemon.ts`, `runtime.test.ts`, `dispatch.ts`, `.start`, `Daemon`?**
  _High betweenness centrality (0.025) - this node is a cross-community bridge._

### Low-confidence Hints
_AMBIGUOUS edges — the extractor was unsure. Verify before acting on these._

- **What is the exact relationship between `graphify usage rules for Claude` and `Regente README (requirements, commands, structure)`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._