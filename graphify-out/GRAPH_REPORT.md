# Graph Report - Maestri  (2026-11-30)

## Corpus Check
- 272 files · ~300,246 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 7 file(s) not represented in the graph (top: (none) 4, .dex 1, .ico 1)

## Summary
- 3547 nodes · 9461 edges · 133 communities (116 shown, 17 thin omitted)
- Extraction: 94% EXTRACTED · 6% INFERRED · 0% AMBIGUOUS · INFERRED: 530 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `74c54569`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- client.test.ts
- mcp.ts
- PtySession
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
- ui-server.test.ts
- src/client.ts
- Icon
- Comandos do Android
- delivery.ts
- RemoteLink
- rpc.ts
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
- attachments.ts
- vault.ts
- .exec
- Dependências do daemon
- update-skill-catalog.ts
- desktop.e2e.test.ts
- Agente Java do Android
- Página de navegador (CDP)
- Visão do portal no Electron
- newId
- Empacotamento do desktop
- UiWorkspace
- NdjsonDecoder
- bench-daemon-cpu.ts
- NoteNode.tsx
- page.ts
- UiConnection
- Loja de notas
- skills/src/index.ts
- Publicação de versões
- daemon.ts
- Composer e menções
- store.ts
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
- ui-server.ts
- daemon/src/index.ts
- testkit/src/index.ts
- bus.ts
- ref_node_crypto
- shortcuts.ts
- install.ts
- ref_node_fs
- CraftStore
- VaultPanel.tsx
- canvas-file.ts
- electron
- CraftApp
- AutomationNode.tsx
- CraftRunner
- McpClient
- stub-cli.ts
- Scripts npm
- cli/src/index.ts
- arrange.test.ts
- runtime.test.ts
- daemon-process.ts
- Dependências do storage
- Dependências do testkit
- Emulator
- .#handle
- share.test.ts
- ref_xyflow_react
- Configuração TS do renderer
- Dependências dos adaptadores
- Dependências do protocolo
- browser/commands.ts
- PtyHarness
- App.tsx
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
- dependencies
- Tipos do postject
- .graphicsMode
- build-cli.ts
- ApiContext
- build-desktop.ts
- input.ts
- .handle
- NodePtyProcess
- test.mjs
- ref_node_crypto
- mcp.test.ts
- fake-craft.ts

## God Nodes (most connected - your core abstractions)
1. `Daemon` - 182 edges
2. `vitest` - 72 edges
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
- `readUiConnection()` --calls--> `daemonInfoFile()`  [EXTRACTED]
  apps/desktop/src/main/daemon-process.ts → packages/storage/src/paths.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **ask/reply delivery flow (CLI -> daemon bus -> safe PTY injection -> hooks -> reply)** — plano_regente_cli, plano_message_bus, plano_delivery_rule, plano_node_state_machine, docs_adr_adr_001_comunicacao_entre_agentes_claude_hooks, plano_pty_manager [EXTRACTED 1.00]
- **Canvas terminal rendering approach (xyflow frame + overlay xterm + clip-path)** — docs_plano_layout_canvas_xyflow_canvas, docs_plano_layout_canvas_overlay_terminal_layer, docs_plano_layout_canvas_clip_path_overlap, proto_l0_index_page [EXTRACTED 1.00]
- **Live share security model (TLS-PSK invite, roles, external node, connection-as-permission)** — docs_adr_002_compartilhar_tls_psk_invite, docs_adr_002_compartilhar_roles, docs_adr_002_compartilhar_guest_claude_external_node, docs_plano_layout_canvas_l3_connections_as_permission [INFERRED 0.85]

## Communities (133 total, 17 thin omitted)

### Community 0 - "client.test.ts"
Cohesion: 0.12
Nodes (13): ClientStatus, Pending, SocketFactory, SocketLike, client(), clients, daemons, UiClient (+5 more)

### Community 1 - "mcp.ts"
Cohesion: 0.24
Nodes (7): McpCallResult, McpTool, CraftBackend, CraftTools, McpServeOptions, serveMcp(), CraftInfo

### Community 2 - "PtySession"
Cohesion: 0.12
Nodes (5): PtyManager, startAgent(), forceKill(), PtySession, start()

