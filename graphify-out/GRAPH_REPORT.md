# Graph Report - Maestri  (2026-11-29)

## Corpus Check
- 262 files · ~279,649 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 7 file(s) not represented in the graph (top: (none) 4, .dex 1, .ico 1)

## Summary
- 3471 nodes · 8979 edges · 133 communities (117 shown, 16 thin omitted)
- Extraction: 94% EXTRACTED · 6% INFERRED · 0% AMBIGUOUS · INFERRED: 499 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `c48dafb7`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Canvas e posicionamento (App)
- Barramento de mensagens e diretório
- Compartilhamento: host e convidado
- Adaptadores de agentes (Claude, Codex, MCP)
- storage/src/index.ts
- Terminais, skills e layout do canvas
- Sessão da tela e bloco Android
- Espelho de tela e PTY
- Daemon
- Runtime e máquina de estados do nó
- Convites de compartilhamento
- Portais (navegadores) na tela
- Screenshot.tsx
- Documentos de plano e arquitetura
- AutomationNode.tsx
- Envelope e envio do barramento
- Gerenciador do Android
- ref_node_fs
- android/agent.ts
- Comandos do Android
- delivery.ts
- Workspaces remotos (convidado)
- Tipos da UI e ids do protocolo
- Dependências do app desktop
- .removeWorkspace
- Despacho de RPC e erros
- Scripts de build e processo do daemon
- Automações (rotinas)
- Comandos da CLI
- Icon
- RPC e códigos de saída
- portals.ts
- FakeAgent
- Bloco dos editores (CraftNode)
- Imagens do SDK Android
- Processo principal e bandeja
- Desempenho do emulador
- Atualização automática
- App.tsx
- daemon.ts
- vault.ts
- NodeRuntime e progresso de entrega
- Dependências do daemon
- fakeagent/agent.ts
- desktop.e2e.test.ts
- Agente Java do Android
- Página de navegador (CDP)
- Visão do portal no Electron
- Modelo de mensagens e pares ativos
- Empacotamento do desktop
- NodePtyProcess
- theme.ts
- Loja de anexos
- RpcResponse
- Conexão da UI (UiServer)
- Loja de notas
- skills/src/index.ts
- Publicação de versões
- ui-server.ts
- Composer e menções
- CraftStore
- Comandos de página do navegador
- Janela dos editores (Catcher)
- Configuração base do TypeScript
- Dependências da CLI
- Loja de pastas
- Dependências do protótipo L0
- Navegador falso de teste
- Pacote raiz
- Dependências de desenvolvimento
- client.test.ts
- src/client.ts
- Arquivos AGENT.md
- mcp.ts
- daemon-process.ts
- emulator.ts
- vitest
- browser/commands.ts
- Downloads do portal
- Painel de Markdown
- PtyHarness
- Autoatualização da CLI
- share.test.ts
- electron
- NoteNode.tsx
- agent.test.ts
- session
- cli.test.ts
- Scripts npm
- bench-daemon-cpu.ts
- Versão e protocolo da CLI
- Agrupador de saída do PTY
- thread-log.test.ts
- Dependências do storage
- Dependências do testkit
- Atualizar catálogo de skills
- fake-craft.ts
- McpClient
- UiWorkspace
- runtime.test.ts
- Configuração TS do renderer
- Dependências dos adaptadores
- Dependências do protocolo
- daemon/src/team.ts
- protocol/src/team.ts
- Organizar blocos (arrange)
- thread-log.ts
- Dependências das skills
- daemon/src/main.ts
- ui-server.test.ts
- Ícone e mascote do Regente
- tsconfig raiz
- Ícone do PhotoCraft
- CLI falsa (stub)
- Ícone do FilmCraft
- Tela de abertura (splash)
- Tipos de CSS
- folders.ts
- Tipos do postject
- mcp.test.ts
- dependencies
- attachments.ts
- notes.ts
- workspace-index.ts
- daemonInfoFile
- demo-daemon.ts
- BrowserManager
- eslint.config.js
- engines

