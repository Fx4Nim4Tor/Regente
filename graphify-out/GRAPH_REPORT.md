# Graph Report - Maestri  (2026-12-03)

## Corpus Check
- 275 files · ~303,168 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 7 file(s) not represented in the graph (top: (none) 4, .dex 1, .ico 1)

## Summary
- 3629 nodes · 9354 edges · 132 communities (118 shown, 14 thin omitted)
- Extraction: 94% EXTRACTED · 6% INFERRED · 0% AMBIGUOUS · INFERRED: 533 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `807d95b2`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- UiClient
- daemon.ts
- App.tsx
- perf.ts
- .removeWorkspace
- skills-store.ts
- Sessão da tela e bloco Android
- Espelho de tela e PTY
- .join
- daemon-process.ts
- host.ts
- PortalLayer.tsx
- Screenshot.tsx
- Documentos de plano e arquitetura
- Daemon
- Envelope e envio do barramento
- .addFromPreset
- src/client.ts
- share.test.ts
- Comandos do Android
- Toolbar.tsx
- RemoteLink
- ui.ts
- Dependências do app desktop
- agent-md.ts
- dispatch.ts
- portals.ts
- Automações (rotinas)
- run
- NodeRuntime
- self-update.ts
- protocol/src/team.ts
- FakeAgent
- Bloco dos editores (CraftNode)
- Imagens do SDK Android
- Processo principal e bandeja
- adapters/src/index.ts
- Atualização automática
- session
- .trashItem
- vault.ts
- AndroidManager
- Dependências do daemon
- TeamProposal.tsx
- desktop.e2e.test.ts
- Agente Java do Android
- Página de navegador (CDP)
- Visão do portal no Electron
- emulator.ts
- Empacotamento do desktop
- .constructor
- NdjsonDecoder
- FakePty
- bus.test.ts
- ref_xyflow_react
- UiConnection
- NoteStore
- SkillLibrary
- Publicação de versões
- daemon/src/team.ts
- TerminalNode.tsx
- CraftStore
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
- rpc.ts
- ui-server.test.ts
- testkit/src/index.ts
- bus.ts
- newId
- usage.ts
- NoteNode.tsx
- android/agent.ts
- cli.test.ts
- delivery.ts
- storage/src/index.ts
- BrowserManager
- folders.ts
- AutomationNode.tsx
- mcp.ts
- node-pty.ts
- bench-daemon-cpu.ts
- Scripts npm
- electron
- arrange.test.ts
- floors.ts
- protocol/src/index.ts
- Dependências do storage
- Dependências do testkit
- build-android-agent.ts
- .#handle
- src/commands.ts
- shortcuts.ts
- PtyBatcher
- Configuração TS do renderer
- Dependências dos adaptadores
- Dependências do protocolo
- stub-cli.ts
- browser/commands.ts
- PtyHarness
- Icon
- Dependências das skills
- agent.test.ts
- TeamBroker
- Ícone e mascote do Regente
- tsconfig raiz
- Ícone do PhotoCraft
- downloads.ts
- Ícone do FilmCraft
- Tela de abertura (splash)
- Emulator
- Tipos de CSS
- thread-log.ts
- Tipos do postject
- test.mjs
- fakeagent/main.ts
- build-cli.ts
- ShareSnapshot
- update-skill-catalog.ts
- input.ts
- ref_node_fs
- fake-craft.ts
- ui-server.ts

## God Nodes (most connected - your core abstractions)
1. `Daemon` - 190 edges
2. `vitest` - 74 edges
3. `Shell()` - 62 edges
4. `MessageBus` - 60 edges
5. `Icon()` - 50 edges
6. `newId()` - 49 edges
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
- `startDaemon()` --calls--> `FakePty`  [EXTRACTED]
  apps/desktop/src/shared/client.test.ts → packages/daemon/src/pty/fake-pty.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **ask/reply delivery flow (CLI -> daemon bus -> safe PTY injection -> hooks -> reply)** — plano_regente_cli, plano_message_bus, plano_delivery_rule, plano_node_state_machine, docs_adr_adr_001_comunicacao_entre_agentes_claude_hooks, plano_pty_manager [EXTRACTED 1.00]
