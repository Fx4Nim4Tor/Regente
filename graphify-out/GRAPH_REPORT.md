# Graph Report - Maestri  (2026-11-30)

## Corpus Check
- 270 files · ~297,862 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 7 file(s) not represented in the graph (top: (none) 4, .dex 1, .ico 1)

## Summary
- 3539 nodes · 9389 edges · 133 communities (121 shown, 12 thin omitted)
- Extraction: 94% EXTRACTED · 6% INFERRED · 0% AMBIGUOUS · INFERRED: 530 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `875e8b4f`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- client.test.ts
- mcp.ts
- .#handle
- adapters/src/index.ts
- android/agent.ts
- skills-store.ts
- Sessão da tela e bloco Android
- Espelho de tela e PTY
- skills/src/index.ts
- canvas-file.ts
- host.ts
- PortalLayer.tsx
- Screenshot.tsx
- Documentos de plano e arquitetura
- ui-server.ts
- Envelope e envio do barramento
- AndroidManager
- testkit/src/index.ts
- App.tsx
- Comandos do Android
- delivery.ts
- Workspaces remotos (convidado)
- ui.ts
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
- android.ts
- Atualização automática
- App.tsx
- newId
- vault.ts
- NodeRuntime e progresso de entrega
- Dependências do daemon
- FakePty
- desktop.e2e.test.ts
- Agente Java do Android
- Página de navegador (CDP)
- Visão do portal no Electron
- session
- Empacotamento do desktop
- .removeWorkspace
- NdjsonDecoder
- ref_react
- ref_node_fs
- protocol/src/index.ts
- UiConnection
- Loja de notas
- SkillLibrary
- Publicação de versões
- daemon.ts
- Composer e menções
- CraftStore
- browser/commands.ts
- Janela dos editores (Catcher)
- Configuração base do TypeScript
- Dependências da CLI
- AttachmentStore
- Dependências do protótipo L0
- Navegador falso de teste
- Pacote raiz
- Dependências de desenvolvimento
- runtime.ts
- .trashItem
- UiWorkspace
- arrange.test.ts
- bus.ts
- PtySession
- runtime.test.ts
- agent-md.ts
- usage.ts
- daemon/src/index.ts
- store.ts
- storage/src/index.ts
- render-icon.mjs
- fake-craft.ts
- AndroidNode.tsx
- build-cli.ts
- ui-server.test.ts
- stub-cli.ts
- Scripts npm
- cli/src/index.ts
- UiClient
- portals.ts
- daemon-process.ts
- Dependências do storage
- Dependências do testkit
- src/client.ts
- rpc.ts
- share.test.ts
- .removeWorkspace
- ref_xyflow_react
- Configuração TS do renderer
- Dependências dos adaptadores
- Dependências do protocolo
- daemon.ts
- ApiContext
- PtyHarness
- .addNode
- Dependências das skills
- persist.ts
- update-skill-catalog.ts
- Ícone e mascote do Regente
- tsconfig raiz
- Ícone do PhotoCraft
- attachments.ts
- Ícone do FilmCraft
- Tela de abertura (splash)
- PtyBatcher
- Tipos de CSS
- notes.ts
- Tipos do postject
- build-desktop.ts
- test.mjs
- errorResponse
- Emulator
- src/model.test.ts
- input.ts
- .handle
- tokens.ts
- fakeagent/main.ts
- cli.test.ts

## God Nodes (most connected - your core abstractions)
1. `Daemon` - 181 edges
2. `vitest` - 71 edges
3. `Shell()` - 61 edges
4. `MessageBus` - 60 edges
5. `newId()` - 52 edges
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

## Communities (133 total, 12 thin omitted)

### Community 0 - "client.test.ts"
Cohesion: 0.22
Nodes (10): ClientStatus, Pending, SocketFactory, SocketLike, clients, daemons, UiClientOptions, UiHelloResult (+2 more)

