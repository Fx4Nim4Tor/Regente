# Graph Report - Maestri  (2026-11-30)

## Corpus Check
- 268 files · ~287,473 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 7 file(s) not represented in the graph (top: (none) 4, .dex 1, .ico 1)

## Summary
- 3527 nodes · 8967 edges · 130 communities (117 shown, 13 thin omitted)
- Extraction: 94% EXTRACTED · 6% INFERRED · 0% AMBIGUOUS · INFERRED: 511 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `d95d7b14`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- client.test.ts
- runtime.test.ts
- Compartilhamento: host e convidado
- adapters/src/index.ts
- storage/src/index.ts
- Terminais, skills e layout do canvas
- Sessão da tela e bloco Android
- Espelho de tela e PTY
- daemon.ts
- daemon/src/index.ts
- host.ts
- PortalLayer.tsx
- Screenshot.tsx
- Documentos de plano e arquitetura
- bus.test.ts
- Envelope e envio do barramento
- Gerenciador do Android
- android/agent.ts
- Shell
- Comandos do Android
- delivery.ts
- Workspaces remotos (convidado)
- Tipos da UI e ids do protocolo
- Dependências do app desktop
- Daemon
- Despacho de RPC e erros
- ref_node_child_process
- Automações (rotinas)
- src/commands.ts
- Icon
- RPC e códigos de saída
- mcp.ts
- FakeAgent
- Bloco dos editores (CraftNode)
- Imagens do SDK Android
- Processo principal e bandeja
- Desempenho do emulador
- Atualização automática
- share.ts
- thread-log.ts
- vault.ts
- NodeRuntime e progresso de entrega
- Dependências do daemon
- testkit/src/index.ts
- desktop.e2e.test.ts
- Agente Java do Android
- Página de navegador (CDP)
- Visão do portal no Electron
- model.ts
- Empacotamento do desktop
- .addNode
- ref_xyflow_react
- FakePty
- input.ts
- server.ts
- ui-server.ts
- Loja de notas
- skills/src/index.ts
- Publicação de versões
- PtySession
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
- machine.test.ts
- build-android-agent.ts
- agent-md.ts
- VaultPanel.tsx
- bus.ts
- McpClient
- ref_node_fs
- browser/commands.ts
- Downloads do portal
- bench-daemon-cpu.ts
- PtyHarness
- .#onNotification
- arrange.test.ts
- electron
- AndroidNode.tsx
- claude-code.ts
- daemon/src/main.ts
- thread-log.test.ts
- Scripts npm
- mcp.test.ts
- MdPanel.tsx
- runtime.ts
- workspace-index.ts
- Dependências do storage
- Dependências do testkit
- Atualizar catálogo de skills
- ui-server.test.ts
- share.test.ts
- .constructor
- pty.integration.test.ts
- Configuração TS do renderer
- Dependências dos adaptadores
- Dependências do protocolo
- daemon/src/team.ts
- protocol/src/team.ts
- locate.ts
- NodePtyProcess
- Dependências das skills
- dependencies
- PortalStore
- Ícone e mascote do Regente
- tsconfig raiz
- Ícone do PhotoCraft
- CLI falsa (stub)
- Ícone do FilmCraft
- Tela de abertura (splash)
- floors.ts
- Tipos de CSS
- TeamProposal.tsx
- Tipos do postject
- eslint.config.js
- engines
- ref_node_crypto
- StaticDirectory
- BrowserManager
- cli.test.ts
- demo-daemon.ts

## God Nodes (most connected - your core abstractions)
1. `Daemon` - 174 edges
2. `vitest` - 69 edges
3. `Shell()` - 61 edges
4. `MessageBus` - 60 edges
5. `Icon()` - 47 edges
6. `newId()` - 44 edges
7. `AndroidManager` - 43 edges
8. `session` - 43 edges
9. `NodeRuntime` - 42 edges
10. `CraftStore` - 36 edges

## Surprising Connections (you probably didn't know these)
- `L0 throwaway prototype page (xyflow + xterm)` --semantically_similar_to--> `Renderer index.html (CSP, #root, app.js)`  [INFERRED] [semantically similar]
  proto/l0/index.html → apps/desktop/src/renderer/index.html
