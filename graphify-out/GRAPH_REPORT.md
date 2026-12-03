# Graph Report - Maestri  (2026-12-03)

## Corpus Check
- 274 files · ~302,288 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 7 file(s) not represented in the graph (top: (none) 4, .dex 1, .ico 1)

## Summary
- 3567 nodes · 9534 edges · 132 communities (119 shown, 13 thin omitted)
- Extraction: 94% EXTRACTED · 6% INFERRED · 0% AMBIGUOUS · INFERRED: 533 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `575061f5`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- share.test.ts
- mcp.ts
- App.tsx
- MdPanel.tsx
- session
- skills-store.ts
- Sessão da tela e bloco Android
- Espelho de tela e PTY
- StaticDirectory
- dependencies
- host.ts
- PortalLayer.tsx
- Screenshot.tsx
- Documentos de plano e arquitetura
- Daemon
- Envelope e envio do barramento
- Placement.tsx
- src/client.ts
- skills/src/index.ts
- Comandos do Android
- runtime.test.ts
- RemoteLink
- ui.ts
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
- folders.ts
- vault.ts
- .exec
- Dependências do daemon
- update-skill-catalog.ts
- desktop.e2e.test.ts
- Agente Java do Android
- Página de navegador (CDP)
- Visão do portal no Electron
- packages_protocol_src_index_newid
- Empacotamento do desktop
- PortalStore
- NdjsonDecoder
- FakePty
- ui-server.ts
- page.ts
- UiConnection
- Loja de notas
- skills/src/index.ts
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
- daemon/src/index.ts
- rpc.ts
- bench-daemon-cpu.ts
- testkit/src/index.ts
- bus.ts
- newId
- shortcuts.ts
- server.ts
- ref_node_path
- cli.test.ts
- ref_node_crypto
- canvas-file.ts
- browser/manager.ts
- usage.ts
- AutomationNode.tsx
- UiWorkspace
- McpClient
- floors.ts
- Scripts npm
- cli/src/index.ts
- arrange.test.ts
- persist.ts
- daemon/src/main.ts
- Dependências do storage
- Dependências do testkit
- Emulator
- .#handle
- attachments.ts
- notes.ts
- ref_xyflow_react
- Configuração TS do renderer
- Dependências dos adaptadores
- Dependências do protocolo
- demo-daemon.ts
- browser/commands.ts
- PtyHarness
- Icon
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
- createTray
- Tipos do postject
- launch
- build-cli.ts
- ApiContext
- input.ts
- .handle
- pty/session.ts
- ref_node_crypto
- mcp.test.ts
- fake-craft.ts

## God Nodes (most connected - your core abstractions)
1. `Daemon` - 190 edges
2. `vitest` - 73 edges
3. `Shell()` - 62 edges
4. `MessageBus` - 60 edges
5. `newId()` - 56 edges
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

## Communities (132 total, 13 thin omitted)

### Community 0 - "share.test.ts"
Cohesion: 0.05
Nodes (28): Connection, DaemonSupervisor, isAlive(), readUiConnection(), SupervisorOptions, supervisor(), uiReachable(), ClientStatus (+20 more)

### Community 1 - "mcp.ts"
Cohesion: 0.24
Nodes (7): McpCallResult, McpTool, CraftBackend, CraftTools, McpServeOptions, serveMcp(), CraftInfo

### Community 2 - "App.tsx"
Cohesion: 0.08
Nodes (49): ATTACHMENT_SIZE, CanvasNode, edgeTypes, FIT, keepNode(), linkInBox(), NO_DRAWINGS, nodeTypes (+41 more)

### Community 3 - "MdPanel.tsx"
Cohesion: 0.18
Nodes (13): listeners, toggleMdPanel(), useMdPanel(), Entry, fileName(), fmt(), folderOf(), GROUPS (+5 more)

### Community 4 - "session"
Cohesion: 0.14
Nodes (12): addToNote(), imageFiles(), isImageName(), nameOf(), pathOfImage(), toBase64(), NoteData, NoteFlowNode (+4 more)

### Community 5 - "skills-store.ts"
Cohesion: 0.09
Nodes (36): AgentModelButton(), choosesModel(), CLAUDE_MODELS, CODEX_EFFORTS, effortLabel(), EFFORTS, modelLabel(), ModelPicker() (+28 more)

