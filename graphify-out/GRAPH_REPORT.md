# Graph Report - Maestri  (2026-11-30)

## Corpus Check
- 270 files · ~299,526 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 7 file(s) not represented in the graph (top: (none) 4, .dex 1, .ico 1)

## Summary
- 3541 nodes · 9428 edges · 126 communities (112 shown, 14 thin omitted)
- Extraction: 94% EXTRACTED · 6% INFERRED · 0% AMBIGUOUS · INFERRED: 530 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `6f92bb2c`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- client.test.ts
- mcp.ts
- thread-log.ts
- ref_node_fs
- session
- skills-store.ts
- Sessão da tela e bloco Android
- Espelho de tela e PTY
- .addFromPreset
- drawing.ts
- host.ts
- PortalLayer.tsx
- Screenshot.tsx
- Documentos de plano e arquitetura
- Daemon
- Envelope e envio do barramento
- ui.ts
- ref_node_crypto
- Icon
- Comandos do Android
- runtime.test.ts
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
- workspace-index.ts
- Atualização automática
- ref_react
- attachments.ts
- vault.ts
- .exec
- Dependências do daemon
- folders.ts
- desktop.e2e.test.ts
- Agente Java do Android
- Página de navegador (CDP)
- Visão do portal no Electron
- dependencies
- Empacotamento do desktop
- PortalStore
- NdjsonDecoder
- usage.ts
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
- daemon/src/index.ts
- ui-server.ts
- FakePty
- testkit/src/index.ts
- bus.ts
- update-skill-catalog.ts
- attachments.ts
- vitest
- canvas-file.ts
- electron
- AndroidNode.tsx
- McpClient
- stub-cli.ts
- Scripts npm
- cli/src/index.ts
- daemon-process.ts
- Dependências do storage
- Dependências do testkit
- Emulator
- .#handle
- share.test.ts
- .#scheduleSave
- theme.ts
- Configuração TS do renderer
- Dependências dos adaptadores
- Dependências do protocolo
- browser/commands.ts
- PtyHarness
- App.tsx
- Dependências das skills
- android.ts
- Ícone e mascote do Regente
- tsconfig raiz
- Ícone do PhotoCraft
- ref_node_path
- Ícone do FilmCraft
- Tela de abertura (splash)
- PtyBatcher
- Tipos de CSS
- Tipos do postject
- server.ts
- TeamProposal.tsx
- build-cli.ts
- ApiContext
- build-desktop.ts
- input.ts
- .handle
- persist.ts
- NodePtyProcess
- test.mjs
- ref_node_crypto
- mcp.test.ts
- fake-craft.ts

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

## Communities (126 total, 14 thin omitted)

### Community 0 - "client.test.ts"
Cohesion: 0.06
Nodes (29): ClientStatus, Pending, SocketFactory, SocketLike, client(), clients, daemons, UiClient (+21 more)

### Community 1 - "mcp.ts"
Cohesion: 0.24
Nodes (7): McpCallResult, McpTool, CraftBackend, CraftTools, McpServeOptions, serveMcp(), CraftInfo

### Community 2 - "thread-log.ts"
Cohesion: 0.13
Nodes (13): safeSegment(), threadFile(), workspaceDir(), LoadResult, MessageLine, parseThreadFile(), Participant, ReadLine (+5 more)

### Community 3 - "ref_node_fs"
Cohesion: 0.08
Nodes (50): CLAUDE_CODE_PROFILE, CLAUDE_HOOK_EVENTS, claudeArgs(), ClaudeArgsOptions, claudeEnv(), claudeProjectKey(), claudeSettings(), ClaudeSettingsOptions (+42 more)

### Community 5 - "skills-store.ts"
Cohesion: 0.07
Nodes (53): AgentModelButton(), choosesModel(), CLAUDE_MODELS, CODEX_EFFORTS, effortLabel(), EFFORTS, modelLabel(), ModelPicker() (+45 more)

### Community 6 - "Sessão da tela e bloco Android"
Cohesion: 0.03
Nodes (28): ANDROID_H, ANDROID_W, AndroidNode(), deviceLabel(), gb(), KEYS, mb(), PerfPopover() (+20 more)

### Community 7 - "Espelho de tela e PTY"
Cohesion: 0.06
Nodes (8): draftOf(), joinCells(), ScreenMirror, screen(), idlePrompt(), forceKill(), PtySession, RuntimeOptions

