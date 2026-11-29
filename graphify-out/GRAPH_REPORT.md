# Graph Report - Maestri  (2026-11-29)

## Corpus Check
- 254 files · ~266,802 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 7 file(s) not represented in the graph (top: (none) 4, .dex 1, .ico 1)

## Summary
- 3364 nodes · 8759 edges · 137 communities (119 shown, 18 thin omitted)
- Extraction: 94% EXTRACTED · 6% INFERRED · 0% AMBIGUOUS · INFERRED: 532 edges (avg confidence: 0.86)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `3087e60c`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- protocol/src/index.ts
- AndroidNode.tsx
- android/commands.ts
- Daemon
- bus.ts
- ShareHost
- renderer/session.ts
- MessageBus
- daemon/src/index.ts
- host.ts
- App.tsx
- TerminalNode.tsx
- storage/src/index.ts
- ScreenMirror
- AutomationStore
- ui-server.test.ts
- Screenshot.tsx
- ApiContext
- desktop/package.json
- RemoteLink
- adapters/src/index.ts
- ui.ts
- ref_node_child_process
- rpc.ts
- src/commands.ts
- Placement.tsx
- model.ts
- Composer.tsx
- FakeAgent
- main/main.ts
- Icon
- CraftNode.tsx
- dispatch.ts
- runtime.ts
- SkillLibrary
- sdk-images.ts
- Plano: layout do Regente parecido com o do Maestri
- update.test.ts
- daemon.ts
- UiConnection
- NodeRuntime
- BrowserPage
- skills/src/index.ts
- src/main.tsx
- portal-view.ts
- daemon/package.json
- android.ts
- desktop.e2e.test.ts
- runtime.test.ts
- Main.java
- delivery.ts
- browser/commands.ts
- ui-server.ts
- server.ts
- NoteStore
- FolderNode.tsx
- AttachmentStore
- store.ts
- testkit/src/index.ts
- AndroidManager
- package.json
- publish-release.ts
- FolderStore
- template-file.ts
- Browser
- CraftWindows
- compilerOptions
- UiClient
- mcp.ts
- session
- cli/package.json
- package-desktop.ts
- FakeBrowser
- .removeWorkspace
- devDependencies
- install.ts
- CraftStore
- share.test.ts
- agent-md.ts
- .start
- emulator.ts
- MdPanel.tsx
- src/client.ts
- downloads.ts
- self-update.ts
- src/catalog.ts
- ref_xyflow_react
- Plano: correções do canvas, portais, anexos, exportar e compartilhar
- folders.ts
- CraftRunner
- fakeagent/agent.ts
- scripts
- CraftApp
- build-android-agent.ts
- NoteNode.tsx
- cli/src/index.ts
- storage/package.json
- testkit/package.json
- PtyHarness
- update-skill-catalog.ts
- Decisões propostas
- McpClient
- PtyBatcher
- UiCraft
- usage.ts
- browser/manager.ts
- compilerOptions
- adapters/package.json
- attachments.ts
- protocol/package.json
- NodePtyProcess
- Regente — Plano de produto e arquitetura
- delivered
- test.mjs
- ref_node_crypto
- skills/package.json
- fakeagent/main.ts
- Emulator
- fake-craft.ts
- ADR-001 — Como os agentes se comunicam no Regente
- Resultados
- Regente
- electron
- ADR-001-comunicacao-entre-agentes.md
- 2. Arquitetura
- 7. Roadmap
- 9. Riscos, incógnitas e decisões que dependem de você
- tsconfig.json
- runDir
- stub-cli.ts
- 4. Modelo de dados
- 6.2 Ameaças e mitigações
- css.d.ts
- CLAUDE.md
- postject.d.ts

## God Nodes (most connected - your core abstractions)
1. `Daemon` - 155 edges
2. `vitest` - 64 edges
3. `MessageBus` - 61 edges
4. `Shell()` - 57 edges
5. `newId()` - 53 edges
6. `Icon()` - 45 edges
7. `AndroidManager` - 43 edges
8. `NodeRuntime` - 43 edges
9. `session` - 40 edges
10. `Envelope` - 40 edges

## Surprising Connections (you probably didn't know these)
- `5.2 Comandos (MVP marcado com ●)` --references--> `check()`  [INFERRED]
  PLANO.md → apps/desktop/src/main/browser/portal-view.ts