- `TLS-PSK invite (regente:<base64url>, ECDHE-PSK)` --semantically_similar_to--> `Maestri Wire remote protocol (HTTPS/WSS, SPKI pin, pairing)`  [INFERRED] [semantically similar]
  docs/ADR-002-compartilhar.md → PROMPT-PLANEJAMENTO-MAESTRI-CLONE.md
- `launch()` --indirect_call--> `app()`  [INFERRED]
  e2e/desktop.e2e.test.ts → packages/testkit/src/fake-craft.ts
- `daemon` --calls--> `FakePty`  [EXTRACTED]
  scripts/bench-daemon-cpu.ts → packages/daemon/src/pty/fake-pty.ts
- `Folder` --references--> `VaultPage`  [EXTRACTED]
  apps/desktop/src/renderer/VaultPanel.tsx → packages/protocol/src/rpc.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **ask/reply delivery flow (CLI -> daemon bus -> safe PTY injection -> hooks -> reply)** — plano_regente_cli, plano_message_bus, plano_delivery_rule, plano_node_state_machine, docs_adr_adr_001_comunicacao_entre_agentes_claude_hooks, plano_pty_manager [EXTRACTED 1.00]
- **Canvas terminal rendering approach (xyflow frame + overlay xterm + clip-path)** — docs_plano_layout_canvas_xyflow_canvas, docs_plano_layout_canvas_overlay_terminal_layer, docs_plano_layout_canvas_clip_path_overlap, proto_l0_index_page [EXTRACTED 1.00]
- **Live share security model (TLS-PSK invite, roles, external node, connection-as-permission)** — docs_adr_002_compartilhar_tls_psk_invite, docs_adr_002_compartilhar_roles, docs_adr_002_compartilhar_guest_claude_external_node, docs_plano_layout_canvas_l3_connections_as_permission [INFERRED 0.85]

## Communities (130 total, 13 thin omitted)

### Community 0 - "client.test.ts"
Cohesion: 0.06
Nodes (20): Connection, DaemonSupervisor, isAlive(), readUiConnection(), SupervisorOptions, MAIN, REPO, supervisor() (+12 more)

### Community 1 - "runtime.test.ts"
Cohesion: 0.17
Nodes (8): setup(), FakeClock, DEV, GENERIC, HOOKED, LIDER, readyHooked(), setup()

### Community 2 - "Compartilhamento: host e convidado"
Cohesion: 0.08
Nodes (7): toUiMessage(), GuestConnection, hostName(), localAddresses(), publicWorkspace(), Refused, ShareHost

### Community 3 - "adapters/src/index.ts"
Cohesion: 0.20
Nodes (18): CODEX_MODELS, CODEX_PROFILE, codexArgs(), CodexArgsOptions, CodexCommand, codexEnv(), codexNotify(), codexNotifyPayload() (+10 more)

### Community 4 - "storage/src/index.ts"
Cohesion: 0.06
Nodes (42): NoteEvent, NOTE_MAX_CHARS, MAX_DRAWINGS, NoteImage, PortalDeviceId, atomicWriteAsync(), CANVAS_SCHEMA_VERSION, canvasFile (+34 more)

### Community 5 - "Terminais, skills e layout do canvas"
Cohesion: 0.06
Nodes (57): AgentModelButton(), choosesModel(), CLAUDE_MODELS, CODEX_EFFORTS, effortLabel(), EFFORTS, modelLabel(), ModelPicker() (+49 more)

### Community 6 - "Sessão da tela e bloco Android"
Cohesion: 0.03
Nodes (25): ANDROID_H, ANDROID_W, AndroidNode(), deviceLabel(), gb(), KEYS, mb(), PerfPopover() (+17 more)

### Community 7 - "Espelho de tela e PTY"
Cohesion: 0.09
Nodes (5): draftOf(), joinCells(), ScreenMirror, screen(), idlePrompt()

### Community 8 - "daemon.ts"
Cohesion: 0.05
Nodes (7): ATTACHMENT_SIZE, AUTO_COMPACT_DEFAULT, FOLDER_SIZE, NodeRestore, TRASH_ORDER, TrashEntry, ADR-0001

### Community 9 - "daemon/src/index.ts"
Cohesion: 0.12
Nodes (22): CraftCommand, AddClaudeCodeInput, AddNodeInput, DaemonOptions, CHECK_DEFAULT_LINES, CHECK_MAX_LINES, CheckOptions, checkScreen() (+14 more)

