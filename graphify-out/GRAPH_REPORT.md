# Graph Report - Maestri  (2026-11-30)

## Corpus Check
- 270 files · ~299,303 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 7 file(s) not represented in the graph (top: (none) 4, .dex 1, .ico 1)

## Summary
- 3592 nodes · 9263 edges · 132 communities (116 shown, 16 thin omitted)
- Extraction: 94% EXTRACTED · 6% INFERRED · 0% AMBIGUOUS · INFERRED: 530 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `8204ad83`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- client.test.ts
- mcp.ts
- rpc.ts
- adapters/src/index.ts
- android/agent.ts
- skills-store.ts
- Sessão da tela e bloco Android
- Espelho de tela e PTY
- pty/manager.ts
- daemon.ts
- host.ts
- PortalLayer.tsx
- Screenshot.tsx
- Documentos de plano e arquitetura
- Daemon
- Envelope e envio do barramento
- AndroidManager
- src/client.ts
- App.tsx
- Comandos do Android
- delivery.ts
- Workspaces remotos (convidado)
- ui.ts
- Dependências do app desktop
- agent-md.ts
- dispatch.ts
- android.ts
- Automações (rotinas)
- src/commands.ts
- NodeRuntime
- self-update.ts
- protocol/src/team.ts
- FakeAgent
- Bloco dos editores (CraftNode)
- Imagens do SDK Android
- Processo principal e bandeja
- client.test.ts
- Atualização automática
- Icon
- attachments.ts
- vault.ts
- PtySession
- Dependências do daemon
- TeamProposal.tsx
- desktop.e2e.test.ts
- Agente Java do Android
- Página de navegador (CDP)
- Visão do portal no Electron
- session
- Empacotamento do desktop
- .removeWorkspace
- NdjsonDecoder
- ref_react
- newId
- browser/commands.ts
- UiConnection
- Loja de notas
- skills/src/index.ts
- Publicação de versões
- portals.ts
- Composer e menções
- CraftStore
- Browser
- Janela dos editores (Catcher)
- Configuração base do TypeScript
- Dependências da CLI
- AttachmentStore
- Dependências do protótipo L0
- Navegador falso de teste
- Pacote raiz
- Dependências de desenvolvimento
- runtime.ts
- session
- src/model.test.ts
- bus.property.test.ts
- bus.ts
- .addNode
- bus.test.ts
- testkit/src/index.ts
- ref_node_fs
- daemon/src/index.ts
- thread-log.ts
- storage/src/index.ts
- electron
- update-skill-catalog.ts
- AndroidNode.tsx
- FakePty
- build-desktop.ts
- stub-cli.ts
- Scripts npm
- cli/src/index.ts
- agent.test.ts
- dependencies
- daemon-process.ts
- Dependências do storage
- Dependências do testkit
- build-android-agent.ts
- .#handle
- share.test.ts
- StaticDirectory
- ref_xyflow_react
- Configuração TS do renderer
- Dependências dos adaptadores
- Dependências do protocolo
- daemon.ts
- BrowserManager
- PtyHarness
- NoteNode.tsx
- Dependências das skills
- eslint.config.js
- engines
- Ícone e mascote do Regente
- tsconfig raiz
- Ícone do PhotoCraft
- daemon/src/main.ts
- Ícone do FilmCraft
- Tela de abertura (splash)
- PtyBatcher
- Tipos de CSS
- ApiContext
- Tipos do postject
- server.ts
- floors.ts
- mcp.test.ts
- workspace-index.ts
- trayMenu
- input.ts
- .handle
- fakeagent/agent.ts
- protocol/src/index.ts

## God Nodes (most connected - your core abstractions)
1. `Daemon` - 181 edges
2. `vitest` - 71 edges
3. `Shell()` - 61 edges
4. `MessageBus` - 60 edges
5. `Icon()` - 47 edges
6. `newId()` - 47 edges
7. `AndroidManager` - 43 edges
8. `session` - 43 edges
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