## God Nodes (most connected - your core abstractions)
1. `Daemon` - 165 edges
2. `vitest` - 67 edges
3. `Shell()` - 61 edges
4. `MessageBus` - 60 edges
5. `newId()` - 54 edges
6. `Icon()` - 47 edges
7. `AndroidManager` - 43 edges
8. `Envelope` - 43 edges
9. `session` - 42 edges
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
- `daemon` --calls--> `FakePty`  [EXTRACTED]
  scripts/bench-daemon-cpu.ts → packages/daemon/src/pty/fake-pty.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **ask/reply delivery flow (CLI -> daemon bus -> safe PTY injection -> hooks -> reply)** — plano_regente_cli, plano_message_bus, plano_delivery_rule, plano_node_state_machine, docs_adr_adr_001_comunicacao_entre_agentes_claude_hooks, plano_pty_manager [EXTRACTED 1.00]
- **Canvas terminal rendering approach (xyflow frame + overlay xterm + clip-path)** — docs_plano_layout_canvas_xyflow_canvas, docs_plano_layout_canvas_overlay_terminal_layer, docs_plano_layout_canvas_clip_path_overlap, proto_l0_index_page [EXTRACTED 1.00]
- **Live share security model (TLS-PSK invite, roles, external node, connection-as-permission)** — docs_adr_002_compartilhar_tls_psk_invite, docs_adr_002_compartilhar_roles, docs_adr_002_compartilhar_guest_claude_external_node, docs_plano_layout_canvas_l3_connections_as_permission [INFERRED 0.85]

## Communities (133 total, 16 thin omitted)

### Community 0 - "Canvas e posicionamento (App)"
Cohesion: 0.08
Nodes (39): craftMinSize(), NOTE_H, NOTE_W, PlaceCapture(), attachFiles(), expectAttachment(), expectAutomation(), expectCraft() (+31 more)

### Community 1 - "Barramento de mensagens e diretório"
Cohesion: 0.04
Nodes (51): BusEvent, DEFAULT_MAX_QUEUE, DEFAULT_RATE_LIMIT, InboxQuery, HUMAN, idx, NODES, Op (+43 more)

### Community 2 - "Compartilhamento: host e convidado"
Cohesion: 0.08
Nodes (9): toUiConnections(), GuestConnection, hostName(), localAddresses(), publicWorkspace(), Refused, ShareHost, PresenceView (+1 more)

### Community 3 - "Adaptadores de agentes (Claude, Codex, MCP)"
Cohesion: 0.14
Nodes (28): CLAUDE_CODE_PROFILE, CLAUDE_HOOK_EVENTS, claudeArgs(), ClaudeArgsOptions, claudeEnv(), claudeProjectKey(), claudeSettings(), ClaudeSettingsOptions (+20 more)

### Community 4 - "storage/src/index.ts"
Cohesion: 0.07
Nodes (32): atomicWriteAsync(), CANVAS_SCHEMA_VERSION, CanvasFileInput, Finite, Linkable, readCanvas(), SavedAttachment, SavedCraft (+24 more)

### Community 5 - "Terminais, skills e layout do canvas"
Cohesion: 0.09
Nodes (42): Stacking, quotePath(), listeners, toggleMdPanel(), Detail, Tab, acceptsSkills(), avatarListeners (+34 more)

### Community 6 - "Sessão da tela e bloco Android"
Cohesion: 0.03
Nodes (28): ANDROID_H, ANDROID_W, deviceLabel(), gb(), KEYS, mb(), PerfPopover(), PhoneSetupCard() (+20 more)

### Community 7 - "Espelho de tela e PTY"
Cohesion: 0.06
Nodes (8): draftOf(), joinCells(), ScreenMirror, screen(), idlePrompt(), forceKill(), PtySession, RuntimeOptions

### Community 8 - "Daemon"
Cohesion: 0.05
Nodes (13): startDaemon(), agentRulesDir(), NodeInfo, TokenRegistry, UiServer, close(), claudeSessionExists(), Daemon (+5 more)

