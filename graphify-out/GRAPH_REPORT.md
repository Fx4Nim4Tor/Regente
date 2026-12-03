# Graph Report - Maestri  (2026-12-03)

## Corpus Check
- 275 files · ~302,773 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 7 file(s) not represented in the graph (top: (none) 4, .dex 1, .ico 1)

## Summary
- 3573 nodes · 9554 edges · 136 communities (121 shown, 15 thin omitted)
- Extraction: 94% EXTRACTED · 6% INFERRED · 0% AMBIGUOUS · INFERRED: 533 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `72c76834`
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
- .#scheduleSave
- daemon-process.ts
- host.ts
- PortalLayer.tsx
- Screenshot.tsx
- Documentos de plano e arquitetura
- Daemon
- Envelope e envio do barramento
- Placement.tsx
- src/client.ts
- share.test.ts
- Comandos do Android
- PtySession
- RemoteLink
- ui.ts
- Dependências do app desktop
- agent-md.ts
- dispatch.ts
- portals.ts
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
- .trashItem
- vault.ts
- AndroidManager
- Dependências do daemon
- TeamProposal.tsx
- desktop.e2e.test.ts
- Agente Java do Android
- Página de navegador (CDP)
- Visão do portal no Electron
- storage/src/index.ts
- Empacotamento do desktop
- UiWorkspace
- NdjsonDecoder
- FakePty
- ui-server.ts
- ref_xyflow_react
- UiConnection
- NoteStore
- SkillLibrary
- Publicação de versões
- daemon.ts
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
- runtime.ts
- rpc.ts
- ui-server.test.ts
- testkit/src/index.ts
- bus.ts
- newId
- shortcuts.ts
- MdPanel.tsx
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
- persist.ts
- cli.test.ts
- Dependências do storage
- Dependências do testkit
- build-android-agent.ts
- .#handle
- cli/src/index.ts
- notes.ts
- PtyBatcher
- Configuração TS do renderer
- Dependências dos adaptadores
- Dependências do protocolo
- stub-cli.ts
- page.ts
- PtyHarness
- Icon
- Dependências das skills
- agent.test.ts
- emulator.ts
- Ícone e mascote do Regente
- tsconfig raiz
- Ícone do PhotoCraft
- downloads.ts
- Ícone do FilmCraft
- Tela de abertura (splash)
- eslint.config.js
- Tipos de CSS
- dependencies
- Tipos do postject
- demo-daemon.ts
- ApiContext
- build-cli.ts
- engines
- update-skill-catalog.ts
- input.ts
- ref_node_fs
- dependencies
- daemon/src/index.ts
- usage.ts
- thread-log.test.ts
- Emulator
- canvas-file.test.ts

## God Nodes (most connected - your core abstractions)
1. `Daemon` - 191 edges
2. `vitest` - 74 edges
3. `Shell()` - 62 edges
4. `MessageBus` - 60 edges
5. `newId()` - 57 edges
6. `Icon()` - 50 edges
7. `AndroidManager` - 43 edges
8. `session` - 43 edges
9. `Envelope` - 43 edges
10. `NodeRuntime` - 42 edges

## Surprising Connections (you probably didn't know these)
- `L0 throwaway prototype page (xyflow + xterm)` --semantically_similar_to--> `Renderer index.html (CSP, #root, app.js)`  [INFERRED] [semantically similar]
  proto/l0/index.html → apps/desktop/src/renderer/index.html
- `TLS-PSK invite (regente:<base64url>, ECDHE-PSK)` --semantically_similar_to--> `Maestri Wire remote protocol (HTTPS/WSS, SPKI pin, pairing)`  [INFERRED] [semantically similar]
  docs/ADR-002-compartilhar.md → PROMPT-PLANEJAMENTO-MAESTRI-CLONE.md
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

## Communities (136 total, 15 thin omitted)

### Community 0 - "UiClient"
Cohesion: 0.11
Nodes (13): ClientStatus, Pending, SocketFactory, SocketLike, client(), clients, daemons, UiClient (+5 more)

### Community 1 - "daemon.ts"
Cohesion: 0.09
Nodes (26): MD_MAX_BYTES, defaultSocketPath(), CraftCommand, AddClaudeCodeInput, AddNodeInput, ATTACHMENT_SIZE, AUTO_COMPACT_DEFAULT, DaemonOptions (+18 more)