- `Resultado da L3 (2026-11-26) [F]` --references--> `Daemon`  [INFERRED]
  docs/PLANO-LAYOUT-CANVAS.md → packages/daemon/src/daemon.ts
- `C2 (2026-11-26) [F]` --references--> `hidden()`  [INFERRED]
  docs/PLANO-CORRECOES.md → apps/desktop/src/main/browser/portal-view.ts
- `Resultado da L7 (2026-11-26) [F]` --references--> `hidden()`  [INFERRED]
  docs/PLANO-LAYOUT-CANVAS.md → apps/desktop/src/main/browser/portal-view.ts
- `6.2 Ameaças e mitigações` --references--> `check()`  [INFERRED]
  PLANO.md → apps/desktop/src/main/browser/portal-view.ts

## Import Cycles
- None detected.

## Communities (137 total, 18 thin omitted)

### Community 0 - "protocol/src/index.ts"
Cohesion: 0.04
Nodes (49): ADB_PORT, EXE, FAKEAGENT, REPO, agentEnv(), answerOnce(), cli(), CLI_MAIN (+41 more)

### Community 1 - "AndroidNode.tsx"
Cohesion: 0.04
Nodes (65): ANDROID_H, ANDROID_W, AndroidNode(), deviceLabel(), gb(), KEYS, mb(), PerfPopover() (+57 more)

### Community 2 - "android/commands.ts"
Cohesion: 0.06
Nodes (40): Adb, AdbStream, Reader, AGENT_IDLE_MS, decodeXml(), DeviceAgent, freePort(), parseUiXml() (+32 more)

### Community 3 - "Daemon"
Cohesion: 0.06
Nodes (12): startDaemon(), C1. Terminais: confiança e apagar, C6. Compartilhar ao vivo **[padrão: conexão direta com convite]**, findClaude(), open(), NodeInfo, TokenRegistry, StaticDirectory (+4 more)

### Community 4 - "bus.ts"
Cohesion: 0.04
Nodes (48): BusEvent, DEFAULT_MAX_QUEUE, DEFAULT_RATE_LIMIT, InboxQuery, HUMAN, idx, NODES, Op (+40 more)

### Community 5 - "ShareHost"
Cohesion: 0.06
Nodes (14): toUiMessage(), attachmentSize(), GuestConnection, hostName(), Invite, localAddresses(), publicWorkspace(), Refused (+6 more)

### Community 6 - "renderer/session.ts"
Cohesion: 0.04
Nodes (11): PortalRunner, PtySink, Queued, REMOVALS, SessionState, Window, ClientStatus, Connection (+3 more)

### Community 7 - "MessageBus"
Cohesion: 0.11
Nodes (14): MessageBus, participantKey(), execute(), deliver(), BusError, canTransition(), Envelope, isTerminal() (+6 more)

### Community 8 - "daemon/src/index.ts"
Cohesion: 0.07
Nodes (35): AddClaudeCodeInput, AddNodeInput, CHECK_DEFAULT_LINES, CHECK_MAX_LINES, CheckOptions, checkScreen(), REDACTED, redactSecrets() (+27 more)

### Community 9 - "host.ts"
Cohesion: 0.06
Nodes (30): Pending, ATTACHMENT_SIZE, Json, Tagged, ADR-0002, AgentJoin, AgentLeave, AttachmentUpload (+22 more)

### Community 10 - "App.tsx"
Cohesion: 0.08
Nodes (48): q(), runAndroid(), ATTACHMENT_SIZE, CanvasNode, edgeTypes, FIT, keepNode(), linkInBox() (+40 more)

### Community 11 - "TerminalNode.tsx"
Cohesion: 0.09
Nodes (42): openComposer(), quotePath(), Detail, Tab, acceptsSkills(), avatarListeners, avatarOf(), avatars (+34 more)

### Community 12 - "storage/src/index.ts"
Cohesion: 0.08
Nodes (38): atomicWrite(), atomicWriteAsync(), CANVAS_SCHEMA_VERSION, canvasFile, CanvasFileInput, Finite, Linkable, noteFile() (+30 more)

### Community 13 - "ScreenMirror"
Cohesion: 0.06
Nodes (10): pickFolder(), draftOf(), joinCells(), ScreenMirror, screen(), idlePrompt(), forceKill(), PtyProcess (+2 more)

### Community 14 - "AutomationStore"
Cohesion: 0.09
Nodes (14): AUTOMATION_DEFAULTS, AutomationDeps, AutomationEvent, AutomationStore, DEV, NAMES, QA, REV (+6 more)