### Community 1 - "mcp.ts"
Cohesion: 0.24
Nodes (7): McpCallResult, McpTool, CraftBackend, CraftTools, McpServeOptions, serveMcp(), CraftInfo

### Community 2 - ".#handle"
Cohesion: 0.06
Nodes (15): toUiMessage(), safeFileName(), attachmentSize(), GuestConnection, hostName(), Invite, localAddresses(), publicWorkspace() (+7 more)

### Community 3 - "adapters/src/index.ts"
Cohesion: 0.07
Nodes (49): CLAUDE_CODE_PROFILE, CLAUDE_HOOK_EVENTS, claudeArgs(), ClaudeArgsOptions, claudeEnv(), claudeProjectKey(), claudeSettings(), ClaudeSettingsOptions (+41 more)

### Community 4 - "android/agent.ts"
Cohesion: 0.13
Nodes (9): Adb, ADB_PORT, AdbStream, Reader, AGENT_IDLE_MS, decodeXml(), DeviceAgent, freePort() (+1 more)

### Community 5 - "skills-store.ts"
Cohesion: 0.09
Nodes (36): AgentModelButton(), choosesModel(), CLAUDE_MODELS, CODEX_EFFORTS, effortLabel(), EFFORTS, modelLabel(), ModelPicker() (+28 more)

### Community 6 - "Sessão da tela e bloco Android"
Cohesion: 0.03
Nodes (25): ANDROID_H, ANDROID_W, AndroidNode(), deviceLabel(), gb(), KEYS, mb(), PerfPopover() (+17 more)

### Community 7 - "Espelho de tela e PTY"
Cohesion: 0.08
Nodes (5): draftOf(), joinCells(), ScreenMirror, screen(), idlePrompt()

### Community 8 - "skills/src/index.ts"
Cohesion: 0.18
Nodes (23): ANDROID_SKILL_DESCRIPTION, ANDROID_SKILL_NAME, androidConnectedNotice(), androidGuide(), androidProfile(), PROFILES, BROWSER_SKILL_DESCRIPTION, BROWSER_SKILL_NAME (+15 more)

### Community 9 - "canvas-file.ts"
Cohesion: 0.06
Nodes (24): MAX_DRAWINGS, CanvasFileInput, Finite, Linkable, SavedAttachment, SavedCraft, SavedFolder, SavedNode (+16 more)

### Community 10 - "host.ts"
Cohesion: 0.05
Nodes (31): Pending, ATTACHMENT_SIZE, Json, Tagged, ADR-0002, AgentJoin, AgentLeave, AgentPty (+23 more)

### Community 11 - "PortalLayer.tsx"
Cohesion: 0.06
Nodes (39): emit(), EMPTY, FOLDER_CHANGED, folderPicked, listeners, noticeTimers, onDownloadFolder(), portalOfContents() (+31 more)

### Community 12 - "Screenshot.tsx"
Cohesion: 0.07
Nodes (53): linkInBox(), DrawCapture(), DrawingLayer(), freehand(), Shape, sharpShot(), capture(), COLORS (+45 more)

