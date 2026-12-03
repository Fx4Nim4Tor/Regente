# Graph Report - Maestri  (2026-12-03)

## Corpus Check
- 274 files · ~302,288 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 7 file(s) not represented in the graph (top: (none) 4, .dex 1, .ico 1)

## Summary
- 3618 nodes · 9339 edges · 130 communities (114 shown, 16 thin omitted)
- Extraction: 94% EXTRACTED · 6% INFERRED · 0% AMBIGUOUS · INFERRED: 533 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `83b69cb1`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- client.test.ts
- mcp.ts
- App.tsx
- daemon.ts
- TeamProposal.tsx
- skills-store.ts
- Sessão da tela e bloco Android
- Espelho de tela e PTY
- daemon/src/index.ts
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
- bus.test.ts
- RemoteLink
- ui.ts
- Dependências do app desktop
- agent-md.ts
- dispatch.ts
- DeviceAgent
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
- .trashItem
- vault.ts
- .exec
- Dependências do daemon
- update-skill-catalog.ts
- desktop.e2e.test.ts
- Agente Java do Android
- Página de navegador (CDP)
- Visão do portal no Electron
- storage/src/index.ts
- Empacotamento do desktop
- PortalStore
- NdjsonDecoder
- vitest
- RemoteShares
- ui-server.ts
- NoteStore
- SkillLibrary
- Publicação de versões
- ApiContext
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
- share.test.ts
- ref_node_fs
- cli.test.ts
- .addNode
- thread-log.ts
- BrowserManager
- ref_node_os
- AutomationNode.tsx
- .join
- daemon-process.ts
- floors.ts
- Scripts npm
- portals.ts
- arrange.test.ts
- persist.ts
- daemon/src/main.ts
- Dependências do storage
- Dependências do testkit
- delivery.ts
- .#handle
- src/catalog.ts
- notes.ts
- ui-server.test.ts
- Configuração TS do renderer
- Dependências dos adaptadores
- Dependências do protocolo
- library.ts
- browser/commands.ts
- PtyHarness
- Icon
- Dependências das skills
- agent.test.ts
- emulator.ts
- Ícone e mascote do Regente
- tsconfig raiz
- Ícone do PhotoCraft
- electron
- Ícone do FilmCraft
- Tela de abertura (splash)
- ref_node_url
- Tipos de CSS
- workspace-index.ts
- Tipos do postject
- test.mjs
- build-cli.ts
- input.ts
- .handle
- NodePtyProcess
- ref_node_crypto
- fake-craft.ts

## God Nodes (most connected - your core abstractions)
1. `Daemon` - 189 edges
2. `vitest` - 73 edges
3. `Shell()` - 62 edges
4. `MessageBus` - 60 edges
5. `Icon()` - 50 edges
6. `newId()` - 48 edges
7. `AndroidManager` - 43 edges
8. `session` - 43 edges
9. `NodeRuntime` - 42 edges
10. `useSession()` - 39 edges

## Surprising Connections (you probably didn't know these)
- `L0 throwaway prototype page (xyflow + xterm)` --semantically_similar_to--> `Renderer index.html (CSP, #root, app.js)`  [INFERRED] [semantically similar]
  proto/l0/index.html → apps/desktop/src/renderer/index.html
- `TLS-PSK invite (regente:<base64url>, ECDHE-PSK)` --semantically_similar_to--> `Maestri Wire remote protocol (HTTPS/WSS, SPKI pin, pairing)`  [INFERRED] [semantically similar]
  docs/ADR-002-compartilhar.md → PROMPT-PLANEJAMENTO-MAESTRI-CLONE.md
- `launch()` --indirect_call--> `app()`  [INFERRED]
  e2e/desktop.e2e.test.ts → packages/testkit/src/fake-craft.ts
- `daemon` --calls--> `FakePty`  [EXTRACTED]
  scripts/bench-daemon-cpu.ts → packages/daemon/src/pty/fake-pty.ts