### Community 15 - "ui-server.test.ts"
Cohesion: 0.06
Nodes (24): isAllowedOrigin(), Client, connected(), ParamsOf, sockets, start(), start(), FakePty (+16 more)

### Community 16 - "Screenshot.tsx"
Cohesion: 0.10
Nodes (39): DrawCapture(), DrawingLayer(), freehand(), Shape, sharpShot(), capture(), COLORS, contentOf() (+31 more)

### Community 17 - "ApiContext"
Cohesion: 0.07
Nodes (13): C2. Canvas: ligar de qualquer lado, várias ligações, criar no lugar, seleção múltipla, ApiContext, PortalBroker, PortalEvent, PortalReply, PortalStore, Sink, titleFor() (+5 more)

### Community 18 - "desktop/package.json"
Cohesion: 0.05
Nodes (43): dependencies, @grpc/grpc-js, @grpc/proto-loader, marked, node-pty, perfect-freehand, react, react-dom (+35 more)

### Community 19 - "RemoteLink"
Cohesion: 0.09
Nodes (5): claudeSessionExists(), RemoteLink, RemoteShares, ShareNotification, UiWorkspace

### Community 20 - "adapters/src/index.ts"
Cohesion: 0.11
Nodes (33): CLAUDE_CODE_PROFILE, CLAUDE_HOOK_EVENTS, claudeArgs(), ClaudeArgsOptions, claudeEnv(), claudeProjectKey(), claudeSettings(), ClaudeSettingsOptions (+25 more)

### Community 21 - "ui.ts"
Cohesion: 0.08
Nodes (36): Body, HumanRef, LIMITS, MessageKind, NewEnvelopeInput, StatusEntry, Timestamp, TRANSITIONS (+28 more)

### Community 22 - "ref_node_child_process"
Cohesion: 0.06
Nodes (30): Connection, DaemonSupervisor, isAlive(), readUiConnection(), SupervisorOptions, MAIN, REPO, supervisor() (+22 more)

### Community 23 - "rpc.ts"
Cohesion: 0.06
Nodes (35): Result, dispatch(), ExitCode, AttachmentInfo, AttachmentRef, DEFAULT_CAPABILITIES, Empty, errorResponse (+27 more)

### Community 24 - "src/commands.ts"
Cohesion: 0.10
Nodes (32): android, browsers, CliError, resolveIdentity(), RpcClient, ANDROID_COMMANDS, askBatch(), bodyText() (+24 more)

### Community 25 - "Placement.tsx"
Cohesion: 0.10
Nodes (35): craftMinSize(), NOTE_H, NOTE_W, PlaceCapture(), attachFiles(), expectAttachment(), expectAutomation(), expectCraft() (+27 more)

### Community 26 - "model.ts"
Cohesion: 0.09
Nodes (16): craftArm(), clip(), describeNode(), FAILED, gridShape(), KIND_LABEL, MessageLog, MessageView (+8 more)

### Community 27 - "Composer.tsx"
Cohesion: 0.10
Nodes (29): bodyRect(), CanvasNode, FOOT_H, grow(), HEAD_H, MIN_H, MIN_W, NODE_H (+21 more)

### Community 28 - "FakeAgent"
Cohesion: 0.13
Nodes (4): AgentIO, burst(), FakeAgent, setup()

### Community 29 - "main/main.ts"
Cohesion: 0.09
Nodes (30): AndroidInput, busyAgents(), craftLog(), craftWatched, craftWindows, createSplash(), createTray(), createWindow() (+22 more)

### Community 30 - "Icon"
Cohesion: 0.13
Nodes (29): ChatPanel(), ChatPanelProps, PairFilter, Icon(), IconName, PATHS, useSession(), Cursors() (+21 more)

### Community 31 - "CraftNode.tsx"
Cohesion: 0.09
Nodes (29): Attached, attachQueue, attachScreen(), CAPTURE, CRAFT_ABOUT, CRAFT_H, CRAFT_HEAD, CRAFT_MIN (+21 more)

### Community 32 - "dispatch.ts"
Cohesion: 0.07
Nodes (16): ALL_CAPABILITIES, Caller, callerFor(), canUseNote(), clip(), Handler, HANDLERS, interruptAllowed() (+8 more)

