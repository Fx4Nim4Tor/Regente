# Graph Report - Maestri  (2026-11-30)

## Corpus Check
- 270 files · ~298,415 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 7 file(s) not represented in the graph (top: (none) 4, .dex 1, .ico 1)

## Summary
- 3538 nodes · 9431 edges · 137 communities (120 shown, 17 thin omitted)
- Extraction: 94% EXTRACTED · 6% INFERRED · 0% AMBIGUOUS · INFERRED: 530 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `00a10d79`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- client.test.ts
- mcp.ts
- FakePty
- adapters/src/index.ts
- DeviceAgent
- skills-store.ts
- Sessão da tela e bloco Android
- Espelho de tela e PTY
- .applyTeam
- template-file.ts
- host.ts
- PortalLayer.tsx
- Screenshot.tsx
- Documentos de plano e arquitetura
- Daemon
- Envelope e envio do barramento
- AndroidManager
- src/client.ts
- Icon
- Comandos do Android
- delivery.ts
- Workspaces remotos (convidado)
- ui.ts
- Dependências do app desktop
- NodeInfo
- dispatch.ts
- android.ts
- Automações (rotinas)
- src/commands.ts
- skills/src/index.ts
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
- rpc.ts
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
- page.ts
- UiConnection
- Loja de notas
- SkillLibrary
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
- locate.ts
- pty/manager.ts
- arrange.test.ts
- bus.ts
- tokens.ts
- runtime.test.ts
- AndroidNode.tsx
- ref_node_fs
- daemon/src/index.ts
- demo-daemon.ts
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
- session
- daemon-process.ts
- Dependências do storage
- Dependências do testkit
- protocol/src/index.ts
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
- testkit/src/index.ts
- Dependências das skills
- eslint.config.js
- engines
- Ícone e mascote do Regente
- tsconfig raiz
- Ícone do PhotoCraft
- src/catalog.ts
- Ícone do FilmCraft
- Tela de abertura (splash)
- PtyBatcher
- Tipos de CSS
- build-android-agent.ts
- Tipos do postject
- portals.ts
- AgentModel.tsx
- server.ts
- usage.ts
- mcp.test.ts
- input.ts
- .handle
- ApiContext
- RpcErrorCode
- persist.ts
- agent.test.ts
- AgentIO
- trayMenu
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
- `launch()` --indirect_call--> `app()`  [INFERRED]
  e2e/desktop.e2e.test.ts → packages/testkit/src/fake-craft.ts
- `startDaemon()` --calls--> `FakePty`  [EXTRACTED]
  apps/desktop/src/shared/client.test.ts → packages/daemon/src/pty/fake-pty.ts
- `daemon` --calls--> `FakePty`  [EXTRACTED]
  scripts/bench-daemon-cpu.ts → packages/daemon/src/pty/fake-pty.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **ask/reply delivery flow (CLI -> daemon bus -> safe PTY injection -> hooks -> reply)** — plano_regente_cli, plano_message_bus, plano_delivery_rule, plano_node_state_machine, docs_adr_adr_001_comunicacao_entre_agentes_claude_hooks, plano_pty_manager [EXTRACTED 1.00]
- **Canvas terminal rendering approach (xyflow frame + overlay xterm + clip-path)** — docs_plano_layout_canvas_xyflow_canvas, docs_plano_layout_canvas_overlay_terminal_layer, docs_plano_layout_canvas_clip_path_overlap, proto_l0_index_page [EXTRACTED 1.00]
- **Live share security model (TLS-PSK invite, roles, external node, connection-as-permission)** — docs_adr_002_compartilhar_tls_psk_invite, docs_adr_002_compartilhar_roles, docs_adr_002_compartilhar_guest_claude_external_node, docs_plano_layout_canvas_l3_connections_as_permission [INFERRED 0.85]

## Communities (137 total, 17 thin omitted)