### Community 8 - ".addFromPreset"
Cohesion: 0.14
Nodes (9): CodexCommand, codexEnv(), claudeSessionExists(), installSpec(), isDir(), roleText(), TeamResult, TeamSpec (+1 more)

### Community 9 - "drawing.ts"
Cohesion: 0.15
Nodes (23): linkInBox(), DrawCapture(), DrawingLayer(), freehand(), Shape, isPlaceTool(), arrowHeadPath(), Box (+15 more)

### Community 10 - "host.ts"
Cohesion: 0.05
Nodes (36): toUiMessage(), Pending, ATTACHMENT_SIZE, attachmentSize(), Invite, Json, ShareSnapshot, Tagged (+28 more)

### Community 11 - "PortalLayer.tsx"
Cohesion: 0.06
Nodes (41): Stacking, emit(), EMPTY, FOLDER_CHANGED, folderPicked, listeners, noticeTimers, onDownloadFolder() (+33 more)

### Community 12 - "Screenshot.tsx"
Cohesion: 0.14
Nodes (26): sharpShot(), capture(), COLORS, contentOf(), coverWith(), EditTool, frames(), grabRegion() (+18 more)

### Community 13 - "Documentos de plano e arquitetura"
Cohesion: 0.06
Nodes (36): CI check job (Windows/Ubuntu/macOS matrix), Renderer index.html (CSP, #root, app.js), graphify usage rules for Claude, ADR-002: share a live workspace (C6), Guest Claude as remote external node (addExternalNode), ADR-001: how agents communicate in Regente, Claude Code hooks for state (SessionStart, UserPromptSubmit, Stop, Notification), Inferred reply fallback (last_assistant_message, inferred:true) (+28 more)

### Community 14 - "Daemon"
Cohesion: 0.06
Nodes (11): startDaemon(), open(), UiServer, open(), Daemon, isClaude(), open(), open() (+3 more)

### Community 15 - "Envelope e envio do barramento"
Cohesion: 0.14
Nodes (8): MessageBus, participantKey(), execute(), deliver(), BusError, Envelope, isTerminal(), MessageStatus

### Community 16 - "ui.ts"
Cohesion: 0.10
Nodes (24): AttachmentId, AutomationId, ConnectionId, FolderId, ID_PREFIXES, IdKind, idTime(), MessageId (+16 more)

### Community 17 - "ref_node_crypto"
Cohesion: 0.25
Nodes (4): newToken(), Principal, same(), ADR-0001

### Community 18 - "Icon"
Cohesion: 0.12
Nodes (26): ChatPanel(), ChatPanelProps, PairFilter, Icon(), Cursors(), JoinForm(), LiveCursors(), RemotePanel() (+18 more)

### Community 19 - "Comandos do Android"
Cohesion: 0.06
Nodes (40): Adb, AdbStream, Reader, AGENT_IDLE_MS, decodeXml(), DeviceAgent, freePort(), parseUiXml() (+32 more)

### Community 20 - "runtime.test.ts"
Cohesion: 0.09
Nodes (22): setup(), FakeClock, deliverUntilEnter(), DEV, GENERIC, HOOKED, LIDER, readyHooked() (+14 more)

### Community 21 - "RemoteLink"
Cohesion: 0.08
Nodes (5): close(), RemoteLink, RemoteShares, ShareNotification, Invite

### Community 22 - "rpc.ts"
Cohesion: 0.08
Nodes (29): AttachmentInfo, AttachmentRef, DEFAULT_CAPABILITIES, Empty, EXIT_FOR_ERROR, exitCodeForError(), FolderInfo, isMethodName() (+21 more)

### Community 23 - "Dependências do app desktop"
Cohesion: 0.06
Nodes (30): description, devDependencies, electron, @regente/adapters, @regente/daemon, @regente/storage, @regente/testkit, @types/react (+22 more)

### Community 24 - "agent-md.ts"
Cohesion: 0.22
Nodes (16): agentRulesDir(), ancestors(), importsOf(), isFile(), isLazyRule(), listAgentMd(), MD_MAX_BYTES, mdAllowed() (+8 more)

### Community 25 - "dispatch.ts"
Cohesion: 0.07
Nodes (16): ALL_CAPABILITIES, Caller, canUseNote(), clip(), Handler, HANDLERS, interruptAllowed(), linkedCrafts() (+8 more)

### Community 26 - ".start"
Cohesion: 0.14
Nodes (19): killTree(), runningEmulators(), AndroidPerf, clampPerf(), CORE_CHOICES, defaultPerf(), gpuInUse(), GpuMode (+11 more)

### Community 27 - "Automações (rotinas)"
Cohesion: 0.10
Nodes (14): AUTOMATION_DEFAULTS, AutomationDeps, AutomationEvent, AutomationStore, DEV, NAMES, QA, REV (+6 more)

### Community 28 - "src/commands.ts"
Cohesion: 0.09
Nodes (30): Result, CliError, resolveIdentity(), ANDROID_COMMANDS, askBatch(), bodyText(), BROWSER_COMMANDS, Command (+22 more)

### Community 29 - "NodeRuntime"
Cohesion: 0.15
Nodes (3): Clock, start(), NodeRuntime

### Community 30 - "self-update.ts"
Cohesion: 0.22
Nodes (7): inside(), realSwapDeps, selfUpdate(), swap(), SwapDeps, SwapPlan, dirs

### Community 31 - "protocol/src/team.ts"
Cohesion: 0.09
Nodes (27): previewGraph(), ProposalCard(), NoteTitle, AgentRef, checkTeamSpec(), CraftRef, ExistingRef, isExistingRef() (+19 more)

### Community 32 - "FakeAgent"
Cohesion: 0.14
Nodes (3): AgentIO, burst(), FakeAgent

### Community 33 - "Bloco dos editores (CraftNode)"
Cohesion: 0.08
Nodes (41): Attached, attachQueue, attachScreen(), blankAsked, CAPTURE, CRAFT_ABOUT, CRAFT_H, CRAFT_HEAD (+33 more)

### Community 34 - "Imagens do SDK Android"
Cohesion: 0.14
Nodes (26): createPhone(), PHONE_SPEC, phoneConfig(), phoneDir(), phoneExists(), PhoneSpec, REGENTE_PHONE, WARM_MARK (+18 more)

### Community 35 - "Processo principal e bandeja"
Cohesion: 0.08
Nodes (32): android, appIcon(), browsers, busyAgents(), craftAnchor(), craftLog(), craftWatched, craftWindows (+24 more)

### Community 36 - "workspace-index.ts"
Cohesion: 0.15
Nodes (9): DaemonInfo, WorkspaceId, atomicWriteAsync(), canvasFile, readWorkspaceIndex(), serializeWorkspaceIndex(), WorkspaceIndex, workspaceIndexFile() (+1 more)

### Community 37 - "Atualização automática"
Cohesion: 0.11
Nodes (28): splashProgress(), splashStatus(), startUpdateWatch(), updateBeforeStart(), updateConfig(), blobPath(), changedFiles(), downloadFiles() (+20 more)

### Community 38 - "ref_react"
Cohesion: 0.17
Nodes (12): listeners, useMdPanel(), Entry, fileName(), fmt(), folderOf(), GROUPS, Info (+4 more)

### Community 40 - "vault.ts"
Cohesion: 0.08
Nodes (35): md, renderVaultMarkdown(), splitFrontmatter(), wikilink, WikiToken, fmtDate(), Folder, FOLDER_LABEL (+27 more)

### Community 41 - ".exec"
Cohesion: 0.16
Nodes (3): AndroidManager, alive(), touch()

### Community 42 - "Dependências do daemon"
Cohesion: 0.07
Nodes (29): dependencies, node-pty, @regente/adapters, @regente/protocol, @regente/skills, @regente/storage, ws, @xterm/addon-serialize (+21 more)

### Community 43 - "folders.ts"
Cohesion: 0.20
Nodes (8): ATTACHMENT_READ_MAX, FOLDER_LIST_MAX, FolderError, FolderEvent, folderName(), listFolder(), dirs, FolderFile

### Community 44 - "desktop.e2e.test.ts"
Cohesion: 0.09
Nodes (15): addNode(), APP, ELECTRON, getAttribute(), launch(), link(), mainWindow(), openChat() (+7 more)

### Community 47 - "Visão do portal no Electron"
Cohesion: 0.13
Nodes (26): agentSized, applied, apply(), cdp(), check(), CHECK_AT_MS, checking, checkNow() (+18 more)

### Community 48 - "dependencies"
Cohesion: 0.15
Nodes (13): dependencies, @grpc/grpc-js, @grpc/proto-loader, marked, node-pty, perfect-freehand, react, react-dom (+5 more)

### Community 49 - "Empacotamento do desktop"
Cohesion: 0.11
Nodes (17): APP, appDir, build, cli, commit, electronDir, files, manifest (+9 more)

### Community 50 - "PortalStore"
Cohesion: 0.12
Nodes (9): PortalBroker, PortalEvent, PortalReply, PortalStore, Sink, titleFor(), PortalCommand, PortalDevice (+1 more)

### Community 51 - "NdjsonDecoder"
Cohesion: 0.23
Nodes (6): DecodedFrame, DEFAULT_MAX_FRAME_CHARS, encodeFrame(), NdjsonDecoder, parse(), enc

### Community 52 - "usage.ts"
Cohesion: 0.23
Nodes (4): Call, findSessionFile(), SessionUsage, UsageTally

### Community 53 - "newId"
Cohesion: 0.14
Nodes (20): HOSTILE, multi, single, Body, createEnvelope(), HumanRef, LIMITS, MessageKind (+12 more)

### Community 54 - "page.ts"
Cohesion: 0.18
Nodes (11): HOME, LOGIN, ConsoleEntry, keyInfo(), Msg, NAMED, NetEntry, agentSizedPortalView() (+3 more)

### Community 55 - "UiConnection"
Cohesion: 0.22
Nodes (4): toUiConnections(), toUiNode(), UiConnection, UiMethod

### Community 56 - "Loja de notas"
Cohesion: 0.17
Nodes (5): safeFileName(), NoteError, NoteStore, NoteImage, UiNote

### Community 57 - "skills/src/index.ts"
Cohesion: 0.05
Nodes (51): GITHUB, Manifest, parseFrontmatter(), RepoHit, safeRel(), sha256(), SkillDetail, SkillFile (+43 more)

### Community 58 - "Publicação de versões"
Cohesion: 0.09
Nodes (18): args, auth, body, DIST, FileEntry, have, keep, key (+10 more)

### Community 59 - "daemon.ts"
Cohesion: 0.05
Nodes (38): running, ws, MdPlace, CraftCommand, AddClaudeCodeInput, ATTACHMENT_SIZE, AUTO_COMPACT_DEFAULT, COMPACT_FOCUS (+30 more)

### Community 60 - "Composer e menções"
Cohesion: 0.10
Nodes (29): bodyRect(), CanvasNode, FOOT_H, grow(), HEAD_H, MIN_H, MIN_W, NODE_H (+21 more)

### Community 61 - "CraftStore"
Cohesion: 0.05
Nodes (33): CRAFT, CRAFT_APPS, CraftDef, GraphicsMode, appsDir(), CraftInstall, CraftInstaller, CraftSettings (+25 more)

### Community 62 - "Browser"
Cohesion: 0.17
Nodes (4): Browser, runOne(), target(), findItem()

### Community 64 - "Configuração base do TypeScript"
Cohesion: 0.10
Nodes (20): compilerOptions, allowImportingTsExtensions, erasableSyntaxOnly, exactOptionalPropertyTypes, forceConsistentCasingInFileNames, isolatedModules, lib, module (+12 more)

### Community 65 - "Dependências da CLI"
Cohesion: 0.11
Nodes (18): dependencies, @regente/adapters, @regente/protocol, @regente/storage, description, devDependencies, @regente/daemon, @regente/testkit (+10 more)

### Community 66 - "AttachmentStore"
Cohesion: 0.21
Nodes (4): AttachmentStore, kindOf(), UiAttachment, attachmentDir()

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
Cohesion: 0.07
Nodes (41): AddNodeInput, CHECK_DEFAULT_LINES, CHECK_MAX_LINES, CheckOptions, checkScreen(), REDACTED, redactSecrets(), SECRET_PATTERNS (+33 more)

### Community 72 - "ui-server.ts"
Cohesion: 0.15
Nodes (8): HUMAN_METHODS, isAllowedOrigin(), Json, LOCAL, UiFailure, RpcErrorCode, isUiMethod(), UiParams

### Community 73 - "FakePty"
Cohesion: 0.05
Nodes (34): start(), running, ws, buildNodeEnv(), Env, NodeIdentity, ADR-0001, FakePty (+26 more)

### Community 74 - "testkit/src/index.ts"
Cohesion: 0.13
Nodes (24): AgentOptions, AgentState, CliResult, SPINNER, ask(), Call, DEV, LIDER (+16 more)

### Community 75 - "bus.ts"
Cohesion: 0.04
Nodes (53): BusEvent, BusOptions, DEFAULT_MAX_QUEUE, DEFAULT_RATE_LIMIT, InboxQuery, HUMAN, idx, NODES (+45 more)

### Community 76 - "update-skill-catalog.ts"
Cohesion: 0.17
Nodes (10): collected, headers, json(), OUT, ranked, REPO_ROOT, repos, Source (+2 more)

### Community 77 - "attachments.ts"
Cohesion: 0.20
Nodes (6): AttachmentError, AttachmentEvent, IMAGE, TEXT, ATTACHMENT_MAX_BYTES, AttachmentKind

### Community 79 - "vitest"
Cohesion: 0.05
Nodes (34): EXE, FAKEAGENT, REPO, agentEnv(), answerOnce(), cli(), CLI_MAIN, WS (+26 more)

### Community 82 - "canvas-file.ts"
Cohesion: 0.07
Nodes (36): NoteEvent, CraftId, NOTE_MAX_CHARS, NoteId, MAX_DRAWINGS, PortalDeviceId, CANVAS_SCHEMA_VERSION, CanvasFileInput (+28 more)

### Community 83 - "electron"
Cohesion: 0.18
Nodes (5): { app, BrowserWindow }, path, electron, DIR, SIZES

### Community 85 - "AndroidNode.tsx"
Cohesion: 0.09
Nodes (40): AttachmentData, AttachmentFlowNode, AttachmentNode(), fileUrl(), formatSize(), AUTOMATION_H, AUTOMATION_W, AutomationData (+32 more)

### Community 88 - "stub-cli.ts"
Cohesion: 0.83
Nodes (3): json(), main(), readStdin()

### Community 89 - "Scripts npm"
Cohesion: 0.15
Nodes (13): scripts, build:cli, build:desktop, check, desktop, desktop:demo, lint, package (+5 more)

### Community 90 - "cli/src/index.ts"
Cohesion: 0.13
Nodes (12): Env, Identity, Pending, RpcClient, CliIO, parseDuration(), USAGE, versionText() (+4 more)

### Community 93 - "daemon-process.ts"
Cohesion: 0.10
Nodes (18): Connection, DaemonSupervisor, isAlive(), readUiConnection(), SupervisorOptions, MAIN, REPO, supervisor() (+10 more)

### Community 94 - "Dependências do storage"
Cohesion: 0.17
Nodes (11): dependencies, @regente/protocol, zod, description, exports, @regente/protocol, zod, name (+3 more)

### Community 95 - "Dependências do testkit"
Cohesion: 0.17
Nodes (11): dependencies, node-pty, @regente/protocol, description, exports, node-pty, @regente/protocol, name (+3 more)

### Community 97 - ".#handle"
Cohesion: 0.08
Nodes (9): NodeInfo, GuestConnection, hostName(), localAddresses(), publicWorkspace(), Refused, ShareHost, PresenceView (+1 more)

### Community 98 - "share.test.ts"
Cohesion: 0.25
Nodes (7): Client, daemons, pair(), ParamsOf, roots, sockets, start()

### Community 99 - ".#scheduleSave"
Cohesion: 0.06
Nodes (3): TokenRegistry, StaticDirectory, SavedLink

### Community 100 - "theme.ts"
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

### Community 105 - "browser/commands.ts"
Cohesion: 0.16
Nodes (15): RunResult, BrowserSession, downloadLine(), netLine(), num(), PASSIVE, Point, problems() (+7 more)

### Community 107 - "App.tsx"
Cohesion: 0.05
Nodes (64): ATTACHMENT_SIZE, CanvasNode, edgeTypes, FIT, keepNode(), NO_DRAWINGS, nodeTypes, NONE (+56 more)

### Community 108 - "Dependências das skills"
Cohesion: 0.25
Nodes (7): dependencies, description, exports, name, private, type, version

### Community 110 - "android.ts"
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

### Community 114 - "ref_node_path"
Cohesion: 0.08
Nodes (17): ADB_PORT, CRAFT_MIN_PX, CraftWindowInfo, SCRIPT, running, ws, androidJar, jdks (+9 more)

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
Cohesion: 0.18
Nodes (6): dispatch(), defaultSocketPath(), RpcServer, errorResponse, resultResponse(), RpcResponse

### Community 124 - "TeamProposal.tsx"
Cohesion: 0.11
Nodes (15): SessionState, CanvasNow, CRAFT_TITLE, edgeTypes, Mark, markClass(), markLabel(), nodeTypes (+7 more)

### Community 125 - "build-cli.ts"
Cohesion: 0.15
Nodes (12): postject, BLOB, BUNDLE, bundleSha, EXE, KEEP, mb, OUT (+4 more)

### Community 126 - "ApiContext"
Cohesion: 0.17
Nodes (3): ApiContext, callerFor(), ResultOf

### Community 127 - "build-desktop.ts"
Cohesion: 0.20
Nodes (9): esbuild, APP, args, CLI, NATIVE, node, OUT, require (+1 more)

### Community 128 - "input.ts"
Cohesion: 0.39
Nodes (5): InputEvent, InputParser, partialSuffix(), readEscape(), parse()

### Community 129 - ".handle"
Cohesion: 0.20
Nodes (8): DownloadHooks, fileIn(), freePath(), listDownloads(), PortalDownloads, safeName(), dirs, DownloadEntry

### Community 130 - "persist.ts"
Cohesion: 0.29
Nodes (6): open(), openBus(), OpenedBus, persistTo(), fresh(), ThreadLog

### Community 132 - "test.mjs"
Cohesion: 0.25
Nodes (4): cases, ELECTRON, out, ZOOMS

### Community 134 - "ref_node_crypto"
Cohesion: 0.36
Nodes (5): send(), argValue(), commandFor(), main(), runCli()

### Community 136 - "mcp.test.ts"
Cohesion: 0.20
Nodes (5): craftParams(), cli(), CLI_MAIN, WS, GPU_CRASH_RULE

### Community 137 - "fake-craft.ts"
Cohesion: 0.32
Nodes (6): app(), FAKE_CRAFT, FAKE_CRAFT_WINDOW, log(), mcp(), TOOLS

## Ambiguous Edges - Review These
- `graphify usage rules for Claude` → `Regente README (requirements, commands, structure)`  [AMBIGUOUS]
  CLAUDE.md · relation: conceptually_related_to

## Knowledge Gaps
- **74 isolated node(s):** `ADR-0002`, `ADR-0002`, `../../tsconfig.base.json`, `@regente/protocol`, `zod` (+69 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1140 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **14 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `vitest` connect `vitest` to `client.test.ts`, `.handle`, `input.ts`, `ref_node_fs`, `mcp.test.ts`, `drawing.ts`, `Screenshot.tsx`, `ui.ts`, `Comandos do Android`, `runtime.test.ts`, `rpc.ts`, `agent-md.ts`, `.start`, `Automações (rotinas)`, `self-update.ts`, `protocol/src/team.ts`, `Bloco dos editores (CraftNode)`, `Imagens do SDK Android`, `Atualização automática`, `vault.ts`, `folders.ts`, `desktop.e2e.test.ts`, `NdjsonDecoder`, `usage.ts`, `newId`, `page.ts`, `skills/src/index.ts`, `daemon.ts`, `Composer e menções`, `CraftStore`, `Pacote raiz`, `daemon/src/index.ts`, `FakePty`, `testkit/src/index.ts`, `bus.ts`, `cli/src/index.ts`, `daemon-process.ts`, `share.test.ts`, `App.tsx`, `android.ts`, `ref_node_path`, `PtyBatcher`?**
  _High betweenness centrality (0.066) - this node is a cross-community bridge._
- **What connects `ADR-0002`, `ADR-0002`, `../../tsconfig.base.json` to the rest of the system?**
  _74 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `client.test.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.05683060109289618 - nodes in this community are weakly interconnected._
- **Why does `Daemon` connect `Daemon` to `client.test.ts`, `ref_node_fs`, `mcp.test.ts`, `.addFromPreset`, `host.ts`, `Envelope e envio do barramento`, `RemoteLink`, `Automações (rotinas)`, `NodeRuntime`, `workspace-index.ts`, `attachments.ts`, `PortalStore`, `UiConnection`, `Loja de notas`, `skills/src/index.ts`, `daemon.ts`, `CraftStore`, `AttachmentStore`, `daemon/src/index.ts`, `ui-server.ts`, `FakePty`, `vitest`, `canvas-file.ts`, `daemon-process.ts`, `.#handle`, `share.test.ts`, `.#scheduleSave`, `ref_node_path`, `server.ts`, `ApiContext`?**
  _High betweenness centrality (0.060) - this node is a cross-community bridge._
- **Should `thread-log.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.1286549707602339 - nodes in this community are weakly interconnected._
- **Why does `BrowserPage` connect `Página de navegador (CDP)` to `Browser`, `browser/commands.ts`, `page.ts`?**
  _High betweenness centrality (0.025) - this node is a cross-community bridge._

### Low-confidence Hints
_AMBIGUOUS edges — the extractor was unsure. Verify before acting on these._

- **What is the exact relationship between `graphify usage rules for Claude` and `Regente README (requirements, commands, structure)`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._