### Community 33 - "runtime.ts"
Cohesion: 0.11
Nodes (23): Clock, PromptMatch, applyHumanInput(), submitsPrompt(), nextState(), PASSIVE_NOTIFICATIONS, SELF_TO_STATE, StateSignal (+15 more)

### Community 34 - "SkillLibrary"
Cohesion: 0.13
Nodes (16): GITHUB, Manifest, parseFrontmatter(), RepoHit, safeRel(), sha256(), SkillDetail, SkillFile (+8 more)

### Community 35 - "sdk-images.ts"
Cohesion: 0.15
Nodes (25): createPhone(), PHONE_SPEC, phoneConfig(), phoneDir(), phoneExists(), PhoneSpec, REGENTE_PHONE, WARM_MARK (+17 more)

### Community 36 - "Plano: layout do Regente parecido com o do Maestri"
Cohesion: 0.06
Nodes (26): arrange(), ARRANGE_GAP, ArrangeItem, 1. Estado atual do projeto [F], 2. Anatomia da referência (capturas públicas do site) [F], 3. Decisões de design [D], 4. Risco técnico principal, a validar antes de tudo [I], 5. Etapas (+18 more)

### Community 37 - "update.test.ts"
Cohesion: 0.11
Nodes (26): splashProgress(), splashStatus(), updateBeforeStart(), blobPath(), changedFiles(), downloadFiles(), fetchRelease(), inside() (+18 more)

### Community 38 - "daemon.ts"
Cohesion: 0.11
Nodes (27): CodexCommand, MD_MAX_BYTES, MdEntry, MdPlace, CraftCommand, ATTACHMENT_SIZE, AUTO_COMPACT_DEFAULT, DaemonOptions (+19 more)

### Community 39 - "UiConnection"
Cohesion: 0.13
Nodes (8): toUiConnections(), toUiNode(), UiConnection, UiFailure, UiServer, RpcErrorCode, isUiMethod(), UiMethod

### Community 41 - "BrowserPage"
Cohesion: 0.11
Nodes (3): BrowserPage, keyInfo(), agentSizedPortalView()

### Community 42 - "skills/src/index.ts"
Cohesion: 0.18
Nodes (22): ANDROID_SKILL_DESCRIPTION, ANDROID_SKILL_NAME, androidConnectedNotice(), androidGuide(), androidProfile(), PROFILES, BROWSER_SKILL_DESCRIPTION, BROWSER_SKILL_NAME (+14 more)

### Community 43 - "src/main.tsx"
Cohesion: 0.07
Nodes (25): dependencies, react, react-dom, @xterm/addon-fit, @xterm/addon-webgl, @xterm/xterm, @xyflow/react, description (+17 more)

### Community 44 - "portal-view.ts"
Cohesion: 0.12
Nodes (28): agentSized, applied, apply(), cdp(), check(), CHECK_AT_MS, checking, checkNow() (+20 more)

### Community 45 - "daemon/package.json"
Cohesion: 0.07
Nodes (28): dependencies, node-pty, @regente/adapters, @regente/protocol, @regente/skills, @regente/storage, ws, @xterm/addon-serialize (+20 more)

### Community 46 - "android.ts"
Cohesion: 0.13
Nodes (24): AndroidFrame, androidVersion(), AvdEntry, BootKind, Client, parseIni(), freePort(), clampPerf() (+16 more)

### Community 47 - "desktop.e2e.test.ts"
Cohesion: 0.09
Nodes (14): addNode(), APP, ELECTRON, getAttribute(), launch(), link(), mainWindow(), openChat() (+6 more)

### Community 48 - "runtime.test.ts"
Cohesion: 0.10
Nodes (16): BusOptions, open(), setup(), openBus(), OpenedBus, persistTo(), FakeClock, DEV (+8 more)

### Community 50 - "delivery.ts"
Cohesion: 0.13
Nodes (23): deliverUntilEnter(), AUTOMATION_SENDER_PREFIX, INLINE_BODY_MAX_CHARS, ParsedHeader, renderDelivery(), RenderedDelivery, renderHeader(), RenderOptions (+15 more)

### Community 51 - "browser/commands.ts"
Cohesion: 0.15
Nodes (21): downloadLine(), netLine(), PASSIVE, Point, problems(), readPage(), runBrowserScript(), short() (+13 more)

### Community 52 - "ui-server.ts"
Cohesion: 0.12
Nodes (12): Pending, SocketFactory, clients, daemons, UiClientOptions, HUMAN_METHODS, Json, LOCAL (+4 more)