### Community 0 - "client.test.ts"
Cohesion: 0.17
Nodes (4): SocketLike, client(), UiClient, UiRpcError

### Community 1 - "mcp.ts"
Cohesion: 0.24
Nodes (7): McpCallResult, McpTool, CraftBackend, CraftTools, McpServeOptions, serveMcp(), CraftInfo

### Community 2 - "FakePty"
Cohesion: 0.08
Nodes (17): start(), FakePty, SpawnerOptions, BUSY, busyTimer, c0, c1, client (+9 more)

### Community 3 - "adapters/src/index.ts"
Cohesion: 0.11
Nodes (31): CLAUDE_CODE_PROFILE, CLAUDE_HOOK_EVENTS, claudeArgs(), ClaudeArgsOptions, claudeProjectKey(), claudeSettings(), ClaudeSettingsOptions, cliCommand() (+23 more)

### Community 4 - "DeviceAgent"
Cohesion: 0.18
Nodes (4): Adb, Reader, DeviceAgent, freePort()

### Community 5 - "skills-store.ts"
Cohesion: 0.07
Nodes (55): bodyRect(), CanvasNode, FOOT_H, grow(), HEAD_H, MIN_H, MIN_W, NODE_H (+47 more)

### Community 6 - "Sessão da tela e bloco Android"
Cohesion: 0.04
Nodes (6): PortalRunner, PtySink, Queued, REMOVALS, Window, Connection

### Community 7 - "Espelho de tela e PTY"
Cohesion: 0.06
Nodes (7): draftOf(), joinCells(), ScreenMirror, screen(), idlePrompt(), forceKill(), PtySession

### Community 9 - "template-file.ts"
Cohesion: 0.07
Nodes (18): AttachmentError, AttachmentEvent, IMAGE, TEXT, ATTACHMENT_MAX_BYTES, AttachmentKind, MAX_DRAWINGS, parseTemplate() (+10 more)

### Community 10 - "host.ts"
Cohesion: 0.05
Nodes (34): Pending, ATTACHMENT_SIZE, Invite, Json, ShareSnapshot, Tagged, ADR-0002, AgentJoin (+26 more)

### Community 11 - "PortalLayer.tsx"
Cohesion: 0.06
Nodes (37): emit(), EMPTY, folderPicked, listeners, noticeTimers, onDownloadFolder(), portalOfContents(), portalUi (+29 more)

### Community 12 - "Screenshot.tsx"
Cohesion: 0.08
Nodes (47): linkInBox(), DrawCapture(), DrawingLayer(), freehand(), Shape, IconName, sharpShot(), capture() (+39 more)