### Community 6 - "Sessão da tela e bloco Android"
Cohesion: 0.03
Nodes (22): PortalRunner, PtySink, Queued, REMOVALS, SessionState, Window, CanvasNow, CRAFT_TITLE (+14 more)

### Community 7 - "Espelho de tela e PTY"
Cohesion: 0.06
Nodes (8): draftOf(), joinCells(), ScreenMirror, screen(), idlePrompt(), forceKill(), PtySession, RuntimeOptions

### Community 9 - "dependencies"
Cohesion: 0.15
Nodes (13): dependencies, @grpc/grpc-js, @grpc/proto-loader, marked, node-pty, perfect-freehand, react, react-dom (+5 more)

### Community 10 - "host.ts"
Cohesion: 0.05
Nodes (31): Pending, ATTACHMENT_SIZE, Json, Tagged, ADR-0002, AgentJoin, AgentLeave, AgentPty (+23 more)

### Community 11 - "PortalLayer.tsx"
Cohesion: 0.05
Nodes (45): emit(), EMPTY, folderPicked, listeners, noticeTimers, onDownloadFolder(), portalOfContents(), portalUi (+37 more)

### Community 12 - "Screenshot.tsx"
Cohesion: 0.13
Nodes (28): sharpShot(), capture(), COLORS, contentOf(), coverWith(), EditTool, frames(), grabRegion() (+20 more)

