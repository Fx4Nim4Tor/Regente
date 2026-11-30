# Graph Report - Maestri  (2026-11-30)

## Corpus Check
- 269 files · ~290,747 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 7 file(s) not represented in the graph (top: (none) 4, .dex 1, .ico 1)

## Summary
- 3497 nodes · 9299 edges · 134 communities (114 shown, 20 thin omitted)
- Extraction: 94% EXTRACTED · 6% INFERRED · 0% AMBIGUOUS · INFERRED: 512 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `a9675437`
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
- portals.ts
- ref_node_child_process
- host.ts
- PortalLayer.tsx
- Screenshot.tsx
- Documentos de plano e arquitetura
- McpClient
- Envelope e envio do barramento
- AndroidManager
- testkit/src/index.ts
- App.tsx
- Comandos do Android
- runtime.test.ts
- Workspaces remotos (convidado)
- rpc.ts
- Dependências do app desktop
- Daemon
- dispatch.ts
- build-android-agent.ts
- Automações (rotinas)
- src/commands.ts
- skills/src/index.ts
- self-update.ts
- protocol/src/team.ts
- FakeAgent
- Bloco dos editores (CraftNode)
- Imagens do SDK Android
- Processo principal e bandeja
- .start
- Atualização automática
- Placement.tsx
- ApiContext
- vault.ts
- NodeRuntime e progresso de entrega
- Dependências do daemon
- android.ts
- desktop.e2e.test.ts
- Agente Java do Android
- Página de navegador (CDP)
- Visão do portal no Electron
- protocol/src/index.ts
- Empacotamento do desktop
- UiWorkspace
- NdjsonDecoder
- floors.ts
- rpc.ts
- update-skill-catalog.ts
- UiConnection
- Loja de notas
- skills/src/index.ts
- Publicação de versões
- drawing.ts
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
- install.ts
- build-desktop.ts
- arrange.test.ts
- bus.ts
- ui-server.ts
- CraftStore
- agent-md.ts
- ref_node_fs
- bench-daemon-cpu.ts
- page.ts
- thread-log.ts
- delivery.test.ts
- emulator.ts
- AndroidNode.tsx
- ref_node_crypto
- CraftRunner
- .start
- Scripts npm
- workspace-index.ts
- MdPanel.tsx
- CraftApp
- daemon-process.ts
- Dependências do storage
- Dependências do testkit
- browser/commands.ts
- FakePty
- share.test.ts
- StaticDirectory
- NoteNode.tsx
- Configuração TS do renderer
- Dependências dos adaptadores
- Dependências do protocolo
- daemon.ts
- electron
- PtyHarness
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
- PtyBatcher
- Tipos de CSS
- dependencies
- Tipos do postject
- daemonInfoFile
- attachments.ts
- .graphicsMode
- Emulator
- UiCraft
- input.ts
- .handle
- eslint.config.js
- engines
- ref_node_url
- fakeagent/main.ts

## God Nodes (most connected - your core abstractions)
1. `Daemon` - 178 edges
2. `vitest` - 70 edges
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

## Communities (134 total, 20 thin omitted)

### Community 0 - "client.test.ts"
Cohesion: 0.11
Nodes (13): ClientStatus, Pending, SocketFactory, SocketLike, client(), clients, daemons, UiClient (+5 more)

### Community 1 - "mcp.ts"
Cohesion: 0.24
Nodes (7): McpCallResult, McpTool, CraftBackend, CraftTools, McpServeOptions, serveMcp(), CraftInfo

### Community 2 - ".#handle"
Cohesion: 0.06
Nodes (13): SessionState, attachmentSize(), GuestConnection, hostName(), localAddresses(), publicWorkspace(), Refused, ShareHost (+5 more)