### Community 10 - "host.ts"
Cohesion: 0.07
Nodes (7): Pending, ATTACHMENT_SIZE, attachmentSize(), Invite, Json, Tagged, ADR-0002

### Community 11 - "PortalLayer.tsx"
Cohesion: 0.07
Nodes (27): emit(), EMPTY, FOLDER_CHANGED, folderPicked, listeners, noticeTimers, portalOfContents(), portalUi (+19 more)

### Community 12 - "Screenshot.tsx"
Cohesion: 0.12
Nodes (29): ZoomControls(), onStage(), sharpShot(), capture(), COLORS, contentOf(), coverWith(), EditTool (+21 more)

### Community 13 - "Documentos de plano e arquitetura"
Cohesion: 0.06
Nodes (36): CI check job (Windows/Ubuntu/macOS matrix), Renderer index.html (CSP, #root, app.js), graphify usage rules for Claude, ADR-002: share a live workspace (C6), Guest Claude as remote external node (addExternalNode), ADR-001: how agents communicate in Regente, Claude Code hooks for state (SessionStart, UserPromptSubmit, Stop, Notification), Inferred reply fallback (last_assistant_message, inferred:true) (+28 more)

### Community 14 - "bus.test.ts"
Cohesion: 0.09
Nodes (19): DEV, FORA, HUMAN, LIDER, QA, REV, DirectoryNode, Resolution (+11 more)

### Community 15 - "Envelope e envio do barramento"
Cohesion: 0.14
Nodes (8): Clock, MessageBus, participantKey(), execute(), deliver(), BusError, Envelope, isTerminal()

### Community 16 - "Gerenciador do Android"
Cohesion: 0.10
Nodes (9): UiDump, AndroidManager, alive(), killTree(), freePort(), portFree(), ImageInfo, touch() (+1 more)

### Community 17 - "android/agent.ts"
Cohesion: 0.18
Nodes (4): Adb, Reader, DeviceAgent, freePort()

### Community 18 - "Shell"
Cohesion: 0.05
Nodes (91): ATTACHMENT_SIZE, CanvasNode, edgeTypes, FIT, keepNode(), linkInBox(), NO_DRAWINGS, nodeTypes (+83 more)

### Community 19 - "Comandos do Android"
Cohesion: 0.09
Nodes (31): UiNode, APP_ALIASES, CHANGE_WAIT_MS, Device, DeviceSession, findApp(), IMAGE_MARK(), KEYS (+23 more)

### Community 20 - "delivery.ts"
Cohesion: 0.08
Nodes (36): deliverUntilEnter(), AUTOMATION_SENDER_PREFIX, INLINE_BODY_MAX_CHARS, ParsedHeader, renderDelivery(), RenderedDelivery, renderHeader(), RenderOptions (+28 more)

### Community 21 - "Workspaces remotos (convidado)"
Cohesion: 0.07
Nodes (6): close(), safeFileName(), RemoteLink, RemoteShares, ShareNotification, ShareSnapshot

### Community 22 - "Tipos da UI e ids do protocolo"
Cohesion: 0.06
Nodes (41): SessionState, ClientStatus, AttachmentId, AutomationId, ConnectionId, CraftId, FolderId, ID_PREFIXES (+33 more)

### Community 23 - "Dependências do app desktop"
Cohesion: 0.05
Nodes (43): dependencies, @grpc/grpc-js, @grpc/proto-loader, marked, node-pty, perfect-freehand, react, react-dom (+35 more)

### Community 24 - "Daemon"
Cohesion: 0.05
Nodes (7): MdEntry, MdPlace, NodeInfo, Daemon, isClaude(), roleText(), Capability

### Community 25 - "Despacho de RPC e erros"
Cohesion: 0.04
Nodes (32): run(), ALL_CAPABILITIES, ApiContext, Caller, callerFor(), canUseNote(), clip(), Handler (+24 more)

### Community 26 - "ref_node_child_process"
Cohesion: 0.09
Nodes (21): esbuild, postject, BLOB, BUNDLE, bundleSha, EXE, KEEP, mb (+13 more)

### Community 27 - "Automações (rotinas)"
Cohesion: 0.10
Nodes (14): AUTOMATION_DEFAULTS, AutomationDeps, AutomationEvent, AutomationStore, DEV, NAMES, QA, REV (+6 more)

### Community 28 - "src/commands.ts"
Cohesion: 0.07
Nodes (41): CliError, Env, Identity, Pending, resolveIdentity(), RpcClient, ANDROID_COMMANDS, askBatch() (+33 more)

### Community 29 - "Icon"
Cohesion: 0.15
Nodes (28): ChatPanel(), ChatPanelProps, PairFilter, Icon(), IconName, PATHS, useSession(), Cursors() (+20 more)

### Community 30 - "RPC e códigos de saída"
Cohesion: 0.07
Nodes (32): dispatch(), ExitCode, AttachmentInfo, AttachmentRef, buildRequest(), DEFAULT_CAPABILITIES, Empty, errorResponse (+24 more)

### Community 31 - "mcp.ts"
Cohesion: 0.22
Nodes (8): McpCallResult, McpTool, resolvePath(), CraftBackend, CraftTools, McpServeOptions, serveMcp(), CraftInfo

### Community 33 - "Bloco dos editores (CraftNode)"
Cohesion: 0.09
Nodes (30): Attached, attachQueue, attachScreen(), blankAsked, CAPTURE, CRAFT_ABOUT, CRAFT_H, CRAFT_HEAD (+22 more)

### Community 34 - "Imagens do SDK Android"
Cohesion: 0.14
Nodes (26): createPhone(), PHONE_SPEC, phoneConfig(), phoneDir(), phoneExists(), PhoneSpec, REGENTE_PHONE, WARM_MARK (+18 more)

### Community 35 - "Processo principal e bandeja"
Cohesion: 0.08
Nodes (33): AndroidInput, forgetPortalView(), setPortalViewLog(), android, browsers, busyAgents(), craftLog(), craftWatched (+25 more)

### Community 36 - "Desempenho do emulador"
Cohesion: 0.12
Nodes (27): AndroidFrame, androidVersion(), AvdEntry, BootKind, Client, listAvds(), parseIni(), readIni() (+19 more)

### Community 37 - "Atualização automática"
Cohesion: 0.11
Nodes (28): splashProgress(), splashStatus(), startUpdateWatch(), updateBeforeStart(), updateConfig(), blobPath(), changedFiles(), downloadFiles() (+20 more)

### Community 38 - "share.ts"
Cohesion: 0.08
Nodes (27): AgentJoin, AgentLeave, AgentPty, AttachmentUpload, BridgeDelivery, BridgeReply, BridgeSend, decodeInvite() (+19 more)

### Community 39 - "thread-log.ts"
Cohesion: 0.10
Nodes (17): runDir(), safeSegment(), threadFile(), workspaceDir(), LoadResult, MessageLine, Participant, ReadLine (+9 more)

### Community 40 - "vault.ts"
Cohesion: 0.11
Nodes (22): oneLine(), Parsed, parseFrontmatter(), plain(), quote(), slug(), summaryOf(), open() (+14 more)

### Community 42 - "Dependências do daemon"
Cohesion: 0.10
Nodes (20): description, devDependencies, @regente/testkit, @types/ws, exports, ./testing, node-pty, @regente/adapters (+12 more)

### Community 43 - "testkit/src/index.ts"
Cohesion: 0.13
Nodes (22): AgentOptions, AgentState, burst(), CliResult, SPINNER, Call, DEV, LIDER (+14 more)

### Community 44 - "desktop.e2e.test.ts"
Cohesion: 0.09
Nodes (15): addNode(), APP, ELECTRON, getAttribute(), launch(), link(), mainWindow(), openChat() (+7 more)

### Community 46 - "Página de navegador (CDP)"
Cohesion: 0.11
Nodes (3): BrowserPage, keyInfo(), agentSizedPortalView()

### Community 47 - "Visão do portal no Electron"
Cohesion: 0.15
Nodes (24): agentSized, applied, apply(), cdp(), check(), CHECK_AT_MS, checking, checkNow() (+16 more)

### Community 48 - "model.ts"
Cohesion: 0.16
Nodes (15): activePairs(), between(), describeNode(), FAILED, gridShape(), KIND_LABEL, MessageView, OPEN_ASK (+7 more)

### Community 49 - "Empacotamento do desktop"
Cohesion: 0.07
Nodes (21): cases, ELECTRON, out, ZOOMS, APP, appDir, build, cli (+13 more)

### Community 50 - ".addNode"
Cohesion: 0.13
Nodes (6): newToken(), Principal, same(), TokenRegistry, ADR-0001, NodeNameTaken

### Community 51 - "ref_xyflow_react"
Cohesion: 0.19
Nodes (7): App(), DARK, initTheme(), LIGHT, listeners, setTheme(), Theme

### Community 52 - "FakePty"
Cohesion: 0.07
Nodes (25): open(), running, ws, open(), running, ws, claudeSessionExists(), COMPACT_FOCUS (+17 more)

### Community 53 - "input.ts"
Cohesion: 0.39
Nodes (5): InputEvent, InputParser, partialSuffix(), readEscape(), parse()

### Community 54 - "server.ts"
Cohesion: 0.13
Nodes (9): defaultSocketPath(), RpcServer, DecodedFrame, DEFAULT_MAX_FRAME_CHARS, encodeFrame(), NdjsonDecoder, parse(), enc (+1 more)

### Community 55 - "ui-server.ts"
Cohesion: 0.07
Nodes (14): PTY_BATCH_DELAY_MS, PTY_BATCH_MAX_BYTES, PtyBatcher, PtyBatchOptions, batcher(), HUMAN_METHODS, isAllowedOrigin(), Json (+6 more)

### Community 56 - "Loja de notas"
Cohesion: 0.15
Nodes (3): NoteError, NoteStore, UiNote

### Community 57 - "skills/src/index.ts"
Cohesion: 0.06
Nodes (52): GITHUB, GitHubEndpoints, Manifest, parseFrontmatter(), RepoHit, safeRel(), sha256(), SkillDetail (+44 more)

### Community 58 - "Publicação de versões"
Cohesion: 0.06
Nodes (25): inside(), realSwapDeps, selfUpdate(), swap(), SwapDeps, SwapPlan, dirs, args (+17 more)

### Community 59 - "PtySession"
Cohesion: 0.09
Nodes (6): forceKill(), Listener, PtyExitInfo, PtyGoneError, PtySession, RuntimeOptions

### Community 60 - "Composer e menções"
Cohesion: 0.10
Nodes (29): bodyRect(), CanvasNode, FOOT_H, grow(), HEAD_H, MIN_H, MIN_W, NODE_H (+21 more)

### Community 61 - "CraftStore"
Cohesion: 0.06
Nodes (31): CRAFT, CRAFT_APPS, CraftDef, GraphicsMode, appsDir(), CraftInstall, CraftInstaller, CraftSettings (+23 more)

### Community 62 - "Comandos de página do navegador"
Cohesion: 0.19
Nodes (4): Browser, num(), runOne(), DownloadEntry

### Community 63 - "Janela dos editores (Catcher)"
Cohesion: 0.15
Nodes (5): CRAFT_MIN_PX, CraftWindowInfo, CraftWindows, killCraftProcess(), SCRIPT

### Community 64 - "Configuração base do TypeScript"
Cohesion: 0.10
Nodes (20): compilerOptions, allowImportingTsExtensions, erasableSyntaxOnly, exactOptionalPropertyTypes, forceConsistentCasingInFileNames, isolatedModules, lib, module (+12 more)

### Community 65 - "Dependências da CLI"
Cohesion: 0.11
Nodes (18): dependencies, @regente/adapters, @regente/protocol, @regente/storage, description, devDependencies, @regente/daemon, @regente/testkit (+10 more)

### Community 66 - "AttachmentStore"
Cohesion: 0.15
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

### Community 71 - "machine.test.ts"
Cohesion: 0.16
Nodes (12): nextState(), PASSIVE_NOTIFICATIONS, SELF_TO_STATE, StateSignal, target(), C, Row, SIGNALS (+4 more)

### Community 72 - "build-android-agent.ts"
Cohesion: 0.11
Nodes (16): AvdInfo, consoleCommand(), consoleToken(), RunningEmulator, sdkDir(), androidJar, jdks, OUT (+8 more)

### Community 73 - "agent-md.ts"
Cohesion: 0.23
Nodes (15): agentRulesDir(), ancestors(), importsOf(), isFile(), isLazyRule(), listAgentMd(), MD_MAX_BYTES, mdAllowed() (+7 more)

### Community 74 - "VaultPanel.tsx"
Cohesion: 0.18
Nodes (14): md, renderVaultMarkdown(), splitFrontmatter(), wikilink, WikiToken, fmtDate(), Folder, FOLDER_LABEL (+6 more)

### Community 75 - "bus.ts"
Cohesion: 0.06
Nodes (30): BusEvent, DEFAULT_MAX_QUEUE, DEFAULT_RATE_LIMIT, InboxQuery, HUMAN, idx, NODES, Op (+22 more)

### Community 77 - "ref_node_fs"
Cohesion: 0.08
Nodes (15): ADB_PORT, AdbStream, AGENT_IDLE_MS, decodeXml(), parseUiXml(), dirs, servers, dirs (+7 more)

### Community 78 - "browser/commands.ts"
Cohesion: 0.13
Nodes (24): RunResult, BrowserSession, downloadLine(), netLine(), PASSIVE, Point, problems(), readPage() (+16 more)

### Community 79 - "Downloads do portal"
Cohesion: 0.21
Nodes (7): DownloadHooks, fileIn(), freePath(), listDownloads(), PortalDownloads, safeName(), dirs

### Community 80 - "bench-daemon-cpu.ts"
Cohesion: 0.11
Nodes (14): BUSY, busyTimer, c0, c1, client, daemon, IDLE, ptys (+6 more)

### Community 81 - "PtyHarness"
Cohesion: 0.12
Nodes (5): PtyHarness, stripAnsi(), DEV, LIDER, WS

### Community 82 - ".#onNotification"
Cohesion: 0.16
Nodes (5): craftArm(), find(), clip(), MessageLog, time()

### Community 83 - "arrange.test.ts"
Cohesion: 0.36
Nodes (3): arrange(), ARRANGE_GAP, ArrangeItem

### Community 84 - "electron"
Cohesion: 0.40
Nodes (3): { app, BrowserWindow }, path, electron

### Community 85 - "AndroidNode.tsx"
Cohesion: 0.07
Nodes (48): AttachmentData, AttachmentFlowNode, AttachmentNode(), fileUrl(), formatSize(), AUTOMATION_H, AUTOMATION_W, AutomationData (+40 more)

### Community 86 - "claude-code.ts"
Cohesion: 0.23
Nodes (14): CLAUDE_CODE_PROFILE, CLAUDE_HOOK_EVENTS, claudeArgs(), ClaudeArgsOptions, claudeEnv(), claudeProjectKey(), claudeSettings(), ClaudeSettingsOptions (+6 more)

### Community 87 - "daemon/src/main.ts"
Cohesion: 0.16
Nodes (9): AgentProfile, GENERIC_PROFILE, ADR-0001, ExtraPreset, defaultWorkspace(), FAKEAGENT_PROFILE, isAlive(), main() (+1 more)

### Community 88 - "thread-log.test.ts"
Cohesion: 0.29
Nodes (5): openBus(), OpenedBus, persistTo(), parseThreadFile(), ThreadLog

### Community 89 - "Scripts npm"
Cohesion: 0.15
Nodes (13): scripts, build:cli, build:desktop, check, desktop, desktop:demo, lint, package (+5 more)

### Community 90 - "mcp.test.ts"
Cohesion: 0.14
Nodes (6): EXE, FAKEAGENT, REPO, cli(), CLI_MAIN, WS

### Community 91 - "MdPanel.tsx"
Cohesion: 0.17
Nodes (13): listeners, useMdPanel(), Entry, fileName(), fmt(), folderOf(), GROUPS, Info (+5 more)

### Community 92 - "runtime.ts"
Cohesion: 0.18
Nodes (12): DialogRule, realClock, PromptMatch, applyHumanInput(), submitsPrompt(), DEFAULT_TIMINGS, Inference, matchesDelivery() (+4 more)

### Community 93 - "workspace-index.ts"
Cohesion: 0.21
Nodes (7): DaemonInfo, WorkspaceId, readWorkspaceIndex(), serializeWorkspaceIndex(), WorkspaceIndex, workspaceIndexFile(), writeWorkspaceIndex()

### Community 94 - "Dependências do storage"
Cohesion: 0.17
Nodes (11): dependencies, @regente/protocol, zod, description, exports, @regente/protocol, zod, name (+3 more)

### Community 95 - "Dependências do testkit"
Cohesion: 0.17
Nodes (11): dependencies, node-pty, @regente/protocol, description, exports, node-pty, @regente/protocol, name (+3 more)

### Community 96 - "Atualizar catálogo de skills"
Cohesion: 0.17
Nodes (10): collected, headers, json(), OUT, ranked, REPO_ROOT, repos, Source (+2 more)

### Community 97 - "ui-server.test.ts"
Cohesion: 0.35
Nodes (5): Client, connected(), ParamsOf, sockets, start()

### Community 98 - "share.test.ts"
Cohesion: 0.23
Nodes (8): Client, daemons, pair(), ParamsOf, roots, sockets, start(), ws

### Community 99 - ".constructor"
Cohesion: 0.09
Nodes (4): PortalStore, titleFor(), PortalDevice, UiPortal

### Community 100 - "pty.integration.test.ts"
Cohesion: 0.22
Nodes (5): PtyManager, DEV, LIDER, startAgent(), WS

### Community 101 - "Configuração TS do renderer"
Cohesion: 0.20
Nodes (9): compilerOptions, jsx, lib, module, moduleResolution, types, extends, include (+1 more)

### Community 102 - "Dependências dos adaptadores"
Cohesion: 0.20
Nodes (9): dependencies, @regente/protocol, description, exports, @regente/protocol, name, private, type (+1 more)

### Community 103 - "Dependências do protocolo"
Cohesion: 0.20
Nodes (9): dependencies, zod, description, exports, zod, name, private, type (+1 more)

### Community 104 - "daemon/src/team.ts"
Cohesion: 0.13
Nodes (8): Apply, Sink, TeamBroker, TeamError, TeamResult, ResultOf, TeamDecision, TeamSpec

### Community 105 - "protocol/src/team.ts"
Cohesion: 0.13
Nodes (15): NoteTitle, AgentRef, checkTeamSpec(), LinkEnd, NoteRef, TEAM_MAX_AGENTS, TEAM_MAX_LINKS, TEAM_MAX_NOTES (+7 more)

### Community 106 - "locate.ts"
Cohesion: 0.40
Nodes (9): claudeLoggedIn(), codexLoggedIn(), commonBinDirs(), envGet(), envKey(), expand(), registryPath(), runQuick() (+1 more)

### Community 107 - "NodePtyProcess"
Cohesion: 0.21
Nodes (3): NodePtyProcess, NodePtySpawnOptions, spawnNodePty()

### Community 108 - "Dependências das skills"
Cohesion: 0.25
Nodes (7): dependencies, description, exports, name, private, type, version

### Community 109 - "dependencies"
Cohesion: 0.20
Nodes (10): dependencies, node-pty, @regente/adapters, @regente/protocol, @regente/skills, @regente/storage, ws, @xterm/addon-serialize (+2 more)

### Community 111 - "Ícone e mascote do Regente"
Cohesion: 0.40
Nodes (6): Regente App Icon (icon.png), Regente App Icon (PNG), Purple Pixel Claude Mascot with Glasses, Regente App Icon (SVG), Regente Desktop App, Regente Pixel-Art Mascot (purple creature with glasses)

### Community 112 - "tsconfig raiz"
Cohesion: 0.40
Nodes (4): exclude, extends, include, ./tsconfig.base.json

### Community 113 - "Ícone do PhotoCraft"
Cohesion: 0.50
Nodes (4): Criacao Catalog (Regente Desktop), PhotoCraft App Icon (Nine-Tailed Fox), Kitsune Engraving Illustration Style, PhotoCraft Photo Editor

### Community 114 - "CLI falsa (stub)"
Cohesion: 0.83
Nodes (3): json(), main(), readStdin()

### Community 115 - "Ícone do FilmCraft"
Cohesion: 0.67
Nodes (3): Regente Criacao catalog, FilmCraft video editor, FilmCraft App Icon (engraved owl on purple)

### Community 116 - "Tela de abertura (splash)"
Cohesion: 0.67
Nodes (3): Splash screen (H17), window.setProgress (H23 download progress), window.setStatus

### Community 117 - "floors.ts"
Cohesion: 0.42
Nodes (8): branchExists(), createFloor(), floorDirty(), FloorError, floorRepo(), git(), removeFloor(), slugify()

### Community 120 - "TeamProposal.tsx"
Cohesion: 0.47
Nodes (4): PRESET_LABEL, ProposalCard(), TeamProposalDialog(), pruneTeamSpec()

### Community 125 - "ref_node_crypto"
Cohesion: 0.29
Nodes (7): send(), argValue(), commandFor(), main(), runCli(), isScenarioName(), resolveScenario()

### Community 128 - "StaticDirectory"
Cohesion: 0.13
Nodes (6): BusOptions, open(), NodeDirectory, pairKey(), StaticDirectory, Sender

### Community 131 - "cli.test.ts"
Cohesion: 0.22
Nodes (6): agentEnv(), answerOnce(), cli(), CLI_MAIN, Result, WS

### Community 132 - "demo-daemon.ts"
Cohesion: 0.14
Nodes (13): app(), FAKE_CRAFT, FAKE_CRAFT_WINDOW, log(), mcp(), TOOLS, daemon, exe (+5 more)

## Ambiguous Edges - Review These
- `graphify usage rules for Claude` → `Regente README (requirements, commands, structure)`  [AMBIGUOUS]
  CLAUDE.md · relation: conceptually_related_to

## Knowledge Gaps
- **74 isolated node(s):** `ADR-0001`, `ADR-0001`, `ADR-0002`, `ADR-0002`, `../../tsconfig.base.json` (+69 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1195 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **13 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Daemon` connect `Daemon` to `StaticDirectory`, `Compartilhamento: host e convidado`, `adapters/src/index.ts`, `demo-daemon.ts`, `daemon.ts`, `daemon/src/index.ts`, `host.ts`, `Envelope e envio do barramento`, `Workspaces remotos (convidado)`, `Despacho de RPC e erros`, `Automações (rotinas)`, `RPC e códigos de saída`, `.addNode`, `FakePty`, `server.ts`, `ui-server.ts`, `Loja de notas`, `skills/src/index.ts`, `CraftStore`, `AttachmentStore`, `agent-md.ts`, `ref_node_fs`, `bench-daemon-cpu.ts`, `claude-code.ts`, `daemon/src/main.ts`, `mcp.test.ts`, `ui-server.test.ts`, `share.test.ts`, `.constructor`, `pty.integration.test.ts`, `daemon/src/team.ts`, `PortalStore`, `floors.ts`?**
  _High betweenness centrality (0.104) - this node is a cross-community bridge._
- **What connects `ADR-0001`, `ADR-0001`, `ADR-0002` to the rest of the system?**
  _74 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `client.test.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.059506531204644414 - nodes in this community are weakly interconnected._
- **Why does `vitest` connect `ref_node_fs` to `client.test.ts`, `runtime.test.ts`, `adapters/src/index.ts`, `cli.test.ts`, `storage/src/index.ts`, `daemon/src/index.ts`, `Screenshot.tsx`, `bus.test.ts`, `Shell`, `Comandos do Android`, `delivery.ts`, `Tipos da UI e ids do protocolo`, `Automações (rotinas)`, `src/commands.ts`, `RPC e códigos de saída`, `Bloco dos editores (CraftNode)`, `Imagens do SDK Android`, `Desempenho do emulador`, `Atualização automática`, `thread-log.ts`, `vault.ts`, `testkit/src/index.ts`, `desktop.e2e.test.ts`, `model.ts`, `FakePty`, `input.ts`, `server.ts`, `ui-server.ts`, `skills/src/index.ts`, `Publicação de versões`, `Composer e menções`, `Pacote raiz`, `machine.test.ts`, `agent-md.ts`, `bus.ts`, `browser/commands.ts`, `Downloads do portal`, `PtyHarness`, `arrange.test.ts`, `claude-code.ts`, `mcp.test.ts`, `ui-server.test.ts`, `share.test.ts`, `pty.integration.test.ts`, `protocol/src/team.ts`?**
  _High betweenness centrality (0.083) - this node is a cross-community bridge._
- **Should `Compartilhamento: host e convidado` be split into smaller, more focused modules?**
  _Cohesion score 0.08007013442431327 - nodes in this community are weakly interconnected._
- **Why does `CraftStore` connect `CraftStore` to `.constructor`, `daemon.ts`, `PortalStore`, `Loja de notas`, `Despacho de RPC e erros`, `Daemon`?**
  _High betweenness centrality (0.031) - this node is a cross-community bridge._

### Low-confidence Hints
_AMBIGUOUS edges — the extractor was unsure. Verify before acting on these._

- **What is the exact relationship between `graphify usage rules for Claude` and `Regente README (requirements, commands, structure)`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._