- `msg()` --calls--> `newId()`  [EXTRACTED]
  apps/desktop/src/shared/model.test.ts → packages/protocol/src/ids.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **ask/reply delivery flow (CLI -> daemon bus -> safe PTY injection -> hooks -> reply)** — plano_regente_cli, plano_message_bus, plano_delivery_rule, plano_node_state_machine, docs_adr_adr_001_comunicacao_entre_agentes_claude_hooks, plano_pty_manager [EXTRACTED 1.00]
- **Canvas terminal rendering approach (xyflow frame + overlay xterm + clip-path)** — docs_plano_layout_canvas_xyflow_canvas, docs_plano_layout_canvas_overlay_terminal_layer, docs_plano_layout_canvas_clip_path_overlap, proto_l0_index_page [EXTRACTED 1.00]
- **Live share security model (TLS-PSK invite, roles, external node, connection-as-permission)** — docs_adr_002_compartilhar_tls_psk_invite, docs_adr_002_compartilhar_roles, docs_adr_002_compartilhar_guest_claude_external_node, docs_plano_layout_canvas_l3_connections_as_permission [INFERRED 0.85]

## Communities (130 total, 16 thin omitted)

### Community 0 - "client.test.ts"
Cohesion: 0.10
Nodes (12): Pending, SocketFactory, SocketLike, client(), clients, daemons, startDaemon(), UiClient (+4 more)

### Community 1 - "mcp.ts"
Cohesion: 0.16
Nodes (9): McpCallResult, McpTool, CraftBackend, CraftTools, McpServeOptions, serveMcp(), CraftInfo, PROTOCOL_VERSION (+1 more)

### Community 2 - "App.tsx"
Cohesion: 0.06
Nodes (59): App(), ATTACHMENT_SIZE, CanvasNode, edgeTypes, FIT, keepNode(), linkInBox(), NO_DRAWINGS (+51 more)

### Community 3 - "daemon.ts"
Cohesion: 0.03
Nodes (14): ADR-0001, CraftCommand, ATTACHMENT_SIZE, AUTO_COMPACT_DEFAULT, COMPACT_FOCUS, DaemonOptions, ExtraPreset, FOLDER_SIZE (+6 more)

### Community 4 - "TeamProposal.tsx"
Cohesion: 0.07
Nodes (33): AttachmentData, AttachmentFlowNode, AttachmentNode(), fileUrl(), formatSize(), Entry, FolderData, FolderFlowNode (+25 more)

### Community 5 - "skills-store.ts"
Cohesion: 0.08
Nodes (51): choosesModel(), openComposer(), addToNote(), imageFiles(), isImageName(), nameOf(), pathOfImage(), quotePath() (+43 more)

### Community 6 - "Sessão da tela e bloco Android"
Cohesion: 0.04
Nodes (11): PortalRunner, PtySink, Queued, REMOVALS, SessionState, Window, ClientStatus, Connection (+3 more)

### Community 7 - "Espelho de tela e PTY"
Cohesion: 0.06
Nodes (7): draftOf(), joinCells(), ScreenMirror, screen(), idlePrompt(), forceKill(), PtySession

### Community 9 - "daemon/src/index.ts"
Cohesion: 0.12
Nodes (22): Clock, AddClaudeCodeInput, CHECK_DEFAULT_LINES, CHECK_MAX_LINES, CheckOptions, checkScreen(), REDACTED, redactSecrets() (+14 more)

### Community 10 - "host.ts"
Cohesion: 0.05
Nodes (34): Pending, ATTACHMENT_SIZE, attachmentSize(), Invite, Json, localAddresses(), Tagged, ADR-0002 (+26 more)

### Community 11 - "PortalLayer.tsx"
Cohesion: 0.06
Nodes (40): Stacking, emit(), EMPTY, folderPicked, listeners, noticeTimers, onDownloadFolder(), portalOfContents() (+32 more)

### Community 12 - "Screenshot.tsx"
Cohesion: 0.14
Nodes (24): sharpShot(), capture(), COLORS, contentOf(), coverWith(), EditTool, frames(), grabRegion() (+16 more)