- **Canvas terminal rendering approach (xyflow frame + overlay xterm + clip-path)** — docs_plano_layout_canvas_xyflow_canvas, docs_plano_layout_canvas_overlay_terminal_layer, docs_plano_layout_canvas_clip_path_overlap, proto_l0_index_page [EXTRACTED 1.00]
- **Live share security model (TLS-PSK invite, roles, external node, connection-as-permission)** — docs_adr_002_compartilhar_tls_psk_invite, docs_adr_002_compartilhar_roles, docs_adr_002_compartilhar_guest_claude_external_node, docs_plano_layout_canvas_l3_connections_as_permission [INFERRED 0.85]

## Communities (132 total, 14 thin omitted)

### Community 0 - "UiClient"
Cohesion: 0.11
Nodes (13): ClientStatus, Pending, SocketFactory, SocketLike, client(), clients, daemons, UiClient (+5 more)

### Community 1 - "daemon.ts"
Cohesion: 0.03
Nodes (15): ADR-0001, CraftCommand, ATTACHMENT_SIZE, AUTO_COMPACT_DEFAULT, COMPACT_FOCUS, DaemonOptions, ExtraPreset, FOLDER_SIZE (+7 more)

### Community 2 - "App.tsx"
Cohesion: 0.06
Nodes (58): ATTACHMENT_SIZE, CanvasNode, edgeTypes, FIT, keepNode(), NO_DRAWINGS, nodeTypes, NONE (+50 more)

### Community 3 - "perf.ts"
Cohesion: 0.12
Nodes (27): AndroidFrame, androidVersion(), WARM_MARK, AvdEntry, BootKind, Client, sdkDir(), freePort() (+19 more)

### Community 5 - "skills-store.ts"
Cohesion: 0.06
Nodes (57): bodyRect(), CanvasNode, FOOT_H, grow(), HEAD_H, MIN_H, MIN_W, NODE_H (+49 more)

### Community 6 - "Sessão da tela e bloco Android"
Cohesion: 0.03
Nodes (26): ANDROID_H, ANDROID_W, AndroidNode(), deviceLabel(), gb(), KEYS, mb(), PerfPopover() (+18 more)

### Community 7 - "Espelho de tela e PTY"
Cohesion: 0.06
Nodes (7): draftOf(), joinCells(), ScreenMirror, screen(), idlePrompt(), forceKill(), PtySession

### Community 8 - ".join"
Cohesion: 0.10
Nodes (5): claudeSessionExists(), installSpec(), RemoteShares, UiNode, UiWorkspace

### Community 9 - "daemon-process.ts"
Cohesion: 0.15
Nodes (10): Connection, DaemonSupervisor, isAlive(), readUiConnection(), SupervisorOptions, MAIN, REPO, supervisor() (+2 more)

### Community 10 - "host.ts"
Cohesion: 0.05
Nodes (29): Pending, ATTACHMENT_SIZE, attachmentSize(), Json, Tagged, ADR-0002, AgentJoin, AgentLeave (+21 more)

### Community 11 - "PortalLayer.tsx"
Cohesion: 0.06
Nodes (41): Entry, FolderData, FolderFlowNode, emit(), EMPTY, FOLDER_CHANGED, folderPicked, listeners (+33 more)

### Community 12 - "Screenshot.tsx"
Cohesion: 0.07
Nodes (53): linkInBox(), DrawCapture(), DrawingLayer(), freehand(), Shape, sharpShot(), capture(), COLORS (+45 more)

