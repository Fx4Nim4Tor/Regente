# Graph Report - Maestri  (2026-12-03)

## Corpus Check
- 275 files · ~303,168 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 7 file(s) not represented in the graph (top: (none) 4, .dex 1, .ico 1)

## Summary
- 3574 nodes · 9554 edges · 133 communities (118 shown, 15 thin omitted)
- Extraction: 94% EXTRACTED · 6% INFERRED · 0% AMBIGUOUS · INFERRED: 533 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `3ce803a1`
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
- .stop
- daemon-process.ts
- host.ts
- PortalLayer.tsx
- Screenshot.tsx
- Documentos de plano e arquitetura
- Daemon
- Envelope e envio do barramento
- .addNode
- src/client.ts
- share.test.ts
- Comandos do Android
- FakePty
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
- adapters/src/index.ts
- Atualização automática
- protocol/src/index.ts
- .trashItem
- vault.ts
- AndroidManager
- Dependências do daemon
- template-file.ts
- desktop.e2e.test.ts
- Agente Java do Android
- Página de navegador (CDP)
- Visão do portal no Electron
- locate.ts
- Empacotamento do desktop
- PortalStore
- NdjsonDecoder
- daemon/src/index.ts
- runtime.test.ts
- ref_xyflow_react
- UiConnection
- NoteStore
- SkillLibrary
- Publicação de versões
- daemon/src/team.test.ts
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
- PtySession
- McpClient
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
- MdPanel.tsx
- ref_node_child_process
- Dependências do storage
- Dependências do testkit
- build-android-agent.ts
- .#handle
- cli/src/index.ts
- session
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
- VaultPanel.tsx
- Ícone e mascote do Regente
- tsconfig raiz
- Ícone do PhotoCraft
- downloads.ts
- Ícone do FilmCraft
- Tela de abertura (splash)
- ApiContext
- Tipos de CSS
- workspace-index.ts
- Tipos do postject
- bus.property.test.ts
- daemon/src/main.ts
- build-cli.ts
- persist.ts
- update-skill-catalog.ts
- input.ts
- ref_node_fs
- demo-daemon.ts
- eslint.config.js
- engines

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
- `daemon` --calls--> `FakePty`  [EXTRACTED]
  scripts/bench-daemon-cpu.ts → packages/daemon/src/pty/fake-pty.ts
- `readUiConnection()` --calls--> `daemonInfoFile()`  [EXTRACTED]
  apps/desktop/src/main/daemon-process.ts → packages/storage/src/paths.ts
- `android` --calls--> `regenteHome()`  [EXTRACTED]
  apps/desktop/src/main/main.ts → packages/storage/src/paths.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **ask/reply delivery flow (CLI -> daemon bus -> safe PTY injection -> hooks -> reply)** — plano_regente_cli, plano_message_bus, plano_delivery_rule, plano_node_state_machine, docs_adr_adr_001_comunicacao_entre_agentes_claude_hooks, plano_pty_manager [EXTRACTED 1.00]
- **Canvas terminal rendering approach (xyflow frame + overlay xterm + clip-path)** — docs_plano_layout_canvas_xyflow_canvas, docs_plano_layout_canvas_overlay_terminal_layer, docs_plano_layout_canvas_clip_path_overlap, proto_l0_index_page [EXTRACTED 1.00]
- **Live share security model (TLS-PSK invite, roles, external node, connection-as-permission)** — docs_adr_002_compartilhar_tls_psk_invite, docs_adr_002_compartilhar_roles, docs_adr_002_compartilhar_guest_claude_external_node, docs_plano_layout_canvas_l3_connections_as_permission [INFERRED 0.85]

## Communities (133 total, 15 thin omitted)

### Community 0 - "UiClient"
Cohesion: 0.10
Nodes (12): Pending, SocketFactory, SocketLike, client(), clients, daemons, UiClient, UiClientOptions (+4 more)

### Community 1 - "daemon.ts"
Cohesion: 0.11
Nodes (24): MD_MAX_BYTES, CraftCommand, AddClaudeCodeInput, ATTACHMENT_SIZE, AUTO_COMPACT_DEFAULT, DaemonOptions, ExtraPreset, FOLDER_SIZE (+16 more)