### Community 13 - "Documentos de plano e arquitetura"
Cohesion: 0.06
Nodes (36): CI check job (Windows/Ubuntu/macOS matrix), Renderer index.html (CSP, #root, app.js), graphify usage rules for Claude, ADR-002: share a live workspace (C6), Guest Claude as remote external node (addExternalNode), ADR-001: how agents communicate in Regente, Claude Code hooks for state (SessionStart, UserPromptSubmit, Stop, Notification), Inferred reply fallback (last_assistant_message, inferred:true) (+28 more)

### Community 14 - "Daemon"
Cohesion: 0.08
Nodes (5): NodeInfo, close(), open(), Daemon, isClaude()

### Community 15 - "Envelope e envio do barramento"
Cohesion: 0.13
Nodes (8): MessageBus, participantKey(), execute(), deliver(), BusError, Envelope, isTerminal(), MessageStatus

### Community 16 - "Placement.tsx"
Cohesion: 0.06
Nodes (49): AgentModelButton(), CLAUDE_MODELS, CODEX_EFFORTS, effortLabel(), EFFORTS, modelLabel(), ModelPicker(), craftMinSize() (+41 more)

### Community 17 - "src/client.ts"
Cohesion: 0.15
Nodes (8): Identity, Pending, newToken(), Principal, same(), ADR-0001, Auth, MethodName

### Community 18 - "skills/src/index.ts"
Cohesion: 0.16
Nodes (25): ANDROID_SKILL_DESCRIPTION, ANDROID_SKILL_NAME, androidConnectedNotice(), androidGuide(), androidProfile(), PROFILES, BROWSER_SKILL_DESCRIPTION, BROWSER_SKILL_NAME (+17 more)

### Community 19 - "Comandos do Android"
Cohesion: 0.09
Nodes (31): UiNode, APP_ALIASES, CHANGE_WAIT_MS, Device, DeviceSession, findApp(), IMAGE_MARK(), KEYS (+23 more)

### Community 20 - "bus.test.ts"
Cohesion: 0.08
Nodes (21): DEV, FORA, HUMAN, LIDER, open(), QA, REV, setup() (+13 more)

### Community 21 - "RemoteLink"
Cohesion: 0.18
Nodes (3): RemoteLink, ShareNotification, Invite

### Community 22 - "ui.ts"
Cohesion: 0.08
Nodes (30): AttachmentId, AutomationId, ConnectionId, CraftId, FolderId, ID_PREFIXES, IdKind, idTime() (+22 more)

### Community 23 - "Dependências do app desktop"
Cohesion: 0.04
Nodes (44): dependencies, @grpc/grpc-js, @grpc/proto-loader, marked, node-pty, perfect-freehand, react, react-dom (+36 more)

### Community 24 - "agent-md.ts"
Cohesion: 0.15
Nodes (17): agentRulesDir(), ancestors(), importsOf(), isFile(), isLazyRule(), listAgentMd(), MD_MAX_BYTES, mdAllowed() (+9 more)

### Community 25 - "dispatch.ts"
Cohesion: 0.05
Nodes (25): ALL_CAPABILITIES, Caller, callerFor(), canUseNote(), clip(), Handler, HANDLERS, interruptAllowed() (+17 more)

### Community 26 - "DeviceAgent"
Cohesion: 0.18
Nodes (4): Adb, Reader, DeviceAgent, freePort()

### Community 27 - "Automações (rotinas)"
Cohesion: 0.10
Nodes (14): AUTOMATION_DEFAULTS, AutomationDeps, AutomationEvent, AutomationStore, DEV, NAMES, QA, REV (+6 more)

### Community 28 - "src/commands.ts"
Cohesion: 0.07
Nodes (39): CliError, Env, resolveIdentity(), RpcClient, ANDROID_COMMANDS, askBatch(), bodyText(), BROWSER_COMMANDS (+31 more)

### Community 30 - "self-update.ts"
Cohesion: 0.22
Nodes (7): inside(), realSwapDeps, selfUpdate(), swap(), SwapDeps, SwapPlan, dirs

### Community 31 - "protocol/src/team.ts"
Cohesion: 0.09
Nodes (27): previewGraph(), NoteTitle, AgentRef, checkTeamSpec(), CraftRef, ExistingRef, isExistingRef(), LinkEnd (+19 more)

### Community 32 - "FakeAgent"
Cohesion: 0.14
Nodes (3): AgentIO, burst(), FakeAgent

### Community 33 - "Bloco dos editores (CraftNode)"
Cohesion: 0.08
Nodes (32): Attached, attachQueue, attachScreen(), blankAsked, CAPTURE, CRAFT_ABOUT, CRAFT_H, CRAFT_HEAD (+24 more)

### Community 34 - "Imagens do SDK Android"
Cohesion: 0.14
Nodes (26): createPhone(), PHONE_SPEC, phoneConfig(), phoneDir(), phoneExists(), PhoneSpec, REGENTE_PHONE, WARM_MARK (+18 more)

### Community 35 - "Processo principal e bandeja"
Cohesion: 0.09
Nodes (34): AndroidInput, android, appIcon(), browsers, busyAgents(), craftAnchor(), craftLog(), craftWatched (+26 more)

### Community 36 - "locate.ts"
Cohesion: 0.06
Nodes (60): CLAUDE_CODE_PROFILE, CLAUDE_HOOK_EVENTS, claudeArgs(), ClaudeArgsOptions, claudeEnv(), claudeProjectKey(), claudeSettings(), ClaudeSettingsOptions (+52 more)

### Community 37 - "Atualização automática"
Cohesion: 0.11
Nodes (28): splashProgress(), splashStatus(), startUpdateWatch(), updateBeforeStart(), updateConfig(), blobPath(), changedFiles(), downloadFiles() (+20 more)

### Community 38 - "model.ts"
Cohesion: 0.08
Nodes (16): session, activePairs(), clip(), describeNode(), FAILED, gridShape(), KIND_LABEL, MessageLog (+8 more)

### Community 40 - "vault.ts"
Cohesion: 0.08
Nodes (35): md, renderVaultMarkdown(), splitFrontmatter(), wikilink, WikiToken, fmtDate(), Folder, FOLDER_LABEL (+27 more)

### Community 41 - ".exec"
Cohesion: 0.10
Nodes (8): AndroidManager, alive(), killTree(), AndroidPerf, gpuInUse(), isSoftwareGpu(), touch(), Emulator

### Community 42 - "Dependências do daemon"
Cohesion: 0.07
Nodes (28): dependencies, node-pty, @regente/adapters, @regente/protocol, @regente/skills, @regente/storage, ws, @xterm/addon-serialize (+20 more)

### Community 43 - "update-skill-catalog.ts"
Cohesion: 0.17
Nodes (10): collected, headers, json(), OUT, ranked, REPO_ROOT, repos, Source (+2 more)

### Community 44 - "desktop.e2e.test.ts"
Cohesion: 0.08
Nodes (15): addNode(), APP, ELECTRON, getAttribute(), launch(), link(), mainWindow(), openChat() (+7 more)

### Community 46 - "Página de navegador (CDP)"
Cohesion: 0.11
Nodes (3): BrowserPage, keyInfo(), agentSizedPortalView()

### Community 47 - "Visão do portal no Electron"
Cohesion: 0.13
Nodes (26): agentSized, applied, apply(), cdp(), check(), CHECK_AT_MS, checking, checkNow() (+18 more)

### Community 48 - "storage/src/index.ts"
Cohesion: 0.07
Nodes (32): atomicWriteAsync(), CANVAS_SCHEMA_VERSION, canvasFile, CanvasFileInput, Finite, Linkable, SavedAttachment, SavedCraft (+24 more)

### Community 49 - "Empacotamento do desktop"
Cohesion: 0.11
Nodes (17): APP, appDir, build, cli, commit, electronDir, files, manifest (+9 more)

### Community 50 - "PortalStore"
Cohesion: 0.16
Nodes (3): PortalStore, titleFor(), UiPortal

### Community 51 - "NdjsonDecoder"
Cohesion: 0.13
Nodes (9): defaultSocketPath(), RpcServer, DecodedFrame, DEFAULT_MAX_FRAME_CHARS, encodeFrame(), NdjsonDecoder, parse(), enc (+1 more)

### Community 52 - "vitest"
Cohesion: 0.06
Nodes (35): open(), running, ws, running, ws, AddNodeInput, start(), running (+27 more)

### Community 55 - "ui-server.ts"
Cohesion: 0.07
Nodes (14): PTY_BATCH_DELAY_MS, PTY_BATCH_MAX_BYTES, PtyBatcher, PtyBatchOptions, batcher(), HUMAN_METHODS, isAllowedOrigin(), Json (+6 more)

### Community 56 - "NoteStore"
Cohesion: 0.27
Nodes (3): NoteError, NoteStore, UiNote

### Community 57 - "SkillLibrary"
Cohesion: 0.23
Nodes (5): safeRel(), sha256(), SkillLibrary, CatalogSkill, validSkillName()

### Community 58 - "Publicação de versões"
Cohesion: 0.09
Nodes (18): args, auth, body, DIST, FileEntry, have, keep, key (+10 more)

### Community 59 - "ApiContext"
Cohesion: 0.08
Nodes (10): ApiContext, Apply, Sink, TeamBroker, TeamError, TeamResult, ResultOf, TeamDecision (+2 more)

### Community 60 - "TerminalNode.tsx"
Cohesion: 0.10
Nodes (29): bodyRect(), CanvasNode, FOOT_H, grow(), HEAD_H, MIN_H, MIN_W, NODE_H (+21 more)

### Community 61 - "CraftStore"
Cohesion: 0.06
Nodes (31): CRAFT, CRAFT_APPS, CraftDef, GraphicsMode, appsDir(), CraftInstall, CraftInstaller, CraftSettings (+23 more)

### Community 62 - "Browser"
Cohesion: 0.19
Nodes (4): Browser, num(), runOne(), DownloadEntry

### Community 64 - "Configuração base do TypeScript"
Cohesion: 0.10
Nodes (20): compilerOptions, allowImportingTsExtensions, erasableSyntaxOnly, exactOptionalPropertyTypes, forceConsistentCasingInFileNames, isolatedModules, lib, module (+12 more)

### Community 65 - "Dependências da CLI"
Cohesion: 0.10
Nodes (20): dependencies, @regente/adapters, @regente/protocol, @regente/skills, @regente/storage, description, devDependencies, @regente/daemon (+12 more)

### Community 66 - ".constructor"
Cohesion: 0.13
Nodes (10): AttachmentError, AttachmentEvent, AttachmentStore, IMAGE, kindOf(), TEXT, ATTACHMENT_MAX_BYTES, AttachmentKind (+2 more)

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
Cohesion: 0.09
Nodes (25): realClock, applyHumanInput(), submitsPrompt(), nextState(), PASSIVE_NOTIFICATIONS, SELF_TO_STATE, StateSignal, target() (+17 more)

### Community 72 - "rpc.ts"
Cohesion: 0.07
Nodes (32): dispatch(), AttachmentInfo, AttachmentRef, Capability, DEFAULT_CAPABILITIES, Empty, errorResponse, EXIT_FOR_ERROR (+24 more)

### Community 73 - "bench-daemon-cpu.ts"
Cohesion: 0.11
Nodes (14): BUSY, busyTimer, c0, c1, client, daemon, IDLE, ptys (+6 more)

### Community 74 - "testkit/src/index.ts"
Cohesion: 0.25
Nodes (14): AskAction, DEFAULT_SCENARIO, isScenarioName(), resolveScenario(), Scenario, ScenarioName, SCENARIOS, FAKEAGENT_MAIN (+6 more)

### Community 75 - "bus.ts"
Cohesion: 0.05
Nodes (38): BusEvent, BusOptions, DEFAULT_MAX_QUEUE, DEFAULT_RATE_LIMIT, InboxQuery, HUMAN, idx, NODES (+30 more)

### Community 76 - "newId"
Cohesion: 0.14
Nodes (22): HOSTILE, multi, single, Body, createEnvelope(), HumanRef, LIMITS, MessageKind (+14 more)

### Community 77 - "shortcuts.ts"
Cohesion: 0.39
Nodes (5): fixAppShortcuts(), links(), shortcutDirs(), ShortcutInfo, ShortcutIo

### Community 78 - "share.test.ts"
Cohesion: 0.21
Nodes (8): Client, daemons, pair(), ParamsOf, roots, sockets, start(), ws

### Community 79 - "ref_node_fs"
Cohesion: 0.06
Nodes (28): ADB_PORT, AdbStream, AGENT_IDLE_MS, decodeXml(), parseUiXml(), sdkDir(), CRAFT_MIN_PX, CraftWindowInfo (+20 more)

### Community 80 - "cli.test.ts"
Cohesion: 0.14
Nodes (10): EXE, FAKEAGENT, REPO, agentEnv(), answerOnce(), cli(), CLI_MAIN, Result (+2 more)

### Community 82 - "thread-log.ts"
Cohesion: 0.14
Nodes (13): safeSegment(), threadFile(), workspaceDir(), LoadResult, MessageLine, parseThreadFile(), Participant, ReadLine (+5 more)

### Community 84 - "ref_node_os"
Cohesion: 0.08
Nodes (17): dirs, DEV, LIDER, startAgent(), WS, Call, findSessionFile(), SessionUsage (+9 more)

### Community 85 - "AutomationNode.tsx"
Cohesion: 0.05
Nodes (49): ANDROID_H, ANDROID_W, AndroidNode(), deviceLabel(), gb(), KEYS, mb(), PerfPopover() (+41 more)

### Community 86 - ".join"
Cohesion: 0.14
Nodes (5): claudeSessionExists(), installSpec(), isDir(), roleText(), safeFileName()

### Community 87 - "daemon-process.ts"
Cohesion: 0.19
Nodes (7): Connection, DaemonSupervisor, isAlive(), readUiConnection(), SupervisorOptions, supervisor(), uiReachable()

### Community 88 - "floors.ts"
Cohesion: 0.42
Nodes (8): branchExists(), createFloor(), floorDirty(), FloorError, floorRepo(), git(), removeFloor(), slugify()

### Community 89 - "Scripts npm"
Cohesion: 0.15
Nodes (13): scripts, build:cli, build:desktop, check, desktop, desktop:demo, lint, package (+5 more)

### Community 90 - "portals.ts"
Cohesion: 0.16
Nodes (6): PortalBroker, PortalEvent, PortalReply, Sink, PortalCommand, PortalDevice

### Community 91 - "arrange.test.ts"
Cohesion: 0.36
Nodes (3): arrange(), ARRANGE_GAP, ArrangeItem

### Community 92 - "persist.ts"
Cohesion: 0.39
Nodes (4): openBus(), OpenedBus, persistTo(), ThreadLog

### Community 93 - "daemon/src/main.ts"
Cohesion: 0.27
Nodes (6): defaultWorkspace(), FAKEAGENT_PROFILE, isAlive(), main(), runningDaemon(), MAESTRO_CAPABILITIES

### Community 94 - "Dependências do storage"
Cohesion: 0.17
Nodes (11): dependencies, @regente/protocol, zod, description, exports, @regente/protocol, zod, name (+3 more)

### Community 95 - "Dependências do testkit"
Cohesion: 0.17
Nodes (11): dependencies, node-pty, @regente/protocol, description, exports, node-pty, @regente/protocol, name (+3 more)

### Community 96 - "delivery.ts"
Cohesion: 0.17
Nodes (14): deliverUntilEnter(), AUTOMATION_SENDER_PREFIX, INLINE_BODY_MAX_CHARS, ParsedHeader, renderDelivery(), RenderedDelivery, renderHeader(), RenderOptions (+6 more)

### Community 97 - ".#handle"
Cohesion: 0.06
Nodes (11): toUiMessage(), GuestConnection, hostName(), publicWorkspace(), Refused, ShareHost, ShareSnapshot, PresenceView (+3 more)

### Community 98 - "src/catalog.ts"
Cohesion: 0.15
Nodes (12): ANTHROPIC, CATEGORY_LABELS, F2_CATALOG, GENERATED, GeneratedSkill, POCOCK, POPULAR, PT (+4 more)

### Community 99 - "notes.ts"
Cohesion: 0.21
Nodes (7): NoteEvent, NOTE_MAX_CHARS, NoteImage, noteFile(), readNoteText(), removeNoteFile(), writeNoteText()

### Community 100 - "ui-server.test.ts"
Cohesion: 0.28
Nodes (7): Client, connected(), ParamsOf, sockets, start(), daemonInfoFile(), runDir()

### Community 101 - "Configuração TS do renderer"
Cohesion: 0.20
Nodes (9): compilerOptions, jsx, lib, module, moduleResolution, types, extends, include (+1 more)

### Community 102 - "Dependências dos adaptadores"
Cohesion: 0.20
Nodes (9): dependencies, @regente/protocol, description, exports, @regente/protocol, name, private, type (+1 more)

### Community 103 - "Dependências do protocolo"
Cohesion: 0.20
Nodes (9): dependencies, zod, description, exports, zod, name, private, type (+1 more)

### Community 104 - "library.ts"
Cohesion: 0.18
Nodes (11): GITHUB, Manifest, parseFrontmatter(), RepoHit, SkillDetail, SkillFile, calls, fakeFetch (+3 more)

### Community 105 - "browser/commands.ts"
Cohesion: 0.13
Nodes (24): RunResult, BrowserSession, downloadLine(), netLine(), PASSIVE, Point, problems(), readPage() (+16 more)

### Community 107 - "Icon"
Cohesion: 0.12
Nodes (34): ChatPanel(), ChatPanelProps, PairFilter, Icon(), IconName, PATHS, useSession(), Cursors() (+26 more)

### Community 108 - "Dependências das skills"
Cohesion: 0.25
Nodes (7): dependencies, description, exports, name, private, type, version

### Community 109 - "agent.test.ts"
Cohesion: 0.22
Nodes (6): Call, DEV, LIDER, send(), setup(), WS

### Community 110 - "emulator.ts"
Cohesion: 0.10
Nodes (32): UiDump, AndroidFrame, androidVersion(), AvdEntry, BootKind, Client, AvdInfo, consoleCommand() (+24 more)

### Community 111 - "Ícone e mascote do Regente"
Cohesion: 0.40
Nodes (6): Regente App Icon (icon.png), Regente App Icon (PNG), Purple Pixel Claude Mascot with Glasses, Regente App Icon (SVG), Regente Desktop App, Regente Pixel-Art Mascot (purple creature with glasses)

### Community 112 - "tsconfig raiz"
Cohesion: 0.40
Nodes (4): exclude, extends, include, ./tsconfig.base.json

### Community 113 - "Ícone do PhotoCraft"
Cohesion: 0.50
Nodes (4): Criacao Catalog (Regente Desktop), PhotoCraft App Icon (Nine-Tailed Fox), Kitsune Engraving Illustration Style, PhotoCraft Photo Editor

### Community 114 - "electron"
Cohesion: 0.18
Nodes (5): { app, BrowserWindow }, path, electron, DIR, SIZES

### Community 115 - "Ícone do FilmCraft"
Cohesion: 0.67
Nodes (3): Regente Criacao catalog, FilmCraft video editor, FilmCraft App Icon (engraved owl on purple)

### Community 116 - "Tela de abertura (splash)"
Cohesion: 0.67
Nodes (3): Splash screen (H17), window.setProgress (H23 download progress), window.setStatus

### Community 117 - "ref_node_url"
Cohesion: 0.18
Nodes (9): esbuild, APP, args, CLI, NATIVE, node, OUT, require (+1 more)

### Community 120 - "workspace-index.ts"
Cohesion: 0.27
Nodes (7): DaemonInfo, WorkspaceId, readWorkspaceIndex(), serializeWorkspaceIndex(), WorkspaceIndex, workspaceIndexFile(), writeWorkspaceIndex()

### Community 123 - "test.mjs"
Cohesion: 0.25
Nodes (4): cases, ELECTRON, out, ZOOMS

### Community 125 - "build-cli.ts"
Cohesion: 0.15
Nodes (12): postject, BLOB, BUNDLE, bundleSha, EXE, KEEP, mb, OUT (+4 more)

### Community 128 - "input.ts"
Cohesion: 0.21
Nodes (9): AgentOptions, AgentState, CliResult, SPINNER, InputEvent, InputParser, partialSuffix(), readEscape() (+1 more)

### Community 129 - ".handle"
Cohesion: 0.21
Nodes (7): DownloadHooks, fileIn(), freePath(), listDownloads(), PortalDownloads, safeName(), dirs

### Community 134 - "ref_node_crypto"
Cohesion: 0.53
Nodes (4): argValue(), commandFor(), main(), runCli()

### Community 137 - "fake-craft.ts"
Cohesion: 0.38
Nodes (6): app(), FAKE_CRAFT, FAKE_CRAFT_WINDOW, log(), mcp(), TOOLS

## Ambiguous Edges - Review These
- `graphify usage rules for Claude` → `Regente README (requirements, commands, structure)`  [AMBIGUOUS]
  CLAUDE.md · relation: conceptually_related_to

## Knowledge Gaps
- **75 isolated node(s):** `@regente/adapters`, `@regente/protocol`, `@regente/skills`, `@regente/storage`, `@regente/daemon` (+70 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1196 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **16 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `vitest` connect `vitest` to `client.test.ts`, `.handle`, `App.tsx`, `mcp.ts`, `input.ts`, `daemon/src/index.ts`, `Screenshot.tsx`, `skills/src/index.ts`, `Comandos do Android`, `bus.test.ts`, `ui.ts`, `agent-md.ts`, `Automações (rotinas)`, `src/commands.ts`, `self-update.ts`, `protocol/src/team.ts`, `Bloco dos editores (CraftNode)`, `Imagens do SDK Android`, `locate.ts`, `Atualização automática`, `model.ts`, `vault.ts`, `desktop.e2e.test.ts`, `storage/src/index.ts`, `NdjsonDecoder`, `ui-server.ts`, `TerminalNode.tsx`, `Pacote raiz`, `daemon/src/index.ts`, `rpc.ts`, `bus.ts`, `newId`, `shortcuts.ts`, `share.test.ts`, `ref_node_fs`, `cli.test.ts`, `ref_node_os`, `arrange.test.ts`, `ui-server.test.ts`, `library.ts`, `browser/commands.ts`, `agent.test.ts`, `emulator.ts`?**
  _High betweenness centrality (0.086) - this node is a cross-community bridge._
- **What connects `@regente/adapters`, `@regente/protocol`, `@regente/skills` to the rest of the system?**
  _75 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `client.test.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.0957983193277311 - nodes in this community are weakly interconnected._
- **Why does `Daemon` connect `Daemon` to `client.test.ts`, `daemon.ts`, `.connect`, `daemon/src/index.ts`, `host.ts`, `Envelope e envio do barramento`, `skills/src/index.ts`, `bus.test.ts`, `RemoteLink`, `agent-md.ts`, `Automações (rotinas)`, `src/commands.ts`, `NodeRuntime`, `locate.ts`, `.trashItem`, `PortalStore`, `NdjsonDecoder`, `vitest`, `.removeWorkspace`, `RemoteShares`, `ui-server.ts`, `NoteStore`, `SkillLibrary`, `ApiContext`, `CraftStore`, `.constructor`, `rpc.ts`, `bench-daemon-cpu.ts`, `share.test.ts`, `cli.test.ts`, `.addNode`, `.join`, `floors.ts`, `portals.ts`, `daemon/src/main.ts`, `.#handle`, `ui-server.test.ts`?**
  _High betweenness centrality (0.072) - this node is a cross-community bridge._
- **Should `App.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.060041407867494824 - nodes in this community are weakly interconnected._
- **Why does `FakeAgent` connect `FakeAgent` to `input.ts`, `testkit/src/index.ts`, `agent.test.ts`, `ref_node_crypto`?**
  _High betweenness centrality (0.025) - this node is a cross-community bridge._

### Low-confidence Hints
_AMBIGUOUS edges — the extractor was unsure. Verify before acting on these._

- **What is the exact relationship between `graphify usage rules for Claude` and `Regente README (requirements, commands, structure)`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._