### Community 2 - "App.tsx"
Cohesion: 0.08
Nodes (50): ATTACHMENT_SIZE, CanvasNode, edgeTypes, FIT, keepNode(), linkInBox(), NO_DRAWINGS, nodeTypes (+42 more)

### Community 3 - "perf.ts"
Cohesion: 0.13
Nodes (27): AndroidFrame, AndroidInput, androidVersion(), AvdEntry, BootKind, Client, parseIni(), freePort() (+19 more)

### Community 5 - "skills-store.ts"
Cohesion: 0.07
Nodes (53): AgentModelButton(), choosesModel(), CLAUDE_MODELS, CODEX_EFFORTS, effortLabel(), EFFORTS, modelLabel(), ModelPicker() (+45 more)

### Community 6 - "Sessão da tela e bloco Android"
Cohesion: 0.03
Nodes (25): ANDROID_H, ANDROID_W, AndroidNode(), deviceLabel(), gb(), KEYS, mb(), PerfPopover() (+17 more)

### Community 7 - "Espelho de tela e PTY"
Cohesion: 0.09
Nodes (5): draftOf(), joinCells(), ScreenMirror, screen(), idlePrompt()

### Community 9 - "daemon-process.ts"
Cohesion: 0.16
Nodes (10): Connection, DaemonSupervisor, isAlive(), readUiConnection(), SupervisorOptions, MAIN, REPO, supervisor() (+2 more)

### Community 10 - "host.ts"
Cohesion: 0.05
Nodes (36): toUiMessage(), Pending, ATTACHMENT_SIZE, attachmentSize(), Invite, Json, ShareSnapshot, Tagged (+28 more)

### Community 11 - "PortalLayer.tsx"
Cohesion: 0.05
Nodes (43): Stacking, emit(), EMPTY, folderPicked, listeners, noticeTimers, onDownloadFolder(), portalOfContents() (+35 more)

### Community 12 - "Screenshot.tsx"
Cohesion: 0.13
Nodes (28): onStage(), sharpShot(), capture(), COLORS, contentOf(), coverWith(), EditTool, frames() (+20 more)