### Community 13 - "Documentos de plano e arquitetura"
Cohesion: 0.06
Nodes (36): CI check job (Windows/Ubuntu/macOS matrix), Renderer index.html (CSP, #root, app.js), graphify usage rules for Claude, ADR-002: share a live workspace (C6), Guest Claude as remote external node (addExternalNode), ADR-001: how agents communicate in Regente, Claude Code hooks for state (SessionStart, UserPromptSubmit, Stop, Notification), Inferred reply fallback (last_assistant_message, inferred:true) (+28 more)

### Community 14 - "ui-server.ts"
Cohesion: 0.12
Nodes (10): HUMAN_METHODS, isAllowedOrigin(), Json, LOCAL, toUiNode(), UiFailure, RpcErrorCode, isUiMethod() (+2 more)

### Community 15 - "Envelope e envio do barramento"
Cohesion: 0.13
Nodes (10): MessageBus, participantKey(), execute(), deliver(), BusError, start(), Pending, Envelope (+2 more)

### Community 16 - "AndroidManager"
Cohesion: 0.11
Nodes (9): AndroidManager, alive(), killTree(), freePort(), AndroidPerf, isSoftwareGpu(), perfArgs(), portFree() (+1 more)

### Community 17 - "testkit/src/index.ts"
Cohesion: 0.16
Nodes (18): ask(), Call, DEV, LIDER, setup(), WS, AskAction, DEFAULT_SCENARIO (+10 more)

### Community 18 - "App.tsx"
Cohesion: 0.10
Nodes (35): ZoomControls(), ChatPanel(), ChatPanelProps, PairFilter, Icon(), IconName, PATHS, expectTerminal() (+27 more)

### Community 19 - "Comandos do Android"
Cohesion: 0.10
Nodes (31): UiDump, UiNode, APP_ALIASES, CHANGE_WAIT_MS, Device, DeviceSession, findApp(), KEYS (+23 more)

### Community 20 - "delivery.ts"
Cohesion: 0.11
Nodes (27): AUTOMATION_SENDER_PREFIX, INLINE_BODY_MAX_CHARS, ParsedHeader, parseHeader(), renderDelivery(), RenderedDelivery, renderHeader(), RenderOptions (+19 more)

### Community 21 - "Workspaces remotos (convidado)"
Cohesion: 0.09
Nodes (6): RemoteLink, RemoteShares, ShareNotification, ShareSnapshot, UiDrawing, UiNode

### Community 22 - "ui.ts"
Cohesion: 0.08
Nodes (32): SessionState, CanvasNow, AttachmentId, AutomationId, ConnectionId, CraftId, FolderId, ID_PREFIXES (+24 more)

### Community 23 - "Dependências do app desktop"
Cohesion: 0.05
Nodes (43): dependencies, @grpc/grpc-js, @grpc/proto-loader, marked, node-pty, perfect-freehand, react, react-dom (+35 more)

### Community 24 - "Daemon"
Cohesion: 0.07
Nodes (11): open(), MdEntry, MdPlace, NodeInfo, Daemon, isClaude(), isDir(), roleText() (+3 more)

### Community 25 - "dispatch.ts"
Cohesion: 0.08
Nodes (13): ALL_CAPABILITIES, Caller, canUseNote(), Handler, HANDLERS, interruptAllowed(), linkedCrafts(), NODE_ONLY (+5 more)

### Community 26 - "build-android-agent.ts"
Cohesion: 0.15
Nodes (11): androidJar, jdks, OUT, platform, ROOT, sdk, sources, SRC (+3 more)

### Community 27 - "Automações (rotinas)"
Cohesion: 0.10
Nodes (14): AUTOMATION_DEFAULTS, AutomationDeps, AutomationEvent, AutomationStore, DEV, NAMES, QA, REV (+6 more)

### Community 28 - "src/commands.ts"
Cohesion: 0.11
Nodes (30): codexNotifyPayload(), CliError, resolveIdentity(), ANDROID_COMMANDS, askBatch(), bodyText(), BROWSER_COMMANDS, Command (+22 more)

### Community 29 - "mcp.test.ts"
Cohesion: 0.18
Nodes (3): cli(), CLI_MAIN, WS

### Community 30 - "self-update.ts"
Cohesion: 0.22
Nodes (7): inside(), realSwapDeps, selfUpdate(), swap(), SwapDeps, SwapPlan, dirs

### Community 31 - "protocol/src/team.ts"
Cohesion: 0.06
Nodes (38): CRAFT_TITLE, edgeTypes, Mark, markClass(), markLabel(), nodeTypes, PRESET_LABEL, PreviewData (+30 more)

### Community 32 - "FakeAgent"
Cohesion: 0.15
Nodes (3): AgentIO, burst(), FakeAgent

### Community 33 - "Bloco dos editores (CraftNode)"
Cohesion: 0.09
Nodes (31): Attached, attachQueue, attachScreen(), blankAsked, CAPTURE, CRAFT_ABOUT, CRAFT_H, CRAFT_HEAD (+23 more)

### Community 34 - "Imagens do SDK Android"
Cohesion: 0.13
Nodes (28): createPhone(), PHONE_SPEC, phoneConfig(), phoneDir(), phoneExists(), PhoneSpec, REGENTE_PHONE, avdHome() (+20 more)

### Community 35 - "Processo principal e bandeja"
Cohesion: 0.09
Nodes (33): AndroidInput, android, browsers, busyAgents(), craftAnchor(), craftLog(), craftWatched, craftWindows (+25 more)

### Community 36 - "android.ts"
Cohesion: 0.12
Nodes (26): AndroidFrame, androidVersion(), WARM_MARK, AvdEntry, BootKind, Client, AvdInfo, consoleCommand() (+18 more)

### Community 37 - "Atualização automática"
Cohesion: 0.11
Nodes (28): splashProgress(), splashStatus(), startUpdateWatch(), updateBeforeStart(), updateConfig(), blobPath(), changedFiles(), downloadFiles() (+20 more)

### Community 38 - "App.tsx"
Cohesion: 0.06
Nodes (59): ATTACHMENT_SIZE, CanvasNode, edgeTypes, FIT, keepNode(), NO_DRAWINGS, nodeTypes, NONE (+51 more)

### Community 39 - "newId"
Cohesion: 0.08
Nodes (23): ATTACHMENT_READ_MAX, close(), FOLDER_LIST_MAX, FolderError, FolderEvent, folderName(), listFolder(), dirs (+15 more)

### Community 40 - "vault.ts"
Cohesion: 0.08
Nodes (34): md, renderVaultMarkdown(), splitFrontmatter(), wikilink, WikiToken, fmtDate(), Folder, FOLDER_LABEL (+26 more)

### Community 42 - "Dependências do daemon"
Cohesion: 0.07
Nodes (29): dependencies, node-pty, @regente/adapters, @regente/protocol, @regente/skills, @regente/storage, ws, @xterm/addon-serialize (+21 more)

### Community 43 - "FakePty"
Cohesion: 0.06
Nodes (24): startDaemon(), start(), open(), running, ws, claudeSessionExists(), start(), FakePty (+16 more)

### Community 44 - "desktop.e2e.test.ts"
Cohesion: 0.08
Nodes (15): addNode(), APP, ELECTRON, getAttribute(), launch(), link(), mainWindow(), openChat() (+7 more)

### Community 46 - "Página de navegador (CDP)"
Cohesion: 0.11
Nodes (3): BrowserPage, keyInfo(), agentSizedPortalView()

### Community 47 - "Visão do portal no Electron"
Cohesion: 0.13
Nodes (26): agentSized, applied, apply(), cdp(), check(), CHECK_AT_MS, checking, checkNow() (+18 more)

### Community 48 - "session"
Cohesion: 0.08
Nodes (19): craftArm(), openCraft(), session, activePairs(), clip(), describeNode(), FAILED, gridShape() (+11 more)

### Community 49 - "Empacotamento do desktop"
Cohesion: 0.11
Nodes (17): APP, appDir, build, cli, commit, electronDir, files, manifest (+9 more)

### Community 50 - ".removeWorkspace"
Cohesion: 0.30
Nodes (3): PortalStore, titleFor(), UiPortal

### Community 51 - "NdjsonDecoder"
Cohesion: 0.18
Nodes (8): RpcServer, DecodedFrame, DEFAULT_MAX_FRAME_CHARS, encodeFrame(), NdjsonDecoder, parse(), enc, RpcResponse

### Community 52 - "ref_react"
Cohesion: 0.20
Nodes (13): listeners, toggleMdPanel(), useMdPanel(), Entry, fileName(), fmt(), folderOf(), GROUPS (+5 more)

### Community 53 - "ref_node_fs"
Cohesion: 0.06
Nodes (31): big, small, MAIN, REPO, sups, CODEX_PROFILE, codexNotify(), EXE (+23 more)

### Community 54 - "protocol/src/index.ts"
Cohesion: 0.13
Nodes (14): SendInput, Attachment, Body, HumanRef, MessageKind, Priority, ReplyStatus, StatusEntry (+6 more)

### Community 55 - "UiConnection"
Cohesion: 0.20
Nodes (4): toUiConnections(), UiConnection, UiServer, parseTemplate()

### Community 56 - "Loja de notas"
Cohesion: 0.20
Nodes (4): NoteError, NoteStore, NoteImage, UiNote

### Community 57 - "SkillLibrary"
Cohesion: 0.08
Nodes (28): GITHUB, Manifest, parseFrontmatter(), RepoHit, safeRel(), sha256(), SkillDetail, SkillFile (+20 more)

### Community 58 - "Publicação de versões"
Cohesion: 0.09
Nodes (18): args, auth, body, DIST, FileEntry, have, keep, key (+10 more)

### Community 59 - "daemon.ts"
Cohesion: 0.08
Nodes (30): defaultSocketPath(), CraftCommand, AddClaudeCodeInput, AddNodeInput, ATTACHMENT_SIZE, AUTO_COMPACT_DEFAULT, DaemonOptions, ExtraPreset (+22 more)

### Community 60 - "Composer e menções"
Cohesion: 0.07
Nodes (47): bodyRect(), CanvasNode, FOOT_H, grow(), HEAD_H, MIN_H, MIN_W, NODE_H (+39 more)

### Community 61 - "CraftStore"
Cohesion: 0.06
Nodes (24): appsDir(), CraftInstall, CraftInstaller, CraftSettings, ENTITIES, extractZip(), InstallerOptions, readmeText() (+16 more)

### Community 62 - "browser/commands.ts"
Cohesion: 0.10
Nodes (19): IMAGE_MARK(), RunResult, Browser, downloadLine(), netLine(), num(), PASSIVE, Point (+11 more)

### Community 63 - "Janela dos editores (Catcher)"
Cohesion: 0.13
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

### Community 68 - "Navegador falso de teste"
Cohesion: 0.08
Nodes (12): BrowserSession, FakeBrowser, HOME, LOGIN, ConsoleEntry, Msg, NAMED, NetEntry (+4 more)

### Community 69 - "Pacote raiz"
Cohesion: 0.09
Nodes (21): description, engines, node, @regente/adapters, @regente/daemon, @regente/protocol, @regente/storage, @regente/testkit (+13 more)

### Community 70 - "Dependências de desenvolvimento"
Cohesion: 0.11
Nodes (18): devDependencies, esbuild, eslint, @eslint/js, fast-check, playwright-core, postject, rcedit (+10 more)

### Community 71 - "runtime.ts"
Cohesion: 0.12
Nodes (20): DialogRule, PromptMatch, applyHumanInput(), submitsPrompt(), nextState(), PASSIVE_NOTIFICATIONS, SELF_TO_STATE, StateSignal (+12 more)

### Community 74 - "arrange.test.ts"
Cohesion: 0.36
Nodes (3): arrange(), ARRANGE_GAP, ArrangeItem

### Community 75 - "bus.ts"
Cohesion: 0.04
Nodes (50): BusEvent, BusOptions, DEFAULT_MAX_QUEUE, DEFAULT_RATE_LIMIT, InboxQuery, HUMAN, idx, NODES (+42 more)

### Community 76 - "PtySession"
Cohesion: 0.13
Nodes (4): Clock, forceKill(), PtySession, RuntimeOptions

### Community 77 - "runtime.test.ts"
Cohesion: 0.16
Nodes (9): FakeClock, matchesDelivery(), deliverUntilEnter(), DEV, GENERIC, HOOKED, LIDER, readyHooked() (+1 more)

### Community 78 - "agent-md.ts"
Cohesion: 0.24
Nodes (15): agentRulesDir(), ancestors(), importsOf(), isFile(), isLazyRule(), listAgentMd(), MD_MAX_BYTES, mdAllowed() (+7 more)

### Community 79 - "usage.ts"
Cohesion: 0.23
Nodes (4): Call, findSessionFile(), SessionUsage, UsageTally

### Community 80 - "daemon/src/index.ts"
Cohesion: 0.08
Nodes (29): NodeNameTaken, CHECK_DEFAULT_LINES, CHECK_MAX_LINES, CheckOptions, checkScreen(), REDACTED, redactSecrets(), SECRET_PATTERNS (+21 more)

### Community 81 - "store.ts"
Cohesion: 0.15
Nodes (8): CRAFT, CRAFT_APPS, CraftDef, GraphicsMode, CraftEvent, CraftItem, GPU_CRASH, GPU_CRASH_RULE

### Community 82 - "storage/src/index.ts"
Cohesion: 0.12
Nodes (21): WorkspaceId, atomicWriteAsync(), safeSegment(), threadFile(), workspaceDir(), LoadedThread, LoadResult, MessageLine (+13 more)

### Community 83 - "render-icon.mjs"
Cohesion: 0.18
Nodes (5): { app, BrowserWindow }, path, electron, DIR, SIZES

### Community 84 - "fake-craft.ts"
Cohesion: 0.32
Nodes (6): app(), FAKE_CRAFT, FAKE_CRAFT_WINDOW, log(), mcp(), TOOLS

### Community 85 - "AndroidNode.tsx"
Cohesion: 0.09
Nodes (40): AttachmentData, AttachmentNode(), fileUrl(), formatSize(), AUTOMATION_H, AUTOMATION_W, AutomationData, AutomationFlowNode (+32 more)

### Community 86 - "build-cli.ts"
Cohesion: 0.15
Nodes (12): postject, BLOB, BUNDLE, bundleSha, EXE, KEEP, mb, OUT (+4 more)

### Community 87 - "ui-server.test.ts"
Cohesion: 0.40
Nodes (4): Client, connected(), ParamsOf, sockets

### Community 88 - "stub-cli.ts"
Cohesion: 0.83
Nodes (3): json(), main(), readStdin()

### Community 89 - "Scripts npm"
Cohesion: 0.15
Nodes (13): scripts, build:cli, build:desktop, check, desktop, desktop:demo, lint, package (+5 more)

### Community 90 - "cli/src/index.ts"
Cohesion: 0.29
Nodes (5): Env, CliIO, USAGE, versionText(), REGENTE_VERSION

### Community 91 - "UiClient"
Cohesion: 0.19
Nodes (3): client(), UiClient, UiRpcError

### Community 92 - "portals.ts"
Cohesion: 0.17
Nodes (6): PortalBroker, PortalEvent, PortalReply, Sink, PortalCommand, PortalDevice

### Community 93 - "daemon-process.ts"
Cohesion: 0.17
Nodes (8): Connection, DaemonSupervisor, isAlive(), readUiConnection(), SupervisorOptions, supervisor(), uiReachable(), DaemonInfo

### Community 94 - "Dependências do storage"
Cohesion: 0.17
Nodes (11): dependencies, @regente/protocol, zod, description, exports, @regente/protocol, zod, name (+3 more)

### Community 95 - "Dependências do testkit"
Cohesion: 0.17
Nodes (11): dependencies, node-pty, @regente/protocol, description, exports, node-pty, @regente/protocol, name (+3 more)

### Community 96 - "src/client.ts"
Cohesion: 0.19
Nodes (5): Identity, Pending, RpcClient, Auth, MethodName

### Community 97 - "rpc.ts"
Cohesion: 0.08
Nodes (28): AttachmentInfo, AttachmentRef, DEFAULT_CAPABILITIES, Empty, EXIT_FOR_ERROR, exitCodeForError(), FolderInfo, isMethodName() (+20 more)

### Community 98 - "share.test.ts"
Cohesion: 0.25
Nodes (7): Client, daemons, pair(), ParamsOf, roots, sockets, start()

### Community 100 - "ref_xyflow_react"
Cohesion: 0.19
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
Cohesion: 0.16
Nodes (7): Apply, Sink, TeamBroker, TeamError, TeamResult, TeamDecision, TeamSpec

### Community 105 - "ApiContext"
Cohesion: 0.17
Nodes (3): ApiContext, vaultCall(), ResultOf

### Community 108 - "Dependências das skills"
Cohesion: 0.25
Nodes (7): dependencies, description, exports, name, private, type, version

### Community 109 - "persist.ts"
Cohesion: 0.26
Nodes (6): openBus(), OpenedBus, persistTo(), parseThreadFile(), fresh(), ThreadLog

### Community 110 - "update-skill-catalog.ts"
Cohesion: 0.17
Nodes (10): collected, headers, json(), OUT, ranked, REPO_ROOT, repos, Source (+2 more)

### Community 111 - "Ícone e mascote do Regente"
Cohesion: 0.40
Nodes (6): Regente App Icon (icon.png), Regente App Icon (PNG), Purple Pixel Claude Mascot with Glasses, Regente App Icon (SVG), Regente Desktop App, Regente Pixel-Art Mascot (purple creature with glasses)

### Community 112 - "tsconfig raiz"
Cohesion: 0.40
Nodes (4): exclude, extends, include, ./tsconfig.base.json

### Community 113 - "Ícone do PhotoCraft"
Cohesion: 0.50
Nodes (4): Criacao Catalog (Regente Desktop), PhotoCraft App Icon (Nine-Tailed Fox), Kitsune Engraving Illustration Style, PhotoCraft Photo Editor

### Community 114 - "attachments.ts"
Cohesion: 0.20
Nodes (6): AttachmentError, AttachmentEvent, IMAGE, TEXT, ATTACHMENT_MAX_BYTES, AttachmentKind

### Community 115 - "Ícone do FilmCraft"
Cohesion: 0.67
Nodes (3): Regente Criacao catalog, FilmCraft video editor, FilmCraft App Icon (engraved owl on purple)

### Community 116 - "Tela de abertura (splash)"
Cohesion: 0.67
Nodes (3): Splash screen (H17), window.setProgress (H23 download progress), window.setStatus

### Community 117 - "PtyBatcher"
Cohesion: 0.24
Nodes (5): PTY_BATCH_DELAY_MS, PTY_BATCH_MAX_BYTES, PtyBatcher, PtyBatchOptions, batcher()

### Community 120 - "notes.ts"
Cohesion: 0.24
Nodes (6): NoteEvent, NOTE_MAX_CHARS, noteFile(), readNoteText(), removeNoteFile(), writeNoteText()

### Community 123 - "build-desktop.ts"
Cohesion: 0.20
Nodes (9): esbuild, APP, args, CLI, NATIVE, node, OUT, require (+1 more)

### Community 124 - "test.mjs"
Cohesion: 0.25
Nodes (4): cases, ELECTRON, out, ZOOMS

### Community 125 - "errorResponse"
Cohesion: 0.25
Nodes (6): callerFor(), clip(), dispatch(), orderInfo(), errorResponse, resultResponse()

### Community 127 - "src/model.test.ts"
Cohesion: 0.14
Nodes (8): installSpec(), running, ws, NodePtyProcess, NodePtySpawnOptions, spawnNodePty(), usableCwd(), PtyProcess

### Community 128 - "input.ts"
Cohesion: 0.23
Nodes (8): AgentOptions, AgentState, SPINNER, InputEvent, InputParser, partialSuffix(), readEscape(), parse()

### Community 129 - ".handle"
Cohesion: 0.21
Nodes (7): DownloadHooks, fileIn(), freePath(), listDownloads(), PortalDownloads, safeName(), dirs

### Community 130 - "tokens.ts"
Cohesion: 0.29
Nodes (4): newToken(), Principal, same(), ADR-0001

### Community 133 - "fakeagent/main.ts"
Cohesion: 0.31
Nodes (6): CliResult, send(), argValue(), commandFor(), main(), runCli()

### Community 136 - "cli.test.ts"
Cohesion: 0.18
Nodes (8): agentEnv(), answerOnce(), cli(), CLI_MAIN, Result, WS, parseDuration(), ExitCode

## Ambiguous Edges - Review These
- `graphify usage rules for Claude` → `Regente README (requirements, commands, structure)`  [AMBIGUOUS]
  CLAUDE.md · relation: conceptually_related_to

## Knowledge Gaps
- **74 isolated node(s):** `ADR-0002`, `ADR-0002`, `../../tsconfig.base.json`, `@regente/protocol`, `zod` (+69 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1141 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **12 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `vitest` connect `ref_node_fs` to `client.test.ts`, `.handle`, `input.ts`, `adapters/src/index.ts`, `cli.test.ts`, `skills/src/index.ts`, `Screenshot.tsx`, `testkit/src/index.ts`, `Comandos do Android`, `delivery.ts`, `ui.ts`, `Automações (rotinas)`, `mcp.test.ts`, `self-update.ts`, `protocol/src/team.ts`, `Bloco dos editores (CraftNode)`, `Imagens do SDK Android`, `android.ts`, `Atualização automática`, `newId`, `vault.ts`, `FakePty`, `desktop.e2e.test.ts`, `session`, `NdjsonDecoder`, `SkillLibrary`, `daemon.ts`, `Composer e menções`, `CraftStore`, `Navegador falso de teste`, `Pacote raiz`, `runtime.ts`, `arrange.test.ts`, `bus.ts`, `runtime.test.ts`, `agent-md.ts`, `usage.ts`, `daemon/src/index.ts`, `ui-server.test.ts`, `cli/src/index.ts`, `rpc.ts`, `share.test.ts`, `PtyBatcher`, `src/model.test.ts`?**
  _High betweenness centrality (0.071) - this node is a cross-community bridge._
- **What connects `ADR-0002`, `ADR-0002`, `../../tsconfig.base.json` to the rest of the system?**
  _74 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `.#handle` be split into smaller, more focused modules?**
  _Cohesion score 0.05886708626434654 - nodes in this community are weakly interconnected._
- **Why does `Daemon` connect `Daemon` to `client.test.ts`, `.#handle`, `adapters/src/index.ts`, `cli.test.ts`, `canvas-file.ts`, `skills/src/index.ts`, `host.ts`, `ui-server.ts`, `Envelope e envio do barramento`, `Workspaces remotos (convidado)`, `ui.ts`, `Automações (rotinas)`, `newId`, `NodeRuntime e progresso de entrega`, `FakePty`, `.removeWorkspace`, `NdjsonDecoder`, `ref_node_fs`, `UiConnection`, `Loja de notas`, `SkillLibrary`, `daemon.ts`, `CraftStore`, `AttachmentStore`, `.trashItem`, `UiWorkspace`, `bus.ts`, `daemon/src/index.ts`, `storage/src/index.ts`, `ui-server.test.ts`, `portals.ts`, `share.test.ts`, `.removeWorkspace`, `daemon.ts`, `ApiContext`, `.addNode`, `errorResponse`, `src/model.test.ts`?**
  _High betweenness centrality (0.070) - this node is a cross-community bridge._
- **Should `adapters/src/index.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.07283702213279677 - nodes in this community are weakly interconnected._
- **Why does `CraftStore` connect `CraftStore` to `AttachmentStore`, `.removeWorkspace`, `.trashItem`, `ApiContext`, `store.ts`, `Daemon`, `dispatch.ts`, `daemon.ts`?**
  _High betweenness centrality (0.034) - this node is a cross-community bridge._

### Low-confidence Hints
_AMBIGUOUS edges — the extractor was unsure. Verify before acting on these._

- **What is the exact relationship between `graphify usage rules for Claude` and `Regente README (requirements, commands, structure)`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._