### Community 3 - "MdPanel.tsx"
Cohesion: 0.20
Nodes (13): listeners, toggleMdPanel(), useMdPanel(), Entry, fileName(), fmt(), folderOf(), GROUPS (+5 more)

### Community 4 - "session"
Cohesion: 0.14
Nodes (6): craftArm(), openCraft(), run(), session, noteRemoval(), UiNode

### Community 5 - "skills-store.ts"
Cohesion: 0.06
Nodes (63): AgentModelButton(), choosesModel(), CLAUDE_MODELS, CODEX_EFFORTS, effortLabel(), EFFORTS, modelLabel(), ModelPicker() (+55 more)

### Community 6 - "Sessão da tela e bloco Android"
Cohesion: 0.03
Nodes (25): ANDROID_H, ANDROID_W, AndroidNode(), deviceLabel(), gb(), KEYS, mb(), PerfPopover() (+17 more)

### Community 7 - "Espelho de tela e PTY"
Cohesion: 0.08
Nodes (5): draftOf(), joinCells(), ScreenMirror, screen(), idlePrompt()

### Community 8 - "StaticDirectory"
Cohesion: 0.08
Nodes (5): pairKey(), StaticDirectory, SavedLink, SavedRect, SavedViewport

### Community 9 - "dependencies"
Cohesion: 0.15
Nodes (13): dependencies, @grpc/grpc-js, @grpc/proto-loader, marked, node-pty, perfect-freehand, react, react-dom (+5 more)

### Community 10 - "host.ts"
Cohesion: 0.05
Nodes (34): toUiMessage(), Pending, ATTACHMENT_SIZE, attachmentSize(), Invite, Json, ShareSnapshot, Tagged (+26 more)

### Community 11 - "PortalLayer.tsx"
Cohesion: 0.06
Nodes (39): emit(), EMPTY, folderPicked, listeners, noticeTimers, onDownloadFolder(), portalOfContents(), portalUi (+31 more)

### Community 12 - "Screenshot.tsx"
Cohesion: 0.08
Nodes (49): ZoomControls(), onStage(), DrawCapture(), DrawingLayer(), freehand(), Shape, IconName, expectTerminal() (+41 more)

