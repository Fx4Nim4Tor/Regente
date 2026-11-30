# Graph Report - Maestri  (2026-11-30)

## Corpus Check
- 270 files · ~297,163 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 7 file(s) not represented in the graph (top: (none) 4, .dex 1, .ico 1)

## Summary
- 3534 nodes · 9427 edges · 126 communities (109 shown, 17 thin omitted)
- Extraction: 94% EXTRACTED · 6% INFERRED · 0% AMBIGUOUS · INFERRED: 530 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `3f704a07`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- UiClient
- mcp.ts
- .#handle
- adapters/src/index.ts
- android/agent.ts
- skills-store.ts
- Sessão da tela e bloco Android
- Espelho de tela e PTY
- skills/src/index.ts
- template-file.ts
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
- perf.ts
- Atualização automática
- Placement.tsx
- .trashItem
- vault.ts
- NodeRuntime e progresso de entrega
- Dependências do daemon
- bench-daemon-cpu.ts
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
- FakePty
- UiConnection
- Loja de notas
- SkillLibrary
- Publicação de versões
- daemon.ts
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
- runtime.ts
- src/catalog.ts
- runtime.test.ts
- arrange.test.ts
- bus.ts
- daemon/src/main.ts
- NoteNode.tsx
- agent-md.ts
- ref_node_fs
- daemon/src/index.ts
- fake-craft.ts
- storage/src/index.ts
- render-icon.mjs
- electron
- AndroidNode.tsx
- build-cli.ts
- ui-server.test.ts
- stub-cli.ts
- Scripts npm
- src/commands.ts
- daemon-process.ts
- Dependências do storage
- Dependências do testkit
- browser/commands.ts
- rpc.ts
- share.test.ts
- StaticDirectory
- ref_xyflow_react
- Configuração TS do renderer
- Dependências dos adaptadores
- Dependências do protocolo
- daemon.ts
- BrowserManager
- PtyHarness
- demo-daemon.ts
- Dependências das skills
- attachments.ts
- Ícone e mascote do Regente
- tsconfig raiz
- Ícone do PhotoCraft
- eslint.config.js
- Ícone do FilmCraft
- Tela de abertura (splash)
- PtyBatcher
- Tipos de CSS
- agent.test.ts
- Tipos do postject
- engines
- NodePtyProcess
- input.ts
- .handle
- fakeagent/main.ts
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

## Communities (126 total, 17 thin omitted)

### Community 0 - "UiClient"
Cohesion: 0.11
Nodes (13): ClientStatus, Pending, SocketFactory, SocketLike, client(), clients, daemons, UiClient (+5 more)

### Community 1 - "mcp.ts"
Cohesion: 0.22
Nodes (8): McpCallResult, McpTool, resolvePath(), CraftBackend, CraftTools, McpServeOptions, serveMcp(), CraftInfo

### Community 2 - ".#handle"
Cohesion: 0.08
Nodes (9): NodeInfo, GuestConnection, hostName(), localAddresses(), publicWorkspace(), Refused, ShareHost, PresenceView (+1 more)

### Community 3 - "adapters/src/index.ts"
Cohesion: 0.07
Nodes (52): CLAUDE_CODE_PROFILE, CLAUDE_HOOK_EVENTS, claudeArgs(), ClaudeArgsOptions, claudeEnv(), claudeProjectKey(), claudeSettings(), ClaudeSettingsOptions (+44 more)

### Community 4 - "android/agent.ts"
Cohesion: 0.14
Nodes (9): Adb, AdbStream, Reader, AGENT_IDLE_MS, decodeXml(), DeviceAgent, freePort(), parseUiXml() (+1 more)

### Community 5 - "skills-store.ts"
Cohesion: 0.07
Nodes (54): AgentModelButton(), choosesModel(), CLAUDE_MODELS, CODEX_EFFORTS, effortLabel(), EFFORTS, modelLabel(), ModelPicker() (+46 more)

### Community 6 - "Sessão da tela e bloco Android"
Cohesion: 0.03
Nodes (22): PortalRunner, PtySink, Queued, REMOVALS, SessionState, Window, CanvasNow, CRAFT_TITLE (+14 more)

### Community 7 - "Espelho de tela e PTY"
Cohesion: 0.06
Nodes (9): Clock, draftOf(), joinCells(), ScreenMirror, screen(), idlePrompt(), forceKill(), PtySession (+1 more)