### Community 3 - "adapters/src/index.ts"
Cohesion: 0.08
Nodes (50): CLAUDE_CODE_PROFILE, CLAUDE_HOOK_EVENTS, claudeArgs(), ClaudeArgsOptions, claudeEnv(), claudeProjectKey(), claudeSettings(), ClaudeSettingsOptions (+42 more)

### Community 4 - "storage/src/index.ts"
Cohesion: 0.07
Nodes (36): NoteEvent, NOTE_MAX_CHARS, PortalDeviceId, atomicWrite(), CANVAS_SCHEMA_VERSION, CanvasFileInput, Finite, Linkable (+28 more)

### Community 5 - "TerminalNode.tsx"
Cohesion: 0.07
Nodes (51): AgentModelButton(), choosesModel(), CLAUDE_MODELS, CODEX_EFFORTS, effortLabel(), EFFORTS, modelLabel(), ModelPicker() (+43 more)

### Community 6 - "Sessão da tela e bloco Android"
Cohesion: 0.03
Nodes (24): AndroidNode(), deviceLabel(), gb(), KEYS, mb(), PerfPopover(), PhoneSetupCard(), q() (+16 more)

### Community 7 - "Espelho de tela e PTY"
Cohesion: 0.06
Nodes (8): draftOf(), joinCells(), ScreenMirror, screen(), idlePrompt(), forceKill(), PtyGoneError, PtySession

### Community 8 - "portals.ts"
Cohesion: 0.19
Nodes (6): PortalBroker, PortalEvent, PortalReply, Sink, PortalCommand, PortalDevice

### Community 9 - "ref_node_child_process"
Cohesion: 0.11
Nodes (17): installSpec(), running, ws, buildNodeEnv(), Env, NodeIdentity, ADR-0001, PtyManager (+9 more)

### Community 10 - "host.ts"
Cohesion: 0.06
Nodes (34): toUiMessage(), Pending, ATTACHMENT_SIZE, Invite, Json, ShareSnapshot, Tagged, ADR-0002 (+26 more)

### Community 11 - "PortalLayer.tsx"
Cohesion: 0.06
Nodes (40): Stacking, emit(), EMPTY, folderPicked, listeners, noticeTimers, onDownloadFolder(), portalOfContents() (+32 more)

### Community 12 - "Screenshot.tsx"
Cohesion: 0.12
Nodes (29): IconName, sharpShot(), capture(), COLORS, contentOf(), coverWith(), EditTool, frames() (+21 more)