## Communities (132 total, 16 thin omitted)

### Community 0 - "client.test.ts"
Cohesion: 0.17
Nodes (4): SocketLike, client(), UiClient, UiRpcError

### Community 1 - "mcp.ts"
Cohesion: 0.24
Nodes (7): McpCallResult, McpTool, CraftBackend, CraftTools, McpServeOptions, serveMcp(), CraftInfo

### Community 2 - "rpc.ts"
Cohesion: 0.07
Nodes (34): dispatch(), AttachmentInfo, AttachmentRef, buildRequest(), Capability, DEFAULT_CAPABILITIES, Empty, errorResponse (+26 more)

### Community 3 - "adapters/src/index.ts"
Cohesion: 0.06
Nodes (59): CLAUDE_CODE_PROFILE, CLAUDE_HOOK_EVENTS, claudeArgs(), ClaudeArgsOptions, claudeEnv(), claudeProjectKey(), claudeSettings(), ClaudeSettingsOptions (+51 more)

### Community 4 - "android/agent.ts"
Cohesion: 0.12
Nodes (10): Adb, ADB_PORT, AdbStream, Reader, AGENT_IDLE_MS, decodeXml(), DeviceAgent, freePort() (+2 more)

### Community 5 - "skills-store.ts"
Cohesion: 0.06
Nodes (62): AgentModelButton(), choosesModel(), CLAUDE_MODELS, CODEX_EFFORTS, effortLabel(), EFFORTS, modelLabel(), ModelPicker() (+54 more)

### Community 6 - "Sessão da tela e bloco Android"
Cohesion: 0.04
Nodes (10): PortalRunner, PtySink, Queued, REMOVALS, SessionState, Window, ClientStatus, Connection (+2 more)

### Community 7 - "Espelho de tela e PTY"
Cohesion: 0.09
Nodes (5): draftOf(), joinCells(), ScreenMirror, screen(), idlePrompt()

### Community 8 - "pty/manager.ts"
Cohesion: 0.12
Nodes (16): AddNodeInput, buildNodeEnv(), Env, NodeIdentity, ADR-0001, nodePtySpawner, PtyManager, PtyManagerOptions (+8 more)

### Community 9 - "daemon.ts"
Cohesion: 0.03
Nodes (17): ADR-0001, close(), running, ws, CraftCommand, ATTACHMENT_SIZE, AUTO_COMPACT_DEFAULT, claudeSessionExists() (+9 more)

### Community 10 - "host.ts"
Cohesion: 0.05
Nodes (33): Pending, ATTACHMENT_SIZE, Invite, Json, Tagged, ADR-0002, AgentJoin, AgentLeave (+25 more)

### Community 11 - "PortalLayer.tsx"
Cohesion: 0.07
Nodes (33): emit(), EMPTY, folderPicked, listeners, noticeTimers, onDownloadFolder(), portalOfContents(), portalUi (+25 more)

### Community 12 - "Screenshot.tsx"
Cohesion: 0.07
Nodes (53): linkInBox(), DrawCapture(), DrawingLayer(), freehand(), Shape, sharpShot(), capture(), COLORS (+45 more)