### Community 53 - "server.ts"
Cohesion: 0.12
Nodes (9): defaultSocketPath(), RpcServer, DecodedFrame, DEFAULT_MAX_FRAME_CHARS, encodeFrame(), NdjsonDecoder, parse(), enc (+1 more)

### Community 54 - "NoteStore"
Cohesion: 0.19
Nodes (4): NoteError, NoteStore, NoteImage, UiNote

### Community 55 - "FolderNode.tsx"
Cohesion: 0.12
Nodes (20): AttachmentData, AttachmentFlowNode, AttachmentNode(), fileUrl(), formatSize(), ConfirmDialog(), emit(), listeners (+12 more)

### Community 56 - "AttachmentStore"
Cohesion: 0.18
Nodes (4): AttachmentStore, kindOf(), UiAttachment, attachmentDir()

### Community 57 - "store.ts"
Cohesion: 0.11
Nodes (13): CRAFT, CRAFT_APPS, CraftDef, GraphicsMode, CraftSession, panicOf(), realDeps, RunnerDeps (+5 more)

### Community 58 - "testkit/src/index.ts"
Cohesion: 0.18
Nodes (19): CliResult, ask(), Call, DEV, LIDER, WS, AskAction, DEFAULT_SCENARIO (+11 more)

### Community 60 - "package.json"
Cohesion: 0.09
Nodes (21): description, engines, node, @regente/adapters, @regente/daemon, @regente/protocol, @regente/storage, @regente/testkit (+13 more)

### Community 61 - "publish-release.ts"
Cohesion: 0.09
Nodes (18): args, auth, body, DIST, FileEntry, have, keep, key (+10 more)

### Community 62 - "FolderStore"
Cohesion: 0.16
Nodes (3): FolderStore, UiFolder, SavedViewport

### Community 63 - "template-file.ts"
Cohesion: 0.10
Nodes (13): NoteEvent, NOTE_MAX_CHARS, parseTemplate(), Ref, TEMPLATE_ATTACHMENT_MAX, TEMPLATE_ATTACHMENTS_TOTAL, TEMPLATE_KIND, TEMPLATE_MAX_BYTES (+5 more)

### Community 64 - "Browser"
Cohesion: 0.17
Nodes (4): Browser, num(), runOne(), target()

### Community 65 - "CraftWindows"
Cohesion: 0.15
Nodes (5): CRAFT_MIN_PX, CraftWindowInfo, CraftWindows, killCraftProcess(), SCRIPT

### Community 66 - "compilerOptions"
Cohesion: 0.10
Nodes (20): compilerOptions, allowImportingTsExtensions, erasableSyntaxOnly, exactOptionalPropertyTypes, forceConsistentCasingInFileNames, isolatedModules, lib, module (+12 more)

### Community 67 - "UiClient"
Cohesion: 0.15
Nodes (4): SocketLike, client(), UiClient, UiRpcError

### Community 68 - "mcp.ts"
Cohesion: 0.24
Nodes (7): McpCallResult, McpTool, CraftBackend, CraftTools, McpServeOptions, serveMcp(), CraftInfo

### Community 69 - "session"
Cohesion: 0.14
Nodes (12): AUTOMATION_H, AUTOMATION_W, AutomationData, AutomationFlowNode, AutomationForm(), AutomationNode(), clock(), describeAutomation() (+4 more)

### Community 70 - "cli/package.json"
Cohesion: 0.11
Nodes (18): dependencies, @regente/adapters, @regente/protocol, @regente/storage, description, devDependencies, @regente/daemon, @regente/testkit (+10 more)

### Community 71 - "package-desktop.ts"
Cohesion: 0.11
Nodes (17): APP, appDir, build, cli, commit, electronDir, files, manifest (+9 more)

### Community 74 - "devDependencies"
Cohesion: 0.11
Nodes (18): devDependencies, esbuild, eslint, @eslint/js, fast-check, playwright-core, postject, rcedit (+10 more)

### Community 75 - "install.ts"
Cohesion: 0.14
Nodes (11): appsDir(), CraftInstall, CraftSettings, ENTITIES, extractZip(), InstallerOptions, readmeText(), releaseNotes() (+3 more)

### Community 76 - "CraftStore"
Cohesion: 0.22
Nodes (3): freePort(), CraftStore, UiCraftCatalogEntry

### Community 77 - "share.test.ts"
Cohesion: 0.19
Nodes (8): Client, daemons, pair(), ParamsOf, roots, sockets, start(), ws