### Community 13 - "Documentos de plano e arquitetura"
Cohesion: 0.06
Nodes (36): CI check job (Windows/Ubuntu/macOS matrix), Renderer index.html (CSP, #root, app.js), graphify usage rules for Claude, ADR-002: share a live workspace (C6), Guest Claude as remote external node (addExternalNode), ADR-001: how agents communicate in Regente, Claude Code hooks for state (SessionStart, UserPromptSubmit, Stop, Notification), Inferred reply fallback (last_assistant_message, inferred:true) (+28 more)

### Community 15 - "Envelope e envio do barramento"
Cohesion: 0.11
Nodes (9): MessageBus, participantKey(), execute(), deliver(), BusError, canTransition(), Envelope, isTerminal() (+1 more)

### Community 16 - "AndroidManager"
Cohesion: 0.16
Nodes (3): AndroidManager, alive(), touch()

### Community 17 - "testkit/src/index.ts"
Cohesion: 0.12
Nodes (24): AgentOptions, AgentState, burst(), CliResult, SPINNER, ask(), Call, DEV (+16 more)

### Community 18 - "App.tsx"
Cohesion: 0.07
Nodes (62): ATTACHMENT_SIZE, CanvasNode, edgeTypes, FIT, keepNode(), NO_DRAWINGS, nodeTypes, NONE (+54 more)

### Community 19 - "Comandos do Android"
Cohesion: 0.06
Nodes (40): Adb, AdbStream, Reader, AGENT_IDLE_MS, decodeXml(), DeviceAgent, freePort(), parseUiXml() (+32 more)

### Community 20 - "runtime.test.ts"
Cohesion: 0.08
Nodes (23): setup(), FakeClock, RuntimeTimings, deliverUntilEnter(), DEV, GENERIC, HOOKED, LIDER (+15 more)

### Community 21 - "Workspaces remotos (convidado)"
Cohesion: 0.10
Nodes (4): RemoteLink, RemoteShares, ShareNotification, Invite

### Community 22 - "rpc.ts"
Cohesion: 0.07
Nodes (36): Body, HumanRef, LIMITS, MessageKind, StatusEntry, Timestamp, TRANSITIONS, ADR-0001 (+28 more)

### Community 23 - "Dependências do app desktop"
Cohesion: 0.05
Nodes (43): dependencies, @grpc/grpc-js, @grpc/proto-loader, marked, node-pty, perfect-freehand, react, react-dom (+35 more)

### Community 24 - "Daemon"
Cohesion: 0.08
Nodes (7): NodeInfo, Daemon, isClaude(), isDir(), roleText(), NodeUsage, SavedLink

### Community 25 - "dispatch.ts"
Cohesion: 0.06
Nodes (22): ALL_CAPABILITIES, Caller, callerFor(), canUseNote(), clip(), dispatch(), Handler, HANDLERS (+14 more)

### Community 26 - "build-android-agent.ts"
Cohesion: 0.14
Nodes (12): sdkDir(), androidJar, jdks, OUT, platform, ROOT, sdk, sources (+4 more)

### Community 27 - "Automações (rotinas)"
Cohesion: 0.10
Nodes (14): AUTOMATION_DEFAULTS, AutomationDeps, AutomationEvent, AutomationStore, DEV, NAMES, QA, REV (+6 more)

### Community 28 - "src/commands.ts"
Cohesion: 0.06
Nodes (41): android, browsers, Result, CliError, Pending, resolveIdentity(), RpcClient, ANDROID_COMMANDS (+33 more)

### Community 29 - "skills/src/index.ts"
Cohesion: 0.18
Nodes (23): ANDROID_SKILL_DESCRIPTION, ANDROID_SKILL_NAME, androidConnectedNotice(), androidGuide(), androidProfile(), PROFILES, BROWSER_SKILL_DESCRIPTION, BROWSER_SKILL_NAME (+15 more)

### Community 30 - "self-update.ts"
Cohesion: 0.22
Nodes (7): inside(), realSwapDeps, selfUpdate(), swap(), SwapDeps, SwapPlan, dirs

### Community 31 - "protocol/src/team.ts"
Cohesion: 0.14
Nodes (13): NoteTitle, AgentRef, LinkEnd, NoteRef, TEAM_MAX_AGENTS, TEAM_MAX_LINKS, TEAM_MAX_NOTES, TEAM_MAX_PER_MASTER (+5 more)

### Community 33 - "Bloco dos editores (CraftNode)"
Cohesion: 0.09
Nodes (31): Attached, attachQueue, attachScreen(), blankAsked, CAPTURE, CRAFT_ABOUT, CRAFT_H, CRAFT_HEAD (+23 more)

### Community 34 - "Imagens do SDK Android"
Cohesion: 0.21
Nodes (16): acceptLicense(), decode(), download(), fetchImageInfo(), fetchText(), imageDir(), imageInstalled(), INDEXES (+8 more)

### Community 35 - "Processo principal e bandeja"
Cohesion: 0.09
Nodes (29): AndroidInput, busyAgents(), craftLog(), craftWatched, craftWindows, createSplash(), createTray(), createWindow() (+21 more)

### Community 36 - ".start"
Cohesion: 0.14
Nodes (18): killTree(), AndroidPerf, clampPerf(), CORE_CHOICES, defaultPerf(), gpuInUse(), GpuMode, ini() (+10 more)

### Community 37 - "Atualização automática"
Cohesion: 0.11
Nodes (28): splashProgress(), splashStatus(), startUpdateWatch(), updateBeforeStart(), updateConfig(), blobPath(), changedFiles(), downloadFiles() (+20 more)

### Community 38 - "Placement.tsx"
Cohesion: 0.08
Nodes (48): ANDROID_H, ANDROID_W, craftMinSize(), DrawCapture(), DrawingLayer(), freehand(), Shape, NOTE_H (+40 more)

### Community 39 - "ApiContext"
Cohesion: 0.11
Nodes (8): Identity, ApiContext, newToken(), Principal, same(), TokenRegistry, ADR-0001, Auth

### Community 40 - "vault.ts"
Cohesion: 0.08
Nodes (34): md, renderVaultMarkdown(), splitFrontmatter(), wikilink, WikiToken, fmtDate(), Folder, FOLDER_LABEL (+26 more)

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

### Community 48 - "protocol/src/index.ts"
Cohesion: 0.08
Nodes (18): craftArm(), openCraft(), session, noteRemoval(), activePairs(), clip(), FAILED, gridShape() (+10 more)

### Community 49 - "Empacotamento do desktop"
Cohesion: 0.11
Nodes (17): APP, appDir, build, cli, commit, electronDir, files, manifest (+9 more)

### Community 50 - "UiWorkspace"
Cohesion: 0.11
Nodes (5): PortalStore, titleFor(), UiPortal, UiWorkspace, TemplateFile

### Community 51 - "NdjsonDecoder"
Cohesion: 0.12
Nodes (9): defaultSocketPath(), RpcServer, DecodedFrame, DEFAULT_MAX_FRAME_CHARS, encodeFrame(), NdjsonDecoder, parse(), enc (+1 more)

### Community 52 - "floors.ts"
Cohesion: 0.42
Nodes (8): branchExists(), createFloor(), floorDirty(), FloorError, floorRepo(), git(), removeFloor(), slugify()

### Community 53 - "rpc.ts"
Cohesion: 0.08
Nodes (28): AttachmentInfo, AttachmentRef, DEFAULT_CAPABILITIES, Empty, EXIT_FOR_ERROR, exitCodeForError(), FolderInfo, isMethodName() (+20 more)

### Community 54 - "update-skill-catalog.ts"
Cohesion: 0.17
Nodes (10): collected, headers, json(), OUT, ranked, REPO_ROOT, repos, Source (+2 more)

### Community 55 - "UiConnection"
Cohesion: 0.18
Nodes (6): toUiConnections(), toUiNode(), UiConnection, isUiMethod(), UiConnection, UiMethod

### Community 56 - "Loja de notas"
Cohesion: 0.17
Nodes (5): safeFileName(), NoteError, NoteStore, NoteImage, UiNote

### Community 57 - "skills/src/index.ts"
Cohesion: 0.08
Nodes (28): GITHUB, Manifest, parseFrontmatter(), RepoHit, safeRel(), sha256(), SkillDetail, SkillFile (+20 more)

### Community 58 - "Publicação de versões"
Cohesion: 0.09
Nodes (18): args, auth, body, DIST, FileEntry, have, keep, key (+10 more)

### Community 59 - "drawing.ts"
Cohesion: 0.21
Nodes (14): linkInBox(), Box, distToSegment(), drawingInBox(), hitDrawing(), inBox(), moveDrawing(), pickDrawing() (+6 more)

### Community 60 - "Composer e menções"
Cohesion: 0.10
Nodes (29): bodyRect(), CanvasNode, FOOT_H, grow(), HEAD_H, MIN_H, MIN_W, NODE_H (+21 more)

### Community 61 - "store.ts"
Cohesion: 0.11
Nodes (11): CRAFT, CRAFT_APPS, CraftDef, CraftSession, killCraftPid(), realDeps, RunnerDeps, RunnerEvent (+3 more)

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

### Community 71 - "daemon/src/index.ts"
Cohesion: 0.06
Nodes (48): DialogRule, Clock, DEFAULT_MAX_QUEUE, DEFAULT_RATE_LIMIT, RateLimit, realClock, ThreadInfo, NodeNameTaken (+40 more)

### Community 72 - "install.ts"
Cohesion: 0.14
Nodes (11): appsDir(), CraftInstall, CraftSettings, ENTITIES, extractZip(), InstallerOptions, readmeText(), releaseNotes() (+3 more)

### Community 73 - "build-desktop.ts"
Cohesion: 0.11
Nodes (13): cases, ELECTRON, out, ZOOMS, esbuild, APP, args, CLI (+5 more)

### Community 74 - "arrange.test.ts"
Cohesion: 0.36
Nodes (3): arrange(), ARRANGE_GAP, ArrangeItem

### Community 75 - "bus.ts"
Cohesion: 0.05
Nodes (44): BusEvent, BusOptions, InboxQuery, HUMAN, idx, NODES, Op, opArb (+36 more)

### Community 76 - "ui-server.ts"
Cohesion: 0.12
Nodes (7): HUMAN_METHODS, isAllowedOrigin(), Json, LOCAL, UiServer, UiParams, UiParamsOf

### Community 78 - "agent-md.ts"
Cohesion: 0.23
Nodes (16): agentRulesDir(), ancestors(), importsOf(), isFile(), isLazyRule(), listAgentMd(), MD_MAX_BYTES, mdAllowed() (+8 more)

### Community 79 - "ref_node_fs"
Cohesion: 0.05
Nodes (43): ADB_PORT, msg(), EXE, FAKEAGENT, REPO, agentEnv(), answerOnce(), cli() (+35 more)

### Community 80 - "bench-daemon-cpu.ts"
Cohesion: 0.11
Nodes (14): BUSY, busyTimer, c0, c1, client, daemon, IDLE, ptys (+6 more)

### Community 81 - "page.ts"
Cohesion: 0.18
Nodes (11): HOME, LOGIN, ConsoleEntry, keyInfo(), Msg, NAMED, NetEntry, agentSizedPortalView() (+3 more)

### Community 82 - "thread-log.ts"
Cohesion: 0.12
Nodes (11): ThreadId, LoadResult, MessageLine, parseThreadFile(), Participant, ReadLine, StatusLine, THREAD_SCHEMA_VERSION (+3 more)

### Community 83 - "delivery.test.ts"
Cohesion: 0.26
Nodes (11): HOSTILE, multi, single, createEnvelope(), NewEnvelopeInput, ask(), DEV, LIDER (+3 more)

### Community 84 - "emulator.ts"
Cohesion: 0.26
Nodes (8): AvdInfo, consoleCommand(), consoleToken(), listAvds(), parseIni(), readIni(), RunningEmulator, runningEmulators()

### Community 85 - "AndroidNode.tsx"
Cohesion: 0.07
Nodes (34): App(), AttachmentData, AttachmentFlowNode, AttachmentNode(), fileUrl(), formatSize(), AUTOMATION_H, AUTOMATION_W (+26 more)

### Community 86 - "ref_node_crypto"
Cohesion: 0.14
Nodes (12): postject, BLOB, BUNDLE, bundleSha, EXE, KEEP, mb, OUT (+4 more)

### Community 87 - "CraftRunner"
Cohesion: 0.22
Nodes (3): CraftRunner, panicOf(), CraftStoreOptions

### Community 88 - ".start"
Cohesion: 0.33
Nodes (5): openBus(), OpenedBus, persistTo(), fresh(), ThreadLog

### Community 89 - "Scripts npm"
Cohesion: 0.15
Nodes (13): scripts, build:cli, build:desktop, check, desktop, desktop:demo, lint, package (+5 more)

### Community 90 - "workspace-index.ts"
Cohesion: 0.21
Nodes (8): WorkspaceId, atomicWriteAsync(), canvasFile, readWorkspaceIndex(), serializeWorkspaceIndex(), WorkspaceIndex, workspaceIndexFile(), writeWorkspaceIndex()

### Community 91 - "MdPanel.tsx"
Cohesion: 0.13
Nodes (18): choose(), ConfirmDialog(), emit(), listeners, Pending, settle(), listeners, useMdPanel() (+10 more)

### Community 93 - "daemon-process.ts"
Cohesion: 0.14
Nodes (11): Connection, DaemonSupervisor, isAlive(), readUiConnection(), SupervisorOptions, MAIN, REPO, supervisor() (+3 more)

### Community 94 - "Dependências do storage"
Cohesion: 0.17
Nodes (11): dependencies, @regente/protocol, zod, description, exports, @regente/protocol, zod, name (+3 more)

### Community 95 - "Dependências do testkit"
Cohesion: 0.17
Nodes (11): dependencies, node-pty, @regente/protocol, description, exports, node-pty, @regente/protocol, name (+3 more)

### Community 96 - "browser/commands.ts"
Cohesion: 0.16
Nodes (15): RunResult, BrowserSession, downloadLine(), netLine(), num(), PASSIVE, Point, problems() (+7 more)

### Community 97 - "FakePty"
Cohesion: 0.09
Nodes (16): startDaemon(), open(), Client, connected(), ParamsOf, sockets, start(), open() (+8 more)

### Community 98 - "share.test.ts"
Cohesion: 0.21
Nodes (7): Client, daemons, pair(), ParamsOf, roots, sockets, start()

### Community 100 - "NoteNode.tsx"
Cohesion: 0.40
Nodes (9): addToNote(), imageFiles(), isImageName(), nameOf(), pathOfImage(), toBase64(), NoteData, NoteFlowNode (+1 more)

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
Cohesion: 0.05
Nodes (35): AgentProfile, CraftCommand, AddClaudeCodeInput, AddNodeInput, ATTACHMENT_SIZE, AUTO_COMPACT_DEFAULT, DaemonOptions, ExtraPreset (+27 more)

### Community 105 - "electron"
Cohesion: 0.18
Nodes (5): { app, BrowserWindow }, path, electron, DIR, SIZES

### Community 108 - "Dependências das skills"
Cohesion: 0.25
Nodes (7): dependencies, description, exports, name, private, type, version

### Community 109 - "src/client.ts"
Cohesion: 0.23
Nodes (7): Env, CliIO, parseDuration(), USAGE, versionText(), PROTOCOL_VERSION, REGENTE_VERSION

### Community 110 - "attachments.ts"
Cohesion: 0.13
Nodes (9): ATTACHMENT_READ_MAX, FOLDER_LIST_MAX, FolderError, FolderEvent, folderName(), FolderStore, listFolder(), FolderFile (+1 more)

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
Cohesion: 0.27
Nodes (5): PTY_BATCH_DELAY_MS, PTY_BATCH_MAX_BYTES, PtyBatcher, PtyBatchOptions, batcher()

### Community 120 - "dependencies"
Cohesion: 0.20
Nodes (10): dependencies, node-pty, @regente/adapters, @regente/protocol, @regente/skills, @regente/storage, ws, @xterm/addon-serialize (+2 more)

### Community 123 - "daemonInfoFile"
Cohesion: 0.33
Nodes (6): close(), daemonInfoFile(), runDir(), safeSegment(), threadFile(), workspaceDir()

### Community 124 - "attachments.ts"
Cohesion: 0.20
Nodes (6): AttachmentError, AttachmentEvent, IMAGE, TEXT, ATTACHMENT_MAX_BYTES, AttachmentKind

### Community 128 - "input.ts"
Cohesion: 0.39
Nodes (5): InputEvent, InputParser, partialSuffix(), readEscape(), parse()

### Community 129 - ".handle"
Cohesion: 0.20
Nodes (8): DownloadHooks, fileIn(), freePath(), listDownloads(), PortalDownloads, safeName(), dirs, DownloadEntry

### Community 132 - "ref_node_url"
Cohesion: 0.32
Nodes (6): app(), FAKE_CRAFT, FAKE_CRAFT_WINDOW, log(), mcp(), TOOLS

### Community 133 - "fakeagent/main.ts"
Cohesion: 0.36
Nodes (5): send(), argValue(), commandFor(), main(), runCli()

## Ambiguous Edges - Review These
- `graphify usage rules for Claude` → `Regente README (requirements, commands, structure)`  [AMBIGUOUS]
  CLAUDE.md · relation: conceptually_related_to

## Knowledge Gaps
- **74 isolated node(s):** `@regente/protocol`, `@xterm/addon-fit`, `@xterm/addon-unicode11`, `@xterm/xterm`, `@xyflow/react` (+69 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1120 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **20 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `vitest` connect `ref_node_fs` to `client.test.ts`, `.handle`, `input.ts`, `adapters/src/index.ts`, `storage/src/index.ts`, `ref_node_child_process`, `Screenshot.tsx`, `testkit/src/index.ts`, `Comandos do Android`, `runtime.test.ts`, `rpc.ts`, `Automações (rotinas)`, `src/commands.ts`, `skills/src/index.ts`, `self-update.ts`, `Bloco dos editores (CraftNode)`, `Imagens do SDK Android`, `.start`, `Atualização automática`, `vault.ts`, `desktop.e2e.test.ts`, `protocol/src/index.ts`, `NdjsonDecoder`, `rpc.ts`, `skills/src/index.ts`, `drawing.ts`, `Composer e menções`, `Pacote raiz`, `daemon/src/index.ts`, `install.ts`, `arrange.test.ts`, `bus.ts`, `page.ts`, `delivery.test.ts`, `emulator.ts`, `daemon-process.ts`, `FakePty`, `share.test.ts`, `daemon.ts`, `src/client.ts`, `PtyBatcher`?**
  _High betweenness centrality (0.070) - this node is a cross-community bridge._
- **What connects `@regente/protocol`, `@xterm/addon-fit`, `@xterm/addon-unicode11` to the rest of the system?**
  _74 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `client.test.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.11088709677419355 - nodes in this community are weakly interconnected._
- **Why does `Daemon` connect `Daemon` to `client.test.ts`, `.#handle`, `adapters/src/index.ts`, `portals.ts`, `ref_node_child_process`, `host.ts`, `Envelope e envio do barramento`, `Workspaces remotos (convidado)`, `Automações (rotinas)`, `src/commands.ts`, `skills/src/index.ts`, `ApiContext`, `NodeRuntime e progresso de entrega`, `UiWorkspace`, `NdjsonDecoder`, `floors.ts`, `UiConnection`, `Loja de notas`, `skills/src/index.ts`, `AttachmentStore`, `daemon/src/index.ts`, `ui-server.ts`, `CraftStore`, `ref_node_fs`, `bench-daemon-cpu.ts`, `workspace-index.ts`, `FakePty`, `share.test.ts`, `StaticDirectory`, `daemon.ts`, `attachments.ts`, `daemonInfoFile`, `UiCraft`?**
  _High betweenness centrality (0.041) - this node is a cross-community bridge._
- **Should `.#handle` be split into smaller, more focused modules?**
  _Cohesion score 0.058126619770455384 - nodes in this community are weakly interconnected._
- **Why does `CraftWindows` connect `Janela dos editores (Catcher)` to `Processo principal e bandeja`?**
  _High betweenness centrality (0.032) - this node is a cross-community bridge._

### Low-confidence Hints
_AMBIGUOUS edges — the extractor was unsure. Verify before acting on these._

- **What is the exact relationship between `graphify usage rules for Claude` and `Regente README (requirements, commands, structure)`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._