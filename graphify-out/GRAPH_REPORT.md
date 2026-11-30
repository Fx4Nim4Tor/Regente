# Graph Report - Maestri  (2026-11-30)

## Corpus Check
- 270 files · ~296,637 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 7 file(s) not represented in the graph (top: (none) 4, .dex 1, .ico 1)

## Summary
- 3588 nodes · 9191 edges · 123 communities (107 shown, 16 thin omitted)
- Extraction: 94% EXTRACTED · 6% INFERRED · 0% AMBIGUOUS · INFERRED: 529 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `7ad6e923`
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
- .join
- TeamProposal.tsx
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
- rpc.ts
- Dependências do app desktop
- Daemon
- dispatch.ts
- build-android-agent.ts
- Automações (rotinas)
- src/commands.ts
- fake-craft.ts
- self-update.ts
- protocol/src/team.ts
- FakeAgent
- Bloco dos editores (CraftNode)
- Imagens do SDK Android
- Processo principal e bandeja
- .start
- Atualização automática
- Placement.tsx
- session
- vault.ts
- NodeRuntime e progresso de entrega
- Dependências do daemon
- MdPanel.tsx
- desktop.e2e.test.ts
- Agente Java do Android
- Página de navegador (CDP)
- Visão do portal no Electron
- model.ts
- Empacotamento do desktop
- .removeWorkspace
- NdjsonDecoder
- floors.ts
- newId
- update-skill-catalog.ts
- UiConnection
- Loja de notas
- skills/src/index.ts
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
- ApiContext
- arrange.test.ts
- bus.ts
- FolderStore
- runtime.test.ts
- agent-md.ts
- ref_node_fs
- FakePty
- build-desktop.ts
- storage/src/index.ts
- test.mjs
- render-icon.mjs
- AndroidNode.tsx
- build-cli.ts
- electron
- .start
- Scripts npm
- stub-cli.ts
- daemon-process.ts
- Dependências do storage
- Dependências do testkit
- browser/commands.ts
- daemon/src/index.ts
- share.test.ts
- StaticDirectory
- ref_xyflow_react
- Configuração TS do renderer
- Dependências dos adaptadores
- Dependências do protocolo
- daemon.ts
- BrowserManager
- PtyHarness
- Dependências das skills
- attachments.ts
- Ícone e mascote do Regente
- tsconfig raiz
- Ícone do PhotoCraft
- Ícone do FilmCraft
- Tela de abertura (splash)
- PtyBatcher
- Tipos de CSS
- agent.test.ts
- Tipos do postject
- NodePtyProcess
- input.ts
- .handle
- fakeagent/main.ts
- daemon/src/team.test.ts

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
10. `Envelope` - 39 edges

## Surprising Connections (you probably didn't know these)
- `L0 throwaway prototype page (xyflow + xterm)` --semantically_similar_to--> `Renderer index.html (CSP, #root, app.js)`  [INFERRED] [semantically similar]
  proto/l0/index.html → apps/desktop/src/renderer/index.html
- `TLS-PSK invite (regente:<base64url>, ECDHE-PSK)` --semantically_similar_to--> `Maestri Wire remote protocol (HTTPS/WSS, SPKI pin, pairing)`  [INFERRED] [semantically similar]
  docs/ADR-002-compartilhar.md → PROMPT-PLANEJAMENTO-MAESTRI-CLONE.md
- `launch()` --indirect_call--> `app()`  [INFERRED]
  e2e/desktop.e2e.test.ts → packages/testkit/src/fake-craft.ts
- `msg()` --calls--> `newId()`  [EXTRACTED]
  apps/desktop/src/shared/model.test.ts → packages/protocol/src/ids.ts
- `Folder` --references--> `VaultPage`  [EXTRACTED]
  apps/desktop/src/renderer/VaultPanel.tsx → packages/protocol/src/rpc.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **ask/reply delivery flow (CLI -> daemon bus -> safe PTY injection -> hooks -> reply)** — plano_regente_cli, plano_message_bus, plano_delivery_rule, plano_node_state_machine, docs_adr_adr_001_comunicacao_entre_agentes_claude_hooks, plano_pty_manager [EXTRACTED 1.00]