### Community 9 - "Runtime e máquina de estados do nó"
Cohesion: 0.07
Nodes (38): DialogRule, realClock, CHECK_DEFAULT_LINES, CHECK_MAX_LINES, CheckOptions, checkScreen(), REDACTED, redactSecrets() (+30 more)

### Community 10 - "Convites de compartilhamento"
Cohesion: 0.05
Nodes (33): toUiMessage(), Pending, ATTACHMENT_SIZE, attachmentSize(), Invite, Json, ShareSnapshot, Tagged (+25 more)

### Community 11 - "Portais (navegadores) na tela"
Cohesion: 0.05
Nodes (56): AndroidNode(), AttachmentData, AttachmentFlowNode, AttachmentNode(), fileUrl(), formatSize(), ask(), Entry (+48 more)

### Community 12 - "Screenshot.tsx"
Cohesion: 0.14
Nodes (27): sharpShot(), capture(), COLORS, contentOf(), coverWith(), EditTool, frames(), grabRegion() (+19 more)

### Community 13 - "Documentos de plano e arquitetura"
Cohesion: 0.06
Nodes (36): CI check job (Windows/Ubuntu/macOS matrix), Renderer index.html (CSP, #root, app.js), graphify usage rules for Claude, ADR-002: share a live workspace (C6), Guest Claude as remote external node (addExternalNode), ADR-001: how agents communicate in Regente, Claude Code hooks for state (SessionStart, UserPromptSubmit, Stop, Notification), Inferred reply fallback (last_assistant_message, inferred:true) (+28 more)

### Community 14 - "AutomationNode.tsx"
Cohesion: 0.24
Nodes (10): AUTOMATION_H, AUTOMATION_W, AutomationData, AutomationFlowNode, AutomationForm(), AutomationNode(), clock(), describeAutomation() (+2 more)

### Community 15 - "Envelope e envio do barramento"
Cohesion: 0.13
Nodes (8): MessageBus, participantKey(), execute(), deliver(), BusError, OpenedBus, Envelope, isTerminal()

### Community 16 - "Gerenciador do Android"
Cohesion: 0.10
Nodes (9): UiDump, AndroidManager, alive(), killTree(), freePort(), portFree(), ImageInfo, touch() (+1 more)

### Community 17 - "ref_node_fs"
Cohesion: 0.09
Nodes (13): ADB_PORT, AdbStream, AGENT_IDLE_MS, decodeXml(), parseUiXml(), dirs, servers, Call (+5 more)

### Community 18 - "android/agent.ts"
Cohesion: 0.18
Nodes (4): Adb, Reader, DeviceAgent, freePort()

### Community 19 - "Comandos do Android"
Cohesion: 0.09
Nodes (31): UiNode, APP_ALIASES, CHANGE_WAIT_MS, Device, DeviceSession, findApp(), IMAGE_MARK(), KEYS (+23 more)

### Community 20 - "delivery.ts"
Cohesion: 0.07
Nodes (40): deliverUntilEnter(), AUTOMATION_SENDER_PREFIX, INLINE_BODY_MAX_CHARS, ParsedHeader, renderDelivery(), RenderedDelivery, renderHeader(), RenderOptions (+32 more)

### Community 21 - "Workspaces remotos (convidado)"
Cohesion: 0.08
Nodes (6): RemoteLink, RemoteShares, ShareNotification, Invite, RemoteInfo, UiParamsOf

### Community 22 - "Tipos da UI e ids do protocolo"
Cohesion: 0.09
Nodes (27): AttachmentId, AutomationId, ConnectionId, CraftId, FolderId, ID_PREFIXES, IdKind, idTime() (+19 more)

### Community 23 - "Dependências do app desktop"
Cohesion: 0.05
Nodes (43): dependencies, @grpc/grpc-js, @grpc/proto-loader, marked, node-pty, perfect-freehand, react, react-dom (+35 more)

### Community 24 - ".removeWorkspace"
Cohesion: 0.42
Nodes (8): branchExists(), createFloor(), floorDirty(), FloorError, floorRepo(), git(), removeFloor(), slugify()

### Community 25 - "Despacho de RPC e erros"
Cohesion: 0.06
Nodes (19): ALL_CAPABILITIES, Caller, callerFor(), canUseNote(), clip(), Handler, HANDLERS, interruptAllowed() (+11 more)

### Community 26 - "Scripts de build e processo do daemon"
Cohesion: 0.09
Nodes (21): esbuild, postject, BLOB, BUNDLE, bundleSha, EXE, KEEP, mb (+13 more)

### Community 27 - "Automações (rotinas)"
Cohesion: 0.10
Nodes (14): AUTOMATION_DEFAULTS, AutomationDeps, AutomationEvent, AutomationStore, DEV, NAMES, QA, REV (+6 more)

### Community 28 - "Comandos da CLI"
Cohesion: 0.10
Nodes (31): CliError, resolveIdentity(), RpcClient, ANDROID_COMMANDS, askBatch(), bodyText(), BROWSER_COMMANDS, Command (+23 more)

### Community 29 - "Icon"
Cohesion: 0.12
Nodes (31): ChatPanel(), ChatPanelProps, PairFilter, Icon(), IconName, PATHS, useSession(), Cursors() (+23 more)

### Community 30 - "RPC e códigos de saída"
Cohesion: 0.07
Nodes (30): AttachmentInfo, AttachmentRef, buildRequest(), DEFAULT_CAPABILITIES, Empty, EXIT_FOR_ERROR, exitCodeForError(), FolderInfo (+22 more)

### Community 31 - "portals.ts"
Cohesion: 0.19
Nodes (5): PortalBroker, PortalEvent, PortalReply, Sink, PortalCommand

### Community 32 - "FakeAgent"
Cohesion: 0.15
Nodes (3): AgentIO, burst(), FakeAgent

### Community 33 - "Bloco dos editores (CraftNode)"
Cohesion: 0.09
Nodes (31): Attached, attachQueue, attachScreen(), blankAsked, CAPTURE, CRAFT_ABOUT, CRAFT_H, CRAFT_HEAD (+23 more)

### Community 34 - "Imagens do SDK Android"
Cohesion: 0.12
Nodes (32): AndroidFrame, createPhone(), PHONE_SPEC, phoneConfig(), phoneDir(), phoneExists(), PhoneSpec, REGENTE_PHONE (+24 more)

### Community 35 - "Processo principal e bandeja"
Cohesion: 0.08
Nodes (30): AndroidInput, android, browsers, busyAgents(), craftLog(), craftWatched, craftWindows, createSplash() (+22 more)

### Community 36 - "Desempenho do emulador"
Cohesion: 0.20
Nodes (15): AndroidPerf, clampPerf(), defaultPerf(), gpuInUse(), GpuMode, ini(), isSoftwareGpu(), loadPerf() (+7 more)

### Community 37 - "Atualização automática"
Cohesion: 0.11
Nodes (28): splashProgress(), splashStatus(), startUpdateWatch(), updateBeforeStart(), updateConfig(), blobPath(), changedFiles(), downloadFiles() (+20 more)

### Community 38 - "App.tsx"
Cohesion: 0.07
Nodes (54): ATTACHMENT_SIZE, CanvasNode, edgeTypes, FIT, keepNode(), linkInBox(), NO_DRAWINGS, nodeTypes (+46 more)

### Community 39 - "daemon.ts"
Cohesion: 0.04
Nodes (15): CraftCommand, AddClaudeCodeInput, AddNodeInput, ATTACHMENT_SIZE, AUTO_COMPACT_DEFAULT, COMPACT_FOCUS, DaemonOptions, FOLDER_SIZE (+7 more)

### Community 40 - "vault.ts"
Cohesion: 0.14
Nodes (16): oneLine(), Parsed, parseFrontmatter(), quote(), slug(), summaryOf(), open(), titleOf() (+8 more)

### Community 41 - "NodeRuntime e progresso de entrega"
Cohesion: 0.17
Nodes (3): Clock, start(), NodeRuntime

### Community 42 - "Dependências do daemon"
Cohesion: 0.09
Nodes (21): description, devDependencies, @regente/testkit, @types/ws, exports, ./testing, node-pty, @regente/adapters (+13 more)

### Community 43 - "fakeagent/agent.ts"
Cohesion: 0.15
Nodes (18): AgentOptions, AgentState, CliResult, SPINNER, InputEvent, InputParser, partialSuffix(), readEscape() (+10 more)

### Community 44 - "desktop.e2e.test.ts"
Cohesion: 0.09
Nodes (15): addNode(), APP, ELECTRON, getAttribute(), launch(), link(), mainWindow(), openChat() (+7 more)

### Community 47 - "Visão do portal no Electron"
Cohesion: 0.12
Nodes (27): agentSized, agentSizedPortalView(), applied, apply(), cdp(), check(), CHECK_AT_MS, checking (+19 more)

### Community 48 - "Modelo de mensagens e pares ativos"
Cohesion: 0.12
Nodes (19): activePairs(), between(), clip(), describeNode(), FAILED, gridShape(), KIND_LABEL, MessageLog (+11 more)

### Community 49 - "Empacotamento do desktop"
Cohesion: 0.07
Nodes (21): cases, ELECTRON, out, ZOOMS, APP, appDir, build, cli (+13 more)

### Community 51 - "theme.ts"
Cohesion: 0.17
Nodes (8): App(), DARK, initTheme(), LIGHT, listeners, setTheme(), Theme, useTheme()

### Community 52 - "Loja de anexos"
Cohesion: 0.25
Nodes (4): AttachmentStore, kindOf(), UiAttachment, attachmentDir()

### Community 54 - "RpcResponse"
Cohesion: 0.11
Nodes (12): dispatch(), defaultSocketPath(), RpcServer, DecodedFrame, DEFAULT_MAX_FRAME_CHARS, encodeFrame(), NdjsonDecoder, parse() (+4 more)

### Community 55 - "Conexão da UI (UiServer)"
Cohesion: 0.18
Nodes (5): isAllowedOrigin(), toUiNode(), UiConnection, isUiMethod(), UiMethod

### Community 56 - "Loja de notas"
Cohesion: 0.12
Nodes (6): ApiContext, safeFileName(), NoteError, NoteStore, NoteImage, UiNote

### Community 57 - "skills/src/index.ts"
Cohesion: 0.06
Nodes (51): GITHUB, Manifest, parseFrontmatter(), RepoHit, safeRel(), sha256(), SkillDetail, SkillFile (+43 more)

### Community 58 - "Publicação de versões"
Cohesion: 0.09
Nodes (18): args, auth, body, DIST, FileEntry, have, keep, key (+10 more)

### Community 59 - "ui-server.ts"
Cohesion: 0.17
Nodes (5): HUMAN_METHODS, Json, LOCAL, UiConnection, UiParams

### Community 60 - "Composer e menções"
Cohesion: 0.10
Nodes (30): bodyRect(), CanvasNode, FOOT_H, grow(), HEAD_H, MIN_H, MIN_W, NODE_H (+22 more)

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

### Community 67 - "Dependências do protótipo L0"
Cohesion: 0.07
Nodes (25): dependencies, react, react-dom, @xterm/addon-fit, @xterm/addon-webgl, @xterm/xterm, @xyflow/react, description (+17 more)

### Community 69 - "Pacote raiz"
Cohesion: 0.11
Nodes (17): description, @regente/adapters, @regente/daemon, @regente/protocol, @regente/storage, @regente/testkit, name, packageManager (+9 more)

### Community 70 - "Dependências de desenvolvimento"
Cohesion: 0.11
Nodes (18): devDependencies, esbuild, eslint, @eslint/js, fast-check, playwright-core, postject, rcedit (+10 more)

### Community 71 - "client.test.ts"
Cohesion: 0.11
Nodes (13): ClientStatus, Pending, SocketFactory, SocketLike, client(), clients, daemons, UiClient (+5 more)

### Community 72 - "src/client.ts"
Cohesion: 0.15
Nodes (8): Identity, Pending, newToken(), Principal, same(), ADR-0001, Auth, MethodName

### Community 73 - "Arquivos AGENT.md"
Cohesion: 0.14
Nodes (16): ancestors(), importsOf(), isFile(), isLazyRule(), listAgentMd(), MD_MAX_BYTES, mdAllowed(), MdEntry (+8 more)

### Community 74 - "mcp.ts"
Cohesion: 0.24
Nodes (7): McpCallResult, McpTool, CraftBackend, CraftTools, McpServeOptions, serveMcp(), CraftInfo

### Community 75 - "daemon-process.ts"
Cohesion: 0.17
Nodes (9): Connection, DaemonSupervisor, isAlive(), readUiConnection(), SupervisorOptions, MAIN, REPO, supervisor() (+1 more)

### Community 76 - "emulator.ts"
Cohesion: 0.10
Nodes (22): androidVersion(), avdHome(), AvdInfo, consoleCommand(), consoleToken(), listAvds(), parseIni(), readIni() (+14 more)

### Community 77 - "vitest"
Cohesion: 0.05
Nodes (35): open(), running, ws, start(), open(), running, ws, start() (+27 more)

### Community 78 - "browser/commands.ts"
Cohesion: 0.13
Nodes (24): RunResult, BrowserSession, downloadLine(), netLine(), PASSIVE, Point, problems(), readPage() (+16 more)

### Community 79 - "Downloads do portal"
Cohesion: 0.21
Nodes (7): DownloadHooks, fileIn(), freePath(), listDownloads(), PortalDownloads, safeName(), dirs

### Community 80 - "Painel de Markdown"
Cohesion: 0.14
Nodes (17): choose(), ConfirmDialog(), emit(), listeners, Pending, settle(), useMdPanel(), Entry (+9 more)

### Community 82 - "Autoatualização da CLI"
Cohesion: 0.20
Nodes (7): inside(), realSwapDeps, selfUpdate(), swap(), SwapDeps, SwapPlan, dirs

### Community 83 - "share.test.ts"
Cohesion: 0.25
Nodes (7): Client, daemons, pair(), ParamsOf, roots, sockets, start()

### Community 84 - "electron"
Cohesion: 0.40
Nodes (3): { app, BrowserWindow }, path, electron

### Community 85 - "NoteNode.tsx"
Cohesion: 0.40
Nodes (9): addToNote(), imageFiles(), isImageName(), nameOf(), pathOfImage(), toBase64(), NoteData, NoteFlowNode (+1 more)

### Community 86 - "agent.test.ts"
Cohesion: 0.13
Nodes (16): Call, delivered(), DEV, LIDER, send(), setup(), WS, argValue() (+8 more)

### Community 87 - "session"
Cohesion: 0.15
Nodes (6): craftArm(), openCraft(), run(), session, noteRemoval(), UiNode

### Community 88 - "cli.test.ts"
Cohesion: 0.12
Nodes (10): EXE, FAKEAGENT, REPO, agentEnv(), answerOnce(), cli(), CLI_MAIN, Result (+2 more)

### Community 89 - "Scripts npm"
Cohesion: 0.15
Nodes (13): scripts, build:cli, build:desktop, check, desktop, desktop:demo, lint, package (+5 more)

### Community 90 - "bench-daemon-cpu.ts"
Cohesion: 0.11
Nodes (14): BUSY, busyTimer, c0, c1, client, daemon, IDLE, ptys (+6 more)

### Community 91 - "Versão e protocolo da CLI"
Cohesion: 0.26
Nodes (6): Env, CliIO, USAGE, versionText(), PROTOCOL_VERSION, REGENTE_VERSION

### Community 92 - "Agrupador de saída do PTY"
Cohesion: 0.27
Nodes (5): PTY_BATCH_DELAY_MS, PTY_BATCH_MAX_BYTES, PtyBatcher, PtyBatchOptions, batcher()

### Community 93 - "thread-log.test.ts"
Cohesion: 0.16
Nodes (9): BusOptions, open(), openBus(), persistTo(), A, B, fresh(), WS (+1 more)

### Community 94 - "Dependências do storage"
Cohesion: 0.17
Nodes (11): dependencies, @regente/protocol, zod, description, exports, @regente/protocol, zod, name (+3 more)

### Community 95 - "Dependências do testkit"
Cohesion: 0.17
Nodes (11): dependencies, node-pty, @regente/protocol, description, exports, node-pty, @regente/protocol, name (+3 more)

### Community 96 - "Atualizar catálogo de skills"
Cohesion: 0.17
Nodes (10): collected, headers, json(), OUT, ranked, REPO_ROOT, repos, Source (+2 more)

### Community 97 - "fake-craft.ts"
Cohesion: 0.32
Nodes (6): app(), FAKE_CRAFT, FAKE_CRAFT_WINDOW, log(), mcp(), TOOLS

### Community 98 - "McpClient"
Cohesion: 0.18
Nodes (7): claudeMcpConfig(), McpClient, McpClientOptions, McpError, REGENTE_MCP_ENV_VARS, regenteMcpServer(), stillStarting()

### Community 99 - "UiWorkspace"
Cohesion: 0.12
Nodes (8): SessionState, PortalStore, titleFor(), PortalDevice, UiLayout, UiPortal, UiRect, UiWorkspace

### Community 100 - "runtime.test.ts"
Cohesion: 0.19
Nodes (8): setup(), FakeClock, DEV, GENERIC, HOOKED, LIDER, readyHooked(), setup()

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
Cohesion: 0.16
Nodes (6): Apply, Sink, TeamBroker, TeamError, TeamDecision, TeamProposal

### Community 105 - "protocol/src/team.ts"
Cohesion: 0.13
Nodes (15): NoteTitle, AgentRef, checkTeamSpec(), LinkEnd, NoteRef, TEAM_MAX_AGENTS, TEAM_MAX_LINKS, TEAM_MAX_NOTES (+7 more)

### Community 107 - "thread-log.ts"
Cohesion: 0.12
Nodes (11): ThreadId, LoadResult, MessageLine, parseThreadFile(), Participant, ReadLine, StatusLine, THREAD_SCHEMA_VERSION (+3 more)

### Community 108 - "Dependências das skills"
Cohesion: 0.25
Nodes (7): dependencies, description, exports, name, private, type, version

### Community 109 - "daemon/src/main.ts"
Cohesion: 0.18
Nodes (7): ExtraPreset, defaultWorkspace(), FAKEAGENT_PROFILE, isAlive(), main(), runningDaemon(), UiPreset

### Community 110 - "ui-server.test.ts"
Cohesion: 0.30
Nodes (5): Client, connected(), ParamsOf, sockets, DaemonInfo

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

### Community 120 - "folders.ts"
Cohesion: 0.22
Nodes (7): ATTACHMENT_READ_MAX, FOLDER_LIST_MAX, FolderError, FolderEvent, folderName(), listFolder(), FolderFile

### Community 123 - "mcp.test.ts"
Cohesion: 0.25
Nodes (3): cli(), CLI_MAIN, WS

### Community 124 - "dependencies"
Cohesion: 0.20
Nodes (10): dependencies, node-pty, @regente/adapters, @regente/protocol, @regente/skills, @regente/storage, ws, @xterm/addon-serialize (+2 more)

### Community 125 - "attachments.ts"
Cohesion: 0.20
Nodes (6): AttachmentError, AttachmentEvent, IMAGE, TEXT, ATTACHMENT_MAX_BYTES, AttachmentKind

### Community 126 - "notes.ts"
Cohesion: 0.24
Nodes (6): NoteEvent, NOTE_MAX_CHARS, noteFile(), readNoteText(), removeNoteFile(), writeNoteText()

### Community 127 - "workspace-index.ts"
Cohesion: 0.33
Nodes (7): WorkspaceId, atomicWrite(), readWorkspaceIndex(), serializeWorkspaceIndex(), WorkspaceIndex, workspaceIndexFile(), writeWorkspaceIndex()

### Community 128 - "daemonInfoFile"
Cohesion: 0.39
Nodes (7): canvasFile, daemonInfoFile(), regenteHome(), runDir(), safeSegment(), threadFile(), workspaceDir()

### Community 129 - "demo-daemon.ts"
Cohesion: 0.25
Nodes (7): daemon, exe, PROFILE, ROOT, rootArg, stop(), ws

## Ambiguous Edges - Review These
- `graphify usage rules for Claude` → `Regente README (requirements, commands, structure)`  [AMBIGUOUS]
  CLAUDE.md · relation: conceptually_related_to

## Knowledge Gaps
- **74 isolated node(s):** `ADR-0001`, `ADR-0001`, `ADR-0001`, `ADR-0002`, `ADR-0002` (+69 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1155 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **16 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Daemon` connect `Daemon` to `Barramento de mensagens e diretório`, `Compartilhamento: host e convidado`, `demo-daemon.ts`, `Runtime e máquina de estados do nó`, `Convites de compartilhamento`, `Envelope e envio do barramento`, `Workspaces remotos (convidado)`, `.removeWorkspace`, `Automações (rotinas)`, `portals.ts`, `daemon.ts`, `Loja de anexos`, `.constructor`, `RpcResponse`, `Conexão da UI (UiServer)`, `Loja de notas`, `skills/src/index.ts`, `ui-server.ts`, `CraftStore`, `Loja de pastas`, `client.test.ts`, `Arquivos AGENT.md`, `vitest`, `share.test.ts`, `cli.test.ts`, `bench-daemon-cpu.ts`, `UiWorkspace`, `daemon/src/main.ts`, `ui-server.test.ts`, `.connect`, `mcp.test.ts`?**
  _High betweenness centrality (0.092) - this node is a cross-community bridge._
- **What connects `ADR-0001`, `ADR-0001`, `ADR-0001` to the rest of the system?**
  _74 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Canvas e posicionamento (App)` be split into smaller, more focused modules?**
  _Cohesion score 0.08456659619450317 - nodes in this community are weakly interconnected._
- **Why does `vitest` connect `vitest` to `Barramento de mensagens e diretório`, `Adaptadores de agentes (Claude, Codex, MCP)`, `storage/src/index.ts`, `Runtime e máquina de estados do nó`, `Screenshot.tsx`, `ref_node_fs`, `Comandos do Android`, `delivery.ts`, `Tipos da UI e ids do protocolo`, `Automações (rotinas)`, `RPC e códigos de saída`, `Bloco dos editores (CraftNode)`, `Imagens do SDK Android`, `Desempenho do emulador`, `Atualização automática`, `App.tsx`, `vault.ts`, `fakeagent/agent.ts`, `desktop.e2e.test.ts`, `Modelo de mensagens e pares ativos`, `RpcResponse`, `skills/src/index.ts`, `Composer e menções`, `Pacote raiz`, `client.test.ts`, `Arquivos AGENT.md`, `daemon-process.ts`, `emulator.ts`, `browser/commands.ts`, `Downloads do portal`, `Autoatualização da CLI`, `share.test.ts`, `agent.test.ts`, `cli.test.ts`, `Versão e protocolo da CLI`, `Agrupador de saída do PTY`, `thread-log.test.ts`, `runtime.test.ts`, `protocol/src/team.ts`, `Organizar blocos (arrange)`, `ui-server.test.ts`, `mcp.test.ts`?**
  _High betweenness centrality (0.056) - this node is a cross-community bridge._
- **Should `Barramento de mensagens e diretório` be split into smaller, more focused modules?**
  _Cohesion score 0.0372829417773238 - nodes in this community are weakly interconnected._
- **Why does `BrowserPage` connect `Página de navegador (CDP)` to `Comandos de página do navegador`, `BrowserManager`, `browser/commands.ts`, `Visão do portal no Electron`?**
  _High betweenness centrality (0.035) - this node is a cross-community bridge._

### Low-confidence Hints
_AMBIGUOUS edges — the extractor was unsure. Verify before acting on these._

- **What is the exact relationship between `graphify usage rules for Claude` and `Regente README (requirements, commands, structure)`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._