### Community 78 - "agent-md.ts"
Cohesion: 0.26
Nodes (14): agentRulesDir(), ancestors(), importsOf(), isFile(), isLazyRule(), listAgentMd(), mdAllowed(), mdFileName() (+6 more)

### Community 79 - ".start"
Cohesion: 0.23
Nodes (6): listAvds(), readIni(), runningEmulators(), AndroidPerf, gpuInUse(), isSoftwareGpu()

### Community 80 - "emulator.ts"
Cohesion: 0.17
Nodes (8): alive(), avdHome(), AvdInfo, consoleCommand(), consoleToken(), killTree(), RunningEmulator, sdkDir()

### Community 81 - "MdPanel.tsx"
Cohesion: 0.18
Nodes (13): listeners, toggleMdPanel(), useMdPanel(), Entry, fileName(), fmt(), folderOf(), GROUPS (+5 more)

### Community 82 - "src/client.ts"
Cohesion: 0.15
Nodes (8): Identity, Pending, targetNotice(), Auth, buildRequest(), MethodName, ParamsOf, ResultOf

### Community 83 - "downloads.ts"
Cohesion: 0.21
Nodes (7): DownloadHooks, fileIn(), freePath(), listDownloads(), PortalDownloads, safeName(), dirs

### Community 84 - "self-update.ts"
Cohesion: 0.22
Nodes (7): inside(), realSwapDeps, selfUpdate(), swap(), SwapDeps, SwapPlan, dirs

### Community 85 - "src/catalog.ts"
Cohesion: 0.15
Nodes (12): ANTHROPIC, CATEGORY_LABELS, F2_CATALOG, GENERATED, GeneratedSkill, POCOCK, POPULAR, PT (+4 more)

### Community 86 - "ref_xyflow_react"
Cohesion: 0.18
Nodes (7): App(), DARK, initTheme(), LIGHT, listeners, setTheme(), Theme

### Community 87 - "Plano: correções do canvas, portais, anexos, exportar e compartilhar"
Cohesion: 0.14
Nodes (13): Arquivos principais, C4. Portal: navegador e modo celular **[padrão: navegador em modo celular]**, C5. Anexos **[padrão: arquivos e páginas]**, Contexto, D. Segunda rodada de correções (2026-11-26) [F], E. Simulador Android rápido e pronto para a IA (2026-11-26) [F], F0 (2026-11-26) [F], F1 (2026-11-26) [F] (+5 more)

### Community 88 - "folders.ts"
Cohesion: 0.20
Nodes (8): ATTACHMENT_READ_MAX, FOLDER_LIST_MAX, FolderError, FolderEvent, folderName(), listFolder(), dirs, FolderFile

### Community 90 - "fakeagent/agent.ts"
Cohesion: 0.23
Nodes (8): AgentOptions, AgentState, SPINNER, InputEvent, InputParser, partialSuffix(), readEscape(), parse()

### Community 91 - "scripts"
Cohesion: 0.15
Nodes (13): scripts, build:cli, build:desktop, check, desktop, desktop:demo, lint, package (+5 more)

### Community 93 - "build-android-agent.ts"
Cohesion: 0.15
Nodes (11): androidJar, jdks, OUT, platform, ROOT, sdk, sources, SRC (+3 more)

### Community 94 - "NoteNode.tsx"
Cohesion: 0.35
Nodes (9): addToNote(), imageFiles(), isImageName(), nameOf(), pathOfImage(), toBase64(), NoteData, NoteFlowNode (+1 more)

### Community 95 - "cli/src/index.ts"
Cohesion: 0.26
Nodes (6): Env, CliIO, USAGE, versionText(), PROTOCOL_VERSION, REGENTE_VERSION

### Community 96 - "storage/package.json"
Cohesion: 0.17
Nodes (11): dependencies, @regente/protocol, zod, description, exports, @regente/protocol, zod, name (+3 more)

### Community 97 - "testkit/package.json"
Cohesion: 0.17
Nodes (11): dependencies, node-pty, @regente/protocol, description, exports, node-pty, @regente/protocol, name (+3 more)

### Community 99 - "update-skill-catalog.ts"
Cohesion: 0.17
Nodes (10): collected, headers, json(), OUT, ranked, REPO_ROOT, repos, Source (+2 more)