### Community 13 - "Documentos de plano e arquitetura"
Cohesion: 0.06
Nodes (36): CI check job (Windows/Ubuntu/macOS matrix), Renderer index.html (CSP, #root, app.js), graphify usage rules for Claude, ADR-002: share a live workspace (C6), Guest Claude as remote external node (addExternalNode), ADR-001: how agents communicate in Regente, Claude Code hooks for state (SessionStart, UserPromptSubmit, Stop, Notification), Inferred reply fallback (last_assistant_message, inferred:true) (+28 more)

### Community 14 - "Daemon"
Cohesion: 0.07
Nodes (14): startDaemon(), open(), NodeInfo, open(), claudeSessionExists(), Daemon, installSpec(), isClaude() (+6 more)

### Community 15 - "Envelope e envio do barramento"
Cohesion: 0.13
Nodes (7): MessageBus, participantKey(), execute(), deliver(), BusError, Envelope, isTerminal()

### Community 16 - "ui-server.test.ts"
Cohesion: 0.30
Nodes (5): Client, connected(), ParamsOf, sockets, DaemonInfo

### Community 17 - "src/client.ts"
Cohesion: 0.17
Nodes (9): Identity, Pending, RpcClient, rpcCraftBackend(), targetNotice(), Auth, buildRequest(), MethodName (+1 more)

### Community 18 - "Icon"
Cohesion: 0.15
Nodes (25): ChatPanel(), ChatPanelProps, Icon(), PATHS, useSession(), Cursors(), JoinForm(), LiveCursors() (+17 more)

### Community 19 - "Comandos do Android"
Cohesion: 0.06
Nodes (40): Adb, AdbStream, Reader, AGENT_IDLE_MS, decodeXml(), DeviceAgent, freePort(), parseUiXml() (+32 more)

### Community 20 - "delivery.ts"
Cohesion: 0.11
Nodes (26): matchesDelivery(), deliverUntilEnter(), AUTOMATION_SENDER_PREFIX, INLINE_BODY_MAX_CHARS, ParsedHeader, parseHeader(), renderDelivery(), RenderedDelivery (+18 more)

### Community 21 - "RemoteLink"
Cohesion: 0.08
Nodes (7): close(), RemoteLink, RemoteShares, ShareNotification, BridgeDelivery, Invite, RemoteInfo

### Community 22 - "rpc.ts"
Cohesion: 0.04
Nodes (72): ReplyInput, SendInput, Attachment, Body, HumanRef, LIMITS, MessageKind, NewEnvelopeInput (+64 more)

### Community 23 - "Dependências do app desktop"
Cohesion: 0.06
Nodes (30): description, devDependencies, electron, @regente/adapters, @regente/daemon, @regente/storage, @regente/testkit, @types/react (+22 more)

### Community 24 - "agent-md.ts"
Cohesion: 0.21
Nodes (17): agentRulesDir(), ancestors(), importsOf(), isFile(), isLazyRule(), listAgentMd(), MD_MAX_BYTES, mdAllowed() (+9 more)

### Community 25 - "dispatch.ts"
Cohesion: 0.05
Nodes (24): ALL_CAPABILITIES, Caller, callerFor(), canUseNote(), clip(), dispatch(), Handler, HANDLERS (+16 more)

### Community 26 - ".start"
Cohesion: 0.15
Nodes (24): AndroidFrame, AndroidInput, AvdEntry, BootKind, Client, freePort(), AndroidPerf, clampPerf() (+16 more)

### Community 27 - "Automações (rotinas)"
Cohesion: 0.10
Nodes (14): AUTOMATION_DEFAULTS, AutomationDeps, AutomationEvent, AutomationStore, DEV, NAMES, QA, REV (+6 more)

### Community 28 - "src/commands.ts"
Cohesion: 0.12
Nodes (26): CliError, resolveIdentity(), ANDROID_COMMANDS, askBatch(), bodyText(), BROWSER_COMMANDS, Command, COMMANDS (+18 more)

### Community 30 - "self-update.ts"
Cohesion: 0.22
Nodes (7): inside(), realSwapDeps, selfUpdate(), swap(), SwapDeps, SwapPlan, dirs

### Community 31 - "protocol/src/team.ts"
Cohesion: 0.06
Nodes (39): SessionState, CanvasNow, CRAFT_TITLE, edgeTypes, Mark, markClass(), markLabel(), nodeTypes (+31 more)

### Community 32 - "FakeAgent"
Cohesion: 0.14
Nodes (3): AgentIO, burst(), FakeAgent

### Community 33 - "Bloco dos editores (CraftNode)"
Cohesion: 0.09
Nodes (30): Attached, attachQueue, attachScreen(), blankAsked, CAPTURE, CRAFT_ABOUT, CRAFT_H, CRAFT_HEAD (+22 more)

### Community 34 - "Imagens do SDK Android"
Cohesion: 0.14
Nodes (26): createPhone(), PHONE_SPEC, phoneConfig(), phoneDir(), phoneExists(), PhoneSpec, REGENTE_PHONE, WARM_MARK (+18 more)

### Community 35 - "Processo principal e bandeja"
Cohesion: 0.09
Nodes (33): android, appIcon(), browsers, busyAgents(), craftAnchor(), craftLog(), craftWatched, craftWindows (+25 more)

### Community 36 - "locate.ts"
Cohesion: 0.08
Nodes (50): CLAUDE_CODE_PROFILE, CLAUDE_HOOK_EVENTS, claudeArgs(), ClaudeArgsOptions, claudeEnv(), claudeProjectKey(), claudeSettings(), ClaudeSettingsOptions (+42 more)

### Community 37 - "Atualização automática"
Cohesion: 0.11
Nodes (28): splashProgress(), splashStatus(), startUpdateWatch(), updateBeforeStart(), updateConfig(), blobPath(), changedFiles(), downloadFiles() (+20 more)

### Community 38 - "model.ts"
Cohesion: 0.11
Nodes (18): activePairs(), between(), clip(), describeNode(), FAILED, gridShape(), KIND_LABEL, MessageLog (+10 more)

### Community 40 - "vault.ts"
Cohesion: 0.11
Nodes (22): Folder, oneLine(), Parsed, parseFrontmatter(), plain(), quote(), slug(), summaryOf() (+14 more)

### Community 41 - ".exec"
Cohesion: 0.12
Nodes (6): AndroidManager, alive(), killTree(), runningEmulators(), ImageInfo, touch()

### Community 42 - "Dependências do daemon"
Cohesion: 0.10
Nodes (19): description, devDependencies, @regente/testkit, @types/ws, exports, ./testing, node-pty, @regente/adapters (+11 more)

### Community 43 - "update-skill-catalog.ts"
Cohesion: 0.17
Nodes (10): collected, headers, json(), OUT, ranked, REPO_ROOT, repos, Source (+2 more)

### Community 44 - "desktop.e2e.test.ts"
Cohesion: 0.09
Nodes (15): addNode(), APP, ELECTRON, getAttribute(), launch(), link(), mainWindow(), openChat() (+7 more)

### Community 47 - "Visão do portal no Electron"
Cohesion: 0.13
Nodes (26): agentSized, applied, apply(), cdp(), check(), CHECK_AT_MS, checking, checkNow() (+18 more)

### Community 48 - "newId"
Cohesion: 0.07
Nodes (30): running, ws, ATTACHMENT_READ_MAX, COMPACT_FOCUS, FOLDER_LIST_MAX, FolderError, FolderEvent, folderName() (+22 more)

### Community 49 - "Empacotamento do desktop"
Cohesion: 0.11
Nodes (17): APP, appDir, build, cli, commit, electronDir, files, manifest (+9 more)

### Community 50 - "UiWorkspace"
Cohesion: 0.10
Nodes (6): PortalStore, titleFor(), UiParamsOf, UiPortal, UiWorkspace, TemplateFile

### Community 51 - "NdjsonDecoder"
Cohesion: 0.24
Nodes (6): DecodedFrame, DEFAULT_MAX_FRAME_CHARS, encodeFrame(), NdjsonDecoder, parse(), enc

### Community 52 - "bench-daemon-cpu.ts"
Cohesion: 0.08
Nodes (18): start(), FakePty, SpawnerOptions, PtyProcess, BUSY, busyTimer, c0, c1 (+10 more)

### Community 53 - "NoteNode.tsx"
Cohesion: 0.40
Nodes (9): addToNote(), imageFiles(), isImageName(), nameOf(), pathOfImage(), toBase64(), NoteData, NoteFlowNode (+1 more)

### Community 54 - "page.ts"
Cohesion: 0.18
Nodes (11): HOME, LOGIN, ConsoleEntry, keyInfo(), Msg, NAMED, NetEntry, agentSizedPortalView() (+3 more)

### Community 55 - "UiConnection"
Cohesion: 0.19
Nodes (5): toUiConnections(), toUiNode(), UiConnection, isUiMethod(), UiMethod

### Community 56 - "Loja de notas"
Cohesion: 0.14
Nodes (8): safeFileName(), NoteError, NoteEvent, NoteStore, NOTE_MAX_CHARS, NoteImage, UiNote, readNoteText()

### Community 57 - "skills/src/index.ts"
Cohesion: 0.06
Nodes (51): GITHUB, Manifest, parseFrontmatter(), RepoHit, safeRel(), sha256(), SkillDetail, SkillFile (+43 more)

### Community 58 - "Publicação de versões"
Cohesion: 0.09
Nodes (18): args, auth, body, DIST, FileEntry, have, keep, key (+10 more)

### Community 59 - "daemon.ts"
Cohesion: 0.05
Nodes (40): CodexCommand, CraftCommand, AddClaudeCodeInput, AddNodeInput, ATTACHMENT_SIZE, AUTO_COMPACT_DEFAULT, DaemonOptions, ExtraPreset (+32 more)

### Community 60 - "Composer e menções"
Cohesion: 0.17
Nodes (18): Composer(), ComposerCard(), drafts, NBSP, OpenComposer(), placeCaretAtEnd(), queryAtCaret(), serialize() (+10 more)

### Community 61 - "store.ts"
Cohesion: 0.11
Nodes (13): CRAFT, CRAFT_APPS, CraftDef, GraphicsMode, CraftSession, panicOf(), realDeps, RunnerDeps (+5 more)

### Community 62 - "Browser"
Cohesion: 0.17
Nodes (4): Browser, runOne(), target(), findItem()

### Community 63 - "Janela dos editores (Catcher)"
Cohesion: 0.13
Nodes (5): CRAFT_MIN_PX, CraftWindowInfo, CraftWindows, killCraftProcess(), SCRIPT

### Community 64 - "Configuração base do TypeScript"
Cohesion: 0.10
Nodes (20): compilerOptions, allowImportingTsExtensions, erasableSyntaxOnly, exactOptionalPropertyTypes, forceConsistentCasingInFileNames, isolatedModules, lib, module (+12 more)

### Community 65 - "Dependências da CLI"
Cohesion: 0.11
Nodes (18): dependencies, @regente/adapters, @regente/protocol, @regente/storage, description, devDependencies, @regente/daemon, @regente/testkit (+10 more)

### Community 66 - ".constructor"
Cohesion: 0.13
Nodes (10): AttachmentError, AttachmentEvent, AttachmentStore, IMAGE, kindOf(), TEXT, ATTACHMENT_MAX_BYTES, AttachmentKind (+2 more)

### Community 67 - "Dependências do protótipo L0"
Cohesion: 0.11
Nodes (18): dependencies, react, react-dom, @xterm/addon-fit, @xterm/addon-webgl, @xterm/xterm, @xyflow/react, description (+10 more)

### Community 69 - "Pacote raiz"
Cohesion: 0.09
Nodes (21): description, engines, node, @regente/adapters, @regente/daemon, @regente/protocol, @regente/storage, @regente/testkit (+13 more)

### Community 70 - "Dependências de desenvolvimento"
Cohesion: 0.11
Nodes (18): devDependencies, esbuild, eslint, @eslint/js, fast-check, playwright-core, postject, rcedit (+10 more)

### Community 71 - "runtime.ts"
Cohesion: 0.10
Nodes (23): DialogRule, Clock, realClock, PromptMatch, applyHumanInput(), submitsPrompt(), nextState(), PASSIVE_NOTIFICATIONS (+15 more)

### Community 72 - "ui-server.ts"
Cohesion: 0.14
Nodes (6): HUMAN_METHODS, isAllowedOrigin(), Json, LOCAL, UiServer, UiParams

### Community 73 - "daemon/src/index.ts"
Cohesion: 0.08
Nodes (34): defaultSocketPath(), CHECK_DEFAULT_LINES, CHECK_MAX_LINES, CheckOptions, checkScreen(), REDACTED, redactSecrets(), SECRET_PATTERNS (+26 more)

### Community 74 - "testkit/src/index.ts"
Cohesion: 0.27
Nodes (13): AskAction, DEFAULT_SCENARIO, isScenarioName(), resolveScenario(), Scenario, ScenarioName, SCENARIOS, PtyExit (+5 more)

### Community 75 - "bus.ts"
Cohesion: 0.04
Nodes (42): BusEvent, BusOptions, DEFAULT_MAX_QUEUE, DEFAULT_RATE_LIMIT, InboxQuery, HUMAN, idx, NODES (+34 more)

### Community 76 - "ref_node_crypto"
Cohesion: 0.20
Nodes (5): newToken(), Principal, same(), TokenRegistry, ADR-0001

### Community 77 - "shortcuts.ts"
Cohesion: 0.39
Nodes (5): fixAppShortcuts(), links(), shortcutDirs(), ShortcutInfo, ShortcutIo

### Community 78 - "install.ts"
Cohesion: 0.14
Nodes (11): appsDir(), CraftInstall, CraftSettings, ENTITIES, extractZip(), InstallerOptions, readmeText(), releaseNotes() (+3 more)

### Community 79 - "ref_node_fs"
Cohesion: 0.05
Nodes (35): ADB_PORT, MAIN, REPO, sups, EXE, FAKEAGENT, REPO, agentEnv() (+27 more)

### Community 80 - "CraftStore"
Cohesion: 0.22
Nodes (4): CraftError, CraftStore, UiCraft, UiCraftCatalogEntry

### Community 81 - "VaultPanel.tsx"
Cohesion: 0.19
Nodes (13): md, renderVaultMarkdown(), splitFrontmatter(), wikilink, WikiToken, fmtDate(), FOLDER_LABEL, pageName() (+5 more)

### Community 82 - "canvas-file.ts"
Cohesion: 0.05
Nodes (48): WorkspaceId, MAX_DRAWINGS, PortalDeviceId, atomicWriteAsync(), CanvasFileInput, Finite, Linkable, noteFile() (+40 more)

### Community 83 - "electron"
Cohesion: 0.18
Nodes (5): { app, BrowserWindow }, path, electron, DIR, SIZES

### Community 85 - "AutomationNode.tsx"
Cohesion: 0.09
Nodes (31): AttachmentData, AttachmentFlowNode, AttachmentNode(), fileUrl(), formatSize(), AUTOMATION_H, AUTOMATION_W, AutomationData (+23 more)

### Community 88 - "stub-cli.ts"
Cohesion: 0.83
Nodes (3): json(), main(), readStdin()

### Community 89 - "Scripts npm"
Cohesion: 0.15
Nodes (13): scripts, build:cli, build:desktop, check, desktop, desktop:demo, lint, package (+5 more)

### Community 90 - "cli/src/index.ts"
Cohesion: 0.23
Nodes (7): Env, CliIO, parseDuration(), USAGE, versionText(), PROTOCOL_VERSION, REGENTE_VERSION

### Community 91 - "arrange.test.ts"
Cohesion: 0.36
Nodes (3): arrange(), ARRANGE_GAP, ArrangeItem

### Community 92 - "runtime.test.ts"
Cohesion: 0.11
Nodes (13): setup(), openBus(), OpenedBus, persistTo(), FakeClock, DEV, GENERIC, HOOKED (+5 more)

### Community 93 - "daemon-process.ts"
Cohesion: 0.19
Nodes (7): Connection, DaemonSupervisor, isAlive(), readUiConnection(), SupervisorOptions, supervisor(), uiReachable()

### Community 94 - "Dependências do storage"
Cohesion: 0.17
Nodes (11): dependencies, @regente/protocol, zod, description, exports, @regente/protocol, zod, name (+3 more)

### Community 95 - "Dependências do testkit"
Cohesion: 0.17
Nodes (11): dependencies, node-pty, @regente/protocol, description, exports, node-pty, @regente/protocol, name (+3 more)

### Community 97 - ".#handle"
Cohesion: 0.07
Nodes (8): GuestConnection, hostName(), localAddresses(), publicWorkspace(), Refused, ShareHost, PresenceView, ShareStatus

### Community 98 - "share.test.ts"
Cohesion: 0.27
Nodes (7): Client, daemons, pair(), ParamsOf, roots, sockets, start()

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

### Community 105 - "browser/commands.ts"
Cohesion: 0.16
Nodes (15): RunResult, BrowserSession, downloadLine(), netLine(), num(), PASSIVE, Point, problems() (+7 more)

### Community 107 - "App.tsx"
Cohesion: 0.05
Nodes (70): ATTACHMENT_SIZE, CanvasNode, edgeTypes, FIT, keepNode(), linkInBox(), NO_DRAWINGS, nodeTypes (+62 more)

### Community 108 - "Dependências das skills"
Cohesion: 0.25
Nodes (7): dependencies, description, exports, name, private, type, version

### Community 109 - "agent.test.ts"
Cohesion: 0.20
Nodes (7): ask(), Call, DEV, LIDER, send(), setup(), WS

### Community 110 - "emulator.ts"
Cohesion: 0.23
Nodes (9): androidVersion(), avdHome(), AvdInfo, consoleCommand(), consoleToken(), listAvds(), parseIni(), readIni() (+1 more)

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
Cohesion: 0.14
Nodes (12): sdkDir(), androidJar, jdks, OUT, platform, ROOT, sdk, sources (+4 more)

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

### Community 125 - "build-cli.ts"
Cohesion: 0.15
Nodes (12): postject, BLOB, BUNDLE, bundleSha, EXE, KEEP, mb, OUT (+4 more)

### Community 126 - "ApiContext"
Cohesion: 0.09
Nodes (7): ApiContext, PortalBroker, PortalEvent, PortalReply, Sink, PortalCommand, PortalDevice

### Community 127 - "build-desktop.ts"
Cohesion: 0.20
Nodes (9): esbuild, APP, args, CLI, NATIVE, node, OUT, require (+1 more)

### Community 128 - "input.ts"
Cohesion: 0.23
Nodes (8): AgentOptions, AgentState, SPINNER, InputEvent, InputParser, partialSuffix(), readEscape(), parse()

### Community 129 - ".handle"
Cohesion: 0.20
Nodes (8): DownloadHooks, fileIn(), freePath(), listDownloads(), PortalDownloads, safeName(), dirs, DownloadEntry

### Community 132 - "test.mjs"
Cohesion: 0.25
Nodes (4): cases, ELECTRON, out, ZOOMS

### Community 134 - "ref_node_crypto"
Cohesion: 0.43
Nodes (5): CliResult, argValue(), commandFor(), main(), runCli()

### Community 136 - "mcp.test.ts"
Cohesion: 0.14
Nodes (7): Result, craftParams(), cli(), CLI_MAIN, WS, GPU_CRASH_RULE, ExitCode

### Community 137 - "fake-craft.ts"
Cohesion: 0.38
Nodes (6): app(), FAKE_CRAFT, FAKE_CRAFT_WINDOW, log(), mcp(), TOOLS

## Ambiguous Edges - Review These
- `graphify usage rules for Claude` → `Regente README (requirements, commands, structure)`  [AMBIGUOUS]
  CLAUDE.md · relation: conceptually_related_to

## Knowledge Gaps
- **74 isolated node(s):** `@regente/protocol`, `@xterm/addon-fit`, `@xterm/addon-unicode11`, `@xterm/xterm`, `@xyflow/react` (+69 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1135 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **17 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `vitest` connect `ref_node_fs` to `client.test.ts`, `.handle`, `input.ts`, `skills-store.ts`, `mcp.test.ts`, `Screenshot.tsx`, `ui-server.test.ts`, `Comandos do Android`, `delivery.ts`, `rpc.ts`, `agent-md.ts`, `.start`, `Automações (rotinas)`, `self-update.ts`, `Bloco dos editores (CraftNode)`, `Imagens do SDK Android`, `locate.ts`, `Atualização automática`, `model.ts`, `vault.ts`, `desktop.e2e.test.ts`, `newId`, `NdjsonDecoder`, `bench-daemon-cpu.ts`, `page.ts`, `skills/src/index.ts`, `daemon.ts`, `Composer e menções`, `Pacote raiz`, `runtime.ts`, `daemon/src/index.ts`, `bus.ts`, `shortcuts.ts`, `install.ts`, `cli/src/index.ts`, `arrange.test.ts`, `runtime.test.ts`, `share.test.ts`, `App.tsx`, `agent.test.ts`, `emulator.ts`, `PtyBatcher`?**
  _High betweenness centrality (0.088) - this node is a cross-community bridge._
- **What connects `@regente/protocol`, `@xterm/addon-fit`, `@xterm/addon-unicode11` to the rest of the system?**
  _74 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `client.test.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.12183908045977011 - nodes in this community are weakly interconnected._
- **Why does `Daemon` connect `Daemon` to `client.test.ts`, `PtySession`, `mcp.test.ts`, `StaticDirectory`, `host.ts`, `Envelope e envio do barramento`, `ui-server.test.ts`, `RemoteLink`, `dispatch.ts`, `Automações (rotinas)`, `src/commands.ts`, `NodeRuntime`, `attachments.ts`, `newId`, `UiWorkspace`, `bench-daemon-cpu.ts`, `UiConnection`, `Loja de notas`, `skills/src/index.ts`, `daemon.ts`, `.constructor`, `ui-server.ts`, `daemon/src/index.ts`, `ref_node_fs`, `CraftStore`, `.#handle`, `share.test.ts`, `.addNode`, `ApiContext`?**
  _High betweenness centrality (0.042) - this node is a cross-community bridge._
- **Should `PtySession` be split into smaller, more focused modules?**
  _Cohesion score 0.12380952380952381 - nodes in this community are weakly interconnected._
- **Why does `AndroidManager` connect `.exec` to `Imagens do SDK Android`, `Processo principal e bandeja`, `emulator.ts`, `Comandos do Android`, `.start`?**
  _High betweenness centrality (0.024) - this node is a cross-community bridge._

### Low-confidence Hints
_AMBIGUOUS edges — the extractor was unsure. Verify before acting on these._

- **What is the exact relationship between `graphify usage rules for Claude` and `Regente README (requirements, commands, structure)`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._