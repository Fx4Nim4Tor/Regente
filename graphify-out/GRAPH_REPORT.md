# Graph Report - Maestri  (2026-11-30)

## Corpus Check
- 270 files · ~298,415 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 7 file(s) not represented in the graph (top: (none) 4, .dex 1, .ico 1)

## Summary
- 3536 nodes · 9431 edges · 125 communities (107 shown, 18 thin omitted)
- Extraction: 94% EXTRACTED · 6% INFERRED · 0% AMBIGUOUS · INFERRED: 530 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `bfbdd346`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- client.test.ts
- mcp.ts
- .#handle
- adapters/src/index.ts
- Adb
- skills-store.ts
- Sessão da tela e bloco Android
- Espelho de tela e PTY
- .join
- packages_protocol_src_index_newid
- host.ts
- PortalLayer.tsx
- Screenshot.tsx
- Documentos de plano e arquitetura
- ui-server.ts
- Envelope e envio do barramento
- AndroidManager
- src/client.ts
- App.tsx
- Comandos do Android
- delivery.ts
- Workspaces remotos (convidado)
- ui.ts
- Dependências do app desktop
- Daemon
- dispatch.ts
- android.ts
- Automações (rotinas)
- src/commands.ts
- .exec
- self-update.ts
- protocol/src/team.ts
- FakeAgent
- Bloco dos editores (CraftNode)
- Imagens do SDK Android
- Processo principal e bandeja
- client.test.ts
- Atualização automática
- Placement.tsx
- attachments.ts
- vault.ts
- NodeRuntime e progresso de entrega
- Dependências do daemon
- dependencies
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
- page.ts
- UiConnection
- Loja de notas
- skills/src/index.ts
- Publicação de versões
- daemon.ts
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
- DeviceAgent
- FakePty
- arrange.test.ts
- bus.ts
- .addNode
- runtime.test.ts
- agent-md.ts
- ref_node_fs
- daemon/src/index.ts
- daemon/src/main.ts
- storage/src/index.ts
- render-icon.mjs
- update-skill-catalog.ts
- AndroidNode.tsx
- ref_node_child_process
- ui-server.test.ts
- stub-cli.ts
- Scripts npm
- cli/src/index.ts
- McpClient
- dependencies
- daemon-process.ts
- Dependências do storage
- Dependências do testkit
- devDependencies
- .#handle
- share.test.ts
- ref_xyflow_react
- Configuração TS do renderer
- Dependências dos adaptadores
- Dependências do protocolo
- daemon.ts
- BrowserManager
- testkit/src/index.ts
- Emulator
- Dependências das skills
- eslint.config.js
- engines
- Ícone e mascote do Regente
- tsconfig raiz
- Ícone do PhotoCraft
- Ícone do FilmCraft
- Tela de abertura (splash)
- PtyBatcher
- Tipos de CSS
- Tipos do postject
- input.ts
- .handle
- agent.test.ts
- cli.test.ts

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
- `msg()` --calls--> `newId()`  [EXTRACTED]
  apps/desktop/src/shared/model.test.ts → packages/protocol/src/ids.ts
- `launch()` --indirect_call--> `app()`  [INFERRED]
  e2e/desktop.e2e.test.ts → packages/testkit/src/fake-craft.ts
- `daemon` --calls--> `FakePty`  [EXTRACTED]
  scripts/bench-daemon-cpu.ts → packages/daemon/src/pty/fake-pty.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **ask/reply delivery flow (CLI -> daemon bus -> safe PTY injection -> hooks -> reply)** — plano_regente_cli, plano_message_bus, plano_delivery_rule, plano_node_state_machine, docs_adr_adr_001_comunicacao_entre_agentes_claude_hooks, plano_pty_manager [EXTRACTED 1.00]