### Community 2 - "App.tsx"
Cohesion: 0.04
Nodes (93): ATTACHMENT_SIZE, CanvasNode, edgeTypes, FIT, keepNode(), linkInBox(), NO_DRAWINGS, nodeTypes (+85 more)

### Community 3 - "perf.ts"
Cohesion: 0.10
Nodes (35): UiDump, AndroidFrame, androidVersion(), AvdEntry, BootKind, Client, AvdInfo, consoleCommand() (+27 more)

### Community 5 - "skills-store.ts"
Cohesion: 0.06
Nodes (62): AgentModelButton(), choosesModel(), CLAUDE_MODELS, CODEX_EFFORTS, effortLabel(), EFFORTS, modelLabel(), ModelPicker() (+54 more)

### Community 6 - "Sessão da tela e bloco Android"
Cohesion: 0.03
Nodes (25): ANDROID_H, ANDROID_W, AndroidNode(), deviceLabel(), gb(), KEYS, mb(), PerfPopover() (+17 more)

### Community 7 - "Espelho de tela e PTY"
Cohesion: 0.10
Nodes (5): draftOf(), joinCells(), ScreenMirror, screen(), idlePrompt()

### Community 9 - "daemon-process.ts"
Cohesion: 0.17
Nodes (10): Connection, DaemonSupervisor, isAlive(), readUiConnection(), SupervisorOptions, MAIN, REPO, supervisor() (+2 more)

### Community 10 - "host.ts"
Cohesion: 0.05
Nodes (31): Pending, ATTACHMENT_SIZE, Json, Tagged, ADR-0002, AgentJoin, AgentLeave, AgentPty (+23 more)

### Community 11 - "PortalLayer.tsx"
Cohesion: 0.06
Nodes (38): emit(), EMPTY, folderPicked, listeners, noticeTimers, onDownloadFolder(), portalOfContents(), portalUi (+30 more)

### Community 12 - "Screenshot.tsx"
Cohesion: 0.14
Nodes (25): sharpShot(), capture(), COLORS, contentOf(), coverWith(), EditTool, frames(), grabRegion() (+17 more)