### Community 8 - "skills/src/index.ts"
Cohesion: 0.18
Nodes (23): ANDROID_SKILL_DESCRIPTION, ANDROID_SKILL_NAME, androidConnectedNotice(), androidGuide(), androidProfile(), PROFILES, BROWSER_SKILL_DESCRIPTION, BROWSER_SKILL_NAME (+15 more)

### Community 9 - "template-file.ts"
Cohesion: 0.09
Nodes (13): NoteEvent, NOTE_MAX_CHARS, MAX_DRAWINGS, Ref, TEMPLATE_ATTACHMENT_MAX, TEMPLATE_ATTACHMENTS_TOTAL, TEMPLATE_KIND, TEMPLATE_MAX_BYTES (+5 more)

### Community 10 - "host.ts"
Cohesion: 0.04
Nodes (38): toUiMessage(), Pending, ATTACHMENT_SIZE, attachmentSize(), Invite, Json, ShareSnapshot, Tagged (+30 more)

### Community 11 - "PortalLayer.tsx"
Cohesion: 0.06
Nodes (41): Stacking, emit(), EMPTY, folderPicked, listeners, noticeTimers, onDownloadFolder(), portalOfContents() (+33 more)

### Community 12 - "Screenshot.tsx"
Cohesion: 0.08
Nodes (49): linkInBox(), DrawCapture(), DrawingLayer(), freehand(), Shape, sharpShot(), capture(), COLORS (+41 more)