### Community 100 - "Decisões propostas"
Cohesion: 0.18
Nodes (10): 1. Conexão direta, com convite ❓, 2. Papéis ❓, 3. Ligar o Claude do convidado, 4. O que passa pela conexão, 5. Segurança, ADR-002: compartilhar um workspace ao vivo (C6), Contexto, Decisões propostas (+2 more)

### Community 102 - "PtyBatcher"
Cohesion: 0.27
Nodes (5): PTY_BATCH_DELAY_MS, PTY_BATCH_MAX_BYTES, PtyBatcher, PtyBatchOptions, batcher()

### Community 103 - "UiCraft"
Cohesion: 0.31
Nodes (3): CraftError, UiCraft, 2.3 Protocolo de mensagens

### Community 104 - "usage.ts"
Cohesion: 0.25
Nodes (4): Call, findSessionFile(), SessionUsage, UsageTally

### Community 105 - "browser/manager.ts"
Cohesion: 0.33
Nodes (4): RunResult, BrowserSession, BrowserManager, DownloadEntry

### Community 106 - "compilerOptions"
Cohesion: 0.20
Nodes (9): compilerOptions, jsx, lib, module, moduleResolution, types, extends, include (+1 more)

### Community 107 - "adapters/package.json"
Cohesion: 0.20
Nodes (9): dependencies, @regente/protocol, description, exports, @regente/protocol, name, private, type (+1 more)

### Community 108 - "attachments.ts"
Cohesion: 0.20
Nodes (6): AttachmentError, AttachmentEvent, IMAGE, TEXT, ATTACHMENT_MAX_BYTES, AttachmentKind

### Community 109 - "protocol/package.json"
Cohesion: 0.20
Nodes (9): dependencies, zod, description, exports, zod, name, private, type (+1 more)

### Community 111 - "Regente — Plano de produto e arquitetura"
Cohesion: 0.22
Nodes (9): 0. Perguntas críticas (com padrão — sigo o padrão se você não responder), 10.1 Estrutura [D], 10. Estrutura de repositório e primeiras tarefas, 5.1 Identidade e conexão, 5.2 Comandos (MVP marcado com ●), 5.3 Como a skill é instalada [D], 5.4 Texto da skill (rascunho; em inglês para funcionar igual em qualquer modelo/CLI), 5. Especificação da CLI e da skill (+1 more)

### Community 112 - "delivered"
Cohesion: 0.25
Nodes (8): Decisão, delivered(), 1. Visão e princípios, 8.1 Pirâmide [D], 8.2 CI, 8.3 Cenário de aceitação (dois Claude Code reais), 8. Estratégia de testes, Casos de uso de ponta a ponta

### Community 113 - "test.mjs"
Cohesion: 0.25
Nodes (4): cases, ELECTRON, out, ZOOMS

### Community 114 - "ref_node_crypto"
Cohesion: 0.25
Nodes (4): newToken(), Principal, same(), ADR-0001

### Community 115 - "skills/package.json"
Cohesion: 0.25
Nodes (7): dependencies, description, exports, name, private, type, version

### Community 116 - "fakeagent/main.ts"
Cohesion: 0.36
Nodes (5): send(), argValue(), commandFor(), main(), runCli()

### Community 118 - "fake-craft.ts"
Cohesion: 0.38
Nodes (6): app(), FAKE_CRAFT, FAKE_CRAFT_WINDOW, log(), mcp(), TOOLS

### Community 119 - "ADR-001 — Como os agentes se comunicam no Regente"
Cohesion: 0.33
Nodes (6): ADR-001 — Como os agentes se comunicam no Regente, Alternativas rejeitadas, Consequências, Contexto, Evidências, Pendências que podem reabrir esta decisão

### Community 120 - "Resultados"
Cohesion: 0.33
Nodes (6): C1 (2026-11-26) [F], C3 (2026-11-26) [F], C4 (2026-11-26) [F], C5 (2026-11-26) [F], C6 (2026-11-26) [F], Resultados

### Community 121 - "Regente"
Cohesion: 0.33
Nodes (6): A janela, Comandos, Estrutura, Experimentar só a CLI, Regente, Requisitos

### Community 122 - "electron"
Cohesion: 0.40
Nodes (3): { app, BrowserWindow }, path, electron

### Community 124 - "2. Arquitetura"
Cohesion: 0.40
Nodes (4): 2.1 Componentes, 2.2 Fluxo de dados de um `ask`, 2.4 Escolha de stack, 2. Arquitetura