### Community 13 - "Documentos de plano e arquitetura"
Cohesion: 0.06
Nodes (36): CI check job (Windows/Ubuntu/macOS matrix), Renderer index.html (CSP, #root, app.js), graphify usage rules for Claude, ADR-002: share a live workspace (C6), Guest Claude as remote external node (addExternalNode), ADR-001: how agents communicate in Regente, Claude Code hooks for state (SessionStart, UserPromptSubmit, Stop, Notification), Inferred reply fallback (last_assistant_message, inferred:true) (+28 more)

### Community 14 - "Daemon"
Cohesion: 0.05
Nodes (16): MdEntry, MdPlace, NodeInfo, RpcServer, open(), claudeSessionExists(), Daemon, isClaude() (+8 more)

### Community 15 - "Envelope e envio do barramento"
Cohesion: 0.13
Nodes (7): MessageBus, participantKey(), execute(), deliver(), BusError, Envelope, isTerminal()

### Community 16 - ".addNode"
Cohesion: 0.13
Nodes (6): newToken(), Principal, same(), TokenRegistry, ADR-0001, NodeNameTaken

### Community 17 - "src/client.ts"
Cohesion: 0.17
Nodes (10): Identity, Pending, RpcClient, rpcCraftBackend(), targetNotice(), Auth, buildRequest(), exitCodeForError() (+2 more)

### Community 18 - "share.test.ts"
Cohesion: 0.25
Nodes (7): Client, daemons, pair(), ParamsOf, roots, sockets, start()

### Community 19 - "Comandos do Android"
Cohesion: 0.09
Nodes (31): UiNode, APP_ALIASES, CHANGE_WAIT_MS, Device, DeviceSession, findApp(), IMAGE_MARK(), KEYS (+23 more)

### Community 20 - "FakePty"
Cohesion: 0.10
Nodes (15): startDaemon(), open(), running, ws, start(), COMPACT_FOCUS, start(), running (+7 more)

### Community 21 - "RemoteLink"
Cohesion: 0.09
Nodes (5): RemoteLink, RemoteShares, ShareNotification, ShareSnapshot, UiWorkspace

### Community 22 - "ui.ts"
Cohesion: 0.09
Nodes (27): AttachmentId, AutomationId, ConnectionId, CraftId, FolderId, ID_PREFIXES, IdKind, idTime() (+19 more)

### Community 23 - "Dependências do app desktop"
Cohesion: 0.05
Nodes (43): dependencies, @grpc/grpc-js, @grpc/proto-loader, marked, node-pty, perfect-freehand, react, react-dom (+35 more)

### Community 24 - "agent-md.ts"
Cohesion: 0.26
Nodes (14): agentRulesDir(), ancestors(), importsOf(), isFile(), isLazyRule(), listAgentMd(), mdAllowed(), mdFileName() (+6 more)

### Community 25 - "dispatch.ts"
Cohesion: 0.07
Nodes (16): ALL_CAPABILITIES, Caller, canUseNote(), clip(), Handler, HANDLERS, interruptAllowed(), linkedCrafts() (+8 more)

### Community 26 - "portals.ts"
Cohesion: 0.17
Nodes (6): PortalBroker, PortalEvent, PortalReply, Sink, PortalCommand, PortalDevice

### Community 27 - "Automações (rotinas)"
Cohesion: 0.10
Nodes (14): AUTOMATION_DEFAULTS, AutomationDeps, AutomationEvent, AutomationStore, DEV, NAMES, QA, REV (+6 more)

### Community 28 - "src/commands.ts"
Cohesion: 0.11
Nodes (28): codexNotifyPayload(), CliError, Env, resolveIdentity(), ANDROID_COMMANDS, askBatch(), bodyText(), BROWSER_COMMANDS (+20 more)

### Community 29 - "NodeRuntime"
Cohesion: 0.14
Nodes (3): start(), NodeRuntime, NodeState

### Community 30 - "self-update.ts"
Cohesion: 0.22
Nodes (7): inside(), realSwapDeps, selfUpdate(), swap(), SwapDeps, SwapPlan, dirs

### Community 31 - "protocol/src/team.ts"
Cohesion: 0.06
Nodes (38): CanvasNow, CRAFT_TITLE, edgeTypes, Mark, markClass(), markLabel(), nodeTypes, PRESET_LABEL (+30 more)

### Community 33 - "Bloco dos editores (CraftNode)"
Cohesion: 0.09
Nodes (31): Attached, attachQueue, attachScreen(), blankAsked, CAPTURE, CRAFT_ABOUT, CRAFT_H, CRAFT_HEAD (+23 more)

### Community 34 - "Imagens do SDK Android"
Cohesion: 0.14
Nodes (26): createPhone(), PHONE_SPEC, phoneConfig(), phoneDir(), phoneExists(), PhoneSpec, REGENTE_PHONE, WARM_MARK (+18 more)

### Community 35 - "Processo principal e bandeja"
Cohesion: 0.09
Nodes (33): AndroidInput, forgetPortalView(), setPortalViewLog(), appIcon(), busyAgents(), craftAnchor(), craftLog(), craftWatched (+25 more)

### Community 36 - "adapters/src/index.ts"
Cohesion: 0.13
Nodes (26): CLAUDE_CODE_PROFILE, CLAUDE_HOOK_EVENTS, claudeArgs(), ClaudeArgsOptions, claudeEnv(), claudeProjectKey(), claudeSettings(), ClaudeSettingsOptions (+18 more)

### Community 37 - "Atualização automática"
Cohesion: 0.11
Nodes (28): splashProgress(), splashStatus(), startUpdateWatch(), updateBeforeStart(), updateConfig(), blobPath(), changedFiles(), downloadFiles() (+20 more)

### Community 38 - "protocol/src/index.ts"
Cohesion: 0.12
Nodes (16): activePairs(), clip(), describeNode(), FAILED, gridShape(), KIND_LABEL, MessageLog, MessageView (+8 more)

### Community 40 - "vault.ts"
Cohesion: 0.10
Nodes (23): Folder, oneLine(), Parsed, parseFrontmatter(), plain(), quote(), slug(), summaryOf() (+15 more)

### Community 41 - "AndroidManager"
Cohesion: 0.10
Nodes (5): AndroidManager, alive(), killTree(), touch(), Emulator

### Community 42 - "Dependências do daemon"
Cohesion: 0.06
Nodes (31): dependencies, node-pty, @regente/adapters, @regente/protocol, @regente/skills, @regente/storage, ws, @xterm/addon-serialize (+23 more)

### Community 43 - "template-file.ts"
Cohesion: 0.08
Nodes (15): NoteEvent, NOTE_MAX_CHARS, MAX_DRAWINGS, PortalDeviceId, SavedViewport, Ref, TEMPLATE_ATTACHMENT_MAX, TEMPLATE_ATTACHMENTS_TOTAL (+7 more)

### Community 44 - "desktop.e2e.test.ts"
Cohesion: 0.07
Nodes (21): addNode(), APP, ELECTRON, getAttribute(), launch(), link(), mainWindow(), openChat() (+13 more)

### Community 46 - "Página de navegador (CDP)"
Cohesion: 0.11
Nodes (3): BrowserPage, keyInfo(), agentSizedPortalView()

### Community 47 - "Visão do portal no Electron"
Cohesion: 0.15
Nodes (24): agentSized, applied, apply(), cdp(), check(), CHECK_AT_MS, checking, checkNow() (+16 more)

### Community 48 - "locate.ts"
Cohesion: 0.19
Nodes (20): CODEX_MODELS, CODEX_PROFILE, findCodex(), findOnPath(), bundledClaude(), bundledCodex(), claudeLoggedIn(), commonBinDirs() (+12 more)

### Community 49 - "Empacotamento do desktop"
Cohesion: 0.07
Nodes (21): cases, ELECTRON, out, ZOOMS, APP, appDir, build, cli (+13 more)

### Community 50 - "PortalStore"
Cohesion: 0.30
Nodes (3): PortalStore, titleFor(), UiPortal

### Community 51 - "NdjsonDecoder"
Cohesion: 0.15
Nodes (7): defaultSocketPath(), DecodedFrame, DEFAULT_MAX_FRAME_CHARS, encodeFrame(), NdjsonDecoder, parse(), enc

### Community 52 - "daemon/src/index.ts"
Cohesion: 0.09
Nodes (28): AddNodeInput, CHECK_DEFAULT_LINES, CHECK_MAX_LINES, CheckOptions, checkScreen(), REDACTED, redactSecrets(), SECRET_PATTERNS (+20 more)

### Community 53 - "runtime.test.ts"
Cohesion: 0.16
Nodes (9): Clock, FakeClock, deliverUntilEnter(), DEV, GENERIC, HOOKED, LIDER, readyHooked() (+1 more)

### Community 54 - "ref_xyflow_react"
Cohesion: 0.17
Nodes (8): App(), DARK, initTheme(), LIGHT, listeners, setTheme(), Theme, useTheme()

### Community 55 - "UiConnection"
Cohesion: 0.08
Nodes (16): HUMAN_METHODS, isAllowedOrigin(), Json, LOCAL, toUiConnections(), toUiNode(), UiConnection, UiFailure (+8 more)

### Community 56 - "NoteStore"
Cohesion: 0.17
Nodes (5): safeFileName(), NoteError, NoteStore, NoteImage, UiNote

### Community 57 - "SkillLibrary"
Cohesion: 0.05
Nodes (53): GITHUB, Manifest, parseFrontmatter(), RepoHit, safeRel(), sha256(), SkillDetail, SkillFile (+45 more)

### Community 58 - "Publicação de versões"
Cohesion: 0.09
Nodes (18): args, auth, body, DIST, FileEntry, have, keep, key (+10 more)

### Community 59 - "daemon/src/team.test.ts"
Cohesion: 0.10
Nodes (12): Apply, Sink, TeamBroker, TeamError, TeamResult, open(), running, ws (+4 more)

### Community 60 - "TerminalNode.tsx"
Cohesion: 0.17
Nodes (18): Composer(), ComposerCard(), drafts, NBSP, OpenComposer(), placeCaretAtEnd(), queryAtCaret(), serialize() (+10 more)

### Community 61 - "CraftStore"
Cohesion: 0.06
Nodes (31): CRAFT, CRAFT_APPS, CraftDef, GraphicsMode, appsDir(), CraftInstall, CraftInstaller, CraftSettings (+23 more)

### Community 62 - "Browser"
Cohesion: 0.19
Nodes (4): Browser, num(), runOne(), DownloadEntry

### Community 64 - "Configuração base do TypeScript"
Cohesion: 0.10
Nodes (20): compilerOptions, allowImportingTsExtensions, erasableSyntaxOnly, exactOptionalPropertyTypes, forceConsistentCasingInFileNames, isolatedModules, lib, module (+12 more)

### Community 65 - "Dependências da CLI"
Cohesion: 0.10
Nodes (20): dependencies, @regente/adapters, @regente/protocol, @regente/skills, @regente/storage, description, devDependencies, @regente/daemon (+12 more)

### Community 66 - ".constructor"
Cohesion: 0.15
Nodes (4): AttachmentError, AttachmentStore, UiAttachment, attachmentDir()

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
Cohesion: 0.10
Nodes (23): DialogRule, realClock, PromptMatch, applyHumanInput(), submitsPrompt(), nextState(), PASSIVE_NOTIFICATIONS, SELF_TO_STATE (+15 more)

### Community 72 - "rpc.ts"
Cohesion: 0.08
Nodes (27): AttachmentInfo, AttachmentRef, DEFAULT_CAPABILITIES, Empty, EXIT_FOR_ERROR, FolderInfo, isMethodName(), METHOD_NAMES (+19 more)

### Community 73 - "ui-server.test.ts"
Cohesion: 0.27
Nodes (5): Client, connected(), ParamsOf, sockets, DaemonInfo

### Community 74 - "testkit/src/index.ts"
Cohesion: 0.23
Nodes (14): AskAction, DEFAULT_SCENARIO, isScenarioName(), resolveScenario(), Scenario, ScenarioName, SCENARIOS, FAKEAGENT_MAIN (+6 more)

### Community 75 - "bus.ts"
Cohesion: 0.05
Nodes (41): BusOptions, DEFAULT_MAX_QUEUE, DEFAULT_RATE_LIMIT, InboxQuery, RateLimit, ReplyInput, DEV, FORA (+33 more)

### Community 76 - "newId"
Cohesion: 0.11
Nodes (27): msg(), SendInput, HOSTILE, multi, single, Attachment, Body, createEnvelope() (+19 more)

### Community 77 - "PtySession"
Cohesion: 0.10
Nodes (4): forceKill(), PtyProcess, PtySession, RuntimeOptions

### Community 78 - "McpClient"
Cohesion: 0.18
Nodes (7): claudeMcpConfig(), McpClient, McpClientOptions, McpError, REGENTE_MCP_ENV_VARS, regenteMcpServer(), stillStarting()

### Community 79 - "android/agent.ts"
Cohesion: 0.18
Nodes (4): Adb, Reader, DeviceAgent, freePort()

### Community 80 - "cli.test.ts"
Cohesion: 0.14
Nodes (7): Result, craftParams(), cli(), CLI_MAIN, WS, GPU_CRASH_RULE, ExitCode

### Community 81 - "delivery.ts"
Cohesion: 0.19
Nodes (12): AUTOMATION_SENDER_PREFIX, INLINE_BODY_MAX_CHARS, ParsedHeader, renderCommand(), RenderedDelivery, renderHeader(), RenderOptions, sanitizeForPty() (+4 more)

### Community 82 - "storage/src/index.ts"
Cohesion: 0.08
Nodes (34): CANVAS_SCHEMA_VERSION, canvasFile, CanvasFileInput, Finite, Linkable, noteFile(), readNoteText(), removeNoteFile() (+26 more)

### Community 84 - "folders.ts"
Cohesion: 0.12
Nodes (13): ATTACHMENT_READ_MAX, AttachmentEvent, IMAGE, kindOf(), TEXT, FOLDER_LIST_MAX, FolderError, FolderEvent (+5 more)

### Community 85 - "AutomationNode.tsx"
Cohesion: 0.08
Nodes (42): AttachmentData, AttachmentFlowNode, AttachmentNode(), fileUrl(), formatSize(), AUTOMATION_H, AUTOMATION_W, AutomationData (+34 more)

### Community 86 - "mcp.ts"
Cohesion: 0.24
Nodes (7): McpCallResult, McpTool, CraftBackend, CraftTools, McpServeOptions, serveMcp(), CraftInfo

### Community 87 - "node-pty.ts"
Cohesion: 0.22
Nodes (4): NodePtyProcess, NodePtySpawnOptions, spawnNodePty(), usableCwd()

### Community 88 - "bench-daemon-cpu.ts"
Cohesion: 0.11
Nodes (14): BUSY, busyTimer, c0, c1, client, daemon, IDLE, ptys (+6 more)

### Community 89 - "Scripts npm"
Cohesion: 0.15
Nodes (13): scripts, build:cli, build:desktop, check, desktop, desktop:demo, lint, package (+5 more)

### Community 90 - "electron"
Cohesion: 0.18
Nodes (5): { app, BrowserWindow }, path, electron, DIR, SIZES

### Community 91 - "arrange.test.ts"
Cohesion: 0.36
Nodes (3): arrange(), ARRANGE_GAP, ArrangeItem

### Community 92 - "MdPanel.tsx"
Cohesion: 0.18
Nodes (13): listeners, toggleMdPanel(), useMdPanel(), Entry, fileName(), fmt(), folderOf(), GROUPS (+5 more)

### Community 93 - "ref_node_child_process"
Cohesion: 0.12
Nodes (10): CRAFT_MIN_PX, CraftWindowInfo, SCRIPT, agentEnv(), answerOnce(), cli(), CLI_MAIN, WS (+2 more)

### Community 94 - "Dependências do storage"
Cohesion: 0.17
Nodes (11): dependencies, @regente/protocol, zod, description, exports, @regente/protocol, zod, name (+3 more)

### Community 95 - "Dependências do testkit"
Cohesion: 0.17
Nodes (11): dependencies, node-pty, @regente/protocol, description, exports, node-pty, @regente/protocol, name (+3 more)

### Community 96 - "build-android-agent.ts"
Cohesion: 0.14
Nodes (12): sdkDir(), androidJar, jdks, OUT, platform, ROOT, sdk, sources (+4 more)

### Community 97 - ".#handle"
Cohesion: 0.05
Nodes (18): SessionState, ClientStatus, toUiMessage(), attachmentSize(), GuestConnection, hostName(), Invite, localAddresses() (+10 more)

### Community 98 - "cli/src/index.ts"
Cohesion: 0.27
Nodes (5): parseDuration(), USAGE, versionText(), PROTOCOL_VERSION, REGENTE_VERSION

### Community 99 - "session"
Cohesion: 0.22
Nodes (3): craftArm(), openCraft(), session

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
Nodes (24): RunResult, BrowserSession, downloadLine(), netLine(), PASSIVE, Point, problems(), readPage() (+16 more)

### Community 107 - "Icon"
Cohesion: 0.12
Nodes (34): ChatPanel(), ChatPanelProps, PairFilter, Icon(), IconName, PATHS, useSession(), Cursors() (+26 more)

### Community 108 - "Dependências das skills"
Cohesion: 0.25
Nodes (7): dependencies, description, exports, name, private, type, version

### Community 109 - "agent.test.ts"
Cohesion: 0.13
Nodes (11): renderDelivery(), AgentIO, Call, delivered(), DEV, LIDER, send(), setup() (+3 more)

### Community 110 - "VaultPanel.tsx"
Cohesion: 0.21
Nodes (12): md, renderVaultMarkdown(), splitFrontmatter(), wikilink, WikiToken, fmtDate(), FOLDER_LABEL, pageName() (+4 more)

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

### Community 117 - "ApiContext"
Cohesion: 0.14
Nodes (4): ApiContext, callerFor(), dispatch(), resultResponse()

### Community 120 - "workspace-index.ts"
Cohesion: 0.23
Nodes (7): WorkspaceId, atomicWriteAsync(), readWorkspaceIndex(), serializeWorkspaceIndex(), WorkspaceIndex, workspaceIndexFile(), writeWorkspaceIndex()

### Community 123 - "bus.property.test.ts"
Cohesion: 0.15
Nodes (11): BusEvent, HUMAN, idx, NODES, Op, opArb, ops, pick (+3 more)

### Community 124 - "daemon/src/main.ts"
Cohesion: 0.25
Nodes (8): android, browsers, defaultWorkspace(), FAKEAGENT_PROFILE, isAlive(), main(), runningDaemon(), regenteHome()

### Community 125 - "build-cli.ts"
Cohesion: 0.07
Nodes (24): EXE, FAKEAGENT, REPO, esbuild, postject, BLOB, BUNDLE, bundleSha (+16 more)

### Community 126 - "persist.ts"
Cohesion: 0.33
Nodes (5): openBus(), OpenedBus, persistTo(), parseThreadFile(), ThreadLog

### Community 127 - "update-skill-catalog.ts"
Cohesion: 0.17
Nodes (10): collected, headers, json(), OUT, ranked, REPO_ROOT, repos, Source (+2 more)

### Community 128 - "input.ts"
Cohesion: 0.19
Nodes (10): AgentOptions, AgentState, burst(), CliResult, SPINNER, InputEvent, InputParser, partialSuffix() (+2 more)

### Community 129 - "ref_node_fs"
Cohesion: 0.06
Nodes (31): ADB_PORT, AdbStream, AGENT_IDLE_MS, decodeXml(), parseUiXml(), fixAppShortcuts(), links(), shortcutDirs() (+23 more)

### Community 130 - "demo-daemon.ts"
Cohesion: 0.25
Nodes (7): daemon, exe, PROFILE, ROOT, rootArg, stop(), ws

## Ambiguous Edges - Review These
- `graphify usage rules for Claude` → `Regente README (requirements, commands, structure)`  [AMBIGUOUS]
  CLAUDE.md · relation: conceptually_related_to

## Knowledge Gaps
- **75 isolated node(s):** `@regente/protocol`, `@xterm/addon-fit`, `@xterm/addon-unicode11`, `@xterm/xterm`, `@xyflow/react` (+70 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1144 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **15 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `vitest` connect `ref_node_fs` to `UiClient`, `input.ts`, `App.tsx`, `perf.ts`, `skills-store.ts`, `daemon-process.ts`, `Screenshot.tsx`, `share.test.ts`, `Comandos do Android`, `FakePty`, `ui.ts`, `agent-md.ts`, `Automações (rotinas)`, `self-update.ts`, `protocol/src/team.ts`, `Bloco dos editores (CraftNode)`, `Imagens do SDK Android`, `adapters/src/index.ts`, `Atualização automática`, `protocol/src/index.ts`, `vault.ts`, `desktop.e2e.test.ts`, `locate.ts`, `NdjsonDecoder`, `daemon/src/index.ts`, `runtime.test.ts`, `SkillLibrary`, `daemon/src/team.test.ts`, `TerminalNode.tsx`, `Pacote raiz`, `runtime.ts`, `rpc.ts`, `ui-server.test.ts`, `bus.ts`, `newId`, `cli.test.ts`, `storage/src/index.ts`, `arrange.test.ts`, `ref_node_child_process`, `cli/src/index.ts`, `PtyBatcher`, `browser/commands.ts`, `agent.test.ts`, `downloads.ts`, `bus.property.test.ts`, `build-cli.ts`?**
  _High betweenness centrality (0.071) - this node is a cross-community bridge._
- **What connects `@regente/protocol`, `@xterm/addon-fit`, `@xterm/addon-unicode11` to the rest of the system?**
  _75 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `UiClient` be split into smaller, more focused modules?**
  _Cohesion score 0.10084033613445378 - nodes in this community are weakly interconnected._
- **Why does `Daemon` connect `Daemon` to `UiClient`, `ref_node_fs`, `daemon.ts`, `demo-daemon.ts`, `.removeWorkspace`, `.stop`, `host.ts`, `Envelope e envio do barramento`, `.addNode`, `share.test.ts`, `FakePty`, `RemoteLink`, `portals.ts`, `Automações (rotinas)`, `NodeRuntime`, `adapters/src/index.ts`, `.trashItem`, `template-file.ts`, `PortalStore`, `daemon/src/index.ts`, `UiConnection`, `NoteStore`, `SkillLibrary`, `daemon/src/team.test.ts`, `CraftStore`, `.constructor`, `ui-server.test.ts`, `bus.ts`, `cli.test.ts`, `bench-daemon-cpu.ts`, `ref_node_child_process`, `.#handle`, `ApiContext`, `workspace-index.ts`, `daemon/src/main.ts`, `build-cli.ts`?**
  _High betweenness centrality (0.038) - this node is a cross-community bridge._
- **Should `daemon.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.1053763440860215 - nodes in this community are weakly interconnected._
- **Why does `ws` connect `Dependências do daemon` to `ui-server.test.ts`, `host.ts`, `share.test.ts`, `UiConnection`?**
  _High betweenness centrality (0.025) - this node is a cross-community bridge._

### Low-confidence Hints
_AMBIGUOUS edges — the extractor was unsure. Verify before acting on these._

- **What is the exact relationship between `graphify usage rules for Claude` and `Regente README (requirements, commands, structure)`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._