### Community 13 - "Documentos de plano e arquitetura"
Cohesion: 0.06
Nodes (36): CI check job (Windows/Ubuntu/macOS matrix), Renderer index.html (CSP, #root, app.js), graphify usage rules for Claude, ADR-002: share a live workspace (C6), Guest Claude as remote external node (addExternalNode), ADR-001: how agents communicate in Regente, Claude Code hooks for state (SessionStart, UserPromptSubmit, Stop, Notification), Inferred reply fallback (last_assistant_message, inferred:true) (+28 more)

### Community 14 - "ui-server.ts"
Cohesion: 0.13
Nodes (8): HUMAN_METHODS, isAllowedOrigin(), Json, LOCAL, UiServer, isUiMethod(), UiParams, parseTemplate()

### Community 15 - "Envelope e envio do barramento"
Cohesion: 0.12
Nodes (9): MessageBus, participantKey(), execute(), deliver(), BusError, OpenedBus, Envelope, isTerminal() (+1 more)

### Community 16 - "AndroidManager"
Cohesion: 0.09
Nodes (11): AndroidManager, alive(), killTree(), listAvds(), readIni(), runningEmulators(), AndroidPerf, gpuInUse() (+3 more)

### Community 17 - "testkit/src/index.ts"
Cohesion: 0.25
Nodes (14): AskAction, DEFAULT_SCENARIO, isScenarioName(), resolveScenario(), Scenario, ScenarioName, SCENARIOS, FAKEAGENT_MAIN (+6 more)

### Community 18 - "App.tsx"
Cohesion: 0.07
Nodes (58): ATTACHMENT_SIZE, CanvasNode, edgeTypes, FIT, keepNode(), NO_DRAWINGS, nodeTypes, NONE (+50 more)

### Community 19 - "Comandos do Android"
Cohesion: 0.09
Nodes (31): UiNode, APP_ALIASES, CHANGE_WAIT_MS, Device, DeviceSession, findApp(), IMAGE_MARK(), KEYS (+23 more)

### Community 20 - "delivery.ts"
Cohesion: 0.17
Nodes (14): deliverUntilEnter(), AUTOMATION_SENDER_PREFIX, INLINE_BODY_MAX_CHARS, ParsedHeader, renderDelivery(), RenderedDelivery, renderHeader(), RenderOptions (+6 more)

### Community 21 - "Workspaces remotos (convidado)"
Cohesion: 0.10
Nodes (4): RemoteLink, RemoteShares, ShareNotification, Invite

### Community 22 - "ui.ts"
Cohesion: 0.07
Nodes (36): Body, HumanRef, LIMITS, MessageKind, NewEnvelopeInput, StatusEntry, Timestamp, TRANSITIONS (+28 more)

### Community 23 - "Dependências do app desktop"
Cohesion: 0.05
Nodes (43): dependencies, @grpc/grpc-js, @grpc/proto-loader, marked, node-pty, perfect-freehand, react, react-dom (+35 more)

### Community 24 - "Daemon"
Cohesion: 0.05
Nodes (17): startDaemon(), CodexCommand, open(), open(), claudeSessionExists(), Daemon, installSpec(), isClaude() (+9 more)

### Community 25 - "dispatch.ts"
Cohesion: 0.04
Nodes (25): ALL_CAPABILITIES, ApiContext, Caller, callerFor(), canUseNote(), clip(), Handler, HANDLERS (+17 more)

### Community 26 - "build-android-agent.ts"
Cohesion: 0.11
Nodes (15): AvdInfo, consoleCommand(), consoleToken(), RunningEmulator, androidJar, jdks, OUT, platform (+7 more)

### Community 27 - "Automações (rotinas)"
Cohesion: 0.09
Nodes (14): AUTOMATION_DEFAULTS, AutomationDeps, AutomationEvent, AutomationStore, DEV, NAMES, QA, REV (+6 more)

### Community 28 - "src/commands.ts"
Cohesion: 0.14
Nodes (19): CliError, resolveIdentity(), askBatch(), bodyText(), craftParams(), debug(), findOnPath(), hook() (+11 more)

### Community 29 - "mcp.test.ts"
Cohesion: 0.22
Nodes (4): cli(), CLI_MAIN, WS, GPU_CRASH_RULE

### Community 30 - "self-update.ts"
Cohesion: 0.22
Nodes (7): inside(), realSwapDeps, selfUpdate(), swap(), SwapDeps, SwapPlan, dirs

### Community 31 - "protocol/src/team.ts"
Cohesion: 0.09
Nodes (28): previewGraph(), ProposalCard(), NoteTitle, AgentRef, checkTeamSpec(), CraftRef, ExistingRef, isExistingRef() (+20 more)

### Community 33 - "Bloco dos editores (CraftNode)"
Cohesion: 0.08
Nodes (33): Attached, attachQueue, attachScreen(), blankAsked, CAPTURE, CRAFT_ABOUT, CRAFT_H, CRAFT_HEAD (+25 more)

### Community 34 - "Imagens do SDK Android"
Cohesion: 0.11
Nodes (36): AndroidFrame, androidVersion(), createPhone(), PHONE_SPEC, phoneConfig(), phoneDir(), phoneExists(), PhoneSpec (+28 more)

### Community 35 - "Processo principal e bandeja"
Cohesion: 0.10
Nodes (30): AndroidInput, busyAgents(), craftAnchor(), craftLog(), craftWatched, craftWindows, createSplash(), createTray() (+22 more)

### Community 36 - "perf.ts"
Cohesion: 0.21
Nodes (15): parseIni(), clampPerf(), CORE_CHOICES, defaultPerf(), GpuMode, ini(), loadPerf(), perfArgs() (+7 more)

### Community 37 - "Atualização automática"
Cohesion: 0.11
Nodes (28): splashProgress(), splashStatus(), startUpdateWatch(), updateBeforeStart(), updateConfig(), blobPath(), changedFiles(), downloadFiles() (+20 more)

### Community 38 - "Placement.tsx"
Cohesion: 0.08
Nodes (40): craftMinSize(), IconName, NOTE_H, NOTE_W, PlaceCapture(), attachFiles(), expectAttachment(), expectAutomation() (+32 more)

### Community 40 - "vault.ts"
Cohesion: 0.08
Nodes (34): md, renderVaultMarkdown(), splitFrontmatter(), wikilink, WikiToken, fmtDate(), Folder, FOLDER_LABEL (+26 more)

### Community 42 - "Dependências do daemon"
Cohesion: 0.07
Nodes (29): dependencies, node-pty, @regente/adapters, @regente/protocol, @regente/skills, @regente/storage, ws, @xterm/addon-serialize (+21 more)

### Community 43 - "bench-daemon-cpu.ts"
Cohesion: 0.11
Nodes (14): BUSY, busyTimer, c0, c1, client, daemon, IDLE, ptys (+6 more)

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
Nodes (15): session, activePairs(), clip(), FAILED, gridShape(), KIND_LABEL, MessageLog, OPEN_ASK (+7 more)

### Community 49 - "Empacotamento do desktop"
Cohesion: 0.07
Nodes (21): cases, ELECTRON, out, ZOOMS, APP, appDir, build, cli (+13 more)

### Community 50 - ".removeWorkspace"
Cohesion: 0.14
Nodes (5): PortalStore, titleFor(), UiParamsOf, UiPortal, TemplateFile

### Community 51 - "NdjsonDecoder"
Cohesion: 0.13
Nodes (10): Pending, RpcClient, DecodedFrame, DEFAULT_MAX_FRAME_CHARS, encodeFrame(), NdjsonDecoder, parse(), enc (+2 more)

### Community 52 - "ref_react"
Cohesion: 0.17
Nodes (12): listeners, useMdPanel(), Entry, fileName(), fmt(), folderOf(), GROUPS, Info (+4 more)

### Community 53 - "newId"
Cohesion: 0.11
Nodes (22): DEV, LIDER, startAgent(), WS, HOSTILE, multi, single, createEnvelope() (+14 more)

### Community 54 - "FakePty"
Cohesion: 0.17
Nodes (5): start(), start(), FakePty, SpawnerOptions, PtyProcess

### Community 55 - "UiConnection"
Cohesion: 0.21
Nodes (4): toUiConnections(), toUiNode(), UiConnection, UiMethod

### Community 56 - "Loja de notas"
Cohesion: 0.19
Nodes (4): NoteError, NoteStore, NoteImage, UiNote

### Community 57 - "SkillLibrary"
Cohesion: 0.13
Nodes (16): GITHUB, Manifest, parseFrontmatter(), RepoHit, safeRel(), sha256(), SkillDetail, SkillFile (+8 more)

### Community 58 - "Publicação de versões"
Cohesion: 0.09
Nodes (18): args, auth, body, DIST, FileEntry, have, keep, key (+10 more)

### Community 59 - "daemon.ts"
Cohesion: 0.11
Nodes (26): CraftCommand, AddClaudeCodeInput, AddNodeInput, ATTACHMENT_SIZE, AUTO_COMPACT_DEFAULT, COMPACT_FOCUS, DaemonOptions, ExtraPreset (+18 more)

### Community 60 - "Composer e menções"
Cohesion: 0.10
Nodes (29): bodyRect(), CanvasNode, FOOT_H, grow(), HEAD_H, MIN_H, MIN_W, NODE_H (+21 more)

### Community 61 - "CraftStore"
Cohesion: 0.05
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
Cohesion: 0.18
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

### Community 71 - "runtime.ts"
Cohesion: 0.10
Nodes (23): realClock, PromptMatch, applyHumanInput(), submitsPrompt(), nextState(), PASSIVE_NOTIFICATIONS, SELF_TO_STATE, StateSignal (+15 more)

### Community 72 - "src/catalog.ts"
Cohesion: 0.15
Nodes (12): ANTHROPIC, CATEGORY_LABELS, F2_CATALOG, GENERATED, GeneratedSkill, POCOCK, POPULAR, PT (+4 more)

### Community 73 - "runtime.test.ts"
Cohesion: 0.19
Nodes (8): setup(), FakeClock, DEV, GENERIC, HOOKED, LIDER, readyHooked(), setup()

### Community 75 - "bus.ts"
Cohesion: 0.04
Nodes (50): BusEvent, BusOptions, DEFAULT_MAX_QUEUE, DEFAULT_RATE_LIMIT, InboxQuery, HUMAN, idx, NODES (+42 more)

### Community 76 - "daemon/src/main.ts"
Cohesion: 0.23
Nodes (9): android, browsers, close(), defaultWorkspace(), FAKEAGENT_PROFILE, isAlive(), main(), runningDaemon() (+1 more)

### Community 77 - "NoteNode.tsx"
Cohesion: 0.40
Nodes (9): addToNote(), imageFiles(), isImageName(), nameOf(), pathOfImage(), toBase64(), NoteData, NoteFlowNode (+1 more)

### Community 78 - "agent-md.ts"
Cohesion: 0.21
Nodes (17): agentRulesDir(), ancestors(), importsOf(), isFile(), isLazyRule(), listAgentMd(), MD_MAX_BYTES, mdAllowed() (+9 more)

### Community 79 - "ref_node_fs"
Cohesion: 0.06
Nodes (23): ADB_PORT, CRAFT_MIN_PX, CraftWindowInfo, SCRIPT, running, ws, running, ws (+15 more)

### Community 80 - "daemon/src/index.ts"
Cohesion: 0.06
Nodes (34): newToken(), Principal, same(), TokenRegistry, ADR-0001, NodeNameTaken, CHECK_DEFAULT_LINES, CHECK_MAX_LINES (+26 more)

### Community 81 - "fake-craft.ts"
Cohesion: 0.38
Nodes (6): app(), FAKE_CRAFT, FAKE_CRAFT_WINDOW, log(), mcp(), TOOLS

### Community 82 - "storage/src/index.ts"
Cohesion: 0.05
Nodes (44): WorkspaceId, atomicWriteAsync(), CANVAS_SCHEMA_VERSION, canvasFile, CanvasFileInput, Finite, Linkable, noteFile() (+36 more)

### Community 84 - "electron"
Cohesion: 0.40
Nodes (3): { app, BrowserWindow }, path, electron

### Community 85 - "AndroidNode.tsx"
Cohesion: 0.06
Nodes (53): ANDROID_H, ANDROID_W, AndroidNode(), deviceLabel(), gb(), KEYS, mb(), PerfPopover() (+45 more)

### Community 86 - "build-cli.ts"
Cohesion: 0.09
Nodes (21): esbuild, postject, BLOB, BUNDLE, bundleSha, EXE, KEEP, mb (+13 more)

### Community 87 - "ui-server.test.ts"
Cohesion: 0.30
Nodes (5): Client, connected(), ParamsOf, sockets, DaemonInfo

### Community 88 - "stub-cli.ts"
Cohesion: 0.83
Nodes (3): json(), main(), readStdin()

### Community 89 - "Scripts npm"
Cohesion: 0.15
Nodes (13): scripts, build:cli, build:desktop, check, desktop, desktop:demo, lint, package (+5 more)

### Community 90 - "src/commands.ts"
Cohesion: 0.13
Nodes (18): Env, Identity, ANDROID_COMMANDS, BROWSER_COMMANDS, CliIO, Command, COMMANDS, JSON_OPT (+10 more)

### Community 93 - "daemon-process.ts"
Cohesion: 0.08
Nodes (20): Connection, DaemonSupervisor, isAlive(), readUiConnection(), SupervisorOptions, MAIN, REPO, supervisor() (+12 more)

### Community 94 - "Dependências do storage"
Cohesion: 0.17
Nodes (11): dependencies, @regente/protocol, zod, description, exports, @regente/protocol, zod, name (+3 more)

### Community 95 - "Dependências do testkit"
Cohesion: 0.17
Nodes (11): dependencies, node-pty, @regente/protocol, description, exports, node-pty, @regente/protocol, name (+3 more)

### Community 96 - "browser/commands.ts"
Cohesion: 0.13
Nodes (24): RunResult, BrowserSession, downloadLine(), netLine(), PASSIVE, Point, problems(), readPage() (+16 more)

### Community 97 - "rpc.ts"
Cohesion: 0.05
Nodes (39): dispatch(), defaultSocketPath(), RpcServer, UiFailure, SendInput, Attachment, Priority, AttachmentInfo (+31 more)

### Community 98 - "share.test.ts"
Cohesion: 0.25
Nodes (7): Client, daemons, pair(), ParamsOf, roots, sockets, start()

### Community 99 - "StaticDirectory"
Cohesion: 0.08
Nodes (3): pairKey(), StaticDirectory, SavedLink

### Community 100 - "ref_xyflow_react"
Cohesion: 0.19
Nodes (7): App(), DARK, initTheme(), LIGHT, listeners, setTheme(), Theme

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
Cohesion: 0.11
Nodes (9): Apply, Sink, TeamBroker, TeamError, running, ws, MAESTRO_CAPABILITIES, TeamDecision (+1 more)

### Community 107 - "demo-daemon.ts"
Cohesion: 0.25
Nodes (7): daemon, exe, PROFILE, ROOT, rootArg, stop(), ws

### Community 108 - "Dependências das skills"
Cohesion: 0.25
Nodes (7): dependencies, description, exports, name, private, type, version

### Community 110 - "attachments.ts"
Cohesion: 0.11
Nodes (14): ATTACHMENT_READ_MAX, AttachmentError, AttachmentEvent, IMAGE, kindOf(), TEXT, FOLDER_LIST_MAX, FolderError (+6 more)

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
Cohesion: 0.24
Nodes (5): PTY_BATCH_DELAY_MS, PTY_BATCH_MAX_BYTES, PtyBatcher, PtyBatchOptions, batcher()

### Community 120 - "agent.test.ts"
Cohesion: 0.29
Nodes (5): Call, DEV, LIDER, setup(), WS

### Community 128 - "input.ts"
Cohesion: 0.19
Nodes (10): AgentOptions, AgentState, burst(), CliResult, SPINNER, InputEvent, InputParser, partialSuffix() (+2 more)

### Community 129 - ".handle"
Cohesion: 0.21
Nodes (7): DownloadHooks, fileIn(), freePath(), listDownloads(), PortalDownloads, safeName(), dirs

### Community 133 - "fakeagent/main.ts"
Cohesion: 0.36
Nodes (5): send(), argValue(), commandFor(), main(), runCli()

### Community 136 - "cli.test.ts"
Cohesion: 0.14
Nodes (10): EXE, FAKEAGENT, REPO, agentEnv(), answerOnce(), cli(), CLI_MAIN, Result (+2 more)

## Ambiguous Edges - Review These
- `graphify usage rules for Claude` → `Regente README (requirements, commands, structure)`  [AMBIGUOUS]
  CLAUDE.md · relation: conceptually_related_to

## Knowledge Gaps
- **74 isolated node(s):** `@regente/protocol`, `@xterm/addon-fit`, `@xterm/addon-unicode11`, `@xterm/xterm`, `@xyflow/react` (+69 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1134 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **17 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `vitest` connect `ref_node_fs` to `UiClient`, `.handle`, `input.ts`, `adapters/src/index.ts`, `cli.test.ts`, `skills/src/index.ts`, `Screenshot.tsx`, `Comandos do Android`, `ui.ts`, `Automações (rotinas)`, `mcp.test.ts`, `self-update.ts`, `protocol/src/team.ts`, `Bloco dos editores (CraftNode)`, `Imagens do SDK Android`, `perf.ts`, `Atualização automática`, `vault.ts`, `desktop.e2e.test.ts`, `session`, `NdjsonDecoder`, `newId`, `SkillLibrary`, `Composer e menções`, `Pacote raiz`, `runtime.ts`, `runtime.test.ts`, `arrange.test.ts`, `bus.ts`, `agent-md.ts`, `daemon/src/index.ts`, `storage/src/index.ts`, `ui-server.test.ts`, `src/commands.ts`, `daemon-process.ts`, `browser/commands.ts`, `rpc.ts`, `share.test.ts`, `daemon.ts`, `PtyBatcher`, `agent.test.ts`?**
  _High betweenness centrality (0.071) - this node is a cross-community bridge._
- **What connects `@regente/protocol`, `@xterm/addon-fit`, `@xterm/addon-unicode11` to the rest of the system?**
  _74 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `UiClient` be split into smaller, more focused modules?**
  _Cohesion score 0.11088709677419355 - nodes in this community are weakly interconnected._
- **Why does `Daemon` connect `Daemon` to `UiClient`, `.#handle`, `cli.test.ts`, `host.ts`, `ui-server.ts`, `Envelope e envio do barramento`, `Workspaces remotos (convidado)`, `dispatch.ts`, `Automações (rotinas)`, `mcp.test.ts`, `.trashItem`, `NodeRuntime e progresso de entrega`, `bench-daemon-cpu.ts`, `.removeWorkspace`, `FakePty`, `UiConnection`, `Loja de notas`, `SkillLibrary`, `daemon.ts`, `CraftStore`, `AttachmentStore`, `daemon/src/main.ts`, `ref_node_fs`, `daemon/src/index.ts`, `storage/src/index.ts`, `ui-server.test.ts`, `rpc.ts`, `share.test.ts`, `StaticDirectory`, `daemon.ts`, `demo-daemon.ts`?**
  _High betweenness centrality (0.038) - this node is a cross-community bridge._
- **Should `.#handle` be split into smaller, more focused modules?**
  _Cohesion score 0.07680491551459294 - nodes in this community are weakly interconnected._
- **Why does `FakeAgent` connect `FakeAgent` to `input.ts`, `testkit/src/index.ts`, `agent.test.ts`, `fakeagent/main.ts`?**
  _High betweenness centrality (0.025) - this node is a cross-community bridge._

### Low-confidence Hints
_AMBIGUOUS edges — the extractor was unsure. Verify before acting on these._

- **What is the exact relationship between `graphify usage rules for Claude` and `Regente README (requirements, commands, structure)`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._