### Community 13 - "Documentos de plano e arquitetura"
Cohesion: 0.06
Nodes (36): CI check job (Windows/Ubuntu/macOS matrix), Renderer index.html (CSP, #root, app.js), graphify usage rules for Claude, ADR-002: share a live workspace (C6), Guest Claude as remote external node (addExternalNode), ADR-001: how agents communicate in Regente, Claude Code hooks for state (SessionStart, UserPromptSubmit, Stop, Notification), Inferred reply fallback (last_assistant_message, inferred:true) (+28 more)

### Community 14 - "Daemon"
Cohesion: 0.05
Nodes (11): startDaemon(), open(), NodeInfo, RpcServer, open(), Daemon, installSpec(), isClaude() (+3 more)

### Community 15 - "Envelope e envio do barramento"
Cohesion: 0.14
Nodes (8): MessageBus, participantKey(), execute(), deliver(), BusError, start(), Envelope, isTerminal()

### Community 16 - "AndroidManager"
Cohesion: 0.10
Nodes (5): AndroidManager, alive(), killTree(), touch(), Emulator

### Community 17 - "src/client.ts"
Cohesion: 0.12
Nodes (9): Identity, Pending, newToken(), Principal, same(), ADR-0001, DaemonInfo, Auth (+1 more)

### Community 18 - "App.tsx"
Cohesion: 0.05
Nodes (65): ATTACHMENT_SIZE, CanvasNode, edgeTypes, FIT, keepNode(), NO_DRAWINGS, nodeTypes, NONE (+57 more)

### Community 19 - "Comandos do Android"
Cohesion: 0.09
Nodes (31): UiNode, APP_ALIASES, CHANGE_WAIT_MS, Device, DeviceSession, findApp(), IMAGE_MARK(), KEYS (+23 more)

### Community 20 - "delivery.ts"
Cohesion: 0.16
Nodes (14): deliverUntilEnter(), AUTOMATION_SENDER_PREFIX, INLINE_BODY_MAX_CHARS, ParsedHeader, renderDelivery(), RenderedDelivery, renderHeader(), RenderOptions (+6 more)

### Community 21 - "Workspaces remotos (convidado)"
Cohesion: 0.08
Nodes (8): safeFileName(), RemoteLink, RemoteShares, ShareNotification, ShareSnapshot, Invite, UiNode, UiWorkspace

### Community 22 - "ui.ts"
Cohesion: 0.09
Nodes (27): AttachmentId, AutomationId, ConnectionId, CraftId, FolderId, ID_PREFIXES, IdKind, idTime() (+19 more)

### Community 23 - "Dependências do app desktop"
Cohesion: 0.04
Nodes (44): dependencies, @grpc/grpc-js, @grpc/proto-loader, marked, node-pty, perfect-freehand, react, react-dom (+36 more)

### Community 24 - "agent-md.ts"
Cohesion: 0.16
Nodes (20): agentRulesDir(), ancestors(), running, ws, importsOf(), isFile(), isLazyRule(), listAgentMd() (+12 more)

### Community 25 - "dispatch.ts"
Cohesion: 0.07
Nodes (17): ALL_CAPABILITIES, Caller, callerFor(), canUseNote(), clip(), Handler, HANDLERS, interruptAllowed() (+9 more)

### Community 26 - "android.ts"
Cohesion: 0.10
Nodes (33): AndroidFrame, androidVersion(), AvdEntry, BootKind, Client, avdHome(), AvdInfo, consoleCommand() (+25 more)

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
Nodes (27): previewGraph(), ProposalCard(), NoteTitle, AgentRef, checkTeamSpec(), CraftRef, ExistingRef, isExistingRef() (+19 more)

### Community 33 - "Bloco dos editores (CraftNode)"
Cohesion: 0.09
Nodes (28): Attached, attachQueue, attachScreen(), blankAsked, CAPTURE, CRAFT_ABOUT, CRAFT_H, CRAFT_HEAD (+20 more)

### Community 34 - "Imagens do SDK Android"
Cohesion: 0.13
Nodes (28): createPhone(), PHONE_SPEC, phoneConfig(), phoneDir(), phoneExists(), PhoneSpec, REGENTE_PHONE, WARM_MARK (+20 more)

### Community 35 - "Processo principal e bandeja"
Cohesion: 0.08
Nodes (25): AndroidInput, android, browsers, craftAnchor(), craftLog(), craftWatched, craftWindows, createSplash() (+17 more)

### Community 36 - "client.test.ts"
Cohesion: 0.13
Nodes (14): Pending, SocketFactory, clients, daemons, UiClientOptions, HUMAN_METHODS, isAllowedOrigin(), Json (+6 more)

### Community 37 - "Atualização automática"
Cohesion: 0.11
Nodes (28): splashProgress(), splashStatus(), startUpdateWatch(), updateBeforeStart(), updateConfig(), blobPath(), changedFiles(), downloadFiles() (+20 more)

### Community 38 - "Icon"
Cohesion: 0.11
Nodes (35): ChatPanel(), ChatPanelProps, PairFilter, craftIcon(), CraftPage(), CraftPanel(), Icon(), IconName (+27 more)

### Community 39 - "attachments.ts"
Cohesion: 0.17
Nodes (9): ATTACHMENT_READ_MAX, FOLDER_LIST_MAX, FolderError, FolderEvent, folderName(), FolderStore, listFolder(), FolderFile (+1 more)

### Community 40 - "vault.ts"
Cohesion: 0.08
Nodes (34): md, renderVaultMarkdown(), splitFrontmatter(), wikilink, WikiToken, fmtDate(), Folder, FOLDER_LABEL (+26 more)

### Community 41 - "PtySession"
Cohesion: 0.10
Nodes (6): forceKill(), Listener, PtyExitInfo, PtyProcess, PtySession, RuntimeOptions

### Community 42 - "Dependências do daemon"
Cohesion: 0.11
Nodes (18): description, devDependencies, @regente/testkit, @types/ws, exports, ./testing, node-pty, @regente/adapters (+10 more)

### Community 43 - "TeamProposal.tsx"
Cohesion: 0.11
Nodes (13): CanvasNow, CRAFT_TITLE, edgeTypes, Mark, markClass(), markLabel(), nodeTypes, PRESET_LABEL (+5 more)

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
Cohesion: 0.12
Nodes (19): activePairs(), between(), clip(), describeNode(), FAILED, gridShape(), KIND_LABEL, MessageLog (+11 more)

### Community 49 - "Empacotamento do desktop"
Cohesion: 0.11
Nodes (17): APP, appDir, build, cli, commit, electronDir, files, manifest (+9 more)

### Community 50 - ".removeWorkspace"
Cohesion: 0.15
Nodes (4): PortalStore, titleFor(), PortalDevice, UiPortal

### Community 51 - "NdjsonDecoder"
Cohesion: 0.23
Nodes (6): DecodedFrame, DEFAULT_MAX_FRAME_CHARS, encodeFrame(), NdjsonDecoder, parse(), enc

### Community 52 - "ref_react"
Cohesion: 0.10
Nodes (24): AUTOMATION_H, AUTOMATION_W, AutomationData, AutomationFlowNode, AutomationForm(), AutomationNode(), clock(), describeAutomation() (+16 more)

### Community 53 - "newId"
Cohesion: 0.14
Nodes (22): HOSTILE, multi, single, Body, createEnvelope(), HumanRef, LIMITS, MessageKind (+14 more)

### Community 54 - "browser/commands.ts"
Cohesion: 0.13
Nodes (24): RunResult, BrowserSession, downloadLine(), netLine(), PASSIVE, Point, problems(), readPage() (+16 more)

### Community 55 - "UiConnection"
Cohesion: 0.17
Nodes (5): toUiConnections(), toUiNode(), UiConnection, UiServer, UiMethod

### Community 56 - "Loja de notas"
Cohesion: 0.21
Nodes (4): NoteError, NoteStore, NoteImage, UiNote

### Community 57 - "skills/src/index.ts"
Cohesion: 0.06
Nodes (51): GITHUB, Manifest, parseFrontmatter(), RepoHit, safeRel(), sha256(), SkillDetail, SkillFile (+43 more)

### Community 58 - "Publicação de versões"
Cohesion: 0.09
Nodes (18): args, auth, body, DIST, FileEntry, have, keep, key (+10 more)

### Community 59 - "portals.ts"
Cohesion: 0.18
Nodes (5): PortalBroker, PortalEvent, PortalReply, Sink, PortalCommand

### Community 60 - "Composer e menções"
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
Cohesion: 0.11
Nodes (18): dependencies, @regente/adapters, @regente/protocol, @regente/storage, description, devDependencies, @regente/daemon, @regente/testkit (+10 more)

### Community 66 - "AttachmentStore"
Cohesion: 0.14
Nodes (10): AttachmentError, AttachmentEvent, AttachmentStore, IMAGE, kindOf(), TEXT, ATTACHMENT_MAX_BYTES, AttachmentKind (+2 more)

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

### Community 72 - "session"
Cohesion: 0.19
Nodes (3): craftArm(), openCraft(), session

### Community 73 - "src/model.test.ts"
Cohesion: 0.16
Nodes (6): running, ws, NodePtyProcess, NodePtySpawnOptions, spawnNodePty(), usableCwd()

### Community 74 - "bus.property.test.ts"
Cohesion: 0.12
Nodes (15): BusEvent, HUMAN, idx, NODES, Op, opArb, ops, pick (+7 more)

### Community 75 - "bus.ts"
Cohesion: 0.06
Nodes (26): BusOptions, DEFAULT_MAX_QUEUE, DEFAULT_RATE_LIMIT, InboxQuery, RateLimit, ReplyInput, SendInput, ThreadInfo (+18 more)

### Community 77 - "bus.test.ts"
Cohesion: 0.08
Nodes (23): DEV, FORA, HUMAN, LIDER, open(), QA, REV, setup() (+15 more)

### Community 78 - "testkit/src/index.ts"
Cohesion: 0.23
Nodes (14): AskAction, DEFAULT_SCENARIO, isScenarioName(), resolveScenario(), Scenario, ScenarioName, SCENARIOS, FAKEAGENT_MAIN (+6 more)

### Community 79 - "ref_node_fs"
Cohesion: 0.05
Nodes (26): CRAFT_MIN_PX, CraftWindowInfo, SCRIPT, dirs, servers, dirs, Call, findSessionFile() (+18 more)

### Community 80 - "daemon/src/index.ts"
Cohesion: 0.13
Nodes (18): AddClaudeCodeInput, ExtraPreset, NodeNameTaken, CHECK_DEFAULT_LINES, CHECK_MAX_LINES, CheckOptions, checkScreen(), REDACTED (+10 more)

### Community 81 - "thread-log.ts"
Cohesion: 0.10
Nodes (18): safeSegment(), threadFile(), workspaceDir(), LoadResult, MessageLine, parseThreadFile(), Participant, ReadLine (+10 more)

### Community 82 - "storage/src/index.ts"
Cohesion: 0.06
Nodes (39): NoteEvent, NOTE_MAX_CHARS, atomicWriteAsync(), CANVAS_SCHEMA_VERSION, canvasFile, CanvasFileInput, Finite, Linkable (+31 more)

### Community 83 - "electron"
Cohesion: 0.40
Nodes (3): { app, BrowserWindow }, path, electron

### Community 84 - "update-skill-catalog.ts"
Cohesion: 0.10
Nodes (16): app(), FAKE_CRAFT, FAKE_CRAFT_WINDOW, log(), mcp(), TOOLS, collected, headers (+8 more)

### Community 85 - "AndroidNode.tsx"
Cohesion: 0.07
Nodes (46): ANDROID_H, ANDROID_W, AndroidNode(), deviceLabel(), gb(), KEYS, mb(), PerfPopover() (+38 more)

### Community 86 - "FakePty"
Cohesion: 0.07
Nodes (22): Client, connected(), ParamsOf, sockets, start(), start(), FakePty, SpawnerOptions (+14 more)

### Community 87 - "build-desktop.ts"
Cohesion: 0.11
Nodes (13): cases, ELECTRON, out, ZOOMS, esbuild, APP, args, CLI (+5 more)

### Community 88 - "stub-cli.ts"
Cohesion: 0.83
Nodes (3): json(), main(), readStdin()

### Community 89 - "Scripts npm"
Cohesion: 0.15
Nodes (13): scripts, build:cli, build:desktop, check, desktop, desktop:demo, lint, package (+5 more)

### Community 90 - "cli/src/index.ts"
Cohesion: 0.23
Nodes (7): Env, CliIO, parseDuration(), USAGE, versionText(), PROTOCOL_VERSION, REGENTE_VERSION

### Community 91 - "agent.test.ts"
Cohesion: 0.15
Nodes (8): Call, DEV, LIDER, setup(), WS, DEV, LIDER, WS

### Community 92 - "dependencies"
Cohesion: 0.20
Nodes (10): dependencies, node-pty, @regente/adapters, @regente/protocol, @regente/skills, @regente/storage, ws, @xterm/addon-serialize (+2 more)

### Community 93 - "daemon-process.ts"
Cohesion: 0.17
Nodes (10): Connection, DaemonSupervisor, isAlive(), readUiConnection(), SupervisorOptions, MAIN, REPO, supervisor() (+2 more)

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
Cohesion: 0.06
Nodes (10): toUiMessage(), attachmentSize(), GuestConnection, hostName(), localAddresses(), publicWorkspace(), Refused, ShareHost (+2 more)

### Community 98 - "share.test.ts"
Cohesion: 0.21
Nodes (8): Client, daemons, pair(), ParamsOf, roots, sockets, start(), ws

### Community 100 - "ref_xyflow_react"
Cohesion: 0.17
Nodes (8): App(), DARK, initTheme(), LIGHT, listeners, setTheme(), Theme, useTheme()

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
Cohesion: 0.10
Nodes (11): Apply, Sink, TeamBroker, TeamError, TeamResult, running, ws, MAESTRO_CAPABILITIES (+3 more)

### Community 107 - "NoteNode.tsx"
Cohesion: 0.40
Nodes (9): addToNote(), imageFiles(), isImageName(), nameOf(), pathOfImage(), toBase64(), NoteData, NoteFlowNode (+1 more)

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

### Community 114 - "daemon/src/main.ts"
Cohesion: 0.25
Nodes (8): defaultWorkspace(), FAKEAGENT_PROFILE, isAlive(), main(), runningDaemon(), WorkspaceId, daemonInfoFile(), runDir()

### Community 115 - "Ícone do FilmCraft"
Cohesion: 0.67
Nodes (3): Regente Criacao catalog, FilmCraft video editor, FilmCraft App Icon (engraved owl on purple)

### Community 116 - "Tela de abertura (splash)"
Cohesion: 0.67
Nodes (3): Splash screen (H17), window.setProgress (H23 download progress), window.setStatus

### Community 117 - "PtyBatcher"
Cohesion: 0.24
Nodes (5): PTY_BATCH_DELAY_MS, PTY_BATCH_MAX_BYTES, PtyBatcher, PtyBatchOptions, batcher()

### Community 123 - "server.ts"
Cohesion: 0.22
Nodes (3): defaultSocketPath(), UiFailure, RpcErrorCode

### Community 124 - "floors.ts"
Cohesion: 0.42
Nodes (8): branchExists(), createFloor(), floorDirty(), FloorError, floorRepo(), git(), removeFloor(), slugify()

### Community 125 - "mcp.test.ts"
Cohesion: 0.22
Nodes (4): cli(), CLI_MAIN, WS, GPU_CRASH_RULE

### Community 126 - "workspace-index.ts"
Cohesion: 0.39
Nodes (6): atomicWrite(), readWorkspaceIndex(), serializeWorkspaceIndex(), WorkspaceIndex, workspaceIndexFile(), writeWorkspaceIndex()

### Community 127 - "trayMenu"
Cohesion: 0.43
Nodes (7): busyAgents(), createTray(), quitFromTray(), refreshTray(), restartToUpdate(), showWindow(), trayMenu()

### Community 128 - "input.ts"
Cohesion: 0.29
Nodes (6): send(), InputEvent, InputParser, partialSuffix(), readEscape(), parse()

### Community 129 - ".handle"
Cohesion: 0.21
Nodes (7): DownloadHooks, fileIn(), freePath(), listDownloads(), PortalDownloads, safeName(), dirs

### Community 133 - "fakeagent/agent.ts"
Cohesion: 0.15
Nodes (10): AgentIO, AgentOptions, AgentState, burst(), CliResult, SPINNER, argValue(), commandFor() (+2 more)

### Community 136 - "protocol/src/index.ts"
Cohesion: 0.13
Nodes (11): EXE, FAKEAGENT, REPO, agentEnv(), answerOnce(), cli(), CLI_MAIN, Result (+3 more)

## Ambiguous Edges - Review These
- `graphify usage rules for Claude` → `Regente README (requirements, commands, structure)`  [AMBIGUOUS]
  CLAUDE.md · relation: conceptually_related_to

## Knowledge Gaps
- **74 isolated node(s):** `ADR-0001`, `ADR-0002`, `ADR-0002`, `../../tsconfig.base.json`, `@regente/protocol` (+69 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1191 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **16 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Daemon` connect `Daemon` to `rpc.ts`, `adapters/src/index.ts`, `protocol/src/index.ts`, `daemon.ts`, `pty/manager.ts`, `host.ts`, `Envelope e envio do barramento`, `Workspaces remotos (convidado)`, `agent-md.ts`, `Automações (rotinas)`, `NodeRuntime`, `client.test.ts`, `.removeWorkspace`, `UiConnection`, `Loja de notas`, `skills/src/index.ts`, `CraftStore`, `AttachmentStore`, `src/model.test.ts`, `.addNode`, `ref_node_fs`, `daemon/src/index.ts`, `FakePty`, `.#handle`, `share.test.ts`, `StaticDirectory`, `daemon.ts`, `daemon/src/main.ts`, `ApiContext`, `floors.ts`, `mcp.test.ts`?**
  _High betweenness centrality (0.078) - this node is a cross-community bridge._
- **What connects `ADR-0001`, `ADR-0002`, `ADR-0002` to the rest of the system?**
  _74 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `rpc.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.06685633001422475 - nodes in this community are weakly interconnected._
- **Why does `vitest` connect `ref_node_fs` to `input.ts`, `.handle`, `rpc.ts`, `adapters/src/index.ts`, `android/agent.ts`, `skills-store.ts`, `protocol/src/index.ts`, `daemon.ts`, `pty/manager.ts`, `Screenshot.tsx`, `App.tsx`, `Comandos do Android`, `ui.ts`, `agent-md.ts`, `android.ts`, `Automações (rotinas)`, `self-update.ts`, `protocol/src/team.ts`, `Bloco dos editores (CraftNode)`, `Imagens do SDK Android`, `client.test.ts`, `Atualização automática`, `vault.ts`, `desktop.e2e.test.ts`, `session`, `NdjsonDecoder`, `newId`, `browser/commands.ts`, `skills/src/index.ts`, `Composer e menções`, `Pacote raiz`, `runtime.ts`, `src/model.test.ts`, `bus.property.test.ts`, `bus.ts`, `bus.test.ts`, `daemon/src/index.ts`, `thread-log.ts`, `storage/src/index.ts`, `FakePty`, `cli/src/index.ts`, `agent.test.ts`, `daemon-process.ts`, `share.test.ts`, `daemon.ts`, `PtyBatcher`, `mcp.test.ts`?**
  _High betweenness centrality (0.056) - this node is a cross-community bridge._
- **Should `adapters/src/index.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.05771604938271605 - nodes in this community are weakly interconnected._
- **Why does `electron` connect `electron` to `.handle`, `Processo principal e bandeja`, `Visão do portal no Electron`, `ref_node_fs`, `browser/commands.ts`, `Dependências do app desktop`, `android.ts`?**
  _High betweenness centrality (0.021) - this node is a cross-community bridge._

### Low-confidence Hints
_AMBIGUOUS edges — the extractor was unsure. Verify before acting on these._

- **What is the exact relationship between `graphify usage rules for Claude` and `Regente README (requirements, commands, structure)`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._