- **Canvas terminal rendering approach (xyflow frame + overlay xterm + clip-path)** — docs_plano_layout_canvas_xyflow_canvas, docs_plano_layout_canvas_overlay_terminal_layer, docs_plano_layout_canvas_clip_path_overlap, proto_l0_index_page [EXTRACTED 1.00]
- **Live share security model (TLS-PSK invite, roles, external node, connection-as-permission)** — docs_adr_002_compartilhar_tls_psk_invite, docs_adr_002_compartilhar_roles, docs_adr_002_compartilhar_guest_claude_external_node, docs_plano_layout_canvas_l3_connections_as_permission [INFERRED 0.85]

## Communities (125 total, 18 thin omitted)

### Community 0 - "client.test.ts"
Cohesion: 0.16
Nodes (4): SocketLike, client(), UiClient, UiRpcError

### Community 1 - "mcp.ts"
Cohesion: 0.25
Nodes (6): McpTool, CraftBackend, CraftTools, McpServeOptions, serveMcp(), CraftInfo

### Community 2 - ".#handle"
Cohesion: 0.11
Nodes (5): hostName(), localAddresses(), ShareHost, PresenceView, ShareStatus

### Community 3 - "adapters/src/index.ts"
Cohesion: 0.09
Nodes (49): CLAUDE_CODE_PROFILE, CLAUDE_HOOK_EVENTS, claudeArgs(), ClaudeArgsOptions, claudeEnv(), claudeProjectKey(), claudeSettings(), ClaudeSettingsOptions (+41 more)

### Community 5 - "skills-store.ts"
Cohesion: 0.07
Nodes (54): bodyRect(), CanvasNode, FOOT_H, grow(), HEAD_H, MIN_H, MIN_W, NODE_H (+46 more)

### Community 6 - "Sessão da tela e bloco Android"
Cohesion: 0.03
Nodes (43): ANDROID_H, ANDROID_W, AndroidNode(), deviceLabel(), gb(), KEYS, mb(), PerfPopover() (+35 more)

### Community 7 - "Espelho de tela e PTY"
Cohesion: 0.06
Nodes (8): draftOf(), joinCells(), ScreenMirror, screen(), idlePrompt(), forceKill(), PtyGoneError, PtySession

### Community 9 - "packages_protocol_src_index_newid"
Cohesion: 0.11
Nodes (14): open(), running, ws, open(), running, ws, COMPACT_FOCUS, CANVAS_SCHEMA_VERSION (+6 more)

### Community 10 - "host.ts"
Cohesion: 0.05
Nodes (29): Pending, ATTACHMENT_SIZE, Json, Tagged, ADR-0002, AgentJoin, AgentLeave, AgentPty (+21 more)

### Community 11 - "PortalLayer.tsx"
Cohesion: 0.06
Nodes (37): emit(), EMPTY, folderPicked, listeners, noticeTimers, onDownloadFolder(), portalOfContents(), portalUi (+29 more)

### Community 12 - "Screenshot.tsx"
Cohesion: 0.08
Nodes (50): linkInBox(), DrawCapture(), DrawingLayer(), freehand(), Shape, sharpShot(), capture(), COLORS (+42 more)