- **Canvas terminal rendering approach (xyflow frame + overlay xterm + clip-path)** — docs_plano_layout_canvas_xyflow_canvas, docs_plano_layout_canvas_overlay_terminal_layer, docs_plano_layout_canvas_clip_path_overlap, proto_l0_index_page [EXTRACTED 1.00]
- **Live share security model (TLS-PSK invite, roles, external node, connection-as-permission)** — docs_adr_002_compartilhar_tls_psk_invite, docs_adr_002_compartilhar_roles, docs_adr_002_compartilhar_guest_claude_external_node, docs_plano_layout_canvas_l3_connections_as_permission [INFERRED 0.85]

## Communities (123 total, 16 thin omitted)

### Community 0 - "UiClient"
Cohesion: 0.13
Nodes (11): Pending, SocketFactory, SocketLike, client(), clients, daemons, UiClient, UiClientOptions (+3 more)

### Community 1 - "mcp.ts"
Cohesion: 0.25
Nodes (6): McpTool, CraftBackend, CraftTools, McpServeOptions, serveMcp(), CraftInfo

### Community 2 - ".#handle"
Cohesion: 0.06
Nodes (6): GuestConnection, hostName(), localAddresses(), publicWorkspace(), ShareHost, runDir()

### Community 3 - "adapters/src/index.ts"
Cohesion: 0.07
Nodes (53): CLAUDE_CODE_PROFILE, CLAUDE_HOOK_EVENTS, claudeArgs(), ClaudeArgsOptions, claudeEnv(), claudeProjectKey(), claudeSettings(), ClaudeSettingsOptions (+45 more)

### Community 4 - "android/agent.ts"
Cohesion: 0.13
Nodes (9): Adb, ADB_PORT, AdbStream, Reader, AGENT_IDLE_MS, decodeXml(), DeviceAgent, freePort() (+1 more)

### Community 5 - "skills-store.ts"
Cohesion: 0.07
Nodes (55): bodyRect(), CanvasNode, FOOT_H, grow(), HEAD_H, MIN_H, MIN_W, NODE_H (+47 more)

### Community 6 - "Sessão da tela e bloco Android"
Cohesion: 0.03
Nodes (27): ANDROID_H, ANDROID_W, AndroidNode(), deviceLabel(), gb(), KEYS, mb(), PerfPopover() (+19 more)

### Community 7 - "Espelho de tela e PTY"
Cohesion: 0.06
Nodes (9): draftOf(), joinCells(), ScreenMirror, screen(), idlePrompt(), forceKill(), PtyProcess, PtySession (+1 more)

### Community 8 - ".join"
Cohesion: 0.10
Nodes (6): NodeInfo, TokenRegistry, claudeSessionExists(), installSpec(), roleText(), safeFileName()

### Community 9 - "TeamProposal.tsx"
Cohesion: 0.12
Nodes (13): CanvasNow, CRAFT_TITLE, edgeTypes, Mark, markClass(), markLabel(), nodeTypes, PRESET_LABEL (+5 more)

### Community 10 - "host.ts"
Cohesion: 0.05
Nodes (44): SessionState, ClientStatus, MessageView, toUiMessage(), Pending, ATTACHMENT_SIZE, attachmentSize(), Invite (+36 more)

### Community 11 - "PortalLayer.tsx"
Cohesion: 0.05
Nodes (45): Stacking, emit(), EMPTY, folderPicked, listeners, noticeTimers, onDownloadFolder(), portalOfContents() (+37 more)

### Community 12 - "Screenshot.tsx"
Cohesion: 0.08
Nodes (50): linkInBox(), DrawCapture(), DrawingLayer(), freehand(), Shape, sharpShot(), capture(), COLORS (+42 more)