### Community 13 - "Documentos de plano e arquitetura"
Cohesion: 0.06
Nodes (36): CI check job (Windows/Ubuntu/macOS matrix), Renderer index.html (CSP, #root, app.js), graphify usage rules for Claude, ADR-002: share a live workspace (C6), Guest Claude as remote external node (addExternalNode), ADR-001: how agents communicate in Regente, Claude Code hooks for state (SessionStart, UserPromptSubmit, Stop, Notification), Inferred reply fallback (last_assistant_message, inferred:true) (+28 more)

### Community 14 - "Daemon"
Cohesion: 0.06
Nodes (17): startDaemon(), open(), RpcServer, start(), UiServer, open(), Daemon, main() (+9 more)

### Community 15 - "Envelope e envio do barramento"
Cohesion: 0.13
Nodes (7): MessageBus, participantKey(), execute(), deliver(), BusError, Envelope, isTerminal()

### Community 16 - "AndroidManager"
Cohesion: 0.10
Nodes (5): AndroidManager, alive(), killTree(), touch(), Emulator

### Community 17 - "src/client.ts"
Cohesion: 0.25
Nodes (4): Identity, Pending, Auth, MethodName

### Community 18 - "Icon"
Cohesion: 0.12
Nodes (28): ChatPanel(), ChatPanelProps, Icon(), PATHS, useSession(), Cursors(), JoinForm(), LiveCursors() (+20 more)

### Community 19 - "Comandos do Android"
Cohesion: 0.09
Nodes (31): UiNode, APP_ALIASES, CHANGE_WAIT_MS, Device, DeviceSession, findApp(), IMAGE_MARK(), KEYS (+23 more)

### Community 20 - "delivery.ts"
Cohesion: 0.17
Nodes (13): AUTOMATION_SENDER_PREFIX, INLINE_BODY_MAX_CHARS, ParsedHeader, renderDelivery(), RenderedDelivery, renderHeader(), RenderOptions, sanitizeForPty() (+5 more)

### Community 21 - "Workspaces remotos (convidado)"
Cohesion: 0.09
Nodes (5): RemoteLink, RemoteShares, ShareNotification, BridgeDelivery, Invite

### Community 22 - "ui.ts"
Cohesion: 0.09
Nodes (28): AttachmentId, AutomationId, ConnectionId, CraftId, FolderId, ID_PREFIXES, IdKind, idTime() (+20 more)

### Community 23 - "Dependências do app desktop"
Cohesion: 0.05
Nodes (43): dependencies, @grpc/grpc-js, @grpc/proto-loader, marked, node-pty, perfect-freehand, react, react-dom (+35 more)

### Community 24 - "NodeInfo"
Cohesion: 0.06
Nodes (26): claudeEnv(), CodexCommand, agentRulesDir(), ancestors(), importsOf(), isFile(), isLazyRule(), listAgentMd() (+18 more)

### Community 25 - "dispatch.ts"
Cohesion: 0.08
Nodes (13): ALL_CAPABILITIES, Caller, callerFor(), canUseNote(), clip(), Handler, HANDLERS, linkedCrafts() (+5 more)

### Community 26 - "android.ts"
Cohesion: 0.10
Nodes (35): UiDump, AndroidFrame, androidVersion(), AvdEntry, BootKind, Client, AvdInfo, consoleCommand() (+27 more)

### Community 27 - "Automações (rotinas)"
Cohesion: 0.09
Nodes (14): AUTOMATION_DEFAULTS, AutomationDeps, AutomationEvent, AutomationStore, DEV, NAMES, QA, REV (+6 more)

### Community 28 - "src/commands.ts"
Cohesion: 0.10
Nodes (29): CliError, resolveIdentity(), RpcClient, ANDROID_COMMANDS, askBatch(), bodyText(), BROWSER_COMMANDS, Command (+21 more)

### Community 29 - "skills/src/index.ts"
Cohesion: 0.18
Nodes (23): ANDROID_SKILL_DESCRIPTION, ANDROID_SKILL_NAME, androidConnectedNotice(), androidGuide(), androidProfile(), PROFILES, BROWSER_SKILL_DESCRIPTION, BROWSER_SKILL_NAME (+15 more)

### Community 30 - "self-update.ts"
Cohesion: 0.22
Nodes (7): inside(), realSwapDeps, selfUpdate(), swap(), SwapDeps, SwapPlan, dirs

### Community 31 - "protocol/src/team.ts"
Cohesion: 0.09
Nodes (25): previewGraph(), AgentRef, checkTeamSpec(), CraftRef, ExistingRef, isExistingRef(), LinkEnd, NoteRef (+17 more)

### Community 33 - "Bloco dos editores (CraftNode)"
Cohesion: 0.09
Nodes (31): Attached, attachQueue, attachScreen(), blankAsked, CAPTURE, CRAFT_ABOUT, CRAFT_H, CRAFT_HEAD (+23 more)

### Community 34 - "Imagens do SDK Android"
Cohesion: 0.14
Nodes (26): createPhone(), PHONE_SPEC, phoneConfig(), phoneDir(), phoneExists(), PhoneSpec, REGENTE_PHONE, WARM_MARK (+18 more)

### Community 35 - "Processo principal e bandeja"
Cohesion: 0.10
Nodes (26): AndroidInput, android, browsers, craftAnchor(), craftLog(), craftWatched, craftWindows, createSplash() (+18 more)

### Community 36 - "client.test.ts"
Cohesion: 0.13
Nodes (12): Pending, SocketFactory, clients, daemons, UiClientOptions, HUMAN_METHODS, isAllowedOrigin(), Json (+4 more)

### Community 37 - "Atualização automática"
Cohesion: 0.11
Nodes (28): splashProgress(), splashStatus(), startUpdateWatch(), updateBeforeStart(), updateConfig(), blobPath(), changedFiles(), downloadFiles() (+20 more)

### Community 38 - "Placement.tsx"
Cohesion: 0.06
Nodes (71): ATTACHMENT_SIZE, CanvasNode, edgeTypes, FIT, keepNode(), NO_DRAWINGS, nodeTypes, NONE (+63 more)

### Community 39 - "attachments.ts"
Cohesion: 0.16
Nodes (9): ATTACHMENT_READ_MAX, FOLDER_LIST_MAX, FolderError, FolderEvent, folderName(), FolderStore, listFolder(), FolderFile (+1 more)

### Community 40 - "vault.ts"
Cohesion: 0.08
Nodes (34): md, renderVaultMarkdown(), splitFrontmatter(), wikilink, WikiToken, fmtDate(), Folder, FOLDER_LABEL (+26 more)

### Community 41 - "rpc.ts"
Cohesion: 0.08
Nodes (29): AttachmentInfo, AttachmentRef, DEFAULT_CAPABILITIES, Empty, EXIT_FOR_ERROR, exitCodeForError(), FolderInfo, isMethodName() (+21 more)

### Community 42 - "Dependências do daemon"
Cohesion: 0.07
Nodes (29): dependencies, node-pty, @regente/adapters, @regente/protocol, @regente/skills, @regente/storage, ws, @xterm/addon-serialize (+21 more)

### Community 43 - "TeamProposal.tsx"
Cohesion: 0.09
Nodes (22): SessionState, CanvasNow, CRAFT_TITLE, edgeTypes, Mark, markClass(), markLabel(), nodeTypes (+14 more)

### Community 44 - "desktop.e2e.test.ts"
Cohesion: 0.07
Nodes (21): addNode(), APP, ELECTRON, getAttribute(), launch(), link(), mainWindow(), openChat() (+13 more)

### Community 47 - "Visão do portal no Electron"
Cohesion: 0.12
Nodes (27): agentSized, agentSizedPortalView(), applied, apply(), cdp(), check(), CHECK_AT_MS, checking (+19 more)

### Community 48 - "session"
Cohesion: 0.13
Nodes (18): activePairs(), between(), clip(), describeNode(), FAILED, gridShape(), KIND_LABEL, MessageLog (+10 more)

### Community 49 - "Empacotamento do desktop"
Cohesion: 0.07
Nodes (21): cases, ELECTRON, out, ZOOMS, APP, appDir, build, cli (+13 more)

### Community 50 - ".removeWorkspace"
Cohesion: 0.25
Nodes (3): PortalStore, titleFor(), UiPortal

### Community 51 - "NdjsonDecoder"
Cohesion: 0.23
Nodes (6): DecodedFrame, DEFAULT_MAX_FRAME_CHARS, encodeFrame(), NdjsonDecoder, parse(), enc

### Community 52 - "ref_react"
Cohesion: 0.18
Nodes (13): listeners, toggleMdPanel(), useMdPanel(), Entry, fileName(), fmt(), folderOf(), GROUPS (+5 more)

### Community 53 - "newId"
Cohesion: 0.13
Nodes (23): msg(), HOSTILE, multi, single, Body, createEnvelope(), HumanRef, LIMITS (+15 more)

### Community 54 - "page.ts"
Cohesion: 0.15
Nodes (22): RunResult, BrowserSession, downloadLine(), netLine(), PASSIVE, Point, problems(), runBrowserScript() (+14 more)

### Community 55 - "UiConnection"
Cohesion: 0.23
Nodes (4): toUiNode(), UiConnection, isUiMethod(), UiMethod

### Community 56 - "Loja de notas"
Cohesion: 0.20
Nodes (5): safeFileName(), NoteError, NoteStore, NoteImage, UiNote

### Community 57 - "SkillLibrary"
Cohesion: 0.13
Nodes (16): GITHUB, Manifest, parseFrontmatter(), RepoHit, safeRel(), sha256(), SkillDetail, SkillFile (+8 more)

### Community 58 - "Publicação de versões"
Cohesion: 0.09
Nodes (18): args, auth, body, DIST, FileEntry, have, keep, key (+10 more)

### Community 59 - "daemon.ts"
Cohesion: 0.11
Nodes (25): CraftCommand, AddClaudeCodeInput, AddNodeInput, ATTACHMENT_SIZE, AUTO_COMPACT_DEFAULT, COMPACT_FOCUS, DaemonOptions, FOLDER_SIZE (+17 more)

### Community 60 - "Composer e menções"
Cohesion: 0.17
Nodes (18): Composer(), ComposerCard(), drafts, NBSP, OpenComposer(), placeCaretAtEnd(), queryAtCaret(), serialize() (+10 more)

### Community 61 - "CraftStore"
Cohesion: 0.05
Nodes (30): CRAFT, CRAFT_APPS, CraftDef, GraphicsMode, appsDir(), CraftInstall, CraftInstaller, CraftSettings (+22 more)

### Community 62 - "Browser"
Cohesion: 0.16
Nodes (6): Browser, num(), readPage(), runOne(), target(), findItem()

### Community 64 - "Configuração base do TypeScript"
Cohesion: 0.10
Nodes (20): compilerOptions, allowImportingTsExtensions, erasableSyntaxOnly, exactOptionalPropertyTypes, forceConsistentCasingInFileNames, isolatedModules, lib, module (+12 more)

### Community 65 - "Dependências da CLI"
Cohesion: 0.11
Nodes (18): dependencies, @regente/adapters, @regente/protocol, @regente/storage, description, devDependencies, @regente/daemon, @regente/testkit (+10 more)

### Community 66 - "AttachmentStore"
Cohesion: 0.22
Nodes (4): AttachmentStore, kindOf(), UiAttachment, attachmentDir()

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
Cohesion: 0.06
Nodes (28): DialogRule, realClock, applyHumanInput(), submitsPrompt(), nextState(), PASSIVE_NOTIFICATIONS, SELF_TO_STATE, StateSignal (+20 more)

### Community 72 - "locate.ts"
Cohesion: 0.21
Nodes (18): findCodex(), bundledClaude(), bundledCodex(), claudeLoggedIn(), codexLoggedIn(), commonBinDirs(), editorExtensionDirs(), envGet() (+10 more)

### Community 73 - "pty/manager.ts"
Cohesion: 0.09
Nodes (17): buildNodeEnv(), Env, NodeIdentity, ADR-0001, PtyManager, PtyManagerOptions, SpawnSpec, identity (+9 more)

### Community 74 - "arrange.test.ts"
Cohesion: 0.36
Nodes (3): arrange(), ARRANGE_GAP, ArrangeItem

### Community 75 - "bus.ts"
Cohesion: 0.04
Nodes (46): BusEvent, BusOptions, DEFAULT_MAX_QUEUE, DEFAULT_RATE_LIMIT, InboxQuery, HUMAN, idx, NODES (+38 more)

### Community 76 - "tokens.ts"
Cohesion: 0.22
Nodes (5): newToken(), Principal, same(), TokenRegistry, ADR-0001

### Community 77 - "runtime.test.ts"
Cohesion: 0.16
Nodes (9): setup(), FakeClock, deliverUntilEnter(), DEV, GENERIC, HOOKED, LIDER, readyHooked() (+1 more)

### Community 78 - "AndroidNode.tsx"
Cohesion: 0.13
Nodes (19): ANDROID_H, ANDROID_W, AndroidNode(), deviceLabel(), gb(), KEYS, mb(), PerfPopover() (+11 more)

### Community 79 - "ref_node_fs"
Cohesion: 0.06
Nodes (35): ADB_PORT, AdbStream, AGENT_IDLE_MS, decodeXml(), parseUiXml(), fileIn(), freePath(), listDownloads() (+27 more)

### Community 80 - "daemon/src/index.ts"
Cohesion: 0.13
Nodes (20): Clock, CHECK_DEFAULT_LINES, CHECK_MAX_LINES, CheckOptions, checkScreen(), REDACTED, redactSecrets(), SECRET_PATTERNS (+12 more)

### Community 81 - "demo-daemon.ts"
Cohesion: 0.25
Nodes (7): daemon, exe, PROFILE, ROOT, rootArg, stop(), ws

### Community 82 - "storage/src/index.ts"
Cohesion: 0.07
Nodes (38): NoteEvent, NOTE_MAX_CHARS, atomicWriteAsync(), CANVAS_SCHEMA_VERSION, canvasFile, CanvasFileInput, Finite, Linkable (+30 more)

### Community 83 - "render-icon.mjs"
Cohesion: 0.18
Nodes (5): { app, BrowserWindow }, path, electron, DIR, SIZES

### Community 84 - "update-skill-catalog.ts"
Cohesion: 0.17
Nodes (10): collected, headers, json(), OUT, ranked, REPO_ROOT, repos, Source (+2 more)

### Community 85 - "AndroidNode.tsx"
Cohesion: 0.08
Nodes (42): AttachmentData, AttachmentFlowNode, AttachmentNode(), fileUrl(), formatSize(), AUTOMATION_H, AUTOMATION_W, AutomationData (+34 more)

### Community 86 - "ref_node_child_process"
Cohesion: 0.06
Nodes (29): CRAFT_MIN_PX, CraftWindowInfo, SCRIPT, MAIN, REPO, sups, commandFor(), runCli() (+21 more)

### Community 87 - "ui-server.test.ts"
Cohesion: 0.36
Nodes (5): Client, connected(), ParamsOf, sockets, UiNotification

### Community 88 - "stub-cli.ts"
Cohesion: 0.83
Nodes (3): json(), main(), readStdin()

### Community 89 - "Scripts npm"
Cohesion: 0.15
Nodes (13): scripts, build:cli, build:desktop, check, desktop, desktop:demo, lint, package (+5 more)

### Community 90 - "cli/src/index.ts"
Cohesion: 0.26
Nodes (6): Env, CliIO, USAGE, versionText(), PROTOCOL_VERSION, REGENTE_VERSION

### Community 92 - "session"
Cohesion: 0.19
Nodes (3): craftArm(), openCraft(), session

### Community 93 - "daemon-process.ts"
Cohesion: 0.17
Nodes (8): Connection, DaemonSupervisor, isAlive(), readUiConnection(), SupervisorOptions, supervisor(), uiReachable(), DaemonInfo

### Community 94 - "Dependências do storage"
Cohesion: 0.17
Nodes (11): dependencies, @regente/protocol, zod, description, exports, @regente/protocol, zod, name (+3 more)

### Community 95 - "Dependências do testkit"
Cohesion: 0.17
Nodes (11): dependencies, node-pty, @regente/protocol, description, exports, node-pty, @regente/protocol, name (+3 more)

### Community 96 - "protocol/src/index.ts"
Cohesion: 0.14
Nodes (12): defaultWorkspace(), FAKEAGENT_PROFILE, isAlive(), WorkspaceId, ADR-0001, MAESTRO_CAPABILITIES, atomicWrite(), readWorkspaceIndex() (+4 more)

### Community 97 - ".#handle"
Cohesion: 0.08
Nodes (9): toUiMessage(), attachmentSize(), GuestConnection, hostName(), localAddresses(), publicWorkspace(), Refused, ShareHost (+1 more)

### Community 98 - "share.test.ts"
Cohesion: 0.23
Nodes (7): Client, daemons, pair(), ParamsOf, roots, sockets, start()

### Community 99 - "StaticDirectory"
Cohesion: 0.10
Nodes (3): pairKey(), StaticDirectory, SavedLink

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
Cohesion: 0.15
Nodes (5): Apply, Sink, TeamBroker, TeamError, TeamDecision

### Community 107 - "testkit/src/index.ts"
Cohesion: 0.25
Nodes (14): AskAction, DEFAULT_SCENARIO, isScenarioName(), resolveScenario(), Scenario, ScenarioName, SCENARIOS, FAKEAGENT_MAIN (+6 more)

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

### Community 114 - "src/catalog.ts"
Cohesion: 0.15
Nodes (12): ANTHROPIC, CATEGORY_LABELS, F2_CATALOG, GENERATED, GeneratedSkill, POCOCK, POPULAR, PT (+4 more)

### Community 115 - "Ícone do FilmCraft"
Cohesion: 0.67
Nodes (3): Regente Criacao catalog, FilmCraft video editor, FilmCraft App Icon (engraved owl on purple)

### Community 116 - "Tela de abertura (splash)"
Cohesion: 0.67
Nodes (3): Splash screen (H17), window.setProgress (H23 download progress), window.setStatus

### Community 117 - "PtyBatcher"
Cohesion: 0.27
Nodes (5): PTY_BATCH_DELAY_MS, PTY_BATCH_MAX_BYTES, PtyBatcher, PtyBatchOptions, batcher()

### Community 120 - "build-android-agent.ts"
Cohesion: 0.14
Nodes (12): sdkDir(), androidJar, jdks, OUT, platform, ROOT, sdk, sources (+4 more)

### Community 123 - "portals.ts"
Cohesion: 0.16
Nodes (6): PortalBroker, PortalEvent, PortalReply, Sink, PortalCommand, PortalDevice

### Community 124 - "AgentModel.tsx"
Cohesion: 0.21
Nodes (9): AgentModelButton(), choosesModel(), CLAUDE_MODELS, CODEX_EFFORTS, effortLabel(), EFFORTS, modelLabel(), ModelPicker() (+1 more)

### Community 125 - "server.ts"
Cohesion: 0.18
Nodes (5): dispatch(), defaultSocketPath(), errorResponse, resultResponse(), RpcResponse

### Community 126 - "usage.ts"
Cohesion: 0.25
Nodes (4): Call, findSessionFile(), SessionUsage, UsageTally

### Community 127 - "mcp.test.ts"
Cohesion: 0.20
Nodes (5): craftParams(), cli(), CLI_MAIN, WS, GPU_CRASH_RULE

### Community 128 - "input.ts"
Cohesion: 0.21
Nodes (9): AgentOptions, AgentState, CliResult, SPINNER, InputEvent, InputParser, partialSuffix(), readEscape() (+1 more)

### Community 131 - "RpcErrorCode"
Cohesion: 0.24
Nodes (6): interruptAllowed(), noteFor(), RpcFailure, vaultCall(), UiFailure, RpcErrorCode

### Community 132 - "persist.ts"
Cohesion: 0.33
Nodes (5): openBus(), OpenedBus, persistTo(), parseThreadFile(), ThreadLog

### Community 133 - "agent.test.ts"
Cohesion: 0.22
Nodes (6): Call, DEV, LIDER, send(), setup(), WS

### Community 134 - "AgentIO"
Cohesion: 0.25
Nodes (4): AgentIO, burst(), argValue(), main()

### Community 135 - "trayMenu"
Cohesion: 0.43
Nodes (7): busyAgents(), createTray(), quitFromTray(), refreshTray(), restartToUpdate(), showWindow(), trayMenu()

### Community 136 - "cli.test.ts"
Cohesion: 0.12
Nodes (11): EXE, FAKEAGENT, REPO, agentEnv(), answerOnce(), cli(), CLI_MAIN, Result (+3 more)

## Ambiguous Edges - Review These
- `graphify usage rules for Claude` → `Regente README (requirements, commands, structure)`  [AMBIGUOUS]
  CLAUDE.md · relation: conceptually_related_to

## Knowledge Gaps
- **74 isolated node(s):** `ADR-0002`, `ADR-0002`, `../../tsconfig.base.json`, `@regente/protocol`, `zod` (+69 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1136 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **17 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `vitest` connect `ref_node_fs` to `input.ts`, `FakePty`, `adapters/src/index.ts`, `skills-store.ts`, `agent.test.ts`, `cli.test.ts`, `Screenshot.tsx`, `Comandos do Android`, `ui.ts`, `NodeInfo`, `android.ts`, `Automações (rotinas)`, `skills/src/index.ts`, `self-update.ts`, `protocol/src/team.ts`, `Bloco dos editores (CraftNode)`, `Imagens do SDK Android`, `client.test.ts`, `Atualização automática`, `vault.ts`, `rpc.ts`, `desktop.e2e.test.ts`, `session`, `NdjsonDecoder`, `newId`, `page.ts`, `SkillLibrary`, `Composer e menções`, `Pacote raiz`, `runtime.ts`, `locate.ts`, `pty/manager.ts`, `arrange.test.ts`, `bus.ts`, `runtime.test.ts`, `daemon/src/index.ts`, `storage/src/index.ts`, `ref_node_child_process`, `ui-server.test.ts`, `cli/src/index.ts`, `share.test.ts`, `PtyBatcher`, `mcp.test.ts`?**
  _High betweenness centrality (0.056) - this node is a cross-community bridge._
- **What connects `ADR-0002`, `ADR-0002`, `../../tsconfig.base.json` to the rest of the system?**
  _74 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `FakePty` be split into smaller, more focused modules?**
  _Cohesion score 0.08266129032258064 - nodes in this community are weakly interconnected._
- **Why does `Daemon` connect `Daemon` to `ApiContext`, `FakePty`, `cli.test.ts`, `.applyTeam`, `host.ts`, `Envelope e envio do barramento`, `Workspaces remotos (convidado)`, `NodeInfo`, `Automações (rotinas)`, `skills/src/index.ts`, `client.test.ts`, `.removeWorkspace`, `UiConnection`, `Loja de notas`, `SkillLibrary`, `daemon.ts`, `CraftStore`, `AttachmentStore`, `runtime.ts`, `pty/manager.ts`, `ref_node_fs`, `daemon/src/index.ts`, `demo-daemon.ts`, `storage/src/index.ts`, `ui-server.test.ts`, `protocol/src/index.ts`, `.#handle`, `share.test.ts`, `StaticDirectory`, `server.ts`, `mcp.test.ts`?**
  _High betweenness centrality (0.043) - this node is a cross-community bridge._
- **Should `adapters/src/index.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.10953058321479374 - nodes in this community are weakly interconnected._
- **Why does `ShareHost` connect `.#handle` to `StaticDirectory`, `host.ts`, `daemon.ts`, `Daemon`?**
  _High betweenness centrality (0.026) - this node is a cross-community bridge._

### Low-confidence Hints
_AMBIGUOUS edges — the extractor was unsure. Verify before acting on these._

- **What is the exact relationship between `graphify usage rules for Claude` and `Regente README (requirements, commands, structure)`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._