### Community 13 - "Documentos de plano e arquitetura"
Cohesion: 0.06
Nodes (36): CI check job (Windows/Ubuntu/macOS matrix), Renderer index.html (CSP, #root, app.js), graphify usage rules for Claude, ADR-002: share a live workspace (C6), Guest Claude as remote external node (addExternalNode), ADR-001: how agents communicate in Regente, Claude Code hooks for state (SessionStart, UserPromptSubmit, Stop, Notification), Inferred reply fallback (last_assistant_message, inferred:true) (+28 more)

### Community 14 - "Daemon"
Cohesion: 0.06
Nodes (15): startDaemon(), claudeEnv(), CodexCommand, agentRulesDir(), open(), NodeInfo, open(), Daemon (+7 more)

### Community 15 - "Envelope e envio do barramento"
Cohesion: 0.13
Nodes (7): MessageBus, participantKey(), execute(), deliver(), BusError, Envelope, isTerminal()

### Community 16 - "Placement.tsx"
Cohesion: 0.08
Nodes (38): openPortalAt(), craftMinSize(), NOTE_H, NOTE_W, PlaceCapture(), attachFiles(), expectAttachment(), expectAutomation() (+30 more)

### Community 17 - "src/client.ts"
Cohesion: 0.18
Nodes (9): Identity, Pending, rpcCraftBackend(), targetNotice(), Auth, buildRequest(), exitCodeForError(), ParamsOf (+1 more)

### Community 18 - "skills/src/index.ts"
Cohesion: 0.17
Nodes (25): ANDROID_SKILL_DESCRIPTION, ANDROID_SKILL_NAME, androidConnectedNotice(), androidGuide(), androidProfile(), PROFILES, BROWSER_SKILL_DESCRIPTION, BROWSER_SKILL_NAME (+17 more)

### Community 19 - "Comandos do Android"
Cohesion: 0.06
Nodes (40): Adb, AdbStream, Reader, AGENT_IDLE_MS, decodeXml(), DeviceAgent, freePort(), parseUiXml() (+32 more)

### Community 20 - "runtime.test.ts"
Cohesion: 0.09
Nodes (22): setup(), FakeClock, deliverUntilEnter(), DEV, GENERIC, HOOKED, LIDER, readyHooked() (+14 more)

### Community 21 - "RemoteLink"
Cohesion: 0.08
Nodes (6): close(), RemoteLink, RemoteShares, ShareNotification, ShareSnapshot, UiDrawing

### Community 22 - "ui.ts"
Cohesion: 0.06
Nodes (38): MessageKind, AttachmentId, AutomationId, ConnectionId, CraftId, FolderId, ID_PREFIXES, IdKind (+30 more)

### Community 23 - "Dependências do app desktop"
Cohesion: 0.06
Nodes (30): description, devDependencies, electron, @regente/adapters, @regente/daemon, @regente/storage, @regente/testkit, @types/react (+22 more)

### Community 24 - "agent-md.ts"
Cohesion: 0.20
Nodes (16): ancestors(), importsOf(), isFile(), isLazyRule(), listAgentMd(), MD_MAX_BYTES, mdAllowed(), MdEntry (+8 more)

### Community 25 - "dispatch.ts"
Cohesion: 0.07
Nodes (16): ALL_CAPABILITIES, Caller, canUseNote(), clip(), Handler, HANDLERS, interruptAllowed(), linkedCrafts() (+8 more)

### Community 26 - ".start"
Cohesion: 0.14
Nodes (19): killTree(), runningEmulators(), AndroidPerf, clampPerf(), CORE_CHOICES, defaultPerf(), gpuInUse(), GpuMode (+11 more)

### Community 27 - "Automações (rotinas)"
Cohesion: 0.09
Nodes (14): AUTOMATION_DEFAULTS, AutomationDeps, AutomationEvent, AutomationStore, DEV, NAMES, QA, REV (+6 more)

### Community 28 - "src/commands.ts"
Cohesion: 0.12
Nodes (27): CliError, resolveIdentity(), RpcClient, ANDROID_COMMANDS, askBatch(), bodyText(), BROWSER_COMMANDS, Command (+19 more)

### Community 29 - "NodeRuntime"
Cohesion: 0.16
Nodes (3): Clock, start(), NodeRuntime

### Community 30 - "self-update.ts"
Cohesion: 0.23
Nodes (6): inside(), realSwapDeps, swap(), SwapDeps, SwapPlan, dirs

### Community 31 - "protocol/src/team.ts"
Cohesion: 0.09
Nodes (27): previewGraph(), ProposalCard(), AgentRef, checkTeamSpec(), CraftRef, ExistingRef, isExistingRef(), LinkEnd (+19 more)

### Community 32 - "FakeAgent"
Cohesion: 0.14
Nodes (3): AgentIO, burst(), FakeAgent

### Community 33 - "Bloco dos editores (CraftNode)"
Cohesion: 0.09
Nodes (31): Attached, attachQueue, attachScreen(), blankAsked, CAPTURE, CRAFT_ABOUT, CRAFT_H, CRAFT_HEAD (+23 more)

### Community 34 - "Imagens do SDK Android"
Cohesion: 0.14
Nodes (26): createPhone(), PHONE_SPEC, phoneConfig(), phoneDir(), phoneExists(), PhoneSpec, REGENTE_PHONE, WARM_MARK (+18 more)

### Community 35 - "Processo principal e bandeja"
Cohesion: 0.10
Nodes (26): android, appIcon(), browsers, craftAnchor(), craftLog(), craftWatched, craftWindows, createSplash() (+18 more)

### Community 36 - "locate.ts"
Cohesion: 0.10
Nodes (43): CLAUDE_CODE_PROFILE, CLAUDE_HOOK_EVENTS, claudeArgs(), ClaudeArgsOptions, claudeProjectKey(), claudeSettings(), ClaudeSettingsOptions, cliCommand() (+35 more)

### Community 37 - "Atualização automática"
Cohesion: 0.11
Nodes (28): splashProgress(), splashStatus(), startUpdateWatch(), updateBeforeStart(), updateConfig(), blobPath(), changedFiles(), downloadFiles() (+20 more)

### Community 38 - "model.ts"
Cohesion: 0.11
Nodes (19): activePairs(), between(), clip(), describeNode(), FAILED, gridShape(), KIND_LABEL, MessageLog (+11 more)

### Community 39 - "folders.ts"
Cohesion: 0.15
Nodes (9): ATTACHMENT_READ_MAX, FOLDER_LIST_MAX, FolderError, FolderEvent, folderName(), FolderStore, listFolder(), FolderFile (+1 more)

### Community 40 - "vault.ts"
Cohesion: 0.08
Nodes (34): md, renderVaultMarkdown(), splitFrontmatter(), wikilink, WikiToken, fmtDate(), Folder, FOLDER_LABEL (+26 more)

### Community 41 - ".exec"
Cohesion: 0.16
Nodes (3): AndroidManager, alive(), touch()

### Community 42 - "Dependências do daemon"
Cohesion: 0.06
Nodes (31): dependencies, node-pty, @regente/adapters, @regente/protocol, @regente/skills, @regente/storage, ws, @xterm/addon-serialize (+23 more)

### Community 43 - "update-skill-catalog.ts"
Cohesion: 0.17
Nodes (10): collected, headers, json(), OUT, ranked, REPO_ROOT, repos, Source (+2 more)

### Community 44 - "desktop.e2e.test.ts"
Cohesion: 0.10
Nodes (13): addNode(), APP, ELECTRON, getAttribute(), link(), openChat(), panel(), Perf (+5 more)

### Community 46 - "Página de navegador (CDP)"
Cohesion: 0.11
Nodes (3): BrowserPage, keyInfo(), agentSizedPortalView()

### Community 47 - "Visão do portal no Electron"
Cohesion: 0.13
Nodes (26): agentSized, applied, apply(), cdp(), check(), CHECK_AT_MS, checking, checkNow() (+18 more)

### Community 48 - "packages_protocol_src_index_newid"
Cohesion: 0.12
Nodes (12): running, ws, running, ws, claudeSessionExists(), COMPACT_FOCUS, CANVAS_SCHEMA_VERSION, readCanvas() (+4 more)

### Community 49 - "Empacotamento do desktop"
Cohesion: 0.07
Nodes (21): cases, ELECTRON, out, ZOOMS, APP, appDir, build, cli (+13 more)

### Community 50 - "PortalStore"
Cohesion: 0.20
Nodes (4): PortalStore, titleFor(), UiParamsOf, UiPortal

### Community 51 - "NdjsonDecoder"
Cohesion: 0.23
Nodes (6): DecodedFrame, DEFAULT_MAX_FRAME_CHARS, encodeFrame(), NdjsonDecoder, parse(), enc

### Community 52 - "FakePty"
Cohesion: 0.07
Nodes (24): isAllowedOrigin(), Client, connected(), ParamsOf, sockets, start(), start(), running (+16 more)

### Community 53 - "ui-server.ts"
Cohesion: 0.12
Nodes (10): HUMAN_METHODS, Json, LOCAL, UiFailure, BusErrorReason, CODE, MethodName, RpcErrorCode (+2 more)

### Community 54 - "page.ts"
Cohesion: 0.24
Nodes (9): HOME, LOGIN, ConsoleEntry, Msg, NAMED, NetEntry, PageItem, PageSnapshot (+1 more)

### Community 55 - "UiConnection"
Cohesion: 0.16
Nodes (5): toUiConnections(), toUiNode(), UiConnection, UiServer, UiMethod

### Community 56 - "Loja de notas"
Cohesion: 0.12
Nodes (6): safeFileName(), NoteError, NoteStore, TeamResult, TeamSpec, UiNote

### Community 57 - "skills/src/index.ts"
Cohesion: 0.08
Nodes (28): GITHUB, Manifest, parseFrontmatter(), RepoHit, safeRel(), sha256(), SkillDetail, SkillFile (+20 more)

### Community 58 - "Publicação de versões"
Cohesion: 0.09
Nodes (18): args, auth, body, DIST, FileEntry, have, keep, key (+10 more)

### Community 59 - "daemon.ts"
Cohesion: 0.06
Nodes (26): ATTACHMENT_SIZE, AUTO_COMPACT_DEFAULT, ExtraPreset, FOLDER_SIZE, isDir(), NodeRestore, TRASH_ORDER, TrashEntry (+18 more)

### Community 60 - "TerminalNode.tsx"
Cohesion: 0.07
Nodes (47): bodyRect(), CanvasNode, FOOT_H, grow(), HEAD_H, MIN_H, MIN_W, NODE_H (+39 more)

### Community 61 - "CraftStore"
Cohesion: 0.05
Nodes (33): CRAFT, CRAFT_APPS, CraftDef, GraphicsMode, appsDir(), CraftInstall, CraftInstaller, CraftSettings (+25 more)

### Community 62 - "Browser"
Cohesion: 0.22
Nodes (3): Browser, runOne(), DownloadEntry

### Community 64 - "Configuração base do TypeScript"
Cohesion: 0.10
Nodes (20): compilerOptions, allowImportingTsExtensions, erasableSyntaxOnly, exactOptionalPropertyTypes, forceConsistentCasingInFileNames, isolatedModules, lib, module (+12 more)

### Community 65 - "Dependências da CLI"
Cohesion: 0.10
Nodes (20): dependencies, @regente/adapters, @regente/protocol, @regente/skills, @regente/storage, description, devDependencies, @regente/daemon (+12 more)

### Community 66 - ".constructor"
Cohesion: 0.17
Nodes (4): AttachmentStore, kindOf(), UiAttachment, attachmentDir()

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
Nodes (48): DialogRule, realClock, CraftCommand, AddClaudeCodeInput, AddNodeInput, DaemonOptions, NodeNameTaken, CHECK_DEFAULT_LINES (+40 more)

### Community 72 - "rpc.ts"
Cohesion: 0.08
Nodes (27): AttachmentInfo, AttachmentRef, DEFAULT_CAPABILITIES, Empty, EXIT_FOR_ERROR, FolderInfo, isMethodName(), METHOD_NAMES (+19 more)

### Community 73 - "bench-daemon-cpu.ts"
Cohesion: 0.12
Nodes (13): BUSY, busyTimer, c0, c1, client, IDLE, ptys, root (+5 more)

### Community 74 - "testkit/src/index.ts"
Cohesion: 0.25
Nodes (14): AskAction, DEFAULT_SCENARIO, isScenarioName(), resolveScenario(), Scenario, ScenarioName, SCENARIOS, FAKEAGENT_MAIN (+6 more)

### Community 75 - "bus.ts"
Cohesion: 0.04
Nodes (48): BusEvent, BusOptions, DEFAULT_MAX_QUEUE, DEFAULT_RATE_LIMIT, InboxQuery, HUMAN, idx, NODES (+40 more)

### Community 76 - "newId"
Cohesion: 0.13
Nodes (22): HOSTILE, multi, single, Body, createEnvelope(), HumanRef, NewEnvelopeInput, StatusEntry (+14 more)

### Community 77 - "shortcuts.ts"
Cohesion: 0.39
Nodes (5): fixAppShortcuts(), links(), shortcutDirs(), ShortcutInfo, ShortcutIo

### Community 78 - "server.ts"
Cohesion: 0.18
Nodes (6): dispatch(), defaultSocketPath(), RpcServer, errorResponse, resultResponse(), RpcResponse

### Community 79 - "ref_node_path"
Cohesion: 0.08
Nodes (17): ADB_PORT, CRAFT_MIN_PX, CraftWindowInfo, SCRIPT, MAIN, REPO, sups, EXE (+9 more)

### Community 80 - "cli.test.ts"
Cohesion: 0.19
Nodes (8): agentEnv(), answerOnce(), cli(), CLI_MAIN, Result, WS, parseDuration(), ExitCode

### Community 81 - "ref_node_crypto"
Cohesion: 0.20
Nodes (5): newToken(), Principal, same(), TokenRegistry, ADR-0001

### Community 82 - "canvas-file.ts"
Cohesion: 0.08
Nodes (34): ThreadId, atomicWrite(), atomicWriteAsync(), canvasFile, CanvasFileInput, noteFile(), readNoteText(), removeNoteFile() (+26 more)

### Community 83 - "browser/manager.ts"
Cohesion: 0.20
Nodes (6): RunResult, BrowserSession, BrowserManager, { app, BrowserWindow }, path, electron

### Community 84 - "usage.ts"
Cohesion: 0.23
Nodes (4): Call, findSessionFile(), SessionUsage, UsageTally

### Community 85 - "AutomationNode.tsx"
Cohesion: 0.06
Nodes (52): ANDROID_H, ANDROID_W, AndroidNode(), deviceLabel(), gb(), KEYS, mb(), PerfPopover() (+44 more)

### Community 87 - "McpClient"
Cohesion: 0.18
Nodes (7): claudeMcpConfig(), McpClient, McpClientOptions, McpError, REGENTE_MCP_ENV_VARS, regenteMcpServer(), stillStarting()

### Community 88 - "floors.ts"
Cohesion: 0.42
Nodes (8): branchExists(), createFloor(), floorDirty(), FloorError, floorRepo(), git(), removeFloor(), slugify()

### Community 89 - "Scripts npm"
Cohesion: 0.15
Nodes (13): scripts, build:cli, build:desktop, check, desktop, desktop:demo, lint, package (+5 more)

### Community 90 - "cli/src/index.ts"
Cohesion: 0.26
Nodes (6): Env, CliIO, USAGE, versionText(), PROTOCOL_VERSION, REGENTE_VERSION

### Community 91 - "arrange.test.ts"
Cohesion: 0.36
Nodes (3): arrange(), ARRANGE_GAP, ArrangeItem

### Community 92 - "persist.ts"
Cohesion: 0.29
Nodes (6): openBus(), OpenedBus, persistTo(), parseThreadFile(), fresh(), ThreadLog

### Community 93 - "daemon/src/main.ts"
Cohesion: 0.31
Nodes (6): defaultWorkspace(), FAKEAGENT_PROFILE, isAlive(), main(), runningDaemon(), WorkspaceId

### Community 94 - "Dependências do storage"
Cohesion: 0.17
Nodes (11): dependencies, @regente/protocol, zod, description, exports, @regente/protocol, zod, name (+3 more)

### Community 95 - "Dependências do testkit"
Cohesion: 0.17
Nodes (11): dependencies, node-pty, @regente/protocol, description, exports, node-pty, @regente/protocol, name (+3 more)

### Community 97 - ".#handle"
Cohesion: 0.06
Nodes (13): toUiMessage(), attachmentSize(), GuestConnection, hostName(), Invite, localAddresses(), publicWorkspace(), Refused (+5 more)

### Community 98 - "attachments.ts"
Cohesion: 0.25
Nodes (5): AttachmentError, AttachmentEvent, IMAGE, TEXT, ATTACHMENT_MAX_BYTES

### Community 99 - "notes.ts"
Cohesion: 0.25
Nodes (3): NoteEvent, NOTE_MAX_CHARS, NoteImage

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

### Community 104 - "demo-daemon.ts"
Cohesion: 0.25
Nodes (7): daemon, exe, PROFILE, ROOT, rootArg, stop(), ws

### Community 105 - "browser/commands.ts"
Cohesion: 0.17
Nodes (14): downloadLine(), netLine(), num(), PASSIVE, Point, problems(), readPage(), runBrowserScript() (+6 more)

### Community 107 - "Icon"
Cohesion: 0.12
Nodes (33): ZoomControls(), ChatPanel(), ChatPanelProps, PairFilter, Icon(), PATHS, useSession(), Cursors() (+25 more)

### Community 108 - "Dependências das skills"
Cohesion: 0.25
Nodes (7): dependencies, description, exports, name, private, type, version

### Community 109 - "agent.test.ts"
Cohesion: 0.15
Nodes (8): Call, DEV, LIDER, setup(), WS, DEV, LIDER, WS

### Community 110 - "emulator.ts"
Cohesion: 0.13
Nodes (18): AndroidFrame, AndroidInput, androidVersion(), AvdEntry, BootKind, Client, AvdInfo, consoleCommand() (+10 more)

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
Cohesion: 0.15
Nodes (11): androidJar, jdks, OUT, platform, ROOT, sdk, sources, SRC (+3 more)

### Community 115 - "Ícone do FilmCraft"
Cohesion: 0.67
Nodes (3): Regente Criacao catalog, FilmCraft video editor, FilmCraft App Icon (engraved owl on purple)

### Community 116 - "Tela de abertura (splash)"
Cohesion: 0.67
Nodes (3): Splash screen (H17), window.setProgress (H23 download progress), window.setStatus

### Community 117 - "PtyBatcher"
Cohesion: 0.24
Nodes (5): PTY_BATCH_DELAY_MS, PTY_BATCH_MAX_BYTES, PtyBatcher, PtyBatchOptions, batcher()

### Community 120 - "createTray"
Cohesion: 0.43
Nodes (7): busyAgents(), createTray(), quitFromTray(), refreshTray(), restartToUpdate(), showWindow(), trayMenu()

### Community 125 - "build-cli.ts"
Cohesion: 0.09
Nodes (21): esbuild, postject, BLOB, BUNDLE, bundleSha, EXE, KEEP, mb (+13 more)

### Community 128 - "input.ts"
Cohesion: 0.23
Nodes (8): AgentOptions, AgentState, SPINNER, InputEvent, InputParser, partialSuffix(), readEscape(), parse()

### Community 129 - ".handle"
Cohesion: 0.11
Nodes (12): DownloadHooks, fileIn(), freePath(), listDownloads(), PortalDownloads, safeName(), dirs, json() (+4 more)

### Community 131 - "pty/session.ts"
Cohesion: 0.12
Nodes (8): NodePtyProcess, NodePtySpawnOptions, spawnNodePty(), usableCwd(), Listener, PtyExitInfo, PtyGoneError, PtyProcess

### Community 134 - "ref_node_crypto"
Cohesion: 0.31
Nodes (6): CliResult, send(), argValue(), commandFor(), main(), runCli()

### Community 136 - "mcp.test.ts"
Cohesion: 0.20
Nodes (5): craftParams(), cli(), CLI_MAIN, WS, GPU_CRASH_RULE

### Community 137 - "fake-craft.ts"
Cohesion: 0.38
Nodes (6): app(), FAKE_CRAFT, FAKE_CRAFT_WINDOW, log(), mcp(), TOOLS

## Ambiguous Edges - Review These
- `graphify usage rules for Claude` → `Regente README (requirements, commands, structure)`  [AMBIGUOUS]
  CLAUDE.md · relation: conceptually_related_to

## Knowledge Gaps
- **75 isolated node(s):** `@regente/protocol`, `@xterm/addon-fit`, `@xterm/addon-unicode11`, `@xterm/xterm`, `@xyflow/react` (+70 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1140 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **13 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `vitest` connect `ref_node_path` to `share.test.ts`, `.handle`, `App.tsx`, `input.ts`, `mcp.test.ts`, `PortalLayer.tsx`, `Screenshot.tsx`, `skills/src/index.ts`, `Comandos do Android`, `runtime.test.ts`, `ui.ts`, `agent-md.ts`, `.start`, `Automações (rotinas)`, `self-update.ts`, `protocol/src/team.ts`, `Bloco dos editores (CraftNode)`, `Imagens do SDK Android`, `locate.ts`, `Atualização automática`, `model.ts`, `vault.ts`, `desktop.e2e.test.ts`, `packages_protocol_src_index_newid`, `NdjsonDecoder`, `FakePty`, `page.ts`, `skills/src/index.ts`, `daemon.ts`, `TerminalNode.tsx`, `CraftStore`, `Pacote raiz`, `daemon/src/index.ts`, `rpc.ts`, `bus.ts`, `newId`, `shortcuts.ts`, `cli.test.ts`, `usage.ts`, `cli/src/index.ts`, `arrange.test.ts`, `agent.test.ts`, `emulator.ts`, `PtyBatcher`?**
  _High betweenness centrality (0.074) - this node is a cross-community bridge._
- **What connects `@regente/protocol`, `@xterm/addon-fit`, `@xterm/addon-unicode11` to the rest of the system?**
  _75 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `share.test.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.05454545454545454 - nodes in this community are weakly interconnected._
- **Why does `Daemon` connect `Daemon` to `share.test.ts`, `mcp.test.ts`, `StaticDirectory`, `host.ts`, `Envelope e envio do barramento`, `RemoteLink`, `Automações (rotinas)`, `NodeRuntime`, `packages_protocol_src_index_newid`, `PortalStore`, `FakePty`, `ui-server.ts`, `UiConnection`, `Loja de notas`, `skills/src/index.ts`, `daemon.ts`, `CraftStore`, `.constructor`, `daemon/src/index.ts`, `bench-daemon-cpu.ts`, `server.ts`, `ref_node_path`, `cli.test.ts`, `canvas-file.ts`, `UiWorkspace`, `floors.ts`, `daemon/src/main.ts`, `.#handle`, `demo-daemon.ts`, `ApiContext`?**
  _High betweenness centrality (0.042) - this node is a cross-community bridge._
- **Should `App.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.07811447811447811 - nodes in this community are weakly interconnected._
- **Why does `ws` connect `Dependências do daemon` to `share.test.ts`, `host.ts`, `FakePty`, `ui-server.ts`?**
  _High betweenness centrality (0.025) - this node is a cross-community bridge._

### Low-confidence Hints
_AMBIGUOUS edges — the extractor was unsure. Verify before acting on these._

- **What is the exact relationship between `graphify usage rules for Claude` and `Regente README (requirements, commands, structure)`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._