### Community 13 - "Documentos de plano e arquitetura"
Cohesion: 0.06
Nodes (36): CI check job (Windows/Ubuntu/macOS matrix), Renderer index.html (CSP, #root, app.js), graphify usage rules for Claude, ADR-002: share a live workspace (C6), Guest Claude as remote external node (addExternalNode), ADR-001: how agents communicate in Regente, Claude Code hooks for state (SessionStart, UserPromptSubmit, Stop, Notification), Inferred reply fallback (last_assistant_message, inferred:true) (+28 more)

### Community 14 - "ui-server.ts"
Cohesion: 0.10
Nodes (12): RpcServer, HUMAN_METHODS, Json, LOCAL, UiFailure, Refused, errorResponse, RpcErrorCode (+4 more)

### Community 15 - "Envelope e envio do barramento"
Cohesion: 0.13
Nodes (8): MessageBus, participantKey(), execute(), deliver(), BusError, Envelope, isTerminal(), MessageStatus

### Community 16 - "AndroidManager"
Cohesion: 0.10
Nodes (9): UiDump, AndroidManager, alive(), killTree(), runningEmulators(), freePort(), portFree(), touch() (+1 more)

### Community 17 - "testkit/src/index.ts"
Cohesion: 0.18
Nodes (17): DEV, LIDER, WS, AskAction, DEFAULT_SCENARIO, isScenarioName(), resolveScenario(), Scenario (+9 more)

### Community 18 - "App.tsx"
Cohesion: 0.07
Nodes (56): ATTACHMENT_SIZE, CanvasNode, edgeTypes, FIT, keepNode(), NO_DRAWINGS, nodeTypes, NONE (+48 more)

### Community 19 - "Comandos do Android"
Cohesion: 0.09
Nodes (31): UiNode, APP_ALIASES, CHANGE_WAIT_MS, Device, DeviceSession, findApp(), IMAGE_MARK(), KEYS (+23 more)

### Community 20 - "delivery.ts"
Cohesion: 0.17
Nodes (14): deliverUntilEnter(), AUTOMATION_SENDER_PREFIX, INLINE_BODY_MAX_CHARS, ParsedHeader, renderDelivery(), RenderedDelivery, renderHeader(), RenderOptions (+6 more)

### Community 21 - "Workspaces remotos (convidado)"
Cohesion: 0.08
Nodes (6): RemoteLink, RemoteShares, ShareNotification, Invite, UiNode, UiNotification

### Community 22 - "rpc.ts"
Cohesion: 0.04
Nodes (64): Body, HumanRef, LIMITS, MessageKind, NewEnvelopeInput, StatusEntry, Timestamp, TRANSITIONS (+56 more)

### Community 23 - "Dependências do app desktop"
Cohesion: 0.05
Nodes (43): dependencies, @grpc/grpc-js, @grpc/proto-loader, marked, node-pty, perfect-freehand, react, react-dom (+35 more)

### Community 24 - "Daemon"
Cohesion: 0.08
Nodes (8): startDaemon(), open(), UiServer, open(), Daemon, isClaude(), open(), open()

### Community 25 - "dispatch.ts"
Cohesion: 0.06
Nodes (18): ALL_CAPABILITIES, Caller, callerFor(), canUseNote(), clip(), dispatch(), Handler, HANDLERS (+10 more)

### Community 26 - "build-android-agent.ts"
Cohesion: 0.15
Nodes (11): androidJar, jdks, OUT, platform, ROOT, sdk, sources, SRC (+3 more)

### Community 27 - "Automações (rotinas)"
Cohesion: 0.10
Nodes (14): AUTOMATION_DEFAULTS, AutomationDeps, AutomationEvent, AutomationStore, DEV, NAMES, QA, REV (+6 more)

### Community 28 - "src/commands.ts"
Cohesion: 0.05
Nodes (57): EXE, FAKEAGENT, REPO, agentEnv(), answerOnce(), cli(), CLI_MAIN, Result (+49 more)

### Community 29 - "fake-craft.ts"
Cohesion: 0.38
Nodes (6): app(), FAKE_CRAFT, FAKE_CRAFT_WINDOW, log(), mcp(), TOOLS

### Community 30 - "self-update.ts"
Cohesion: 0.23
Nodes (6): inside(), realSwapDeps, swap(), SwapDeps, SwapPlan, dirs

### Community 31 - "protocol/src/team.ts"
Cohesion: 0.09
Nodes (26): NoteTitle, AgentRef, checkTeamSpec(), CraftRef, ExistingRef, isExistingRef(), LinkEnd, NoteRef (+18 more)

### Community 33 - "Bloco dos editores (CraftNode)"
Cohesion: 0.09
Nodes (31): Attached, attachQueue, attachScreen(), blankAsked, CAPTURE, CRAFT_ABOUT, CRAFT_H, CRAFT_HEAD (+23 more)

### Community 34 - "Imagens do SDK Android"
Cohesion: 0.14
Nodes (27): createPhone(), PHONE_SPEC, phoneConfig(), phoneDir(), phoneExists(), PhoneSpec, REGENTE_PHONE, sdkDir() (+19 more)

### Community 35 - "Processo principal e bandeja"
Cohesion: 0.08
Nodes (32): AndroidInput, android, browsers, busyAgents(), craftAnchor(), craftLog(), craftWatched, craftWindows (+24 more)

### Community 36 - ".start"
Cohesion: 0.10
Nodes (31): AndroidFrame, androidVersion(), WARM_MARK, AvdEntry, BootKind, Client, avdHome(), AvdInfo (+23 more)

### Community 37 - "Atualização automática"
Cohesion: 0.11
Nodes (28): splashProgress(), splashStatus(), startUpdateWatch(), updateBeforeStart(), updateConfig(), blobPath(), changedFiles(), downloadFiles() (+20 more)

### Community 38 - "Placement.tsx"
Cohesion: 0.07
Nodes (48): AgentModelButton(), choosesModel(), CLAUDE_MODELS, CODEX_EFFORTS, effortLabel(), EFFORTS, modelLabel(), ModelPicker() (+40 more)

### Community 39 - "session"
Cohesion: 0.16
Nodes (3): craftArm(), openCraft(), session

### Community 40 - "vault.ts"
Cohesion: 0.08
Nodes (35): md, renderVaultMarkdown(), splitFrontmatter(), wikilink, WikiToken, fmtDate(), Folder, FOLDER_LABEL (+27 more)

### Community 41 - "NodeRuntime e progresso de entrega"
Cohesion: 0.14
Nodes (6): Clock, applyHumanInput(), submitsPrompt(), start(), NodeRuntime, NodeState

### Community 42 - "Dependências do daemon"
Cohesion: 0.07
Nodes (29): dependencies, node-pty, @regente/adapters, @regente/protocol, @regente/skills, @regente/storage, ws, @xterm/addon-serialize (+21 more)

### Community 43 - "MdPanel.tsx"
Cohesion: 0.18
Nodes (13): listeners, toggleMdPanel(), useMdPanel(), Entry, fileName(), fmt(), folderOf(), GROUPS (+5 more)

### Community 44 - "desktop.e2e.test.ts"
Cohesion: 0.08
Nodes (15): addNode(), APP, ELECTRON, getAttribute(), launch(), link(), mainWindow(), openChat() (+7 more)

### Community 46 - "Página de navegador (CDP)"
Cohesion: 0.11
Nodes (3): BrowserPage, keyInfo(), agentSizedPortalView()

### Community 47 - "Visão do portal no Electron"
Cohesion: 0.13
Nodes (26): agentSized, applied, apply(), cdp(), check(), CHECK_AT_MS, checking, checkNow() (+18 more)

### Community 48 - "model.ts"
Cohesion: 0.13
Nodes (14): activePairs(), clip(), describeNode(), FAILED, gridShape(), KIND_LABEL, MessageLog, OPEN_ASK (+6 more)

### Community 49 - "Empacotamento do desktop"
Cohesion: 0.11
Nodes (17): APP, appDir, build, cli, commit, electronDir, files, manifest (+9 more)

### Community 50 - ".removeWorkspace"
Cohesion: 0.15
Nodes (4): defaultSocketPath(), PortalStore, titleFor(), UiPortal

### Community 51 - "NdjsonDecoder"
Cohesion: 0.23
Nodes (6): DecodedFrame, DEFAULT_MAX_FRAME_CHARS, encodeFrame(), NdjsonDecoder, parse(), enc

### Community 52 - "floors.ts"
Cohesion: 0.42
Nodes (8): branchExists(), createFloor(), floorDirty(), FloorError, floorRepo(), git(), removeFloor(), slugify()

### Community 53 - "newId"
Cohesion: 0.08
Nodes (33): running, ws, COMPACT_FOCUS, defaultWorkspace(), FAKEAGENT_PROFILE, isAlive(), main(), runningDaemon() (+25 more)

### Community 54 - "update-skill-catalog.ts"
Cohesion: 0.17
Nodes (10): collected, headers, json(), OUT, ranked, REPO_ROOT, repos, Source (+2 more)

### Community 55 - "UiConnection"
Cohesion: 0.21
Nodes (5): toUiConnections(), toUiNode(), UiConnection, UiConnection, UiMethod

### Community 56 - "Loja de notas"
Cohesion: 0.23
Nodes (3): NoteError, NoteStore, UiNote

### Community 57 - "skills/src/index.ts"
Cohesion: 0.06
Nodes (51): GITHUB, Manifest, parseFrontmatter(), RepoHit, safeRel(), sha256(), SkillDetail, SkillFile (+43 more)

### Community 58 - "Publicação de versões"
Cohesion: 0.09
Nodes (18): args, auth, body, DIST, FileEntry, have, keep, key (+10 more)

### Community 59 - "daemon.ts"
Cohesion: 0.03
Nodes (12): ADR-0001, CraftCommand, ATTACHMENT_SIZE, AUTO_COMPACT_DEFAULT, DaemonOptions, FOLDER_SIZE, isDir(), NodeRestore (+4 more)

### Community 60 - "Composer e menções"
Cohesion: 0.17
Nodes (18): Composer(), ComposerCard(), drafts, NBSP, OpenComposer(), placeCaretAtEnd(), queryAtCaret(), serialize() (+10 more)

### Community 61 - "CraftStore"
Cohesion: 0.06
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
Cohesion: 0.16
Nodes (3): AttachmentStore, UiAttachment, attachmentDir()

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
Cohesion: 0.09
Nodes (25): DialogRule, realClock, PromptMatch, nextState(), PASSIVE_NOTIFICATIONS, SELF_TO_STATE, StateSignal, target() (+17 more)

### Community 72 - "ApiContext"
Cohesion: 0.13
Nodes (3): ApiContext, PortalReply, TeamResult

### Community 74 - "arrange.test.ts"
Cohesion: 0.36
Nodes (3): arrange(), ARRANGE_GAP, ArrangeItem

### Community 75 - "bus.ts"
Cohesion: 0.04
Nodes (47): BusEvent, BusOptions, DEFAULT_MAX_QUEUE, DEFAULT_RATE_LIMIT, InboxQuery, HUMAN, idx, NODES (+39 more)

### Community 77 - "runtime.test.ts"
Cohesion: 0.19
Nodes (8): setup(), FakeClock, DEV, GENERIC, HOOKED, LIDER, readyHooked(), setup()

### Community 78 - "agent-md.ts"
Cohesion: 0.21
Nodes (17): agentRulesDir(), ancestors(), importsOf(), isFile(), isLazyRule(), listAgentMd(), MD_MAX_BYTES, mdAllowed() (+9 more)

### Community 79 - "ref_node_fs"
Cohesion: 0.08
Nodes (19): CRAFT_MIN_PX, CraftWindowInfo, SCRIPT, MAIN, REPO, sups, dirs, servers (+11 more)

### Community 80 - "FakePty"
Cohesion: 0.07
Nodes (22): close(), running, ws, start(), FakePty, PtySpawner, SpawnerOptions, parseTemplate() (+14 more)

### Community 81 - "build-desktop.ts"
Cohesion: 0.20
Nodes (9): esbuild, APP, args, CLI, NATIVE, node, OUT, require (+1 more)

### Community 82 - "storage/src/index.ts"
Cohesion: 0.04
Nodes (59): NoteEvent, NOTE_MAX_CHARS, WorkspaceId, NoteImage, PortalUrl, atomicWriteAsync(), CANVAS_SCHEMA_VERSION, canvasFile (+51 more)

### Community 83 - "test.mjs"
Cohesion: 0.25
Nodes (4): cases, ELECTRON, out, ZOOMS

### Community 85 - "AndroidNode.tsx"
Cohesion: 0.07
Nodes (43): AttachmentData, AttachmentFlowNode, AttachmentNode(), fileUrl(), formatSize(), AUTOMATION_H, AUTOMATION_W, AutomationData (+35 more)

### Community 86 - "build-cli.ts"
Cohesion: 0.15
Nodes (12): postject, BLOB, BUNDLE, bundleSha, EXE, KEEP, mb, OUT (+4 more)

### Community 87 - "electron"
Cohesion: 0.40
Nodes (3): { app, BrowserWindow }, path, electron

### Community 88 - ".start"
Cohesion: 0.39
Nodes (4): openBus(), OpenedBus, persistTo(), ThreadLog

### Community 89 - "Scripts npm"
Cohesion: 0.15
Nodes (13): scripts, build:cli, build:desktop, check, desktop, desktop:demo, lint, package (+5 more)

### Community 90 - "stub-cli.ts"
Cohesion: 0.83
Nodes (3): json(), main(), readStdin()

### Community 93 - "daemon-process.ts"
Cohesion: 0.12
Nodes (15): Connection, DaemonSupervisor, isAlive(), readUiConnection(), SupervisorOptions, supervisor(), uiReachable(), isAllowedOrigin() (+7 more)

### Community 94 - "Dependências do storage"
Cohesion: 0.17
Nodes (11): dependencies, @regente/protocol, zod, description, exports, @regente/protocol, zod, name (+3 more)

### Community 95 - "Dependências do testkit"
Cohesion: 0.17
Nodes (11): dependencies, node-pty, @regente/protocol, description, exports, node-pty, @regente/protocol, name (+3 more)

### Community 96 - "browser/commands.ts"
Cohesion: 0.13
Nodes (24): RunResult, BrowserSession, downloadLine(), netLine(), PASSIVE, Point, problems(), readPage() (+16 more)

### Community 97 - "daemon/src/index.ts"
Cohesion: 0.06
Nodes (36): newToken(), Principal, same(), ADR-0001, AddClaudeCodeInput, AddNodeInput, ExtraPreset, NodeNameTaken (+28 more)

### Community 98 - "share.test.ts"
Cohesion: 0.19
Nodes (8): Client, daemons, pair(), ParamsOf, roots, sockets, start(), ws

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

### Community 104 - "daemon.ts"
Cohesion: 0.16
Nodes (7): Apply, Sink, TeamBroker, TeamError, TeamDecision, TeamProposal, TeamSpec

### Community 108 - "Dependências das skills"
Cohesion: 0.25
Nodes (7): dependencies, description, exports, name, private, type, version

### Community 110 - "attachments.ts"
Cohesion: 0.11
Nodes (15): ATTACHMENT_READ_MAX, AttachmentError, AttachmentEvent, IMAGE, kindOf(), TEXT, FOLDER_LIST_MAX, FolderError (+7 more)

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
Cohesion: 0.15
Nodes (8): Call, DEV, LIDER, setup(), WS, DEV, LIDER, WS

### Community 128 - "input.ts"
Cohesion: 0.18
Nodes (10): AgentOptions, AgentState, burst(), SPINNER, send(), InputEvent, InputParser, partialSuffix() (+2 more)

### Community 129 - ".handle"
Cohesion: 0.21
Nodes (7): DownloadHooks, fileIn(), freePath(), listDownloads(), PortalDownloads, safeName(), dirs

### Community 133 - "fakeagent/main.ts"
Cohesion: 0.36
Nodes (5): CliResult, argValue(), commandFor(), main(), runCli()

## Ambiguous Edges - Review These
- `graphify usage rules for Claude` → `Regente README (requirements, commands, structure)`  [AMBIGUOUS]
  CLAUDE.md · relation: conceptually_related_to

## Knowledge Gaps
- **74 isolated node(s):** `ADR-0001`, `ADR-0002`, `ADR-0002`, `../../tsconfig.base.json`, `@regente/protocol` (+69 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1203 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **16 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Daemon` connect `Daemon` to `UiClient`, `.#handle`, `.join`, `daemon/src/team.test.ts`, `host.ts`, `ui-server.ts`, `Envelope e envio do barramento`, `Workspaces remotos (convidado)`, `dispatch.ts`, `Automações (rotinas)`, `src/commands.ts`, `NodeRuntime e progresso de entrega`, `.removeWorkspace`, `floors.ts`, `newId`, `UiConnection`, `Loja de notas`, `skills/src/index.ts`, `daemon.ts`, `CraftStore`, `AttachmentStore`, `ApiContext`, `.removeWorkspace`, `FolderStore`, `ref_node_fs`, `FakePty`, `daemon-process.ts`, `daemon/src/index.ts`, `share.test.ts`, `StaticDirectory`?**
  _High betweenness centrality (0.068) - this node is a cross-community bridge._
- **What connects `ADR-0001`, `ADR-0002`, `ADR-0002` to the rest of the system?**
  _74 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `UiClient` be split into smaller, more focused modules?**
  _Cohesion score 0.1282051282051282 - nodes in this community are weakly interconnected._
- **Why does `vitest` connect `ref_node_fs` to `UiClient`, `.handle`, `input.ts`, `adapters/src/index.ts`, `android/agent.ts`, `skills-store.ts`, `daemon/src/team.test.ts`, `Screenshot.tsx`, `testkit/src/index.ts`, `Comandos do Android`, `rpc.ts`, `Automações (rotinas)`, `src/commands.ts`, `self-update.ts`, `protocol/src/team.ts`, `Bloco dos editores (CraftNode)`, `Imagens do SDK Android`, `.start`, `Atualização automática`, `vault.ts`, `desktop.e2e.test.ts`, `model.ts`, `NdjsonDecoder`, `newId`, `skills/src/index.ts`, `Composer e menções`, `Pacote raiz`, `runtime.ts`, `arrange.test.ts`, `bus.ts`, `runtime.test.ts`, `agent-md.ts`, `FakePty`, `storage/src/index.ts`, `daemon-process.ts`, `browser/commands.ts`, `daemon/src/index.ts`, `share.test.ts`, `attachments.ts`, `PtyBatcher`, `agent.test.ts`?**
  _High betweenness centrality (0.052) - this node is a cross-community bridge._
- **Should `.#handle` be split into smaller, more focused modules?**
  _Cohesion score 0.06151062867480778 - nodes in this community are weakly interconnected._
- **Why does `AndroidManager` connect `AndroidManager` to `Imagens do SDK Android`, `Processo principal e bandeja`, `.start`, `android/agent.ts`?**
  _High betweenness centrality (0.028) - this node is a cross-community bridge._

### Low-confidence Hints
_AMBIGUOUS edges — the extractor was unsure. Verify before acting on these._

- **What is the exact relationship between `graphify usage rules for Claude` and `Regente README (requirements, commands, structure)`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._