### Community 13 - "Documentos de plano e arquitetura"
Cohesion: 0.06
Nodes (36): CI check job (Windows/Ubuntu/macOS matrix), Renderer index.html (CSP, #root, app.js), graphify usage rules for Claude, ADR-002: share a live workspace (C6), Guest Claude as remote external node (addExternalNode), ADR-001: how agents communicate in Regente, Claude Code hooks for state (SessionStart, UserPromptSubmit, Stop, Notification), Inferred reply fallback (last_assistant_message, inferred:true) (+28 more)

### Community 14 - "Daemon"
Cohesion: 0.05
Nodes (15): startDaemon(), MdEntry, MdPlace, NodeInfo, TokenRegistry, claudeSessionExists(), Daemon, isClaude() (+7 more)

### Community 15 - "Envelope e envio do barramento"
Cohesion: 0.14
Nodes (7): MessageBus, participantKey(), execute(), deliver(), BusError, Envelope, isTerminal()

### Community 16 - "Placement.tsx"
Cohesion: 0.08
Nodes (38): craftMinSize(), NOTE_H, NOTE_W, PlaceCapture(), attachFiles(), expectAttachment(), expectAutomation(), expectCraft() (+30 more)

### Community 17 - "src/client.ts"
Cohesion: 0.20
Nodes (5): Identity, Pending, same(), Auth, MethodName

### Community 18 - "share.test.ts"
Cohesion: 0.19
Nodes (8): Client, daemons, pair(), ParamsOf, roots, sockets, start(), ws

### Community 19 - "Comandos do Android"
Cohesion: 0.10
Nodes (31): UiDump, UiNode, APP_ALIASES, CHANGE_WAIT_MS, Device, DeviceSession, findApp(), KEYS (+23 more)

### Community 20 - "PtySession"
Cohesion: 0.10
Nodes (8): Clock, setup(), FakeClock, forceKill(), PtySession, RuntimeOptions, readyHooked(), setup()

### Community 21 - "RemoteLink"
Cohesion: 0.09
Nodes (5): close(), RemoteLink, RemoteShares, ShareNotification, Invite

### Community 22 - "ui.ts"
Cohesion: 0.09
Nodes (27): AttachmentId, AutomationId, ConnectionId, CraftId, FolderId, ID_PREFIXES, IdKind, idTime() (+19 more)

### Community 23 - "Dependências do app desktop"
Cohesion: 0.06
Nodes (30): description, devDependencies, electron, @regente/adapters, @regente/daemon, @regente/storage, @regente/testkit, @types/react (+22 more)

### Community 24 - "agent-md.ts"
Cohesion: 0.26
Nodes (14): agentRulesDir(), ancestors(), importsOf(), isFile(), isLazyRule(), listAgentMd(), mdAllowed(), mdFileName() (+6 more)

### Community 25 - "dispatch.ts"
Cohesion: 0.07
Nodes (19): ALL_CAPABILITIES, Caller, callerFor(), canUseNote(), clip(), dispatch(), Handler, HANDLERS (+11 more)

### Community 26 - "portals.ts"
Cohesion: 0.32
Nodes (3): PortalBroker, PortalReply, PortalCommand

### Community 27 - "Automações (rotinas)"
Cohesion: 0.10
Nodes (14): AUTOMATION_DEFAULTS, AutomationDeps, AutomationEvent, AutomationStore, DEV, NAMES, QA, REV (+6 more)

### Community 28 - "src/commands.ts"
Cohesion: 0.11
Nodes (31): CliError, resolveIdentity(), RpcClient, ANDROID_COMMANDS, askBatch(), bodyText(), BROWSER_COMMANDS, Command (+23 more)

### Community 30 - "self-update.ts"
Cohesion: 0.22
Nodes (7): inside(), realSwapDeps, selfUpdate(), swap(), SwapDeps, SwapPlan, dirs

### Community 31 - "protocol/src/team.ts"
Cohesion: 0.10
Nodes (24): previewGraph(), AgentRef, checkTeamSpec(), CraftRef, ExistingRef, isExistingRef(), LinkEnd, NoteRef (+16 more)

### Community 32 - "FakeAgent"
Cohesion: 0.14
Nodes (4): AgentIO, FakeAgent, argValue(), main()

### Community 33 - "Bloco dos editores (CraftNode)"
Cohesion: 0.09
Nodes (31): Attached, attachQueue, attachScreen(), blankAsked, CAPTURE, CRAFT_ABOUT, CRAFT_H, CRAFT_HEAD (+23 more)

### Community 34 - "Imagens do SDK Android"
Cohesion: 0.14
Nodes (26): createPhone(), PHONE_SPEC, phoneConfig(), phoneDir(), phoneExists(), PhoneSpec, REGENTE_PHONE, WARM_MARK (+18 more)

### Community 35 - "Processo principal e bandeja"
Cohesion: 0.09
Nodes (33): android, appIcon(), browsers, busyAgents(), craftAnchor(), craftLog(), craftWatched, craftWindows (+25 more)

### Community 36 - "locate.ts"
Cohesion: 0.06
Nodes (54): CLAUDE_CODE_PROFILE, CLAUDE_HOOK_EVENTS, claudeArgs(), ClaudeArgsOptions, claudeEnv(), claudeProjectKey(), claudeSettings(), ClaudeSettingsOptions (+46 more)

### Community 37 - "Atualização automática"
Cohesion: 0.11
Nodes (28): splashProgress(), splashStatus(), startUpdateWatch(), updateBeforeStart(), updateConfig(), blobPath(), changedFiles(), downloadFiles() (+20 more)

### Community 38 - "model.ts"
Cohesion: 0.08
Nodes (20): craftArm(), openCraft(), session, activePairs(), clip(), describeNode(), FAILED, gridShape() (+12 more)

### Community 40 - "vault.ts"
Cohesion: 0.08
Nodes (34): md, renderVaultMarkdown(), splitFrontmatter(), wikilink, WikiToken, fmtDate(), Folder, FOLDER_LABEL (+26 more)

### Community 41 - "AndroidManager"
Cohesion: 0.17
Nodes (3): AndroidManager, ImageInfo, touch()

### Community 42 - "Dependências do daemon"
Cohesion: 0.11
Nodes (18): description, devDependencies, @regente/testkit, @types/ws, exports, ./testing, node-pty, @regente/adapters (+10 more)

### Community 43 - "TeamProposal.tsx"
Cohesion: 0.10
Nodes (18): SessionState, CanvasNow, CRAFT_TITLE, edgeTypes, Mark, markClass(), markLabel(), nodeTypes (+10 more)

### Community 44 - "desktop.e2e.test.ts"
Cohesion: 0.09
Nodes (15): addNode(), APP, ELECTRON, getAttribute(), launch(), link(), mainWindow(), openChat() (+7 more)

### Community 46 - "Página de navegador (CDP)"
Cohesion: 0.11
Nodes (3): BrowserPage, keyInfo(), agentSizedPortalView()

### Community 47 - "Visão do portal no Electron"
Cohesion: 0.13
Nodes (26): agentSized, applied, apply(), cdp(), check(), CHECK_AT_MS, checking, checkNow() (+18 more)

### Community 48 - "storage/src/index.ts"
Cohesion: 0.06
Nodes (23): MAX_DRAWINGS, PortalUrl, CanvasFileInput, Finite, Linkable, SavedAttachment, SavedCraft, SavedFolder (+15 more)

### Community 49 - "Empacotamento do desktop"
Cohesion: 0.07
Nodes (21): cases, ELECTRON, out, ZOOMS, APP, appDir, build, cli (+13 more)

### Community 50 - "UiWorkspace"
Cohesion: 0.14
Nodes (4): PortalStore, titleFor(), UiPortal, UiWorkspace

### Community 51 - "NdjsonDecoder"
Cohesion: 0.18
Nodes (8): RpcServer, DecodedFrame, DEFAULT_MAX_FRAME_CHARS, encodeFrame(), NdjsonDecoder, parse(), enc, RpcResponse

### Community 52 - "FakePty"
Cohesion: 0.07
Nodes (24): open(), running, ws, start(), open(), running, ws, COMPACT_FOCUS (+16 more)

### Community 53 - "ui-server.ts"
Cohesion: 0.16
Nodes (8): HUMAN_METHODS, isAllowedOrigin(), Json, LOCAL, UiFailure, RpcErrorCode, isUiMethod(), UiParams

### Community 54 - "ref_xyflow_react"
Cohesion: 0.11
Nodes (14): App(), DARK, initTheme(), LIGHT, listeners, setTheme(), Theme, App() (+6 more)

### Community 55 - "UiConnection"
Cohesion: 0.16
Nodes (5): toUiConnections(), toUiNode(), UiConnection, UiServer, UiMethod

### Community 56 - "NoteStore"
Cohesion: 0.17
Nodes (6): safeFileName(), NoteError, NoteStore, NoteImage, UiNote, runDir()

### Community 57 - "SkillLibrary"
Cohesion: 0.06
Nodes (53): GITHUB, Manifest, parseFrontmatter(), RepoHit, safeRel(), sha256(), SkillDetail, SkillFile (+45 more)

### Community 58 - "Publicação de versões"
Cohesion: 0.09
Nodes (18): args, auth, body, DIST, FileEntry, have, keep, key (+10 more)

### Community 59 - "daemon.ts"
Cohesion: 0.14
Nodes (8): Apply, Sink, TeamBroker, TeamError, TeamResult, TeamDecision, TeamProposal, TeamSpec

### Community 60 - "TerminalNode.tsx"
Cohesion: 0.10
Nodes (29): bodyRect(), CanvasNode, FOOT_H, grow(), HEAD_H, MIN_H, MIN_W, NODE_H (+21 more)

### Community 61 - "CraftStore"
Cohesion: 0.09
Nodes (11): appsDir(), CraftInstaller, CraftRunner, freePort(), killCraftPid(), panicOf(), CraftError, CraftStore (+3 more)

### Community 62 - "Browser"
Cohesion: 0.12
Nodes (15): IMAGE_MARK(), Browser, downloadLine(), netLine(), num(), PASSIVE, Point, problems() (+7 more)

### Community 64 - "Configuração base do TypeScript"
Cohesion: 0.10
Nodes (20): compilerOptions, allowImportingTsExtensions, erasableSyntaxOnly, exactOptionalPropertyTypes, forceConsistentCasingInFileNames, isolatedModules, lib, module (+12 more)

### Community 65 - "Dependências da CLI"
Cohesion: 0.10
Nodes (20): dependencies, @regente/adapters, @regente/protocol, @regente/skills, @regente/storage, description, devDependencies, @regente/daemon (+12 more)

### Community 66 - ".constructor"
Cohesion: 0.10
Nodes (10): AttachmentError, AttachmentEvent, AttachmentStore, IMAGE, kindOf(), TEXT, ATTACHMENT_MAX_BYTES, AttachmentKind (+2 more)

### Community 67 - "Dependências do protótipo L0"
Cohesion: 0.11
Nodes (18): dependencies, react, react-dom, @xterm/addon-fit, @xterm/addon-webgl, @xterm/xterm, @xyflow/react, description (+10 more)

### Community 69 - "Pacote raiz"
Cohesion: 0.11
Nodes (17): description, @regente/adapters, @regente/daemon, @regente/protocol, @regente/storage, @regente/testkit, name, packageManager (+9 more)

### Community 70 - "Dependências de desenvolvimento"
Cohesion: 0.11
Nodes (18): devDependencies, esbuild, eslint, @eslint/js, fast-check, playwright-core, postject, rcedit (+10 more)

### Community 71 - "runtime.ts"
Cohesion: 0.11
Nodes (22): DialogRule, realClock, PromptMatch, applyHumanInput(), submitsPrompt(), nextState(), PASSIVE_NOTIFICATIONS, SELF_TO_STATE (+14 more)

### Community 72 - "rpc.ts"
Cohesion: 0.07
Nodes (31): SendInput, Attachment, Priority, AttachmentInfo, AttachmentRef, DEFAULT_CAPABILITIES, Empty, EXIT_FOR_ERROR (+23 more)

### Community 73 - "ui-server.test.ts"
Cohesion: 0.30
Nodes (5): Client, connected(), ParamsOf, sockets, DaemonInfo

### Community 74 - "testkit/src/index.ts"
Cohesion: 0.16
Nodes (19): AgentOptions, AgentState, burst(), CliResult, SPINNER, AskAction, DEFAULT_SCENARIO, isScenarioName() (+11 more)

### Community 75 - "bus.ts"
Cohesion: 0.04
Nodes (53): BusEvent, BusOptions, DEFAULT_MAX_QUEUE, DEFAULT_RATE_LIMIT, InboxQuery, HUMAN, idx, NODES (+45 more)

### Community 76 - "newId"
Cohesion: 0.13
Nodes (23): HOSTILE, multi, single, Body, createEnvelope(), HumanRef, LIMITS, MessageKind (+15 more)

### Community 77 - "shortcuts.ts"
Cohesion: 0.39
Nodes (5): fixAppShortcuts(), links(), shortcutDirs(), ShortcutInfo, ShortcutIo

### Community 78 - "MdPanel.tsx"
Cohesion: 0.20
Nodes (13): listeners, toggleMdPanel(), useMdPanel(), Entry, fileName(), fmt(), folderOf(), GROUPS (+5 more)

### Community 79 - "android/agent.ts"
Cohesion: 0.18
Nodes (4): Adb, Reader, DeviceAgent, freePort()

### Community 80 - "cli.test.ts"
Cohesion: 0.11
Nodes (9): EXE, FAKEAGENT, REPO, Result, cli(), CLI_MAIN, WS, GPU_CRASH_RULE (+1 more)

### Community 81 - "delivery.ts"
Cohesion: 0.19
Nodes (12): AUTOMATION_SENDER_PREFIX, INLINE_BODY_MAX_CHARS, ParsedHeader, renderCommand(), RenderedDelivery, renderHeader(), RenderOptions, sanitizeForPty() (+4 more)

### Community 82 - "storage/src/index.ts"
Cohesion: 0.13
Nodes (19): atomicWrite(), atomicWriteAsync(), canvasFile, serializeCanvas(), writeCanvas(), LoadResult, MessageLine, Participant (+11 more)

### Community 83 - "BrowserManager"
Cohesion: 0.36
Nodes (3): RunResult, BrowserManager, DownloadEntry

### Community 84 - "folders.ts"
Cohesion: 0.20
Nodes (8): ATTACHMENT_READ_MAX, FOLDER_LIST_MAX, FolderError, FolderEvent, folderName(), listFolder(), dirs, FolderFile

### Community 85 - "AutomationNode.tsx"
Cohesion: 0.08
Nodes (42): AttachmentData, AttachmentFlowNode, AttachmentNode(), fileUrl(), formatSize(), AUTOMATION_H, AUTOMATION_W, AutomationData (+34 more)

### Community 86 - "mcp.ts"
Cohesion: 0.22
Nodes (7): McpCallResult, McpTool, CraftBackend, CraftTools, McpServeOptions, serveMcp(), CraftInfo

### Community 87 - "node-pty.ts"
Cohesion: 0.15
Nodes (5): NodePtyProcess, NodePtySpawnOptions, spawnNodePty(), usableCwd(), PtyProcess

### Community 88 - "bench-daemon-cpu.ts"
Cohesion: 0.12
Nodes (13): BUSY, busyTimer, c0, c1, client, IDLE, ptys, root (+5 more)

### Community 89 - "Scripts npm"
Cohesion: 0.15
Nodes (13): scripts, build:cli, build:desktop, check, desktop, desktop:demo, lint, package (+5 more)

### Community 90 - "electron"
Cohesion: 0.18
Nodes (5): { app, BrowserWindow }, path, electron, DIR, SIZES

### Community 91 - "arrange.test.ts"
Cohesion: 0.36
Nodes (3): arrange(), ARRANGE_GAP, ArrangeItem

### Community 92 - "persist.ts"
Cohesion: 0.33
Nodes (5): openBus(), OpenedBus, persistTo(), parseThreadFile(), ThreadLog

### Community 93 - "cli.test.ts"
Cohesion: 0.16
Nodes (9): agentEnv(), answerOnce(), cli(), CLI_MAIN, WS, FAKEAGENT_PROFILE, isAlive(), runningDaemon() (+1 more)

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
Cohesion: 0.08
Nodes (8): GuestConnection, hostName(), localAddresses(), publicWorkspace(), Refused, ShareHost, PresenceView, ShareStatus

### Community 98 - "cli/src/index.ts"
Cohesion: 0.23
Nodes (7): Env, CliIO, parseDuration(), USAGE, versionText(), PROTOCOL_VERSION, REGENTE_VERSION

### Community 99 - "notes.ts"
Cohesion: 0.24
Nodes (6): NoteEvent, NOTE_MAX_CHARS, noteFile(), readNoteText(), removeNoteFile(), writeNoteText()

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

### Community 105 - "page.ts"
Cohesion: 0.19
Nodes (12): BrowserSession, HOME, LOGIN, ConsoleEntry, Msg, NAMED, NetEntry, findItem() (+4 more)

### Community 107 - "Icon"
Cohesion: 0.10
Nodes (33): ZoomControls(), ChatPanel(), ChatPanelProps, PairFilter, Icon(), useSession(), Cursors(), JoinForm() (+25 more)

### Community 108 - "Dependências das skills"
Cohesion: 0.25
Nodes (7): dependencies, description, exports, name, private, type, version

### Community 109 - "agent.test.ts"
Cohesion: 0.09
Nodes (19): matchesDelivery(), deliverUntilEnter(), DEV, GENERIC, HOOKED, LIDER, parseHeader(), renderDelivery() (+11 more)

### Community 110 - "emulator.ts"
Cohesion: 0.15
Nodes (10): alive(), AvdInfo, consoleCommand(), consoleToken(), killTree(), listAvds(), readIni(), RunningEmulator (+2 more)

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

### Community 120 - "dependencies"
Cohesion: 0.15
Nodes (13): dependencies, @grpc/grpc-js, @grpc/proto-loader, marked, node-pty, perfect-freehand, react, react-dom (+5 more)

### Community 123 - "demo-daemon.ts"
Cohesion: 0.14
Nodes (13): app(), FAKE_CRAFT, FAKE_CRAFT_WINDOW, log(), mcp(), TOOLS, daemon, exe (+5 more)

### Community 124 - "ApiContext"
Cohesion: 0.17
Nodes (3): ApiContext, vaultCall(), ResultOf

### Community 125 - "build-cli.ts"
Cohesion: 0.09
Nodes (21): esbuild, postject, BLOB, BUNDLE, bundleSha, EXE, KEEP, mb (+13 more)

### Community 127 - "update-skill-catalog.ts"
Cohesion: 0.17
Nodes (10): collected, headers, json(), OUT, ranked, REPO_ROOT, repos, Source (+2 more)

### Community 128 - "input.ts"
Cohesion: 0.39
Nodes (5): InputEvent, InputParser, partialSuffix(), readEscape(), parse()

### Community 129 - "ref_node_fs"
Cohesion: 0.06
Nodes (32): ADB_PORT, AdbStream, AGENT_IDLE_MS, decodeXml(), parseUiXml(), CRAFT_MIN_PX, CraftWindowInfo, SCRIPT (+24 more)

### Community 130 - "dependencies"
Cohesion: 0.20
Nodes (10): dependencies, node-pty, @regente/adapters, @regente/protocol, @regente/skills, @regente/storage, ws, @xterm/addon-serialize (+2 more)

### Community 131 - "daemon/src/index.ts"
Cohesion: 0.07
Nodes (36): newToken(), Principal, ADR-0001, NodeNameTaken, CHECK_DEFAULT_LINES, CHECK_MAX_LINES, CheckOptions, checkScreen() (+28 more)

### Community 132 - "usage.ts"
Cohesion: 0.31
Nodes (3): Call, findSessionFile(), UsageTally

### Community 133 - "thread-log.test.ts"
Cohesion: 0.33
Nodes (7): safeSegment(), threadFile(), workspaceDir(), A, B, fresh(), WS

### Community 135 - "canvas-file.test.ts"
Cohesion: 0.29
Nodes (5): CANVAS_SCHEMA_VERSION, readCanvas(), a, b, ws

## Ambiguous Edges - Review These
- `graphify usage rules for Claude` → `Regente README (requirements, commands, structure)`  [AMBIGUOUS]
  CLAUDE.md · relation: conceptually_related_to

## Knowledge Gaps
- **75 isolated node(s):** `@regente/protocol`, `@xterm/addon-fit`, `@xterm/addon-unicode11`, `@xterm/xterm`, `@xyflow/react` (+70 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1143 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **15 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `vitest` connect `agent.test.ts` to `UiClient`, `ref_node_fs`, `App.tsx`, `perf.ts`, `daemon/src/index.ts`, `thread-log.test.ts`, `input.ts`, `canvas-file.test.ts`, `daemon-process.ts`, `Screenshot.tsx`, `share.test.ts`, `Comandos do Android`, `ui.ts`, `agent-md.ts`, `Automações (rotinas)`, `self-update.ts`, `protocol/src/team.ts`, `Bloco dos editores (CraftNode)`, `Imagens do SDK Android`, `locate.ts`, `Atualização automática`, `model.ts`, `vault.ts`, `desktop.e2e.test.ts`, `storage/src/index.ts`, `NdjsonDecoder`, `FakePty`, `SkillLibrary`, `TerminalNode.tsx`, `Pacote raiz`, `runtime.ts`, `rpc.ts`, `ui-server.test.ts`, `bus.ts`, `newId`, `shortcuts.ts`, `cli.test.ts`, `folders.ts`, `arrange.test.ts`, `cli.test.ts`, `cli/src/index.ts`, `PtyBatcher`, `page.ts`, `emulator.ts`, `downloads.ts`?**
  _High betweenness centrality (0.068) - this node is a cross-community bridge._
- **What connects `@regente/protocol`, `@xterm/addon-fit`, `@xterm/addon-unicode11` to the rest of the system?**
  _75 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `UiClient` be split into smaller, more focused modules?**
  _Cohesion score 0.1051693404634581 - nodes in this community are weakly interconnected._
- **Why does `Daemon` connect `Daemon` to `UiClient`, `daemon.ts`, `daemon/src/index.ts`, `.removeWorkspace`, `.#scheduleSave`, `host.ts`, `Envelope e envio do barramento`, `share.test.ts`, `RemoteLink`, `dispatch.ts`, `portals.ts`, `Automações (rotinas)`, `NodeRuntime`, `locate.ts`, `.trashItem`, `storage/src/index.ts`, `UiWorkspace`, `NdjsonDecoder`, `FakePty`, `ui-server.ts`, `UiConnection`, `NoteStore`, `SkillLibrary`, `daemon.ts`, `CraftStore`, `.constructor`, `ui-server.test.ts`, `bus.ts`, `cli.test.ts`, `storage/src/index.ts`, `bench-daemon-cpu.ts`, `cli.test.ts`, `.#handle`, `demo-daemon.ts`, `ApiContext`?**
  _High betweenness centrality (0.041) - this node is a cross-community bridge._
- **Should `daemon.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.08708708708708708 - nodes in this community are weakly interconnected._
- **Why does `ws` connect `share.test.ts` to `ui-server.test.ts`, `Dependências do daemon`, `host.ts`, `ui-server.ts`?**
  _High betweenness centrality (0.025) - this node is a cross-community bridge._

### Low-confidence Hints
_AMBIGUOUS edges — the extractor was unsure. Verify before acting on these._

- **What is the exact relationship between `graphify usage rules for Claude` and `Regente README (requirements, commands, structure)`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._