### Community 13 - "Documentos de plano e arquitetura"
Cohesion: 0.06
Nodes (36): CI check job (Windows/Ubuntu/macOS matrix), Renderer index.html (CSP, #root, app.js), graphify usage rules for Claude, ADR-002: share a live workspace (C6), Guest Claude as remote external node (addExternalNode), ADR-001: how agents communicate in Regente, Claude Code hooks for state (SessionStart, UserPromptSubmit, Stop, Notification), Inferred reply fallback (last_assistant_message, inferred:true) (+28 more)

### Community 14 - "ui-server.ts"
Cohesion: 0.15
Nodes (6): HUMAN_METHODS, isAllowedOrigin(), Json, LOCAL, UiServer, UiParams

### Community 15 - "Envelope e envio do barramento"
Cohesion: 0.13
Nodes (8): MessageBus, participantKey(), execute(), deliver(), BusError, OpenedBus, Envelope, isTerminal()

### Community 16 - "AndroidManager"
Cohesion: 0.16
Nodes (5): AndroidManager, alive(), killTree(), gpuInUse(), isSoftwareGpu()

### Community 17 - "src/client.ts"
Cohesion: 0.13
Nodes (9): Identity, Pending, RpcClient, newToken(), Principal, same(), ADR-0001, Auth (+1 more)

### Community 18 - "App.tsx"
Cohesion: 0.07
Nodes (59): ATTACHMENT_SIZE, CanvasNode, edgeTypes, FIT, keepNode(), NO_DRAWINGS, nodeTypes, NONE (+51 more)

### Community 19 - "Comandos do Android"
Cohesion: 0.10
Nodes (31): UiDump, UiNode, APP_ALIASES, CHANGE_WAIT_MS, Device, DeviceSession, findApp(), KEYS (+23 more)

### Community 20 - "delivery.ts"
Cohesion: 0.17
Nodes (14): deliverUntilEnter(), AUTOMATION_SENDER_PREFIX, INLINE_BODY_MAX_CHARS, ParsedHeader, renderDelivery(), RenderedDelivery, renderHeader(), RenderOptions (+6 more)

### Community 21 - "Workspaces remotos (convidado)"
Cohesion: 0.09
Nodes (6): close(), RemoteLink, RemoteShares, ShareNotification, Invite, RemoteInfo

### Community 22 - "ui.ts"
Cohesion: 0.04
Nodes (69): Body, HumanRef, LIMITS, MessageKind, MessageStatus, NewEnvelopeInput, ReplyStatus, StatusEntry (+61 more)

### Community 23 - "Dependências do app desktop"
Cohesion: 0.09
Nodes (22): description, node-pty, react, react-dom, @regente/adapters, @regente/daemon, @regente/protocol, @regente/storage (+14 more)

### Community 24 - "Daemon"
Cohesion: 0.06
Nodes (10): MdEntry, MdPlace, claudeSessionExists(), Daemon, isClaude(), isDir(), roleText(), SessionUsage (+2 more)

### Community 25 - "dispatch.ts"
Cohesion: 0.04
Nodes (26): ALL_CAPABILITIES, ApiContext, Caller, callerFor(), canUseNote(), clip(), dispatch(), Handler (+18 more)

### Community 26 - "android.ts"
Cohesion: 0.06
Nodes (45): AndroidFrame, AndroidInput, androidVersion(), AvdEntry, BootKind, Client, AvdInfo, consoleCommand() (+37 more)

### Community 27 - "Automações (rotinas)"
Cohesion: 0.10
Nodes (14): AUTOMATION_DEFAULTS, AutomationDeps, AutomationEvent, AutomationStore, DEV, NAMES, QA, REV (+6 more)

### Community 28 - "src/commands.ts"
Cohesion: 0.11
Nodes (29): CliError, resolveIdentity(), ANDROID_COMMANDS, askBatch(), bodyText(), BROWSER_COMMANDS, Command, COMMANDS (+21 more)

### Community 30 - "self-update.ts"
Cohesion: 0.22
Nodes (7): inside(), realSwapDeps, selfUpdate(), swap(), SwapDeps, SwapPlan, dirs

### Community 31 - "protocol/src/team.ts"
Cohesion: 0.09
Nodes (27): previewGraph(), NoteTitle, AgentRef, checkTeamSpec(), CraftRef, ExistingRef, isExistingRef(), LinkEnd (+19 more)

### Community 32 - "FakeAgent"
Cohesion: 0.13
Nodes (5): AgentIO, burst(), FakeAgent, setup(), Scenario

### Community 33 - "Bloco dos editores (CraftNode)"
Cohesion: 0.08
Nodes (33): Attached, attachQueue, attachScreen(), blankAsked, CAPTURE, CRAFT_ABOUT, CRAFT_H, CRAFT_HEAD (+25 more)

### Community 34 - "Imagens do SDK Android"
Cohesion: 0.13
Nodes (26): createPhone(), PHONE_SPEC, phoneConfig(), phoneDir(), phoneExists(), PhoneSpec, REGENTE_PHONE, WARM_MARK (+18 more)

### Community 35 - "Processo principal e bandeja"
Cohesion: 0.10
Nodes (29): busyAgents(), craftAnchor(), craftLog(), craftWatched, craftWindows, createSplash(), createTray(), createWindow() (+21 more)

### Community 36 - "client.test.ts"
Cohesion: 0.24
Nodes (9): ClientStatus, Pending, SocketFactory, clients, daemons, UiClientOptions, UiHelloResult, UiNotification (+1 more)

### Community 37 - "Atualização automática"
Cohesion: 0.11
Nodes (28): splashProgress(), splashStatus(), startUpdateWatch(), updateBeforeStart(), updateConfig(), blobPath(), changedFiles(), downloadFiles() (+20 more)

### Community 38 - "Placement.tsx"
Cohesion: 0.07
Nodes (47): AgentModelButton(), choosesModel(), CLAUDE_MODELS, CODEX_EFFORTS, effortLabel(), EFFORTS, modelLabel(), ModelPicker() (+39 more)

### Community 39 - "attachments.ts"
Cohesion: 0.10
Nodes (15): ATTACHMENT_READ_MAX, AttachmentError, AttachmentEvent, IMAGE, TEXT, FOLDER_LIST_MAX, FolderError, FolderEvent (+7 more)

### Community 40 - "vault.ts"
Cohesion: 0.08
Nodes (34): md, renderVaultMarkdown(), splitFrontmatter(), wikilink, WikiToken, fmtDate(), Folder, FOLDER_LABEL (+26 more)

### Community 42 - "Dependências do daemon"
Cohesion: 0.11
Nodes (18): description, devDependencies, @regente/testkit, @types/ws, exports, ./testing, node-pty, @regente/adapters (+10 more)

### Community 43 - "dependencies"
Cohesion: 0.15
Nodes (13): dependencies, @grpc/grpc-js, @grpc/proto-loader, marked, node-pty, perfect-freehand, react, react-dom (+5 more)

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
Cohesion: 0.09
Nodes (16): session, activePairs(), clip(), describeNode(), FAILED, gridShape(), KIND_LABEL, MessageLog (+8 more)

### Community 49 - "Empacotamento do desktop"
Cohesion: 0.07
Nodes (21): cases, ELECTRON, out, ZOOMS, APP, appDir, build, cli (+13 more)

### Community 50 - ".removeWorkspace"
Cohesion: 0.15
Nodes (4): PortalStore, titleFor(), UiParamsOf, UiPortal

### Community 51 - "NdjsonDecoder"
Cohesion: 0.24
Nodes (6): DecodedFrame, DEFAULT_MAX_FRAME_CHARS, encodeFrame(), NdjsonDecoder, parse(), enc

### Community 52 - "ref_react"
Cohesion: 0.18
Nodes (13): listeners, toggleMdPanel(), useMdPanel(), Entry, fileName(), fmt(), folderOf(), GROUPS (+5 more)

### Community 53 - "newId"
Cohesion: 0.28
Nodes (12): HOSTILE, multi, single, createEnvelope(), ask(), DEV, LIDER, nodeRef() (+4 more)

### Community 54 - "page.ts"
Cohesion: 0.19
Nodes (12): BrowserSession, HOME, LOGIN, ConsoleEntry, Msg, NAMED, NetEntry, findItem() (+4 more)

### Community 55 - "UiConnection"
Cohesion: 0.19
Nodes (5): toUiConnections(), toUiNode(), UiConnection, isUiMethod(), UiMethod

### Community 56 - "Loja de notas"
Cohesion: 0.20
Nodes (4): NoteError, NoteStore, NoteImage, UiNote

### Community 57 - "skills/src/index.ts"
Cohesion: 0.06
Nodes (52): GITHUB, GitHubEndpoints, Manifest, parseFrontmatter(), RepoHit, safeRel(), sha256(), SkillDetail (+44 more)

### Community 58 - "Publicação de versões"
Cohesion: 0.09
Nodes (18): args, auth, body, DIST, FileEntry, have, keep, key (+10 more)

### Community 59 - "daemon.ts"
Cohesion: 0.08
Nodes (27): AddClaudeCodeInput, ATTACHMENT_SIZE, AUTO_COMPACT_DEFAULT, ExtraPreset, FOLDER_SIZE, NodeRestore, safeFileName(), TRASH_ORDER (+19 more)

### Community 60 - "Composer e menções"
Cohesion: 0.17
Nodes (18): Composer(), ComposerCard(), drafts, NBSP, OpenComposer(), placeCaretAtEnd(), queryAtCaret(), serialize() (+10 more)

### Community 61 - "CraftStore"
Cohesion: 0.06
Nodes (29): CRAFT, CRAFT_APPS, CraftDef, GraphicsMode, appsDir(), CraftInstall, CraftInstaller, CraftSettings (+21 more)

### Community 62 - "Browser"
Cohesion: 0.12
Nodes (15): IMAGE_MARK(), Browser, downloadLine(), netLine(), num(), PASSIVE, Point, problems() (+7 more)

### Community 64 - "Configuração base do TypeScript"
Cohesion: 0.10
Nodes (20): compilerOptions, allowImportingTsExtensions, erasableSyntaxOnly, exactOptionalPropertyTypes, forceConsistentCasingInFileNames, isolatedModules, lib, module (+12 more)

### Community 65 - "Dependências da CLI"
Cohesion: 0.11
Nodes (18): dependencies, @regente/adapters, @regente/protocol, @regente/storage, description, devDependencies, @regente/daemon, @regente/testkit (+10 more)

### Community 66 - "AttachmentStore"
Cohesion: 0.15
Nodes (5): defaultSocketPath(), AttachmentStore, kindOf(), UiAttachment, attachmentDir()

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
Nodes (23): DialogRule, realClock, applyHumanInput(), submitsPrompt(), nextState(), PASSIVE_NOTIFICATIONS, SELF_TO_STATE, StateSignal (+15 more)

### Community 73 - "FakePty"
Cohesion: 0.06
Nodes (18): startDaemon(), start(), installSpec(), start(), open(), running, ws, FakePty (+10 more)

### Community 74 - "arrange.test.ts"
Cohesion: 0.36
Nodes (3): arrange(), ARRANGE_GAP, ArrangeItem

### Community 75 - "bus.ts"
Cohesion: 0.04
Nodes (48): BusEvent, BusOptions, DEFAULT_MAX_QUEUE, DEFAULT_RATE_LIMIT, InboxQuery, HUMAN, idx, NODES (+40 more)

### Community 77 - "runtime.test.ts"
Cohesion: 0.13
Nodes (12): AgentProfile, Clock, setup(), FakeClock, RuntimeOptions, DEV, GENERIC, HOOKED (+4 more)

### Community 78 - "agent-md.ts"
Cohesion: 0.24
Nodes (15): agentRulesDir(), ancestors(), importsOf(), isFile(), isLazyRule(), listAgentMd(), MD_MAX_BYTES, mdAllowed() (+7 more)

### Community 79 - "ref_node_fs"
Cohesion: 0.06
Nodes (23): ADB_PORT, AdbStream, AGENT_IDLE_MS, decodeXml(), parseUiXml(), agentEnv(), answerOnce(), cli() (+15 more)

### Community 80 - "daemon/src/index.ts"
Cohesion: 0.08
Nodes (34): ReplyInput, DirectoryNode, BusErrorReason, CODE, CraftCommand, AddNodeInput, DaemonOptions, CHECK_DEFAULT_LINES (+26 more)

### Community 81 - "daemon/src/main.ts"
Cohesion: 0.08
Nodes (26): android, browsers, persistTo(), defaultWorkspace(), FAKEAGENT_PROFILE, isAlive(), main(), runningDaemon() (+18 more)

### Community 82 - "storage/src/index.ts"
Cohesion: 0.05
Nodes (48): NoteEvent, NOTE_MAX_CHARS, WorkspaceId, atomicWrite(), atomicWriteAsync(), CanvasFileInput, Finite, Linkable (+40 more)

### Community 83 - "render-icon.mjs"
Cohesion: 0.18
Nodes (5): { app, BrowserWindow }, path, electron, DIR, SIZES

### Community 84 - "update-skill-catalog.ts"
Cohesion: 0.17
Nodes (10): collected, headers, json(), OUT, ranked, REPO_ROOT, repos, Source (+2 more)

### Community 85 - "AndroidNode.tsx"
Cohesion: 0.08
Nodes (43): AttachmentData, AttachmentFlowNode, AttachmentNode(), fileUrl(), formatSize(), AUTOMATION_H, AUTOMATION_W, AutomationData (+35 more)

### Community 86 - "ref_node_child_process"
Cohesion: 0.04
Nodes (43): CRAFT_MIN_PX, CraftWindowInfo, SCRIPT, app(), FAKE_CRAFT, FAKE_CRAFT_WINDOW, log(), mcp() (+35 more)

### Community 87 - "ui-server.test.ts"
Cohesion: 0.22
Nodes (7): GENERIC_PROFILE, ADR-0001, Client, connected(), ParamsOf, sockets, DaemonInfo

### Community 88 - "stub-cli.ts"
Cohesion: 0.83
Nodes (3): json(), main(), readStdin()

### Community 89 - "Scripts npm"
Cohesion: 0.15
Nodes (13): scripts, build:cli, build:desktop, check, desktop, desktop:demo, lint, package (+5 more)

### Community 90 - "cli/src/index.ts"
Cohesion: 0.26
Nodes (6): Env, CliIO, USAGE, versionText(), PROTOCOL_VERSION, REGENTE_VERSION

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

### Community 96 - "devDependencies"
Cohesion: 0.25
Nodes (8): devDependencies, electron, @regente/adapters, @regente/daemon, @regente/storage, @regente/testkit, @types/react, @types/react-dom

### Community 97 - ".#handle"
Cohesion: 0.07
Nodes (11): NodeInfo, toUiMessage(), attachmentSize(), GuestConnection, Invite, publicWorkspace(), Refused, ShareSnapshot (+3 more)

### Community 98 - "share.test.ts"
Cohesion: 0.21
Nodes (8): Client, daemons, pair(), ParamsOf, roots, sockets, start(), ws

### Community 100 - "ref_xyflow_react"
Cohesion: 0.11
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

### Community 104 - "daemon.ts"
Cohesion: 0.15
Nodes (6): Apply, Sink, TeamBroker, TeamError, TeamDecision, TeamProposal

### Community 105 - "BrowserManager"
Cohesion: 0.36
Nodes (3): RunResult, BrowserManager, DownloadEntry

### Community 106 - "testkit/src/index.ts"
Cohesion: 0.09
Nodes (18): DEV, LIDER, startAgent(), WS, AskAction, ScenarioName, FAKEAGENT_MAIN, PtyExit (+10 more)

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

### Community 115 - "Ícone do FilmCraft"
Cohesion: 0.67
Nodes (3): Regente Criacao catalog, FilmCraft video editor, FilmCraft App Icon (engraved owl on purple)

### Community 116 - "Tela de abertura (splash)"
Cohesion: 0.67
Nodes (3): Splash screen (H17), window.setProgress (H23 download progress), window.setStatus

### Community 117 - "PtyBatcher"
Cohesion: 0.27
Nodes (5): PTY_BATCH_DELAY_MS, PTY_BATCH_MAX_BYTES, PtyBatcher, PtyBatchOptions, batcher()

### Community 128 - "input.ts"
Cohesion: 0.23
Nodes (8): AgentOptions, AgentState, SPINNER, InputEvent, InputParser, partialSuffix(), readEscape(), parse()

### Community 129 - ".handle"
Cohesion: 0.21
Nodes (7): DownloadHooks, fileIn(), freePath(), listDownloads(), PortalDownloads, safeName(), dirs

### Community 133 - "agent.test.ts"
Cohesion: 0.16
Nodes (14): CliResult, Call, DEV, LIDER, send(), WS, argValue(), commandFor() (+6 more)

### Community 136 - "cli.test.ts"
Cohesion: 0.11
Nodes (9): EXE, FAKEAGENT, REPO, Result, cli(), CLI_MAIN, WS, GPU_CRASH_RULE (+1 more)

## Ambiguous Edges - Review These
- `graphify usage rules for Claude` → `Regente README (requirements, commands, structure)`  [AMBIGUOUS]
  CLAUDE.md · relation: conceptually_related_to

## Knowledge Gaps
- **74 isolated node(s):** `@regente/protocol`, `@xterm/addon-fit`, `@xterm/addon-unicode11`, `@xterm/xterm`, `@xyflow/react` (+69 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1134 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **18 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `vitest` connect `ref_node_fs` to `input.ts`, `.handle`, `adapters/src/index.ts`, `skills-store.ts`, `agent.test.ts`, `cli.test.ts`, `packages_protocol_src_index_newid`, `Screenshot.tsx`, `Comandos do Android`, `ui.ts`, `android.ts`, `Automações (rotinas)`, `self-update.ts`, `protocol/src/team.ts`, `Bloco dos editores (CraftNode)`, `Imagens do SDK Android`, `client.test.ts`, `Atualização automática`, `vault.ts`, `desktop.e2e.test.ts`, `session`, `NdjsonDecoder`, `newId`, `page.ts`, `skills/src/index.ts`, `Composer e menções`, `Pacote raiz`, `runtime.ts`, `FakePty`, `arrange.test.ts`, `bus.ts`, `runtime.test.ts`, `agent-md.ts`, `daemon/src/index.ts`, `daemon/src/main.ts`, `ui-server.test.ts`, `cli/src/index.ts`, `daemon-process.ts`, `share.test.ts`, `testkit/src/index.ts`, `PtyBatcher`?**
  _High betweenness centrality (0.091) - this node is a cross-community bridge._
- **What connects `@regente/protocol`, `@xterm/addon-fit`, `@xterm/addon-unicode11` to the rest of the system?**
  _74 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `.#handle` be split into smaller, more focused modules?**
  _Cohesion score 0.11491935483870967 - nodes in this community are weakly interconnected._
- **Why does `Daemon` connect `Daemon` to `.#handle`, `adapters/src/index.ts`, `cli.test.ts`, `packages_protocol_src_index_newid`, `.join`, `host.ts`, `ui-server.ts`, `Envelope e envio do barramento`, `Workspaces remotos (convidado)`, `dispatch.ts`, `Automações (rotinas)`, `client.test.ts`, `attachments.ts`, `NodeRuntime e progresso de entrega`, `.removeWorkspace`, `UiConnection`, `Loja de notas`, `skills/src/index.ts`, `daemon.ts`, `CraftStore`, `AttachmentStore`, `FakePty`, `bus.ts`, `.addNode`, `ref_node_fs`, `daemon/src/index.ts`, `daemon/src/main.ts`, `ref_node_child_process`, `ui-server.test.ts`, `.#handle`, `share.test.ts`, `.removeWorkspace`?**
  _High betweenness centrality (0.042) - this node is a cross-community bridge._
- **Should `adapters/src/index.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.08602150537634409 - nodes in this community are weakly interconnected._
- **Why does `FakeAgent` connect `FakeAgent` to `input.ts`, `testkit/src/index.ts`, `agent.test.ts`?**
  _High betweenness centrality (0.026) - this node is a cross-community bridge._

### Low-confidence Hints
_AMBIGUOUS edges — the extractor was unsure. Verify before acting on these._

- **What is the exact relationship between `graphify usage rules for Claude` and `Regente README (requirements, commands, structure)`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._