### Community 125 - "7. Roadmap"
Cohesion: 0.40
Nodes (5): 7. Roadmap, Fase 2 — espaço visual e reuso (≈ 6–8 semanas), Fase 3 — além da máquina (≈ 8–12 semanas), MVP — "hub de agentes que conversam" (≈ 4–5 semanas), Ordem de construção (por que nesta ordem)

### Community 126 - "9. Riscos, incógnitas e decisões que dependem de você"
Cohesion: 0.40
Nodes (5): 9.1 Protótipos já executados nesta máquina (descartáveis, fora do repositório), 9.2 Incógnitas → experimentos, 9.3 Riscos principais, 9.4 Decisões que são suas, 9. Riscos, incógnitas e decisões que dependem de você

### Community 127 - "tsconfig.json"
Cohesion: 0.40
Nodes (4): exclude, extends, include, ./tsconfig.base.json

### Community 129 - "stub-cli.ts"
Cohesion: 0.83
Nodes (3): json(), main(), readStdin()

### Community 131 - "4. Modelo de dados"
Cohesion: 0.67
Nodes (3): 4.1 Layout em disco [D], 4.2 Esquemas (resumidos, em JSON Schema), 4. Modelo de dados

### Community 132 - "6.2 Ameaças e mitigações"
Cohesion: 0.67
Nodes (3): 6.1 Modelo [D], 6.2 Ameaças e mitigações, 6. Segurança e permissões

## Knowledge Gaps
- **63 isolated node(s):** `@regente/protocol`, `@xterm/addon-fit`, `@xterm/addon-unicode11`, `@xterm/xterm`, `@xyflow/react` (+58 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1128 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **18 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `vitest` connect `protocol/src/index.ts` to `AndroidNode.tsx`, `android/commands.ts`, `bus.ts`, `daemon/src/index.ts`, `App.tsx`, `AutomationStore`, `ui-server.test.ts`, `Screenshot.tsx`, `adapters/src/index.ts`, `ui.ts`, `ref_node_child_process`, `rpc.ts`, `model.ts`, `Composer.tsx`, `CraftNode.tsx`, `runtime.ts`, `SkillLibrary`, `sdk-images.ts`, `Plano: layout do Regente parecido com o do Maestri`, `update.test.ts`, `skills/src/index.ts`, `android.ts`, `desktop.e2e.test.ts`, `runtime.test.ts`, `delivery.ts`, `browser/commands.ts`, `ui-server.ts`, `server.ts`, `testkit/src/index.ts`, `package.json`, `install.ts`, `share.test.ts`, `agent-md.ts`, `downloads.ts`, `self-update.ts`, `folders.ts`, `fakeagent/agent.ts`, `cli/src/index.ts`, `PtyBatcher`?**
  _High betweenness centrality (0.085) - this node is a cross-community bridge._
- **Are the 2 inferred relationships involving `Daemon` (e.g. with `Resultado da L3 (2026-11-26) [F]` and `10.2 Primeiras 10 tarefas`) actually correct?**
  _`Daemon` has 2 INFERRED edges - model-reasoned connections that need verification._
- **What connects `@regente/protocol`, `@xterm/addon-fit`, `@xterm/addon-unicode11` to the rest of the system?**
  _63 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `protocol/src/index.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.04276158623984711 - nodes in this community are weakly interconnected._
- **Why does `Daemon` connect `Daemon` to `protocol/src/index.ts`, `runDir`, `ShareHost`, `MessageBus`, `daemon/src/index.ts`, `host.ts`, `ScreenMirror`, `AutomationStore`, `ui-server.test.ts`, `ApiContext`, `RemoteLink`, `adapters/src/index.ts`, `rpc.ts`, `SkillLibrary`, `Plano: layout do Regente parecido com o do Maestri`, `daemon.ts`, `UiConnection`, `NodeRuntime`, `skills/src/index.ts`, `ui-server.ts`, `server.ts`, `NoteStore`, `AttachmentStore`, `FolderStore`, `.removeWorkspace`, `CraftStore`, `share.test.ts`, `UiCraft`?**
  _High betweenness centrality (0.078) - this node is a cross-community bridge._
- **Should `AndroidNode.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.04021887824897401 - nodes in this community are weakly interconnected._
- **Why does `CraftWindows` connect `CraftWindows` to `main/main.ts`?**
  _High betweenness centrality (0.033) - this node is a cross-community bridge._