### Community 13 - "Documentos de plano e arquitetura"
Cohesion: 0.06
Nodes (36): CI check job (Windows/Ubuntu/macOS matrix), Renderer index.html (CSP, #root, app.js), graphify usage rules for Claude, ADR-002: share a live workspace (C6), Guest Claude as remote external node (addExternalNode), ADR-001: how agents communicate in Regente, Claude Code hooks for state (SessionStart, UserPromptSubmit, Stop, Notification), Inferred reply fallback (last_assistant_message, inferred:true) (+28 more)

### Community 14 - "Daemon"
Cohesion: 0.06
Nodes (12): startDaemon(), open(), close(), open(), Daemon, isClaude(), isAlive(), main() (+4 more)

### Community 15 - "Envelope e envio do barramento"
Cohesion: 0.14
Nodes (7): MessageBus, participantKey(), execute(), deliver(), BusError, Envelope, isTerminal()

### Community 17 - "src/client.ts"
Cohesion: 0.13
Nodes (11): Result, Identity, Pending, ExitCode, Auth, buildRequest(), exitCodeForError(), METHOD_NAMES (+3 more)

### Community 18 - "share.test.ts"
Cohesion: 0.26
Nodes (8): Client, daemons, pair(), ParamsOf, roots, sockets, start(), daemonInfoFile()

### Community 19 - "Comandos do Android"
Cohesion: 0.10
Nodes (31): UiDump, UiNode, APP_ALIASES, CHANGE_WAIT_MS, Device, DeviceSession, findApp(), KEYS (+23 more)

### Community 20 - "Toolbar.tsx"
Cohesion: 0.15
Nodes (16): AgentModelButton(), choosesModel(), CLAUDE_MODELS, CODEX_EFFORTS, effortLabel(), EFFORTS, modelLabel(), ModelPicker() (+8 more)

### Community 21 - "RemoteLink"
Cohesion: 0.14
Nodes (6): RemoteLink, ShareNotification, BridgeDelivery, Invite, RemoteInfo, UiParamsOf

### Community 22 - "ui.ts"
Cohesion: 0.08
Nodes (30): AttachmentId, AutomationId, ConnectionId, CraftId, FolderId, ID_PREFIXES, IdKind, idTime() (+22 more)

### Community 23 - "Dependências do app desktop"
Cohesion: 0.05
Nodes (43): dependencies, @grpc/grpc-js, @grpc/proto-loader, marked, node-pty, perfect-freehand, react, react-dom (+35 more)

### Community 24 - "agent-md.ts"
Cohesion: 0.21
Nodes (17): agentRulesDir(), ancestors(), importsOf(), isFile(), isLazyRule(), listAgentMd(), MD_MAX_BYTES, mdAllowed() (+9 more)

### Community 25 - "dispatch.ts"
Cohesion: 0.06
Nodes (22): ALL_CAPABILITIES, Caller, callerFor(), canUseNote(), clip(), dispatch(), Handler, HANDLERS (+14 more)

### Community 26 - "portals.ts"
Cohesion: 0.16
Nodes (6): PortalBroker, PortalEvent, PortalReply, Sink, PortalCommand, PortalDevice

### Community 27 - "Automações (rotinas)"
Cohesion: 0.10
Nodes (14): AUTOMATION_DEFAULTS, AutomationDeps, AutomationEvent, AutomationStore, DEV, NAMES, QA, REV (+6 more)

### Community 28 - "run"
Cohesion: 0.14
Nodes (20): CliError, resolveIdentity(), RpcClient, askBatch(), bodyText(), craftParams(), debug(), findOnPath() (+12 more)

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
Cohesion: 0.08
Nodes (31): Attached, attachQueue, attachScreen(), blankAsked, CAPTURE, CRAFT_ABOUT, CRAFT_H, CRAFT_HEAD (+23 more)

### Community 34 - "Imagens do SDK Android"
Cohesion: 0.15
Nodes (24): createPhone(), PHONE_SPEC, phoneConfig(), phoneDir(), phoneExists(), PhoneSpec, REGENTE_PHONE, acceptLicense() (+16 more)

### Community 35 - "Processo principal e bandeja"
Cohesion: 0.08
Nodes (33): AndroidInput, android, appIcon(), browsers, busyAgents(), craftAnchor(), craftLog(), craftWatched (+25 more)

### Community 36 - "adapters/src/index.ts"
Cohesion: 0.07
Nodes (51): CLAUDE_CODE_PROFILE, CLAUDE_HOOK_EVENTS, claudeArgs(), ClaudeArgsOptions, claudeEnv(), claudeProjectKey(), claudeSettings(), ClaudeSettingsOptions (+43 more)

### Community 37 - "Atualização automática"
Cohesion: 0.11
Nodes (28): splashProgress(), splashStatus(), startUpdateWatch(), updateBeforeStart(), updateConfig(), blobPath(), changedFiles(), downloadFiles() (+20 more)

### Community 38 - "session"
Cohesion: 0.07
Nodes (24): ChatPanel(), ChatPanelProps, PairFilter, craftArm(), openCraft(), session, SessionState, activePairs() (+16 more)

### Community 39 - ".trashItem"
Cohesion: 0.15
Nodes (3): safeFileName(), FolderStore, UiFolder

### Community 40 - "vault.ts"
Cohesion: 0.08
Nodes (34): md, renderVaultMarkdown(), splitFrontmatter(), wikilink, WikiToken, fmtDate(), Folder, FOLDER_LABEL (+26 more)

### Community 41 - "AndroidManager"
Cohesion: 0.13
Nodes (5): AndroidManager, alive(), killTree(), AndroidPerf, touch()

### Community 42 - "Dependências do daemon"
Cohesion: 0.06
Nodes (30): dependencies, node-pty, @regente/adapters, @regente/protocol, @regente/skills, @regente/storage, ws, @xterm/addon-serialize (+22 more)

### Community 43 - "TeamProposal.tsx"
Cohesion: 0.11
Nodes (13): CanvasNow, CRAFT_TITLE, edgeTypes, Mark, markClass(), markLabel(), nodeTypes, PRESET_LABEL (+5 more)

### Community 44 - "desktop.e2e.test.ts"
Cohesion: 0.08
Nodes (15): addNode(), APP, ELECTRON, getAttribute(), launch(), link(), mainWindow(), openChat() (+7 more)

### Community 46 - "Página de navegador (CDP)"
Cohesion: 0.11
Nodes (3): BrowserPage, keyInfo(), agentSizedPortalView()

### Community 47 - "Visão do portal no Electron"
Cohesion: 0.13
Nodes (26): agentSized, applied, apply(), cdp(), check(), CHECK_AT_MS, checking, checkNow() (+18 more)

### Community 48 - "emulator.ts"
Cohesion: 0.24
Nodes (9): avdHome(), AvdInfo, consoleCommand(), consoleToken(), listAvds(), parseIni(), readIni(), RunningEmulator (+1 more)

### Community 49 - "Empacotamento do desktop"
Cohesion: 0.11
Nodes (17): APP, appDir, build, cli, commit, electronDir, files, manifest (+9 more)

### Community 50 - ".constructor"
Cohesion: 0.14
Nodes (3): PortalStore, titleFor(), UiPortal

### Community 51 - "NdjsonDecoder"
Cohesion: 0.23
Nodes (6): DecodedFrame, DEFAULT_MAX_FRAME_CHARS, encodeFrame(), NdjsonDecoder, parse(), enc

### Community 52 - "FakePty"
Cohesion: 0.07
Nodes (25): start(), start(), running, ws, running, ws, buildNodeEnv(), Env (+17 more)

### Community 53 - "bus.test.ts"
Cohesion: 0.09
Nodes (18): DEV, FORA, HUMAN, LIDER, open(), QA, REV, setup() (+10 more)

### Community 54 - "ref_xyflow_react"
Cohesion: 0.19
Nodes (8): App(), DARK, initTheme(), LIGHT, listeners, setTheme(), Theme, useTheme()

### Community 55 - "UiConnection"
Cohesion: 0.16
Nodes (5): toUiConnections(), toUiNode(), UiConnection, UiServer, UiMethod

### Community 56 - "NoteStore"
Cohesion: 0.14
Nodes (5): ApiContext, NoteError, NoteStore, NoteImage, UiNote

### Community 57 - "SkillLibrary"
Cohesion: 0.06
Nodes (53): GITHUB, Manifest, parseFrontmatter(), RepoHit, safeRel(), sha256(), SkillDetail, SkillFile (+45 more)

### Community 58 - "Publicação de versões"
Cohesion: 0.09
Nodes (18): args, auth, body, DIST, FileEntry, have, keep, key (+10 more)

### Community 59 - "daemon/src/team.ts"
Cohesion: 0.22
Nodes (3): Apply, Sink, TeamError

### Community 60 - "TerminalNode.tsx"
Cohesion: 0.17
Nodes (18): Composer(), ComposerCard(), drafts, NBSP, OpenComposer(), placeCaretAtEnd(), queryAtCaret(), serialize() (+10 more)

### Community 61 - "CraftStore"
Cohesion: 0.06
Nodes (33): CRAFT, CRAFT_APPS, CraftDef, GraphicsMode, appsDir(), CraftInstall, CraftInstaller, CraftSettings (+25 more)

### Community 62 - "Browser"
Cohesion: 0.18
Nodes (3): Browser, runOne(), target()

### Community 64 - "Configuração base do TypeScript"
Cohesion: 0.10
Nodes (20): compilerOptions, allowImportingTsExtensions, erasableSyntaxOnly, exactOptionalPropertyTypes, forceConsistentCasingInFileNames, isolatedModules, lib, module (+12 more)

### Community 65 - "Dependências da CLI"
Cohesion: 0.10
Nodes (20): dependencies, @regente/adapters, @regente/protocol, @regente/skills, @regente/storage, description, devDependencies, @regente/daemon (+12 more)

### Community 66 - ".constructor"
Cohesion: 0.13
Nodes (10): AttachmentError, AttachmentEvent, AttachmentStore, IMAGE, kindOf(), TEXT, ATTACHMENT_MAX_BYTES, AttachmentKind (+2 more)

### Community 67 - "Dependências do protótipo L0"
Cohesion: 0.07
Nodes (25): dependencies, react, react-dom, @xterm/addon-fit, @xterm/addon-webgl, @xterm/xterm, @xyflow/react, description (+17 more)

### Community 69 - "Pacote raiz"
Cohesion: 0.09
Nodes (21): description, engines, node, @regente/adapters, @regente/daemon, @regente/protocol, @regente/storage, @regente/testkit (+13 more)

### Community 70 - "Dependências de desenvolvimento"
Cohesion: 0.11
Nodes (18): devDependencies, esbuild, eslint, @eslint/js, fast-check, playwright-core, postject, rcedit (+10 more)

### Community 71 - "daemon/src/index.ts"
Cohesion: 0.06
Nodes (45): DialogRule, newToken(), Principal, same(), ADR-0001, Clock, realClock, AddClaudeCodeInput (+37 more)

### Community 72 - "rpc.ts"
Cohesion: 0.08
Nodes (27): NodeStatus, AttachmentInfo, AttachmentRef, Capability, DEFAULT_CAPABILITIES, Empty, EXIT_FOR_ERROR, FolderInfo (+19 more)

### Community 73 - "ui-server.test.ts"
Cohesion: 0.27
Nodes (6): Client, connected(), ParamsOf, sockets, DaemonInfo, ws

### Community 74 - "testkit/src/index.ts"
Cohesion: 0.27
Nodes (13): AskAction, DEFAULT_SCENARIO, isScenarioName(), resolveScenario(), Scenario, ScenarioName, SCENARIOS, PtyExit (+5 more)

### Community 75 - "bus.ts"
Cohesion: 0.05
Nodes (36): BusEvent, BusOptions, DEFAULT_MAX_QUEUE, DEFAULT_RATE_LIMIT, InboxQuery, HUMAN, idx, NODES (+28 more)

### Community 76 - "newId"
Cohesion: 0.14
Nodes (20): HOSTILE, multi, single, Body, createEnvelope(), HumanRef, LIMITS, MessageKind (+12 more)

### Community 77 - "usage.ts"
Cohesion: 0.26
Nodes (5): Call, findSessionFile(), SessionUsage, UsageTally, NodeUsage

### Community 78 - "NoteNode.tsx"
Cohesion: 0.40
Nodes (9): addToNote(), imageFiles(), isImageName(), nameOf(), pathOfImage(), toBase64(), NoteData, NoteFlowNode (+1 more)

### Community 79 - "android/agent.ts"
Cohesion: 0.13
Nodes (9): Adb, ADB_PORT, AdbStream, Reader, AGENT_IDLE_MS, decodeXml(), DeviceAgent, freePort() (+1 more)

### Community 80 - "cli.test.ts"
Cohesion: 0.22
Nodes (4): cli(), CLI_MAIN, WS, GPU_CRASH_RULE

### Community 81 - "delivery.ts"
Cohesion: 0.19
Nodes (12): AUTOMATION_SENDER_PREFIX, INLINE_BODY_MAX_CHARS, ParsedHeader, renderCommand(), RenderedDelivery, renderHeader(), RenderOptions, sanitizeForPty() (+4 more)

### Community 82 - "storage/src/index.ts"
Cohesion: 0.07
Nodes (39): NoteEvent, NOTE_MAX_CHARS, atomicWriteAsync(), CANVAS_SCHEMA_VERSION, canvasFile, CanvasFileInput, Finite, Linkable (+31 more)

### Community 83 - "BrowserManager"
Cohesion: 0.36
Nodes (3): RunResult, BrowserManager, DownloadEntry

### Community 84 - "folders.ts"
Cohesion: 0.20
Nodes (8): ATTACHMENT_READ_MAX, FOLDER_LIST_MAX, FolderError, FolderEvent, folderName(), listFolder(), dirs, FolderFile

### Community 85 - "AutomationNode.tsx"
Cohesion: 0.07
Nodes (42): AttachmentData, AttachmentFlowNode, AttachmentNode(), fileUrl(), formatSize(), AUTOMATION_H, AUTOMATION_W, AutomationData (+34 more)

### Community 86 - "mcp.ts"
Cohesion: 0.22
Nodes (7): McpCallResult, McpTool, CraftBackend, CraftTools, McpServeOptions, serveMcp(), CraftInfo

### Community 88 - "bench-daemon-cpu.ts"
Cohesion: 0.11
Nodes (13): BUSY, busyTimer, c0, c1, client, IDLE, ptys, root (+5 more)

### Community 89 - "Scripts npm"
Cohesion: 0.15
Nodes (13): scripts, build:cli, build:desktop, check, desktop, desktop:demo, lint, package (+5 more)

### Community 90 - "electron"
Cohesion: 0.18
Nodes (5): { app, BrowserWindow }, path, electron, DIR, SIZES

### Community 92 - "floors.ts"
Cohesion: 0.42
Nodes (8): branchExists(), createFloor(), floorDirty(), FloorError, floorRepo(), git(), removeFloor(), slugify()

### Community 93 - "protocol/src/index.ts"
Cohesion: 0.07
Nodes (29): AgentProfile, EXE, FAKEAGENT, REPO, agentEnv(), answerOnce(), cli(), CLI_MAIN (+21 more)

### Community 94 - "Dependências do storage"
Cohesion: 0.17
Nodes (11): dependencies, @regente/protocol, zod, description, exports, @regente/protocol, zod, name (+3 more)

### Community 95 - "Dependências do testkit"
Cohesion: 0.17
Nodes (11): dependencies, node-pty, @regente/protocol, description, exports, node-pty, @regente/protocol, name (+3 more)

### Community 96 - "build-android-agent.ts"
Cohesion: 0.15
Nodes (11): androidJar, jdks, OUT, platform, ROOT, sdk, sources, SRC (+3 more)

### Community 97 - ".#handle"
Cohesion: 0.07
Nodes (9): NodeInfo, toUiMessage(), GuestConnection, hostName(), localAddresses(), publicWorkspace(), Refused, ShareHost (+1 more)

### Community 98 - "src/commands.ts"
Cohesion: 0.11
Nodes (18): Env, ANDROID_COMMANDS, BROWSER_COMMANDS, CliIO, Command, COMMANDS, JSON_OPT, Options (+10 more)

### Community 99 - "shortcuts.ts"
Cohesion: 0.39
Nodes (5): fixAppShortcuts(), links(), shortcutDirs(), ShortcutInfo, ShortcutIo

### Community 100 - "PtyBatcher"
Cohesion: 0.24
Nodes (5): PTY_BATCH_DELAY_MS, PTY_BATCH_MAX_BYTES, PtyBatcher, PtyBatchOptions, batcher()

### Community 101 - "Configuração TS do renderer"
Cohesion: 0.20
Nodes (9): compilerOptions, jsx, lib, module, moduleResolution, types, extends, include (+1 more)

### Community 102 - "Dependências dos adaptadores"
Cohesion: 0.20
Nodes (9): dependencies, @regente/protocol, description, exports, @regente/protocol, name, private, type (+1 more)

### Community 103 - "Dependências do protocolo"
Cohesion: 0.20
Nodes (9): dependencies, zod, description, exports, zod, name, private, type (+1 more)

### Community 104 - "stub-cli.ts"
Cohesion: 0.83
Nodes (3): json(), main(), readStdin()

### Community 105 - "browser/commands.ts"
Cohesion: 0.13
Nodes (24): IMAGE_MARK(), BrowserSession, downloadLine(), netLine(), num(), PASSIVE, Point, problems() (+16 more)

### Community 107 - "Icon"
Cohesion: 0.12
Nodes (30): Icon(), useSession(), Cursors(), JoinForm(), LiveCursors(), RemotePanel(), ROLE, ShareBanner() (+22 more)

### Community 108 - "Dependências das skills"
Cohesion: 0.25
Nodes (7): dependencies, description, exports, name, private, type, version

### Community 109 - "agent.test.ts"
Cohesion: 0.22
Nodes (7): ask(), Call, delivered(), DEV, LIDER, setup(), WS

### Community 110 - "TeamBroker"
Cohesion: 0.31
Nodes (3): TeamBroker, TeamDecision, TeamProposal

### Community 111 - "Ícone e mascote do Regente"
Cohesion: 0.40
Nodes (6): Regente App Icon (icon.png), Regente App Icon (PNG), Purple Pixel Claude Mascot with Glasses, Regente App Icon (SVG), Regente Desktop App, Regente Pixel-Art Mascot (purple creature with glasses)

### Community 112 - "tsconfig raiz"
Cohesion: 0.40
Nodes (4): exclude, extends, include, ./tsconfig.base.json

### Community 113 - "Ícone do PhotoCraft"
Cohesion: 0.50
Nodes (4): Criacao Catalog (Regente Desktop), PhotoCraft App Icon (Nine-Tailed Fox), Kitsune Engraving Illustration Style, PhotoCraft Photo Editor

### Community 114 - "downloads.ts"
Cohesion: 0.21
Nodes (7): DownloadHooks, fileIn(), freePath(), listDownloads(), PortalDownloads, safeName(), dirs

### Community 115 - "Ícone do FilmCraft"
Cohesion: 0.67
Nodes (3): Regente Criacao catalog, FilmCraft video editor, FilmCraft App Icon (engraved owl on purple)

### Community 116 - "Tela de abertura (splash)"
Cohesion: 0.67
Nodes (3): Splash screen (H17), window.setProgress (H23 download progress), window.setStatus

### Community 120 - "thread-log.ts"
Cohesion: 0.09
Nodes (17): WorkspaceId, LoadResult, MessageLine, parseThreadFile(), Participant, ReadLine, StatusLine, THREAD_SCHEMA_VERSION (+9 more)

### Community 123 - "test.mjs"
Cohesion: 0.25
Nodes (4): cases, ELECTRON, out, ZOOMS

### Community 124 - "fakeagent/main.ts"
Cohesion: 0.36
Nodes (5): send(), argValue(), commandFor(), main(), runCli()

### Community 125 - "build-cli.ts"
Cohesion: 0.07
Nodes (24): CRAFT_MIN_PX, CraftWindowInfo, SCRIPT, esbuild, postject, BLOB, BUNDLE, bundleSha (+16 more)

### Community 126 - "ShareSnapshot"
Cohesion: 0.29
Nodes (4): Invite, ShareSnapshot, PresenceView, ShareRole

### Community 127 - "update-skill-catalog.ts"
Cohesion: 0.17
Nodes (10): collected, headers, json(), OUT, ranked, REPO_ROOT, repos, Source (+2 more)

### Community 128 - "input.ts"
Cohesion: 0.21
Nodes (9): AgentOptions, AgentState, CliResult, SPINNER, InputEvent, InputParser, partialSuffix(), readEscape() (+1 more)

### Community 129 - "ref_node_fs"
Cohesion: 0.07
Nodes (27): GENERIC_PROFILE, running, ws, running, ws, defaultWorkspace(), FAKEAGENT_PROFILE, DEV (+19 more)

### Community 130 - "fake-craft.ts"
Cohesion: 0.38
Nodes (6): app(), FAKE_CRAFT, FAKE_CRAFT_WINDOW, log(), mcp(), TOOLS

### Community 132 - "ui-server.ts"
Cohesion: 0.09
Nodes (13): defaultSocketPath(), RpcServer, HUMAN_METHODS, isAllowedOrigin(), Json, LOCAL, UiFailure, BusErrorReason (+5 more)

## Ambiguous Edges - Review These
- `graphify usage rules for Claude` → `Regente README (requirements, commands, structure)`  [AMBIGUOUS]
  CLAUDE.md · relation: conceptually_related_to

## Knowledge Gaps
- **75 isolated node(s):** `ADR-0001`, `ADR-0002`, `ADR-0002`, `../../tsconfig.base.json`, `@regente/protocol` (+70 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1202 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **14 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Daemon` connect `Daemon` to `UiClient`, `ref_node_fs`, `daemon.ts`, `ui-server.ts`, `.removeWorkspace`, `.join`, `host.ts`, `Envelope e envio do barramento`, `.addFromPreset`, `share.test.ts`, `RemoteLink`, `dispatch.ts`, `Automações (rotinas)`, `NodeRuntime`, `.trashItem`, `.constructor`, `FakePty`, `UiConnection`, `NoteStore`, `SkillLibrary`, `CraftStore`, `.constructor`, `daemon/src/index.ts`, `ui-server.test.ts`, `cli.test.ts`, `bench-daemon-cpu.ts`, `floors.ts`, `protocol/src/index.ts`, `.#handle`, `ShareSnapshot`?**
  _High betweenness centrality (0.071) - this node is a cross-community bridge._
- **What connects `ADR-0001`, `ADR-0002`, `ADR-0002` to the rest of the system?**
  _75 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `UiClient` be split into smaller, more focused modules?**
  _Cohesion score 0.11088709677419355 - nodes in this community are weakly interconnected._
- **Why does `vitest` connect `ref_node_fs` to `UiClient`, `input.ts`, `perf.ts`, `skills-store.ts`, `daemon-process.ts`, `Screenshot.tsx`, `src/client.ts`, `share.test.ts`, `Comandos do Android`, `ui.ts`, `agent-md.ts`, `Automações (rotinas)`, `self-update.ts`, `protocol/src/team.ts`, `Bloco dos editores (CraftNode)`, `Imagens do SDK Android`, `adapters/src/index.ts`, `Atualização automática`, `session`, `vault.ts`, `desktop.e2e.test.ts`, `emulator.ts`, `NdjsonDecoder`, `FakePty`, `bus.test.ts`, `SkillLibrary`, `TerminalNode.tsx`, `CraftStore`, `Pacote raiz`, `daemon/src/index.ts`, `ui-server.test.ts`, `bus.ts`, `newId`, `android/agent.ts`, `cli.test.ts`, `folders.ts`, `arrange.test.ts`, `protocol/src/index.ts`, `src/commands.ts`, `shortcuts.ts`, `PtyBatcher`, `browser/commands.ts`, `agent.test.ts`, `downloads.ts`, `build-cli.ts`?**
  _High betweenness centrality (0.066) - this node is a cross-community bridge._
- **Should `daemon.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.02937625754527163 - nodes in this community are weakly interconnected._
- **Should `App.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.06349206349206349 - nodes in this community are weakly interconnected._

### Low-confidence Hints
_AMBIGUOUS edges — the extractor was unsure. Verify before acting on these._

- **What is the exact relationship between `graphify usage rules for Claude` and `Regente README (requirements, commands, structure)`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._