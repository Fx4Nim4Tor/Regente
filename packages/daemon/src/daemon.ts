import { randomUUID } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, delimiter, dirname, join } from 'node:path';
import {
  claudeLoggedIn,
  codexLoggedIn,
  CLAUDE_CODE_PROFILE,
  CODEX_PROFILE,
  GENERIC_PROFILE,
  SHELL_PROFILE,
  claudeArgs,
  codexArgs,
  codexEnv,
  codexNotify,
  findCodex,
  type CodexCommand,
  claudeEnv,
  claudeSettings,
  claudeMcpConfig,
  regenteMcpServer,
  REGENTE_MCP_ENV_VARS,
  findClaude,
  trustClaudeFolder,
  type AgentProfile,
} from '@regente/adapters';
import { SkillLibrary, type GitHubEndpoints } from './skills/library.ts';
import { MASTER_SKILL, REGENTE_SYSTEM_PROMPT, SKILL_CORE, androidConnectedNotice, androidGuide, browserConnectedNotice, browserGuide, craftConnectedNotice, linkModeNotice, writeClaudePlugin } from '@regente/skills';
import {
  DEFAULT_CAPABILITIES,
  MAESTRO_CAPABILITIES,
  REGENTE_VERSION,
  TEAM_MAX_PER_MASTER,
  checkTeamSpec,
  placeTeam,
  type Envelope,
  type TeamProposal,
  type TeamSpec,
  newId,
  type Capability,
  type DaemonInfo,
  type NodeRef,
  type RpcResponse,
  type PortalCommand,
  type UiParamsOf,
  type ResultOf,
  type UiPortal,
  type UiAttachment,
  type UiFolder,
  type UiAutomation,
  type UiCraft,
  type CraftApp,
  type UiDrawing,
  type NodeUsage,
  type NoteImage,
  type UiNote,
  type UiPreset,
  type UiWorkspace,
  WORKSPACE_COLORS,
} from '@regente/protocol';
import {
  CANVAS_SCHEMA_VERSION,
  TEMPLATE_ATTACHMENTS_TOTAL,
  TEMPLATE_ATTACHMENT_MAX,
  TEMPLATE_KIND,
  TEMPLATE_VERSION,
  TemplateFile,
  attachmentDir,
  daemonInfoFile,
  removeNoteFile,
  readCanvas,
  readWorkspaceIndex,
  runDir,
  atomicWrite,
  atomicWriteAsync,
  canvasFile,
  serializeCanvas,
  serializeWorkspaceIndex,
  workspaceDir,
  workspaceIndexFile,
  type SavedNode,
  type SavedLink,
  type SavedRect,
  type SavedViewport,
} from '@regente/storage';
import { createFloor, floorDirty, floorRepo, removeFloor } from './floors.ts';
import { dispatch, type ApiContext, type NodeInfo } from './api/dispatch.ts';
import { RpcServer, defaultSocketPath } from './api/server.ts';
import { TokenRegistry } from './api/tokens.ts';
import { UiServer } from './api/ui-server.ts';
import type { MessageBus } from './bus/bus.ts';
import { StaticDirectory } from './bus/directory.ts';
import { openBus } from './bus/persist.ts';
import { NoteStore } from './notes.ts';
import { PortalBroker, PortalStore, type PortalReply } from './portals.ts';
import { AttachmentStore } from './attachments.ts';
import { FolderStore } from './folders.ts';
import { AutomationStore } from './automations.ts';
import { CraftStore, type CraftCommand, type CraftItem } from './craft/store.ts';
import { CraftInstaller } from './craft/install.ts';
import { CRAFT } from './craft/catalog.ts';
import { PtyManager, type PtySpawner, type SpawnSpec } from './pty/manager.ts';
import type { PtySession } from './pty/session.ts';
import { ShareHost } from './share/host.ts';
import { RemoteShares } from './share/guest.ts';
import { NodeRuntime, type RuntimeTimings } from './state/runtime.ts';
import { SessionUsage } from './usage.ts';
import { agentRulesDir, listAgentMd, MD_MAX_BYTES, mdAllowed, mdKey, newAgentMdPath, type MdEntry, type MdPlace } from './agent-md.ts';
import { TeamBroker, TeamError, type TeamResult } from './team.ts';
import { VaultStore, slug } from './vault.ts';

/**
 * O processo `regented` montado: armazenamento, barramento, PTYs, runtimes,
 * tokens e o servidor RPC. A UI (tarefa 10) e os testes criam nós com `addNode`.
 */

export interface DaemonOptions {
  /** Raiz dos dados (normalmente `~/.regente`). */
  root: string;
  /** Caminho da CLI que os nós recebem em `REGENTE_CLI`. */
  cliPath: string;
  /** De onde a biblioteca de skills baixa (testes: um servidor falso no lugar do GitHub). */
  skillSource?: { github?: GitHubEndpoints; fetch?: typeof fetch };
  /** Apps de criação (H25), para testes: outro "GitHub" e um app falso no lugar do executável. */
  craft?: { github?: string; command?: CraftCommand };
  socketPath?: string;
  humanName?: string;
  spawner?: PtySpawner;
  /** Intervalo do relógio dos runtimes (padrão 100 ms). */
  tickMs?: number;
  timings?: Partial<RuntimeTimings>;
  /** Só nós conectados conversam (PLANO 6.1). O app liga; testes e a demonstração da CLI não. */
  requireConnections?: boolean;
  /** Abre a ponte WebSocket da UI em 127.0.0.1 (porta livre) e a anuncia no `daemon.json`. */
  ui?: boolean;
  /**
   * Workspace inicial, quando ainda não há `workspaces.json` (padrão: um novo a cada execução).
   * Com `persistCanvas`, a lista salva de workspaces e andares manda.
   */
  workspace?: string;
  /** Presets além de `claude-code` e `shell` (ex.: o fakeagent na demonstração). */
  extraPresets?: readonly ExtraPreset[];
  /** Caminho do Claude Code para o preset `claude-code` (padrão: `findClaude()`; `null` desliga o preset). */
  claudePath?: string | null;
  /**
   * H35: ao criar um agente Claude ou Codex, confere se a conta está logada e, se não, o terminal
   * dele faz o login primeiro (abre o navegador). Padrão: ligado, menos com `spawner` (testes).
   */
  checkLogin?: boolean;
  /** H36: modo seguro: sobe sem reabrir os agentes salvos (eles continuam gravados). */
  skipAgents?: boolean;
  /**
   * H47: agente (Claude, Mestre, Codex) ocioso e sem mensagens por este tempo dorme: o processo
   * sai (memória livre) e ele acorda com a mesma conversa quando chega mensagem ou você clica.
   * 0 desliga. H48: desligado por padrão (o agente fica sempre acordado, como antes).
   */
  hibernateAfterMs?: number;
  /** Codex (H22): padrão `findCodex()`; `null` desliga o preset. */
  codexPath?: CodexCommand | null;
  /**
   * Guarda nós, ligações e layout em `workspaces/<ws>/workspace.json` e os recria ao subir
   * (o app liga; testes e a demonstração da CLI não).
   */
  persistCanvas?: boolean;
  /**
   * Marca a pasta de cada agente Claude Code como confiável no `.claude.json` do usuário antes
   * de lançá-lo (C1): criar o agente na pasta já é confiar nela. Só o app liga; testes não.
   */
  trustClaudeFolders?: boolean;
}

/** Espera as mudanças pararem antes de gravar o canvas (arrastar um nó gera dezenas). */
const SAVE_DEBOUNCE_MS = 400;
/** Tamanho de uma nota nova no canvas. */
/** Tamanho de um anexo novo no canvas, pelo tipo. */
const ATTACHMENT_SIZE = {
  image: { w: 360, h: 300 },
  pdf: { w: 440, h: 560 },
  text: { w: 420, h: 340 },
  other: { w: 280, h: 140 },
} as const;
/** Por quanto tempo depois de um comando o agente ainda conta como quem usa o navegador (H10). */
const PORTAL_USER_LINGER_MS = 5000;
/** Tamanho de uma pasta de downloads nova no canvas (H8). */
const FOLDER_SIZE = { w: 300, h: 260 } as const;
const NOTE_W = 280;
const NOTE_H = 240;
/** Como instalar o Codex (aparece no formulário de agente novo). */
const CLAUDE_MISSING =
  'O Claude Code não foi encontrado neste computador. No PowerShell, rode: irm https://claude.ai/install.ps1 | iex — depois rode claude uma vez para entrar com a sua conta. O Regente acha sozinho em alguns segundos; abra este formulário de novo.';
const CODEX_MISSING = 'O Codex não está instalado neste computador. No PowerShell, rode: npm i -g @openai/codex — depois rode codex uma vez para entrar com a sua conta da OpenAI. Então abra este formulário de novo.';
/** Bloco de automação (H21). */
const AUTOMATION_W = 300;
const AUTOMATION_H = 190;
/** Bloco de um app de criação (H27): a tela do app (1280×720) e o cabeçalho, se a janela não mandar outro. */
const CRAFT_W = 1282;
const CRAFT_H = 756;

/** Um tipo de nó que a UI pode criar. */
export interface ExtraPreset {
  preset: UiPreset;
  create(input: { name: string; ws: string; cwd: string }): Pick<AddNodeInput, 'profile' | 'spawn' | 'role' | 'capabilities'>;
}

export class NodeNameTaken extends Error {
  constructor(name: string) {
    super(`já existe um nó ativo chamado ${name} neste workspace`);
    this.name = 'NodeNameTaken';
  }
}

export interface AddNodeInput {
  name: string;
  ws: string;
  preset: string;
  role?: string | null;
  capabilities?: readonly Capability[];
  profile: AgentProfile;
  /** O processo do nó; como função, recebe a identidade já criada (para caminhos por nó). */
  spawn: SpawnSpec | ((ref: NodeRef) => SpawnSpec);
  /** Sessão do Claude Code (para `--resume`). */
  sessionId?: string;
  /** Id de um nó salvo que está sendo recriado (as threads já o conhecem). */
  id?: string;
  model?: string;
  /** H34: esforço de raciocínio. */
  effort?: string;
}

export interface AddClaudeCodeInput {
  id?: string;
  name: string;
  ws: string;
  cwd: string;
  role?: string | null;
  capabilities?: readonly Capability[];
  model?: string;
  /** Padrão: `claude` no PATH ou em `~/.local/bin`. */
  claudePath?: string;
  /** Perfil de conta (`CLAUDE_CONFIG_DIR`, PLANO 5.3). */
  configDir?: string;
  /** Sessão nova com este id (um agente recriado que ainda não conversou mantém o mesmo id). */
  sessionId?: string;
  /** Retoma esta sessão em vez de criar uma. */
  resumeSessionId?: string;
  extraArgs?: readonly string[];
  /** Skills da biblioteca (F2): vão na pasta do agente, passada com `--add-dir`. */
  skills?: readonly string[];
  /** MDs tirados só deste agente (H18). */
  mdExcludes?: readonly string[];
  /** Compactar sozinho a partir deste % (H18); nulo: desligado. */
  autoCompactPct?: number | null;
  /** H32: `mestre` (padrão `claude-code`). */
  preset?: string;
  /** H32: texto a mais no system prompt (a skill do Mestre). */
  systemExtra?: string;
  /** H32: papel e instruções, gravados uma vez em `papel.md`. */
  instructions?: string;
  /** H34: esforço de raciocínio (`--effort`). */
  effort?: string;
  /** H37: preparar antes (instalar o Claude Code se faltar e entrar na conta pelo navegador). */
  setup?: boolean;
}

/** O que recria um agente salvo ou reiniciado: mesmo id e, no Claude, a mesma conversa. */
export interface NodeRestore {
  id: string;
  sessionId?: string;
  /** H34: esforço de raciocínio. */
  effort?: string;
  skills?: string[];
  mdExcludes?: string[];
  autoCompactPct?: number | null;
}

/** Compactar sozinho a partir deste % do contexto, se o agente não disser outro (H18). */
export const AUTO_COMPACT_DEFAULT = 75;
/** Intervalo mínimo entre duas compactações automáticas do mesmo agente. */
const AUTO_COMPACT_GAP_MS = 15 * 60_000;
/** O foco do `/compact`: o que precisa sobreviver para continuar trabalhando com os outros agentes. */
export const COMPACT_FOCUS = '/compact Mantenha decisões, tarefas abertas, combinados com outros agentes e arquivos mexidos; descarte saídas longas de ferramentas.';

/**
 * Item apagado pela UI e guardado para desfazer (H17): tudo para recriar com o mesmo id, mais o
 * lugar e as ligações que tinha.
 */
type TrashEntry = { id: string; layout: SavedRect | undefined; links: SavedLink[] } & (
  | { kind: 'node'; input: UiParamsOf<'node.add'>; restore: { id: string; sessionId?: string; skills?: string[] } }
  | { kind: 'note'; note: UiNote }
  | { kind: 'portal'; portal: UiPortal }
  | { kind: 'attachment'; attachment: UiAttachment }
  | { kind: 'folder'; folder: UiFolder }
  | { kind: 'automation'; automation: UiAutomation }
  | { kind: 'craft'; craft: CraftItem }
);
/** Quantos itens apagados dá para desfazer (os mais antigos saem de vez). */
const TRASH_MAX = 30;
/** Ordem de volta: o navegador antes da pasta dele. */
const TRASH_ORDER = { portal: 0, folder: 1, note: 2, attachment: 3, node: 4, automation: 5, craft: 6 } as const;

/** Agente Claude Code (o Mestre também é um, H32). */
/** Lugar dos agentes criados pelo Mestre (o tamanho padrão de um agente no canvas). */
const TEAM_NODE_W = 560;
const TEAM_NODE_H = 360;

/**
 * H37: o terminal que instala a CLI do agente (aparece no bloco dele, com o andamento). No
 * Windows, PowerShell: Claude Code pelo instalador oficial; Codex pelo npm (com o Node.js pelo
 * winget antes, se faltar).
 */
export function installSpec(kind: 'claude' | 'codex', cwd: string): SpawnSpec {
  if (process.platform !== 'win32') {
    const sh = kind === 'claude' ? 'curl -fsSL https://claude.ai/install.sh | bash' : 'npm install -g @openai/codex';
    return { file: '/bin/sh', args: ['-c', `echo "Instalando (só desta vez)..."; ${sh}`], cwd };
  }
  const ps = join(process.env['SystemRoot'] ?? 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
  const script =
    kind === 'claude'
      ? "Write-Host 'Instalando o Claude Code (só desta vez)...' -ForegroundColor Cyan; irm https://claude.ai/install.ps1 | iex; Write-Host 'Pronto. Agora entre na sua conta pelo navegador.' -ForegroundColor Green"
      : "Write-Host 'Instalando o Codex (só desta vez)...' -ForegroundColor Cyan; " +
        "if (-not (Get-Command npm -ErrorAction SilentlyContinue)) { Write-Host 'Instalando o Node.js...'; winget install -e --id OpenJS.NodeJS.LTS --accept-source-agreements --accept-package-agreements --silent; " +
        "$env:Path = [Environment]::GetEnvironmentVariable('Path','Machine') + ';' + [Environment]::GetEnvironmentVariable('Path','User') }; " +
        "npm install -g @openai/codex; Write-Host 'Pronto. Agora entre na sua conta pelo navegador.' -ForegroundColor Green";
  return { file: existsSync(ps) ? ps : 'powershell.exe', args: ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', script], cwd };
}

const isDir = (d: string): boolean => {
  try {
    return statSync(d).isDirectory();
  } catch {
    return false;
  }
};

export const isClaude = (preset: string | undefined): boolean => preset === 'claude-code' || preset === 'mestre';

/** Papel e instruções de um agente (H32): `agents/<nó>/.claude/rules/papel.md` (o Claude lê como memória). */
const ROLE_FILE = 'papel.md';
const roleText = (role: string, instructions: string) => `# Seu papel neste workspace: ${role}

${instructions.trim()}
`;

export class Daemon {
  readonly root: string;
  readonly socketPath: string;
  readonly directory: StaticDirectory;
  /** Notas do canvas (L6). */
  readonly notes: NoteStore;
  /** Portais (navegadores) do canvas e o caminho dos comandos dos agentes até a janela (C4). */
  readonly portals: PortalStore;
  readonly portalBroker = new PortalBroker();
  /** H32: propostas de equipe do Mestre esperando o humano. */
  readonly team = new TeamBroker((p, spec) => this.applyTeam(p, spec));
  /** H32: cofres por workspace e quem foi criado por qual Mestre. */
  #vaults = new Map<string, VaultStore>();
  #vaultListeners = new Set<(ws: string) => void>();
  #createdBy = new Map<string, string>();
  /** Anexos: arquivos copiados para o workspace (C5). */
  readonly attachments: AttachmentStore;
  /** Pastas de downloads dos navegadores (H8). */
  readonly folders = new FolderStore();
  /** Automações do canvas (H21). */
  readonly automations: AutomationStore;
  /** Apps de criação (H25): FilmCraft e PhotoCraft no canvas. */
  readonly crafts: CraftStore;
  readonly tokens = new TokenRegistry();
  readonly manager: PtyManager;
  /** Compartilhar workspaces seus (C6). */
  readonly shareHost: ShareHost;
  /** Workspaces de outras pessoas em que você entrou (C6). */
  readonly remotes: RemoteShares;
  #opts: DaemonOptions;
  #bus: MessageBus | null = null;
  #server: RpcServer | null = null;
  #nodes = new Map<string, NodeInfo>();
  #nodeListeners = new Set<(info: NodeInfo) => void>();
  #nodeRemovedListeners = new Set<(id: string) => void>();
  #connectionListeners = new Set<(connections: Array<[string, string]>) => void>();
  #layout = new Map<string, SavedRect>();
  /** Por workspace (L7): enquadramento e desenhos. */
  #viewports = new Map<string, SavedViewport>();
  #drawings = new Map<string, UiDrawing[]>();
  #workspaces = new Map<string, UiWorkspace>();
  /** Workspaces remotos (C6): lugar do seu Claude no canvas de outra pessoa; não são listados nem gravados. */
  #foreign = new Map<string, UiWorkspace>();
  #layoutListeners = new Set<(rects: Record<string, SavedRect>, origin: unknown) => void>();
  #drawingListeners = new Set<(ws: string, list: UiDrawing[], origin: unknown) => void>();
  #active: string;
  #workspaceListeners = new Set<(list: UiWorkspace[], active: string) => void>();
  #saveTimer: NodeJS.Timeout | null = null;
  /** Gravações do canvas em curso, em ordem. */
  #saveQueue: Promise<void> = Promise.resolve();
  /** Conteúdo gravado por último em cada arquivo do canvas (só grava o que mudou). */
  #written = new Map<string, string>();
  #restoring = false;
  #stopping = false;
  #ctx: ApiContext | null = null;
  #ui: UiServer | null = null;
  #claudePath: string | null | undefined;
  #timer: NodeJS.Timeout | null = null;
  #ticking = new Set<string>();
  #lastBusTick = 0;
  /** H47: agentes dormindo (processo encerrado, ainda "vivos" para os outros) e os acordando. */
  readonly #hibernated = new Set<string>();
  readonly #waking = new Map<string, Promise<NodeInfo>>();
  #lastHibernateTick = 0;
  /** Contexto e tokens de cada agente Claude Code (D3). */
  #usage = new Map<string, SessionUsage>();
  #lastUsageTick = 0;
  #nodeChangedListeners = new Set<(info: NodeInfo) => void>();
  /** Biblioteca de skills (F2): catálogo, downloads e instalação por agente. */
  readonly skills: SkillLibrary;

  constructor(opts: DaemonOptions) {
    this.#opts = opts;
    this.root = opts.root;
    this.skills = new SkillLibrary(opts.root, opts.skillSource ?? {});
    this.socketPath = opts.socketPath ?? defaultSocketPath(runDir(opts.root));
    this.directory = new StaticDirectory({ requireConnections: opts.requireConnections ?? false });
    this.manager = new PtyManager(opts.spawner ? { spawner: opts.spawner } : {});
    const first = opts.workspace ?? newId('workspace');
    this.#workspaces.set(first, { id: first, name: 'Colmeia', color: 0, folder: null, parent: null, branch: null, worktree: null });
    this.#active = first;
    this.#claudePath = opts.claudePath;
    this.notes = new NoteStore(opts.persistCanvas ? opts.root : null, () => this.#active);
    this.portals = new PortalStore(() => this.#active);
    this.attachments = new AttachmentStore(opts.root, () => this.#active);
    this.shareHost = new ShareHost(this);
    this.remotes = new RemoteShares(this);
    this.automations = new AutomationStore({
      now: () => Date.now(),
      linked: (id) => this.directory.connections().flatMap(([a, b]) => (a === id ? [b] : b === id ? [a] : [])).filter((n) => this.#nodes.has(n)),
      nodeName: (n) => this.#nodes.get(n)?.ref.name ?? null,
      alive: (n) => {
        const info = this.#nodes.get(n);
        return !!info?.runtime && info.runtime.status.state !== 'exited';
      },
      send: (a, to, text, ask) => {
        // Vai como o humano (fala com qualquer agente), com o nome da automação no cabeçalho.
        this.bus.send({ kind: ask ? 'ask' : 'say', from: { kind: 'human', name: this.humanName, via: a.name }, to, text });
      },
    });
    this.automations.onChange((e) => {
      if (e.type === 'removed') {
        const gone = this.directory.connections().filter(([a, b]) => a === e.id || b === e.id);
        for (const [a, b] of gone) this.directory.disconnect(a, b);
        if (gone.length) this.#emitConnections();
        this.#layout.delete(e.id);
      }
      this.#scheduleSave();
    });
    this.crafts = new CraftStore({
      root: opts.root,
      // A pasta do workspace é a que o app pode ler e gravar; sem pasta, uma do Regente.
      folderOf: (ws) => this.#workspaces.get(ws)?.folder || join(opts.root, 'criacao', ws),
      installer: new CraftInstaller({ root: opts.root, ...(opts.craft?.github && { base: opts.craft.github, raw: `${opts.craft.github}/raw` }) }),
      ...(opts.craft?.command && { command: opts.craft.command }),
    });
    this.crafts.onChange((e) => {
      if (e.type === 'removed') {
        const gone = this.directory.connections().filter(([a, b]) => a === e.id || b === e.id);
        for (const [a, b] of gone) this.directory.disconnect(a, b);
        if (gone.length) this.#emitConnections();
        this.#layout.delete(e.id);
      }
      if (e.type !== 'catalog') this.#scheduleSave();
    });
    this.folders.onChange((e) => {
      if (e.type === 'removed') {
        const gone = this.directory.connections().filter(([a, b]) => a === e.id || b === e.id);
        for (const [a, b] of gone) this.directory.disconnect(a, b);
        if (gone.length) this.#emitConnections();
        this.#layout.delete(e.id);
      }
      this.#scheduleSave();
    });
    this.attachments.onChange((e) => {
      if (e.type === 'removed') {
        const gone = this.directory.connections().filter(([a, b]) => a === e.id || b === e.id);
        for (const [a, b] of gone) this.directory.disconnect(a, b);
        if (gone.length) this.#emitConnections();
        this.#layout.delete(e.id);
      }
      this.#scheduleSave();
    });
    this.portals.onChange((e) => {
      if (e.type === 'removed') {
        const gone = this.directory.connections().filter(([a, b]) => a === e.id || b === e.id);
        for (const [a, b] of gone) this.directory.disconnect(a, b);
        if (gone.length) this.#emitConnections();
        this.#layout.delete(e.id);
      }
      this.#scheduleSave();
    });
    this.notes.onChange((e) => {
      // Nota apagada leva junto as ligações dela.
      if (e.type === 'removed') {
        const gone = this.directory.connections().filter(([a, b]) => a === e.id || b === e.id);
        for (const [a, b] of gone) this.directory.disconnect(a, b);
        if (gone.length) this.#emitConnections();
        this.#layout.delete(e.id);
        // Nota apagada (não esquecida): as imagens dela vão junto.
        for (const img of e.note?.images ?? []) rmSync(attachmentDir(this.root, e.note!.ws, img.id), { recursive: true, force: true });
      }
      this.#scheduleSave();
    });
  }

  // ───────────────────────────── imagens nas notas e nos terminais (D4)

  /** Copia (ou grava, se colada) uma imagem para a nota. */
  addNoteImage(input: { note: string; path?: string | undefined; data?: string | undefined; name?: string | undefined }, by = this.humanName): UiNote {
    const note = this.notes.get(input.note);
    if (!note) throw new Error(`nota inexistente: ${input.note}`);
    if (note.images.length >= 100) throw new Error('a nota já tem 100 imagens');
    const name = safeFileName(input.name ?? (input.path ? basename(input.path) : 'imagem.png'));
    if (!/\.(png|jpe?g|gif|webp|bmp|svg)$/i.test(name)) throw new Error('só imagens (png, jpg, gif, webp, bmp, svg)');
    const id = newId('attachment');
    const dir = attachmentDir(this.root, note.ws, id);
    mkdirSync(dir, { recursive: true });
    if (input.path) {
      if (statSync(input.path).size > 25 * 1024 * 1024) throw new Error('imagem grande demais (máximo 25 MB)');
      copyFileSync(input.path, join(dir, name));
    } else if (input.data) writeFileSync(join(dir, name), Buffer.from(input.data, 'base64'));
    else throw new Error('mande o arquivo ou a imagem');
    const images: NoteImage[] = [...note.images, { id, name }];
    return this.notes.setImages(note.id, images, by);
  }

  removeNoteImage(noteId: string, image: string): UiNote {
    const note = this.notes.get(noteId);
    if (!note) throw new Error(`nota inexistente: ${noteId}`);
    if (!note.images.some((i) => i.id === image)) throw new Error('imagem inexistente nesta nota');
    rmSync(attachmentDir(this.root, note.ws, image), { recursive: true, force: true });
    return this.notes.setImages(note.id, note.images.filter((i) => i.id !== image), this.humanName);
  }

  /** Caminho de uma imagem de nota (os agentes a abrem por ele). */
  noteImagePath(note: UiNote, img: NoteImage): string {
    return join(attachmentDir(this.root, note.ws, img.id), img.name);
  }

  /** Imagem colada num terminal: vira arquivo em `run/images/` e o caminho volta para a janela colar. */
  saveImage(data: string, name: string): string {
    const dir = join(runDir(this.root), 'images');
    mkdirSync(dir, { recursive: true });
    const file = join(dir, `${Date.now()}-${safeFileName(name)}`);
    writeFileSync(file, Buffer.from(data, 'base64'));
    return file;
  }

  // ───────────────────────────── contexto e tokens (D3)

  usageOf(nodeId: string): NodeUsage | undefined {
    return this.#usage.get(nodeId)?.value ?? undefined;
  }

  /** Algo do nó mudou fora da máquina de estados (ex.: tokens); a UI e os convidados reenviam o nó. */
  onNodeChanged(listener: (info: NodeInfo) => void): () => void {
    this.#nodeChangedListeners.add(listener);
    return () => this.#nodeChangedListeners.delete(listener);
  }

  #pollUsage(): void {
    for (const info of this.#nodes.values()) {
      if (!isClaude(info.preset) || !info.sessionId || !info.runtime) continue;
      let u = this.#usage.get(info.ref.node);
      if (!u || u.sessionId !== info.sessionId) {
        u = new SessionUsage(info.sessionId);
        this.#usage.set(info.ref.node, u);
      }
      const usage = u;
      void usage
        .poll()
        .then((changed) => {
          // O nó pode ter saído (ou trocado de sessão) durante a leitura.
          if (!changed || this.#stopping || this.#nodes.get(info.ref.node) !== info || this.#usage.get(info.ref.node) !== usage) return;
          this.#autoCompact(info, usage.value);
          for (const l of this.#nodeChangedListeners) l(info);
        })
        .catch(() => {
          // arquivo ocupado; tenta no próximo
        });
    }
  }

  /** Última compactação automática de cada agente (H18). */
  #compactedAt = new Map<string, number>();

  /**
   * Compactar sozinho (H18): contexto no limiar do agente → `/compact` com foco no que importa para
   * continuar com os outros agentes. Vai na fila de comandos, que espera o agente ficar ocioso (sem
   * pergunta pendente nem rascunho seu); no máximo uma vez a cada 15 min por agente.
   */
  #autoCompact(info: NodeInfo, usage: NodeUsage | null, now = Date.now()): boolean {
    const pct = info.autoCompactPct === undefined ? AUTO_COMPACT_DEFAULT : info.autoCompactPct;
    if (pct === null || !usage || !info.runtime) return false;
    if ((usage.context / usage.limit) * 100 < pct) return false;
    const last = this.#compactedAt.get(info.ref.node);
    if (last !== undefined && now - last < AUTO_COMPACT_GAP_MS) return false;
    this.#compactedAt.set(info.ref.node, now);
    info.runtime.command(COMPACT_FOCUS);
    return true;
  }

  /** Para os testes: a regra de compactar sozinho com um uso dado. */
  autoCompactCheck(node: string, usage: NodeUsage, now?: number): boolean {
    const info = this.#nodes.get(node);
    return !!info && this.#autoCompact(info, usage, now);
  }

  /** Quando o agente foi compactado sozinho pela última vez (para a UI mostrar). */
  compactedAt(node: string): number | undefined {
    return this.#compactedAt.get(node);
  }

  get humanName(): string {
    return this.#opts.humanName ?? 'Você';
  }

  /** Endereço da ponte da UI, se ligada e no ar. */
  get uiUrl(): string | null {
    return this.#ui?.url ?? null;
  }

  session(nodeId: string): PtySession | undefined {
    return this.manager.get(nodeId);
  }

  /** Avisa a cada nó criado (a UI assina). */
  onNodeAdded(listener: (info: NodeInfo) => void): () => void {
    this.#nodeListeners.add(listener);
    return () => this.#nodeListeners.delete(listener);
  }

  // ───────────────────────────── conexões (PLANO 6.1; docs/PLANO-LAYOUT-CANVAS.md, L3)

  /**
   * Liga dois nós, ou um agente e uma nota. Com `requireConnections`, só nós ligados conversam
   * (o humano fala com todos); e um agente só lê e escreve as notas ligadas a ele.
   */
  connect(a: string, b: string): Array<[string, string]> {
    if (a === b) throw new Error('um nó não se conecta a si mesmo');
    for (const id of [a, b]) if (!this.#nodes.has(id) && !this.notes.has(id) && !this.portals.has(id) && !this.attachments.has(id) && !this.folders.has(id) && !this.automations.has(id) && !this.crafts.has(id)) throw new Error(`nó inexistente: ${id}`);
    // H21: o bloco de automação liga a agentes, não a notas, navegadores ou outros blocos.
    if ([a, b].some((id) => this.automations.has(id)) && ![a, b].some((id) => this.#nodes.has(id))) throw new Error('a automação liga só a agentes');
    // H25: o app de criação também (é o agente que o usa).
    if ([a, b].some((id) => this.crafts.has(id)) && ![a, b].some((id) => this.#nodes.has(id))) throw new Error('o app de criação liga só a agentes');
    if (this.#wsOf(a) !== this.#wsOf(b)) throw new Error('só dá para ligar itens do mesmo workspace');
    if (!this.directory.connected(a, b)) {
      this.directory.connect(a, b);
      this.#emitConnections();
      this.#scheduleSave();
    }
    return this.directory.connections();
  }

  /** Desliga dois nós. Mensagens já enviadas seguem; as novas entre eles são recusadas. */
  disconnect(a: string, b: string): Array<[string, string]> {
    // Religar um Android avisa o agente de novo (E5).
    this.#announced.delete(`${a}|${b}`);
    this.#announced.delete(`${b}|${a}`);
    if (this.directory.disconnect(a, b)) {
      this.#emitConnections();
      this.#scheduleSave();
    }
    return this.directory.connections();
  }

  connections(): Array<[string, string]> {
    return this.directory.connections();
  }

  /** Líder da ligação entre dois agentes (H20), ou `null` (conversa livre). Arrow: vai como callback. */
  linkLead = (a: string, b: string): string | null => this.directory.lead(a, b);

  /**
   * Modo da ligação entre dois agentes (H20): `lead` manda e o outro obedece; `null` volta à conversa
   * livre. Os dois ficam sabendo no próximo turno (e por mensagem de sistema na hora, se ociosos).
   */
  setLinkLead(a: string, b: string, lead: string | null): Array<[string, string]> {
    if (!this.#nodes.has(a) || !this.#nodes.has(b)) throw new Error('o modo vale só entre dois agentes');
    if (!this.directory.connected(a, b)) throw new Error('os dois não estão ligados');
    if (lead !== null && lead !== a && lead !== b) throw new Error('quem manda tem de ser um dos dois');
    if (this.directory.setLead(a, b, lead)) {
      this.#announceLinkMode(a, b, lead);
      this.#emitConnections();
      this.#scheduleSave();
    }
    return this.directory.connections();
  }

  /** A ligação como é gravada: `[a, b]` ou `[a, b, { lead }]`. */
  #savedLink(a: string, b: string): SavedLink {
    const lead = this.directory.lead(a, b);
    return lead ? [a, b, { lead }] : [a, b];
  }

  #linksOf(id: string): SavedLink[] {
    return this.directory
      .connections()
      .filter(([a, b]) => a === id || b === id)
      .map(([a, b]) => this.#savedLink(a, b));
  }

  /** Religa (desfazer, reinício): a ligação e o modo dela. */
  #relink([a, b, mode]: SavedLink): void {
    try {
      if (!this.#wsOf(a) || !this.#wsOf(b)) return;
      if (!this.directory.connected(a, b)) this.connect(a, b);
      if (mode && this.#nodes.has(a) && this.#nodes.has(b)) this.setLinkLead(a, b, mode.lead);
    } catch {
      // a outra ponta sumiu
    }
  }

  onConnectionsChanged(listener: (connections: Array<[string, string]>) => void): () => void {
    this.#connectionListeners.add(listener);
    return () => this.#connectionListeners.delete(listener);
  }

  #emitConnections(): void {
    const list = this.directory.connections();
    for (const l of this.#connectionListeners) l(list);
  }

  get bus(): MessageBus {
    if (!this.#bus) throw new Error('daemon não iniciado');
    return this.#bus;
  }

  node(id: string): NodeInfo | undefined {
    return this.#nodes.get(id);
  }

  nodes(): NodeInfo[] {
    return [...this.#nodes.values()];
  }

  /** Abre o armazenamento, escuta o pipe e grava `run/daemon.json`. Devolve avisos da leitura. */
  async start(): Promise<string[]> {
    const opened = openBus(this.root, { directory: this.directory });
    this.#bus = opened.bus;
    const ctx: ApiContext = {
      bus: opened.bus,
      directory: this.directory,
      tokens: this.tokens,
      node: (id) => this.#nodes.get(id),
      humanName: this.humanName,
      notes: this.notes,
      portals: this.portals,
      attachments: this.attachments,
      folders: this.folders,
      crafts: this.crafts,
      portalCommand: (portal, command, node) => this.portalCommand(portal, command, node),
      noteImagePath: (note, img) => this.noteImagePath(note, img),
      hookContext: (node, event) => this.#portalNotice(node, event),
      onHook: (node, event, payload) => {
        // Codex (H22): o id da conversa chega no fim de cada resposta; guarda para retomar.
        const info = this.#nodes.get(node);
        const sid = payload['session_id'];
        if (event === 'Stop' && info?.preset === 'codex' && typeof sid === 'string' && sid && info.sessionId !== sid) {
          info.sessionId = sid;
          this.#scheduleSave();
        }
      },
      androidGuide: (node) => androidGuide(node ? this.#modelOf(node) : null),
      androidIntro: (node) => {
        // Claude Code tem a skill `regente:android`; as outras CLIs recebem o guia uma vez.
        if (isClaude(this.#nodes.get(node)?.preset) || this.#guided.has(node)) return null;
        this.#guided.add(node);
        return androidGuide(this.#modelOf(node));
      },
      proposeTeam: (master, spec, timeoutMs) => this.proposeTeam(master.ref.node, spec, timeoutMs),
      teamShow: (master) => this.teamShow(master.ref.node),
      vault: (ws) => this.vault(ws),
      onReplySummary: (corr, summary, by) => this.#conversationSummary(corr, summary, by),
      browserGuide: (node) => browserGuide(node ? this.#modelOf(node) : null),
      browserIntro: (node) => {
        if (isClaude(this.#nodes.get(node)?.preset) || this.#guided.has(`browser|${node}`)) return null;
        this.#guided.add(`browser|${node}`);
        return browserGuide(this.#modelOf(node));
      },
    };
    this.#ctx = ctx;
    // H32: cada resposta vira uma linha no resumo da conversa, no cofre do workspace.
    opened.bus.onEvent((e) => {
      if (e.type === 'message' && e.message.kind === 'reply') this.#conversationLine(e.message);
      // H47: mensagem para um agente dormindo: ele acorda e recebe quando estiver pronto.
      if (e.type === 'message' && e.message.to.kind === 'node' && this.#hibernated.has(e.message.to.node)) {
        void this.wakeNode(e.message.to.node).catch((err: unknown) => console.error('regented: não consegui acordar o agente:', err));
      }
    });
    this.#server = new RpcServer(this.socketPath, (raw) => dispatch(ctx, raw));
    mkdirSync(runDir(this.root), { recursive: true });
    await this.#server.listen();
    if (this.#opts.ui) {
      this.#ui = new UiServer(this);
      await this.#ui.listen();
    }

    const info: DaemonInfo = {
      v: 1,
      pid: process.pid,
      sock: this.socketPath,
      token: this.tokens.humanToken,
      version: REGENTE_VERSION,
      started_at: new Date().toISOString(),
      ...(this.#ui && { ui: { url: this.#ui.url, token: this.#ui.token } }),
    };
    writeFileSync(daemonInfoFile(this.root), JSON.stringify(info, null, 2) + '\n', { mode: 0o600 });

    this.#timer = setInterval(() => this.#tick(), this.#opts.tickMs ?? 100);
    const warnings = [...opened.warnings];
    if (this.#opts.persistCanvas) warnings.push(...this.#restoreCanvas());
    return warnings;
  }

  // ───────────────────────────── canvas salvo (docs/PLANO-LAYOUT-CANVAS.md, L4)

  /** Posição e tamanho dos nós e o enquadramento de cada workspace, como a UI os deixou. */
  layout(): { nodes: Record<string, SavedRect>; viewports: Record<string, SavedViewport> } {
    return { nodes: Object.fromEntries(this.#layout), viewports: Object.fromEntries(this.#viewports) };
  }

  /** Nota nova na posição dada (pedido da UI). */
  addNote(input: { ws?: string | undefined; title?: string | undefined; x: number; y: number; w?: number | undefined; h?: number | undefined }): UiNote {
    const ws = this.#workspace(input.ws).id;
    const note = this.notes.add({ ws, ...(input.title && { title: input.title }), by: this.humanName });
    this.#layout.set(note.id, { x: input.x, y: input.y, w: input.w ?? NOTE_W, h: input.h ?? NOTE_H });
    this.#scheduleSave();
    return note;
  }

  /** Automação nova no ponto dado (pedido da UI, H21): desligada, para configurar. */
  addAutomation(input: { ws?: string | undefined; x: number; y: number }): UiAutomation {
    const ws = this.#workspace(input.ws).id;
    const a = this.automations.add(ws);
    this.#layout.set(a.id, { x: input.x, y: input.y, w: AUTOMATION_W, h: AUTOMATION_H });
    this.#scheduleSave();
    return a;
  }

  /** App de criação instalado no ponto dado (pedido da UI, H25). */
  addCraft(input: { ws?: string | undefined; app: CraftApp; x: number; y: number; w?: number | undefined; h?: number | undefined }): UiCraft {
    const ws = this.#workspace(input.ws).id;
    const c = this.crafts.add({ ws, app: input.app });
    // A janela manda o tamanho mínimo do app na escala da tela dela (H27).
    this.#layout.set(c.id, { x: input.x, y: input.y, w: input.w ?? CRAFT_W, h: input.h ?? CRAFT_H });
    this.#scheduleSave();
    return c;
  }

  /** Portal novo no retângulo dado (pedido da UI, C4). */
  addPortal(input: UiParamsOf<'portal.add'>): UiPortal {
    const ws = this.#workspace(input.ws).id;
    const portal = this.portals.add({ ws, ...(input.url && { url: input.url }), ...(input.device && { device: input.device }), ...(input.avd && { avd: input.avd }) });
    this.#layout.set(portal.id, { x: input.x, y: input.y, w: input.w, h: input.h });
    this.#scheduleSave();
    return portal;
  }

  /**
   * Comando de um agente num portal: vai à janela, que navega/lê/clica e responde. A captura
   * de tela volta como PNG em base64 e vira arquivo em `run/portal-shots/`; o agente recebe o caminho.
   */
  /** Agentes que já receberam o guia do Android (E5; só os sem skill). */
  #guided = new Set<string>();
  /** Pares agente|Android já avisados (E5). */
  #announced = new Set<string>();

  /** Modelo do agente: o que o registro da conversa mostra (D3) ou o pedido na criação. */
  #modelOf(node: string): string | null {
    return this.usageOf(node)?.model ?? this.#nodes.get(node)?.model ?? null;
  }

  /**
   * Aviso curto dos Androids ligados ao agente desde o último prompt (E5). Vai pelo hook
   * `UserPromptSubmit`/`SessionStart` como contexto extra: o agente fica sabendo sem um turno novo.
   */
  #portalNotice(node: string, event: string): string | null {
    if (event !== 'UserPromptSubmit' && event !== 'SessionStart') return null;
    const link = this.#linkNotices.get(node);
    this.#linkNotices.delete(node);
    const fresh = this.portals.all().filter((p) => this.directory.connected(node, p.id) && !this.#announced.has(`${node}|${p.id}`));
    for (const p of fresh) this.#announced.add(`${node}|${p.id}`);
    const androids = fresh.filter((p) => p.device === 'android').map((p) => p.title);
    const browsers = fresh.filter((p) => p.device !== 'android').map((p) => p.title);
    // H25: apps de criação recém-ligados (as ferramentas chegam pelo MCP do Regente).
    const crafts = this.crafts.all().filter((c) => this.directory.connected(node, c.id) && !this.#announced.has(`${node}|${c.id}`));
    for (const c of crafts) this.#announced.add(`${node}|${c.id}`);
    const out = [
      link ? [...link.values()].join('\n') : '',
      androids.length ? androidConnectedNotice(androids) : '',
      browsers.length ? browserConnectedNotice(browsers) : '',
      crafts.length ? craftConnectedNotice(crafts.map((c) => CRAFT[c.app].title)) : '',
    ]
      .filter(Boolean)
      .join('\n');
    return out || null;
  }

  /** Avisos de modo de ligação ainda não entregues (H20): nó → (outro nó → texto). */
  #linkNotices = new Map<string, Map<string, string>>();

  /** Os dois agentes ficam sabendo do modo novo no próximo prompt (contexto do hook). */
  #announceLinkMode(a: string, b: string, lead: string | null): void {
    const name = (id: string) => this.#nodes.get(id)?.ref.name ?? id;
    const set = (node: string, other: string, text: string) => {
      const m = this.#linkNotices.get(node) ?? new Map<string, string>();
      m.set(other, text);
      this.#linkNotices.set(node, m);
    };
    for (const [me, other] of [
      [a, b],
      [b, a],
    ] as const) {
      set(me, other, linkModeNotice(lead === null ? 'peer' : lead === me ? 'lead' : 'follow', name(other)));
    }
  }

  /**
   * Agente usando cada navegador agora (H10): a pasta de downloads criada durante o comando dele
   * nasce ligada a ele também.
   */
  #portalUsers = new Map<string, { node: string }>();

  async portalCommand(portal: string, command: PortalCommand, node?: string | null): Promise<PortalReply> {
    const user = node ? { node } : null;
    if (user) this.#portalUsers.set(portal, user);
    let reply: PortalReply;
    try {
      // Roteiros (Android e navegador) podem esperar textos (`wait`), ligar o aparelho ou carregar páginas.
      reply = await this.portalBroker.request(portal, command, command.cmd === 'android' ? 180_000 : command.cmd === 'browser' ? 120_000 : 30_000);
    } finally {
      // Fica uns segundos depois: um clique que baixa pode terminar antes de a janela criar a pasta.
      if (user) setTimeout(() => this.#portalUsers.get(portal) === user && this.#portalUsers.delete(portal), PORTAL_USER_LINGER_MS).unref?.();
    }
    const save = (b64: string) => {
      const dir = join(runDir(this.root), 'portal-shots');
      mkdirSync(dir, { recursive: true });
      // O Android manda a captura reduzida em JPEG (E3); o navegador, em PNG.
      const file = join(dir, `${portal}-${Date.now()}-${++this.#shots}.${b64.startsWith('/9j/') ? 'jpg' : 'png'}`);
      writeFileSync(file, Buffer.from(b64, 'base64'));
      return file;
    };
    // Capturas dentro da saída de um roteiro do Android viram arquivos; o agente recebe o caminho.
    if (command.cmd === 'android' || command.cmd === 'browser') return { ...reply, output: reply.output.replace(/\[\[regente-image:([A-Za-z0-9+/=]+)\]\]/g, (_, b64: string) => save(b64)) };
    if (command.cmd !== 'screenshot' || !reply.ok) return reply;
    return { ok: true, output: save(reply.output) };
  }

  #shots = 0;

  /** Anexa um arquivo do computador ao workspace (C5), no ponto dado, com um tamanho pelo tipo. */
  addAttachment(input: { ws?: string | undefined; path: string; x: number; y: number }): UiAttachment {
    const ws = this.#workspace(input.ws).id;
    const a = this.attachments.add({ ws, path: input.path });
    this.#layout.set(a.id, { x: input.x, y: input.y, ...ATTACHMENT_SIZE[a.kind] });
    this.#scheduleSave();
    return a;
  }

  /**
   * Pasta de downloads de um navegador (H8), escolhida no primeiro download dele; aparece no ponto
   * dado. Se o navegador já tinha uma, ela é trocada (no mesmo lugar).
   */
  addFolder(input: { portal: string; path: string; x: number; y: number }): UiFolder {
    const portal = this.portals.get(input.portal);
    if (!portal) throw new Error(`navegador inexistente: ${input.portal}`);
    const old = this.folders.ofPortal(portal.id);
    const at = (old && this.#layout.get(old.id)) ?? { x: input.x, y: input.y, ...FOLDER_SIZE };
    const f = this.folders.add({ ws: portal.ws, portal: portal.id, path: input.path });
    this.#layout.set(f.id, at);
    // Nasce ligada à origem (H10): o navegador e, se um agente estava usando ele, o agente.
    this.#tryConnect(f.id, portal.id);
    const user = this.#portalUsers.get(portal.id);
    if (user) this.#tryConnect(f.id, user.node);
    this.#scheduleSave();
    return f;
  }

  #tryConnect(a: string, b: string): void {
    try {
      if (!this.directory.connected(a, b)) this.connect(a, b);
    } catch {
      // agente removido ou de outro workspace: sem ligação
    }
  }

  /** Desenhos por workspace. */
  drawings(): Record<string, UiDrawing[]> {
    return Object.fromEntries(this.#drawings);
  }

  /**
   * A UI manda a lista inteira de desenhos de um workspace quando ela para de mudar. Quem mandou
   * (`origin`) não recebe o aviso de volta; os outros (outra janela, convidados) recebem.
   */
  setDrawings(list: UiDrawing[], ws?: string, origin?: unknown): void {
    const id = this.#workspace(ws).id;
    this.#drawings.set(id, list);
    for (const l of this.#drawingListeners) l(id, list, origin);
    this.#scheduleSave();
  }

  onDrawingsChanged(listener: (ws: string, list: UiDrawing[], origin: unknown) => void): () => void {
    this.#drawingListeners.add(listener);
    return () => this.#drawingListeners.delete(listener);
  }

  /**
   * A UI manda o layout quando ele para de mudar. Ids desconhecidos são ignorados. Os que mudaram
   * de fato são avisados a quem escuta (menos `origin`): é o canvas ao vivo do compartilhamento (C6).
   */
  setLayout(nodes: ReadonlyArray<{ node: string } & SavedRect>, viewport: SavedViewport | null, ws?: string, origin?: unknown): void {
    const changed: Record<string, SavedRect> = {};
    for (const n of nodes) {
      if (!this.#nodes.has(n.node) && !this.notes.has(n.node) && !this.portals.has(n.node) && !this.attachments.has(n.node) && !this.folders.has(n.node) && !this.automations.has(n.node) && !this.crafts.has(n.node)) continue;
      const old = this.#layout.get(n.node);
      if (old && old.x === n.x && old.y === n.y && old.w === n.w && old.h === n.h) continue;
      const r = { x: n.x, y: n.y, w: n.w, h: n.h };
      this.#layout.set(n.node, r);
      changed[n.node] = r;
    }
    if (viewport) this.#viewports.set(this.#workspace(ws).id, viewport);
    if (Object.keys(changed).length) for (const l of this.#layoutListeners) l(changed, origin);
    this.#scheduleSave();
  }

  onLayoutChanged(listener: (rects: Record<string, SavedRect>, origin: unknown) => void): () => void {
    this.#layoutListeners.add(listener);
    return () => this.#layoutListeners.delete(listener);
  }

  /** Posição salva de um item. */
  rectOf(id: string): SavedRect | undefined {
    return this.#layout.get(id);
  }

  /** Guarda a posição de um item sem avisar ninguém (cópia local do canvas remoto, C6). */
  setRect(id: string, r: SavedRect): void {
    this.#layout.set(id, r);
  }

  // ───────────────────────────── workspaces e andares (docs/PLANO-LAYOUT-CANVAS.md, L7)

  /** Workspaces e andares, na ordem de criação. */
  workspaces(): UiWorkspace[] {
    return [...this.#workspaces.values()];
  }

  /** O workspace aberto na janela (e onde a UI cria nós quando não diz outro). */
  get workspace(): string {
    return this.#active;
  }

  onWorkspacesChanged(listener: (list: UiWorkspace[], active: string) => void): () => void {
    this.#workspaceListeners.add(listener);
    return () => this.#workspaceListeners.delete(listener);
  }

  openWorkspace(ws: string): void {
    const w = this.#workspace(ws);
    if (this.#active === w.id) return;
    this.#active = w.id;
    this.#workspacesChanged();
  }

  /** Workspace novo (sem `parent`; um andar é `addFloor`). */
  addWorkspace(input: { name: string; folder?: string | undefined; parent?: undefined }): UiWorkspace {
    const id = newId('workspace');
    const top = this.workspaces().filter((w) => !w.parent).length;
    return this.#addWorkspace({ id, name: input.name.trim(), color: top % WORKSPACE_COLORS, folder: input.folder?.trim() || null, parent: null, branch: null, worktree: null });
  }

  /**
   * Andar novo: worktree do git em `<raiz>/floors/<id>`, num branch novo a partir do commit
   * atual da pasta do projeto do pai. O git roda sem bloquear o daemon.
   */
  async addFloor(input: { name: string; parent: string }): Promise<UiWorkspace> {
    const id = newId('workspace');
    const name = input.name.trim();
    const parent = this.#workspace(input.parent);
    if (parent.parent) throw new Error('um andar não tem andares; crie o andar no workspace principal');
    if (!parent.folder) throw new Error(`defina a pasta do projeto de ${parent.name} antes de criar um andar`);
    const path = join(this.root, 'floors', id);
    const floor = await createFloor(parent.folder, path, name);
    if (!this.#workspaces.has(parent.id)) {
      await removeFloor(parent.folder, path).catch(() => {});
      throw new Error(`o workspace ${parent.name} foi removido enquanto o andar era criado`);
    }
    return this.#addWorkspace({ id, name, color: parent.color, folder: floor.folder, parent: parent.id, branch: floor.branch, worktree: path });
  }

  #addWorkspace(ws: UiWorkspace): UiWorkspace {
    const id = ws.id;
    this.#workspaces.set(id, ws);
    this.#active = id;
    this.#workspacesChanged();
    return ws;
  }

  updateWorkspace(ws: string, patch: { name?: string | undefined; color?: number | undefined; folder?: string | null | undefined }): UiWorkspace {
    const old = this.#workspace(ws);
    if (patch.folder !== undefined && old.parent) throw new Error('a pasta de um andar é o worktree dele');
    const next: UiWorkspace = {
      ...old,
      ...(patch.name?.trim() && { name: patch.name.trim() }),
      ...(patch.color !== undefined && { color: patch.color }),
      ...(patch.folder !== undefined && { folder: patch.folder?.trim() || null }),
    };
    this.#workspaces.set(ws, next);
    this.#workspacesChanged();
    return next;
  }

  /**
   * Remove um workspace: encerra os agentes dele e o tira da lista. Os arquivos (conversas,
   * notas, canvas) ficam no disco. Num andar, remove também o worktree; o branch fica, e um
   * andar com mudanças não salvas no git é recusado (para não perder trabalho).
   */
  async removeWorkspace(ws: string): Promise<{ warning?: string }> {
    const w = this.#workspace(ws);
    if (this.#workspaces.size === 1) throw new Error('é o único workspace');
    if (!w.parent && this.workspaces().some((x) => x.parent === w.id)) throw new Error(`remova os andares de ${w.name} antes`);
    if (w.worktree && (await floorDirty(w.worktree))) {
      throw new Error(`o andar ${w.name} tem mudanças não salvas no git (${w.worktree}); faça commit ou descarte antes de remover`);
    }
    const repo = w.worktree ? await floorRepo(w.worktree, this.#workspaces.get(w.parent ?? '')?.folder ?? null) : null;
    // O workspace pode ter sido removido durante o git.
    if (!this.#workspaces.has(ws)) return {};

    const nodes = this.nodes().filter((n) => n.ref.ws === ws);
    for (const n of nodes) n.dismissed = true;
    await Promise.all(nodes.map((n) => this.manager.get(n.ref.node)?.kill().catch(() => {})));
    const ids = new Set([...nodes.map((n) => n.ref.node), ...this.notes.of(ws).map((n) => n.id)]);
    for (const note of this.notes.of(ws)) this.notes.forget(note.id);
    for (const p of this.portals.of(ws)) {
      ids.add(p.id);
      this.portals.remove(p.id);
    }
    for (const a of this.attachments.of(ws)) {
      ids.add(a.id);
      this.attachments.forget(a.id);
    }
    for (const f of this.folders.of(ws)) {
      ids.add(f.id);
      this.folders.remove(f.id);
    }
    for (const a of this.automations.of(ws)) {
      ids.add(a.id);
      this.automations.remove(a.id);
    }
    for (const c of this.crafts.of(ws)) {
      ids.add(c.id);
      this.crafts.remove(c.id);
    }
    for (const [a, b] of this.directory.connections()) if (ids.has(a) || ids.has(b)) this.directory.disconnect(a, b);
    this.#emitConnections();
    for (const id of ids) this.#layout.delete(id);
    this.#viewports.delete(ws);
    this.#drawings.delete(ws);
    this.#workspaces.delete(ws);
    if (this.#active === ws) this.#active = w.parent ?? this.workspaces()[0]!.id;
    this.#workspacesChanged();

    if (w.worktree && repo) {
      try {
        await removeFloor(repo, w.worktree);
      } catch (e) {
        return { warning: `o andar saiu da lista, mas o worktree ficou em ${w.worktree}: ${e instanceof Error ? e.message : String(e)}` };
      }
    }
    return {};
  }

  // ───────────────────────────── modelo de workspace (C3)

  /**
   * O workspace como modelo para outra pessoa: agentes (nome, tipo, modelo, lugar), notas com o
   * texto, ligações, desenhos e enquadramento. Sem pastas, sessões, conversas, tokens ou ids.
   * Agentes parados ou externos (sem terminal) ficam de fora.
   */
  exportWorkspace(ws: string): TemplateFile {
    const w = this.#workspace(ws);
    const refs = new Map<string, string>();
    const agents = this.nodes()
      .filter((n) => n.ref.ws === w.id && n.runtime && !n.dismissed)
      .map((n, i) => {
        const ref = `a${i + 1}`;
        refs.set(n.ref.node, ref);
        const layout = this.#layout.get(n.ref.node);
        return { ref, name: n.ref.name, preset: n.preset, ...(n.model && { model: n.model }), ...(layout && { layout }), ...(n.skills?.length && { skills: n.skills }) };
      });
    const notes = this.notes.of(w.id).map((n, i) => {
      const ref = `n${i + 1}`;
      refs.set(n.id, ref);
      const layout = this.#layout.get(n.id);
      return { ref, title: n.title, text: n.text, ...(layout && { layout }) };
    });
    const portals = this.portals.of(w.id).map((p, i) => {
      const ref = `p${i + 1}`;
      refs.set(p.id, ref);
      const layout = this.#layout.get(p.id);
      return { ref, title: p.title, url: p.url, device: p.device, landscape: p.landscape, ...(layout && { layout }) };
    });
    // Anexos pequenos vão embutidos (até 1 MB cada, 3 MB no total); os outros ficam de fora.
    let total = 0;
    const attachments = this.attachments
      .of(w.id)
      .filter((a) => a.size <= TEMPLATE_ATTACHMENT_MAX && (total += a.size) <= TEMPLATE_ATTACHMENTS_TOTAL)
      .map((a, i) => {
        const ref = `f${i + 1}`;
        refs.set(a.id, ref);
        const layout = this.#layout.get(a.id);
        return { ref, name: a.name, kind: a.kind, data: readFileSync(this.attachments.pathOf(a)).toString('base64'), ...(layout && { layout }) };
      });
    const connections = this.directory
      .connections()
      .filter(([a, b]) => refs.has(a) && refs.has(b))
      .map(([a, b]): TemplateFile['connections'][number] => {
        const lead = this.directory.lead(a, b);
        return lead ? [refs.get(a)!, refs.get(b)!, { lead: refs.get(lead)! }] : [refs.get(a)!, refs.get(b)!];
      });
    return {
      kind: TEMPLATE_KIND,
      v: TEMPLATE_VERSION,
      name: w.name,
      color: w.color,
      agents,
      notes,
      portals,
      attachments,
      connections,
      drawings: this.#drawings.get(w.id) ?? [],
      viewport: this.#viewports.get(w.id) ?? null,
    };
  }

  /**
   * Cria um workspace novo a partir de um modelo: agentes novos (com o Claude Code e a pasta de
   * quem importa), notas, ligações, desenhos e enquadramento. Agente de um tipo que não existe
   * aqui (ex.: Claude Code não instalado) vira aviso, e o resto entra.
   */
  importWorkspace(template: TemplateFile, opts: { name?: string | undefined; folder?: string | undefined } = {}): { workspace: UiWorkspace; warnings: string[] } {
    const t = TemplateFile.parse(template);
    const w = this.addWorkspace({ name: opts.name?.trim() || t.name, ...(opts.folder?.trim() && { folder: opts.folder.trim() }) });
    const ws = this.updateWorkspace(w.id, { color: t.color });
    const ids = new Map<string, string>();
    const warnings: string[] = [];
    for (const a of t.agents) {
      try {
        const info = this.addFromPreset({ ws: ws.id, preset: a.preset, name: a.name, ...(a.model && { model: a.model }) });
        ids.set(a.ref, info.ref.node);
        if (a.layout) this.#layout.set(info.ref.node, a.layout);
        // Skills (F2): as que esta biblioteca conhece; baixam em segundo plano.
        const known = (a.skills ?? []).filter((id) => this.skills.get(id));
        if (known.length < (a.skills ?? []).length) warnings.push(`${a.name}: ${(a.skills ?? []).length - known.length} skill(s) do modelo não estão na sua biblioteca`);
        if (known.length && isClaude(info.preset)) void this.setNodeSkills(info.ref.node, known).catch((e: unknown) => console.error(`regented: skills de ${a.name}:`, e));
      } catch (e) {
        warnings.push(`não criei ${a.name}: ${e instanceof Error ? e.message : String(e)}`);
      }
    }
    for (const n of t.notes) {
      const note = this.notes.add({ ws: ws.id, title: n.title, text: n.text, by: null });
      ids.set(n.ref, note.id);
      if (n.layout) this.#layout.set(note.id, n.layout);
    }
    for (const p of t.portals) {
      const portal = this.portals.add({ ws: ws.id, url: p.url, device: p.device, title: p.title });
      if (p.landscape) this.portals.update(portal.id, { landscape: true });
      ids.set(p.ref, portal.id);
      if (p.layout) this.#layout.set(portal.id, p.layout);
    }
    for (const f of t.attachments) {
      const a = this.attachments.addData({ ws: ws.id, name: f.name, data: Buffer.from(f.data, 'base64') });
      ids.set(f.ref, a.id);
      if (f.layout) this.#layout.set(a.id, f.layout);
    }
    for (const [a, b, mode] of t.connections) {
      const [x, y] = [ids.get(a), ids.get(b)];
      if (!x || !y || x === y) continue;
      this.directory.connect(x, y);
      const lead = mode && ids.get(mode.lead);
      if (lead) this.directory.setLead(x, y, lead);
    }
    this.#emitConnections();
    if (t.drawings.length) this.#drawings.set(ws.id, t.drawings);
    if (t.viewport) this.#viewports.set(ws.id, t.viewport);
    this.#scheduleSave();
    return { workspace: ws, warnings };
  }

  #workspace(ws: string | undefined): UiWorkspace {
    const w = this.#workspaces.get(ws ?? this.#active) ?? (ws ? this.#foreign.get(ws) : undefined);
    if (!w) throw new Error(`workspace inexistente: ${ws}`);
    return w;
  }

  /** Workspace (por id) entre os seus e os remotos. */
  workspaceOf(ws: string): UiWorkspace | undefined {
    return this.#workspaces.get(ws) ?? this.#foreign.get(ws);
  }

  /** Workspace remoto (C6): aceita o seu Claude e posições, mas não aparece na lista nem é gravado. */
  addForeignWorkspace(w: UiWorkspace): void {
    if (this.#workspaces.has(w.id)) throw new Error('esse workspace já é seu (o convite é deste próprio Regente)');
    this.#foreign.set(w.id, w);
  }

  removeForeignWorkspace(ws: string): void {
    this.#foreign.delete(ws);
    this.#viewports.delete(ws);
    this.#drawings.delete(ws);
  }

  isForeign(ws: string): boolean {
    return this.#foreign.has(ws);
  }

  /** Workspace de um nó, nota, portal ou anexo. */
  wsOf(id: string): string | undefined {
    return this.#wsOf(id);
  }

  /** Workspace de um nó ou nota. */
  #wsOf(id: string): string | undefined {
    return this.#nodes.get(id)?.ref.ws ?? this.notes.get(id)?.ws ?? this.portals.get(id)?.ws ?? this.attachments.get(id)?.ws ?? this.folders.get(id)?.ws ?? this.automations.get(id)?.ws ?? this.crafts.get(id)?.ws;
  }

  #workspacesChanged(): void {
    const list = this.workspaces();
    for (const l of this.#workspaceListeners) l(list, this.#active);
    this.#scheduleSave();
  }

  #restoreCanvas(): string[] {
    const warnings: string[] = [];
    const { index, warning: indexWarning } = readWorkspaceIndex(this.root);
    if (indexWarning) warnings.push(indexWarning);
    if (index) {
      this.#workspaces = new Map(index.workspaces.map((w) => [w.id, w]));
      this.#active = index.active;
    }
    this.#restoring = true;
    try {
      for (const ws of this.#workspaces.keys()) warnings.push(...this.#restoreWorkspace(ws));
    } finally {
      this.#restoring = false;
    }
    return warnings;
  }

  #restoreWorkspace(ws: string): string[] {
    const { canvas, warning } = readCanvas(this.root, ws);
    const warnings = warning ? [warning] : [];
    if (!canvas) return warnings;
    if (this.#opts.skipAgents && canvas.nodes.length) warnings.push(`modo seguro: ${canvas.nodes.length} agente(s) não foram reabertos`);
    for (const n of this.#opts.skipAgents ? [] : canvas.nodes) {
      try {
        this.addFromPreset(
          { ws, preset: n.preset, name: n.name, ...(n.cwd && { cwd: n.cwd }), ...(n.model && { model: n.model }) },
          { id: n.id, ...(n.effort && { effort: n.effort }), ...(n.sessionId && { sessionId: n.sessionId }), ...(n.skills && { skills: n.skills }), ...(n.mdExcludes && { mdExcludes: n.mdExcludes }), ...(n.autoCompactPct !== undefined && { autoCompactPct: n.autoCompactPct }) },
        );
        if (n.layout) this.#layout.set(n.id, n.layout);
      } catch (e) {
        warnings.push(`não recriei ${n.name}: ${e instanceof Error ? e.message : String(e)}`);
      }
    }
    for (const n of canvas.notes) {
      this.notes.restore(n.id, n.title, ws, n.images ?? []);
      if (n.layout) this.#layout.set(n.id, n.layout);
    }
    for (const p of canvas.portals) {
      const { layout, ...rest } = p;
      this.portals.restore({ ...rest, ws });
      if (layout) this.#layout.set(p.id, layout);
    }
    for (const at of canvas.attachments) {
      const { layout, ...rest } = at;
      this.attachments.restore({ ...rest, ws });
      if (layout) this.#layout.set(at.id, layout);
    }
    for (const f of canvas.folders) {
      const { layout, ...rest } = f;
      this.folders.restore({ ...rest, ws });
      if (layout) this.#layout.set(f.id, layout);
    }
    for (const a of canvas.automations) {
      this.automations.restore(a, ws);
      if (a.layout) this.#layout.set(a.id, a.layout);
    }
    for (const c of canvas.crafts) {
      this.crafts.restore({ id: c.id, ws, app: c.app, project: c.project });
      if (c.layout) this.#layout.set(c.id, c.layout);
    }
    const known = (id: string) => this.#wsOf(id) === ws;
    for (const [a, b, mode] of canvas.connections) {
      if (!known(a) || !known(b)) continue;
      this.directory.connect(a, b);
      if (mode) this.directory.setLead(a, b, mode.lead);
    }
    if (canvas.viewport) this.#viewports.set(ws, canvas.viewport);
    if (canvas.drawings.length) this.#drawings.set(ws, canvas.drawings);
    return warnings;
  }

  #scheduleSave(): void {
    if (!this.#opts.persistCanvas || this.#restoring || this.#stopping) return;
    if (this.#saveTimer) clearTimeout(this.#saveTimer);
    this.#saveTimer = setTimeout(() => {
      this.#saveTimer = null;
      this.#saveNow();
    }, SAVE_DEBOUNCE_MS);
  }

  /**
   * Grava o canvas sem bloquear o daemon: monta o conteúdo agora e escreve só os arquivos que
   * mudaram desde a última gravação, um depois do outro (`#saveQueue` mantém a ordem). `stop()`
   * espera a fila e grava o que faltar de forma síncrona.
   */
  #saveNow(): void {
    const files = this.#changedFiles();
    if (!files?.length) return;
    this.#saveQueue = this.#saveQueue
      .then(async () => {
        for (const [file, data] of files) {
          await atomicWriteAsync(file, data);
          this.#written.set(file, data);
        }
      })
      .catch((e: unknown) => console.error('regented: não consegui gravar o canvas:', e));
  }

  #saveNowSync(): void {
    try {
      for (const [file, data] of this.#changedFiles() ?? []) {
        atomicWrite(file, data);
        this.#written.set(file, data);
      }
    } catch (e) {
      console.error('regented: não consegui gravar o canvas:', e);
    }
  }

  /** Arquivos do canvas (índice e um por workspace) cujo conteúdo difere do último gravado. */
  #changedFiles(): Array<[string, string]> | null {
    if (!this.#opts.persistCanvas) return null;
    try {
      const files: Array<[string, string]> = [[workspaceIndexFile(this.root), serializeWorkspaceIndex({ v: 1, active: this.#active, workspaces: this.workspaces() })]];
      for (const ws of this.#workspaces.keys()) files.push([canvasFile(this.root, ws), this.#serializeWorkspace(ws)]);
      return files.filter(([file, data]) => this.#written.get(file) !== data);
    } catch (e) {
      console.error('regented: não consegui gravar o canvas:', e);
      return null;
    }
  }

  #serializeWorkspace(ws: string): string {
    const nodes: SavedNode[] = [];
    for (const info of this.#nodes.values()) {
      if (!info.runtime || info.dismissed || info.ref.ws !== ws) continue;
      const layout = this.#layout.get(info.ref.node);
      nodes.push({
        id: info.ref.node,
        name: info.ref.name,
        preset: info.preset,
        cwd: info.cwd ?? null,
        ...(info.model && { model: info.model }),
        ...(info.effort && { effort: info.effort as 'low' }),
        ...(info.sessionId && { sessionId: info.sessionId }),
        ...(layout && { layout }),
        ...(info.skills?.length && { skills: info.skills }),
        ...(info.mdExcludes?.length && { mdExcludes: info.mdExcludes }),
        ...(info.autoCompactPct !== undefined && { autoCompactPct: info.autoCompactPct }),
      });
    }
    const notes = this.notes.of(ws).map((n) => {
      const layout = this.#layout.get(n.id);
      return { id: n.id, title: n.title, ...(layout && { layout }), ...(n.images.length && { images: n.images }) };
    });
    const portals = this.portals.of(ws).map(({ ws: _ws, ...p }) => {
      const layout = this.#layout.get(p.id);
      return { ...p, ...(layout && { layout }) };
    });
    const attachments = this.attachments.of(ws).map(({ ws: _ws, ...a }) => {
      const layout = this.#layout.get(a.id);
      return { ...a, ...(layout && { layout }) };
    });
    const folders = this.folders.of(ws).map(({ ws: _ws, ...f }) => {
      const layout = this.#layout.get(f.id);
      return { ...f, ...(layout && { layout }) };
    });
    const automations = this.automations.of(ws).map((a) => {
      const layout = this.#layout.get(a.id);
      return { ...this.automations.saved(a), ...(layout && { layout }) };
    });
    const crafts = this.crafts.of(ws).map((c) => {
      const layout = this.#layout.get(c.id);
      return { id: c.id, app: c.app, project: c.project, ...(layout && { layout }) };
    });
    const saved = new Set([...nodes.map((n) => n.id), ...notes.map((n) => n.id), ...portals.map((p) => p.id), ...attachments.map((a) => a.id), ...folders.map((f) => f.id), ...automations.map((a) => a.id), ...crafts.map((c) => c.id)]);
    return serializeCanvas({
      portals,
      attachments,
      folders,
      automations,
      crafts,
      schemaVersion: CANVAS_SCHEMA_VERSION,
      id: ws,
      nodes,
      connections: this.directory
        .connections()
        .filter(([a, b]) => saved.has(a) && saved.has(b))
        .map(([a, b]) => this.#savedLink(a, b)),
      viewport: this.#viewports.get(ws) ?? null,
      notes,
      drawings: this.#drawings.get(ws) ?? [],
    });
  }

  /** Cria um nó com terminal: identidade, token, PTY e runtime. */
  addNode(input: AddNodeInput): NodeInfo {
    const bus = this.bus;
    this.#checkName(input.name, input.ws);
    if (input.id && this.#nodes.has(input.id)) throw new Error(`nó já existe: ${input.id}`);
    const ref: NodeRef = { kind: 'node', node: input.id ?? newId('node'), name: input.name, ws: input.ws };
    this.directory.add(ref);
    const token = this.tokens.issue(ref.node);
    const spec = typeof input.spawn === 'function' ? input.spawn(ref) : input.spawn;
    const session = this.manager.spawn(ref.node, { ...spec, env: { ...spec.env, ...this.#cliOnPath(spec.env) } }, {
      nodeId: ref.node,
      token,
      sock: this.socketPath,
      cli: this.#opts.cliPath,
    });
    const runtime = new NodeRuntime({
      node: ref.node,
      session,
      bus,
      profile: input.profile,
      ...(this.#opts.timings && { timings: this.#opts.timings }),
      secrets: () => this.tokens.nodeTokens(),
    });
    const info: NodeInfo = {
      ref,
      preset: input.preset,
      role: input.role ?? null,
      capabilities: input.capabilities ?? DEFAULT_CAPABILITIES,
      runtime,
      ...(input.sessionId && { sessionId: input.sessionId }),
      ...(input.model && { model: input.model }),
      ...(input.effort && { effort: input.effort }),
      ...(spec.cwd && { cwd: spec.cwd }),
    };
    this.#nodes.set(ref.node, info);
    // H21: fim de resposta dispara as automações ligadas a ele.
    runtime.onTurnEnd((text) => this.automations.turnEnded(ref.node, text));
    this.#scheduleSave();
    void session.whenExited().then(() => {
      // H47: dormindo continua "vivo": quem manda mensagem a ele o acorda (a mensagem espera na fila).
      if (!this.#hibernated.has(ref.node)) this.directory.setAlive(ref.node, false);
      this.tokens.revoke(ref.node);
    });
    for (const l of this.#nodeListeners) l(info);
    return info;
  }

  // ───────────────────────────── telas de agentes de outro computador (H35)

  /**
   * Agente de um convidado (roda no computador dele): a tela chega pela conexão e é guardada aqui
   * (a última tela inteira e o que veio depois, até um limite) para a janela e os outros
   * convidados verem ao vivo; o que alguém digita nele volta para o computador dele.
   */
  #remoteTerms = new Map<string, { data: string; cols: number; rows: number }>();
  #remoteTermListeners = new Set<(node: string, kind: 'snapshot' | 'data' | 'exit', data: string, cols?: number, rows?: number) => void>();
  #remoteInputs = new Map<string, (data: string) => void>();

  remoteTerm(node: string, kind: 'snapshot' | 'data' | 'exit', data: string, cols?: number, rows?: number): void {
    if (kind === 'exit') this.#remoteTerms.delete(node);
    else if (kind === 'snapshot') this.#remoteTerms.set(node, { data, cols: cols ?? 80, rows: rows ?? 24 });
    else {
      const t = this.#remoteTerms.get(node);
      if (!t) return;
      t.data += data;
      // Guarda no máximo ~1 MB: quem chega depois vê o fim (o começo já rolou para fora da tela).
      if (t.data.length > 1_000_000) t.data = t.data.slice(-800_000);
    }
    for (const l of this.#remoteTermListeners) l(node, kind, data, cols, rows);
    if (kind !== 'data') {
      const info = this.#nodes.get(node);
      if (info) for (const l of this.#nodeChangedListeners) l(info);
    }
  }

  onRemoteTerm(listener: (node: string, kind: 'snapshot' | 'data' | 'exit', data: string, cols?: number, rows?: number) => void): () => void {
    this.#remoteTermListeners.add(listener);
    return () => this.#remoteTermListeners.delete(listener);
  }

  /** A tela guardada de um agente de outro computador (nulo: ele não mandou a tela). */
  remoteTermOf(node: string): { data: string; cols: number; rows: number } | null {
    return this.#remoteTerms.get(node) ?? null;
  }

  /** Quem leva o que se digita até o computador do dono do agente (nulo: tira). */
  setRemoteInput(node: string, sink: ((data: string) => void) | null): void {
    if (sink) this.#remoteInputs.set(node, sink);
    else {
      this.#remoteInputs.delete(node);
      this.remoteTerm(node, 'exit', '');
    }
  }

  /** Digitar num agente de outro computador; falso se ele não aceita. */
  remoteInput(node: string, data: string): boolean {
    const sink = this.#remoteInputs.get(node);
    if (!sink) return false;
    sink(data);
    return true;
  }

  // ───────────────────────────── Mestre e cofre (H32)

  /** O cofre de um workspace (a pasta nasce no primeiro uso). */
  vault(ws: string): VaultStore {
    let v = this.#vaults.get(ws);
    if (!v) {
      v = new VaultStore(join(workspaceDir(this.root, ws), 'vault'), {
        notes: () =>
          this.notes
            .all()
            .filter((n) => n.ws === ws)
            .map((n) => ({ id: n.id, title: n.title })),
        onChange: () => {
          for (const l of this.#vaultListeners) l(ws);
        },
      });
      this.#vaults.set(ws, v);
    }
    return v;
  }

  onVaultChanged(listener: (ws: string) => void): () => void {
    this.#vaultListeners.add(listener);
    return () => this.#vaultListeners.delete(listener);
  }

  /** O que vai no começo de um agente: o mapa do cofre e a memória dele (vazio se não há cofre). */
  #vaultDigest(ref: NodeRef): string {
    try {
      return this.vault(ref.ws).digest(ref.name);
    } catch {
      return '';
    }
  }

  /** Papel gravado de um agente (o `papel.md` dele), para recriar igual. */
  #savedRole(node: string): string | null {
    try {
      const t = readFileSync(join(agentRulesDir(this.skills.agentDir(node)), ROLE_FILE), 'utf8');
      return /^# Seu papel neste workspace: (.+)$/m.exec(t)?.[1]?.trim() || null;
    } catch {
      return null;
    }
  }

  /** Mestre que criou o agente (gravado na pasta dele, vale depois de reabrir). */
  #creatorOf(node: string): string | null {
    const known = this.#createdBy.get(node);
    if (known) return known;
    try {
      const m = readFileSync(join(this.skills.agentDir(node), 'criado-por'), 'utf8').trim();
      if (m) this.#createdBy.set(node, m);
      return m || null;
    } catch {
      return null;
    }
  }

  #markCreated(node: string, master: string): void {
    this.#createdBy.set(node, master);
    try {
      mkdirSync(this.skills.agentDir(node), { recursive: true });
      writeFileSync(join(this.skills.agentDir(node), 'criado-por'), master);
    } catch {
      // sem a marca, o Mestre só não consegue tirar este agente depois
    }
  }

  /** O que impede uma proposta (nomes, refs, limites, CLIs instaladas); vazio: pode mostrar. */
  #teamProblems(masterId: string, spec: TeamSpec): string[] {
    const master = this.#nodes.get(masterId);
    if (!master) return ['Mestre inexistente'];
    const removing = new Set(spec.remove);
    const names = [...this.#nodes.values()].filter((n) => n.ref.ws === master.ref.ws && !removing.has(n.ref.node)).map((n) => n.ref.name);
    // H40: o que já está no workspace pode entrar na proposta pelo id (ligar, atualizar).
    const ws = master.ref.ws;
    const existing = new Set<string>([
      ...[...this.#nodes.values()].filter((n) => n.ref.ws === ws).map((n) => n.ref.node),
      ...this.notes.all().filter((n) => n.ws === ws).map((n) => n.id),
      ...this.crafts.of(ws).map((c) => c.id),
    ]);
    const problems = checkTeamSpec(spec, names, existing);
    for (const u of spec.update) {
      const n = this.#nodes.get(u.id);
      if (!n || n.ref.ws !== ws) problems.push(`update: ${u.id} não é um agente deste workspace`);
      else if (u.id === masterId) problems.push('update: o Mestre não muda o próprio papel por aqui');
      else if (!u.role && !u.instructions) problems.push(`update: diga o novo role ou instructions de ${n.ref.name}`);
    }
    for (const id of spec.remove) if (this.#creatorOf(id) !== masterId || !this.#nodes.has(id)) problems.push(`${id} não é um agente criado por você`);
    const mine = [...this.#nodes.keys()].filter((id) => this.#creatorOf(id) === masterId && !removing.has(id)).length;
    if (mine + spec.agents.length > TEAM_MAX_PER_MASTER) problems.push(`passaria de ${TEAM_MAX_PER_MASTER} agentes criados por você: tire alguns com "remove"`);
    if (spec.agents.some((a) => a.preset === 'claude-code') && !this.#claude()) problems.push('o Claude Code não está instalado neste computador');
    if (spec.agents.some((a) => a.preset === 'codex') && !this.#codex()) problems.push('o Codex não está instalado neste computador (use claude-code)');
    return problems;
  }

  /** O Mestre propõe; a janela mostra ao humano e espera a decisão. */
  async proposeTeam(masterId: string, spec: TeamSpec, timeoutMs: number): Promise<TeamResult> {
    const master = this.#nodes.get(masterId);
    if (!master) throw new TeamError('Mestre inexistente', 'invalid');
    const problems = this.#teamProblems(masterId, spec);
    if (problems.length) throw new TeamError(`a proposta tem problemas: ${problems.join('; ')}`, 'invalid');
    return this.team.propose({ ws: master.ref.ws, master: masterId, masterName: master.ref.name, spec }, timeoutMs);
  }

  /**
   * Cria a equipe aprovada: agentes (com papel e instruções), notas, ligações (com quem manda) e
   * o lugar de cada um, à direita do Mestre. Quem ninguém lidera fica liderado pelo Mestre. Falhou
   * no meio: desfaz tudo o que criou.
   */
  async applyTeam(p: TeamProposal, spec: TeamSpec): Promise<Omit<TeamResult, 'decision'>> {
    const problems = this.#teamProblems(p.master, spec);
    if (problems.length) throw new Error(problems.join('; '));
    const master = p.master;
    const created: Record<string, string> = {};
    const notes: Record<string, string> = {};
    const crafts: Record<string, string> = {};
    const installing: string[] = [];
    const later: Array<{ app: CraftApp; rect: SavedRect; users: string[] }> = [];
    const idOf = (r: string): string => (r === 'self' ? master : (created[r] ?? notes[r] ?? r));
    const base = this.#layout.get(master) ?? { x: 0, y: 0, w: TEAM_NODE_W, h: TEAM_NODE_H };
    // H40: o que é novo nasce num lugar livre (sem cobrir o que já está no workspace).
    const place = placeTeam(base, { agents: spec.agents.length, notes: spec.notes.length, crafts: spec.crafts.length }, this.#takenRects(p.ws, spec.remove));
    const rects: Array<{ node: string } & SavedRect> = [];
    try {
      spec.agents.forEach((a, i) => {
        const info = this.addFromPreset({ ws: p.ws, preset: a.preset, name: a.name, ...(a.model && { model: a.model }) }, null, { role: a.role, instructions: a.instructions });
        created[a.ref] = info.ref.node;
        this.#markCreated(info.ref.node, master);
        rects.push({ node: info.ref.node, ...place.agents[i]! });
      });
      spec.notes.forEach((n, i) => {
        const note = this.notes.add({ ws: p.ws, title: n.title, text: n.text, by: p.masterName });
        notes[n.ref] = note.id;
        rects.push({ node: note.id, ...place.notes[i]! });
      });
      for (const l of spec.connections) {
        this.connect(idOf(l.a), idOf(l.b));
        if (l.lead !== null) this.setLinkLead(idOf(l.a), idOf(l.b), idOf(l.lead));
      }
      // Ninguém manda nele e ele não está ligado ao Mestre: o Mestre coordena.
      for (const a of spec.agents) {
        const follows = spec.connections.some((l) => (l.a === a.ref || l.b === a.ref) && l.lead !== null && l.lead !== a.ref);
        const withMaster = spec.connections.some((l) => (l.a === 'self' && l.b === a.ref) || (l.b === 'self' && l.a === a.ref));
        if (follows || withMaster) continue;
        this.connect(master, created[a.ref]!);
        this.setLinkLead(master, created[a.ref]!, master);
      }
      for (const n of spec.notes) for (const c of n.connect) this.connect(notes[n.ref]!, idOf(c));
      // H39: apps de criação abaixo das notas, ligados a quem vai usar (sem ninguém: o Mestre).
      spec.crafts.forEach((c, i) => {
        const rect = place.crafts[i]!;
        const users = (c.connect.length ? c.connect : ['self']).map(idOf);
        if (this.crafts.installer.installed(c.app)) {
          const k = this.crafts.add({ ws: p.ws, app: c.app });
          crafts[c.ref] = k.id;
          rects.push({ node: k.id, ...rect });
          for (const u of users) this.connect(k.id, u);
        } else {
          installing.push(c.ref);
          later.push({ app: c.app, rect, users });
        }
      });
      this.setLayout(rects, null, p.ws, null);
    } catch (e) {
      for (const id of Object.values(created)) await this.removeNode(id).catch(() => {});
      for (const id of Object.values(notes)) this.notes.remove(id);
      for (const id of Object.values(crafts)) this.crafts.remove(id);
      throw e;
    }
    for (const id of spec.remove) await this.removeNode(id).catch(() => {});
    for (const l of later) this.#craftWhenInstalled(p.ws, l.app, l.rect, l.users);
    const updated = spec.update.filter((u) => this.#updateRole(u.id, u.role, u.instructions)).map((u) => u.id);
    return {
      created,
      notes,
      removed: [...spec.remove],
      ...(updated.length && { updated }),
      ...(Object.keys(crafts).length && { crafts }),
      ...(installing.length && { installing }),
    };
  }

  /**
   * H40: papel e instruções novos para um agente que já existe (o Mestre reaproveita em vez de
   * recriar). Vai para o `papel.md` dele (lido ao iniciar; o Mestre manda a tarefa nova por ask).
   */
  #updateRole(id: string, role: string | undefined, instructions: string | undefined): boolean {
    const info = this.#nodes.get(id);
    if (!info) return false;
    const newRole = role ?? info.role ?? this.#savedRole(id) ?? 'Agente';
    const rules = agentRulesDir(this.skills.agentDir(id));
    const file = join(rules, ROLE_FILE);
    let body = instructions;
    if (!body) {
      try {
        body = readFileSync(file, 'utf8').replace(/^# Seu papel neste workspace: .*\r?\n/m, '').trim();
      } catch {
        body = '';
      }
    }
    try {
      mkdirSync(rules, { recursive: true });
      writeFileSync(file, roleText(newRole, body || newRole));
    } catch (e) {
      console.error(`regented: papel novo de ${info.ref.name}:`, e);
      return false;
    }
    info.role = newRole;
    for (const l of this.#nodeChangedListeners) l(info);
    this.#scheduleSave();
    return true;
  }

  /** H40: retângulos ocupados no workspace (menos o que vai sair), para a equipe nova não cobrir. */
  #takenRects(ws: string, leaving: readonly string[]): SavedRect[] {
    const out = new Set(leaving);
    const ids = [
      ...[...this.#nodes.values()].filter((n) => n.ref.ws === ws).map((n) => n.ref.node),
      ...this.notes.all().filter((n) => n.ws === ws).map((n) => n.id),
      ...this.crafts.of(ws).map((c) => c.id),
      ...this.portals.of(ws).map((x) => x.id),
      ...this.attachments.of(ws).map((x) => x.id),
    ];
    return ids.filter((id) => !out.has(id)).map((id) => this.#layout.get(id)).filter((r): r is SavedRect => !!r);
  }

  /** H40: o workspace do Mestre inteiro, para ele aproveitar o que existe (`regente team show`). */
  teamShow(masterId: string): ResultOf<'team.show'> {
    const master = this.#nodes.get(masterId);
    if (!master) throw new Error('Mestre inexistente');
    const ws = master.ref.ws;
    const agents = [...this.#nodes.values()]
      .filter((n) => n.ref.ws === ws)
      .map((n) => ({
        id: n.ref.node,
        name: n.ref.name,
        preset: n.preset,
        role: n.role,
        model: n.model ?? null,
        state: n.runtime?.status.state ?? 'exited',
        mine: this.#creatorOf(n.ref.node) === masterId,
        self: n.ref.node === masterId,
      }));
    const notes = this.notes.all().filter((n) => n.ws === ws).map((n) => ({ id: n.id, title: n.title }));
    const crafts = this.crafts.of(ws).map((c) => ({ id: c.id, app: c.app }));
    const ids = new Set([...agents.map((a) => a.id), ...notes.map((n) => n.id), ...crafts.map((c) => c.id)]);
    const connections = this.directory
      .connections()
      .filter(([a, b]) => ids.has(a) && ids.has(b))
      .map(([a, b]) => ({ a, b, lead: this.linkLead(a, b) }));
    return { agents, notes, crafts, connections };
  }

  /** H39: instala o app de criação e, ao terminar, põe no canvas ligado a quem vai usar. */
  #craftWhenInstalled(ws: string, app: CraftApp, rect: SavedRect, users: string[]): void {
    this.crafts.install(app);
    void this.crafts
      .installing(app)
      .then(() => {
        if (!this.#workspaces.has(ws) || !this.crafts.installer.installed(app)) return;
        const k = this.crafts.add({ ws, app });
        this.setLayout([{ node: k.id, ...rect }], null, ws, null);
        for (const u of users) if (this.#nodes.has(u)) this.connect(k.id, u);
      })
      .catch((e: unknown) => console.error(`regented: instalando ${app} para a equipe:`, e));
  }

  #pruned = new Map<string, number>();

  /** Página do resumo de uma conversa (por thread), no cofre do workspace de quem conversou. */
  #conversationPage(ask: Envelope): { ws: string; path: string } | null {
    const ws = ask.from.kind === 'node' ? ask.from.ws : ask.to.kind === 'node' ? ask.to.ws : null;
    if (!ws || !this.#workspaces.has(ws)) return null;
    return { ws, path: `conversas/${ask.created_at.slice(0, 7)}/${slug(ask.thread)}.md` };
  }

  /** Cada resposta vira uma linha (sem IA): quem pediu o quê e o que voltou. */
  #conversationLine(reply: Envelope): void {
    try {
      const ask = reply.corr ? this.#bus?.get(reply.corr) : undefined;
      if (!ask) return;
      const where = this.#conversationPage(ask);
      if (!where) return;
      const v = this.vault(where.ws);
      const first = (t: string) => {
        const l = (t.split(/\r?\n/).find((x) => x.trim()) ?? '').trim();
        return l.length > 160 ? `${l.slice(0, 159)}…` : l;
      };
      const status = reply.reply_status && reply.reply_status !== 'ok' ? ` (${reply.reply_status})` : '';
      const line = `- ${reply.created_at.slice(0, 16).replace('T', ' ')} **${ask.from.name}** pediu: ${first(ask.body.text)} → **${reply.from.name}**${status}: ${first(reply.body.text)}`;
      let exists = true;
      try {
        v.read(where.path);
      } catch {
        exists = false;
      }
      const title = `Conversa de ${ask.from.name} com ${ask.to.name}`;
      const head = exists ? '' : `---\ntitle: ${JSON.stringify(title)}\nsummary: ${JSON.stringify(first(ask.body.text).slice(0, 150))}\n---\n# ${title}\n\n`;
      v.write(where.path, `${head}${line}\n`, { mode: 'append', author: 'Regente' });
      const last = this.#pruned.get(where.ws) ?? 0;
      if (Date.now() - last > 86_400_000) {
        this.#pruned.set(where.ws, Date.now());
        v.prune();
      }
    } catch (e) {
      console.error('regented: resumo da conversa:', e);
    }
  }

  /** Resumo que o agente mandou junto da resposta (`regente reply --summary`). */
  #conversationSummary(corr: string, summary: string, by: string): void {
    try {
      const ask = this.#bus?.get(corr);
      if (!ask) return;
      const where = this.#conversationPage(ask);
      if (!where) return;
      this.vault(where.ws).write(where.path, `  - Resumo de ${by}: ${summary}\n`, { mode: 'append', author: 'Regente' });
    } catch (e) {
      console.error('regented: resumo da conversa:', e);
    }
  }

  /** Tipos de nó que a UI pode criar agora. */
  presets(): UiPreset[] {
    const list: UiPreset[] = [];
    // H37: sempre na lista; sem a CLI no computador, ela é instalada ao adicionar o agente (no
    // terminal dele) e depois abre o login no navegador. Sem a preparação (testes), diz como instalar.
    const auto = this.#checkLogin();
    if (this.#claude() || auto) {
      const later = this.#claude() ? '' : ' (instala ao adicionar)';
      list.push({ id: 'claude-code', label: `Claude Code${later}`, needsCwd: true });
      // H32: o Mestre monta a equipe do workspace (com a sua aprovação).
      list.push({ id: 'mestre', label: `Mestre (monta a equipe)${later}`, needsCwd: true });
    } else {
      list.push({ id: 'claude-code', label: 'Claude Code — não instalado', needsCwd: true, missing: CLAUDE_MISSING });
    }
    if (this.#codex()) list.push({ id: 'codex', label: 'Codex (OpenAI)', needsCwd: true });
    else if (auto) list.push({ id: 'codex', label: 'Codex (OpenAI) (instala ao adicionar)', needsCwd: true });
    else list.push({ id: 'codex', label: 'Codex (OpenAI) — não instalado', needsCwd: true, missing: CODEX_MISSING });
    list.push({ id: 'shell', label: 'Terminal', needsCwd: false });
    for (const p of this.#opts.extraPresets ?? []) list.push(p.preset);
    return list;
  }

  /**
   * Cria um nó a partir de um preset (pedido da UI), no workspace do daemon. `restore`
   * recria um nó salvo: mesmo id e, no Claude Code, a mesma conversa se ela ainda existir.
   */
  addFromPreset(input: UiParamsOf<'node.add'>, restore: NodeRestore | null = null, team: { role?: string; instructions?: string } = {}): NodeInfo {
    const w = this.#workspace(input.ws);
    const ws = w.id;
    // Sem pasta: a do projeto do workspace (num andar, o worktree dele) ou a do usuário.
    // H38: pasta pedida que não existe neste computador: a do workspace, se existir (sem nenhuma,
    // o terminal abre na pasta do usuário; ver `usableCwd`).
    const asked = input.cwd?.trim() || w.folder || homedir();
    const cwd = !isDir(asked) && w.folder && isDir(w.folder) ? w.folder : asked;
    const id = restore ? { id: restore.id } : {};
    // Papel (H32): o dado agora ou o gravado em `papel.md` (agente recriado).
    const role = team.role ?? (restore ? this.#savedRole(restore.id) : null);
    // H34: o esforço pedido agora ou o gravado.
    const effort = input.effort ?? restore?.effort;
    if (input.preset === 'claude-code' || input.preset === 'mestre') {
      const master = input.preset === 'mestre';
      const found = this.#claude();
      // H37: sem o Claude Code, o próprio terminal do agente instala (e depois faz o login).
      if (!found && !this.#checkLogin()) throw new Error('Claude Code não encontrado neste computador');
      const claudePath = found ?? 'claude';
      const setup = this.#checkLogin() && (!restore || !found);
      // Conversa no disco: retoma. Sem ela (o agente ainda não conversou): sessão nova com o mesmo id.
      const resume = restore?.sessionId ? (claudeSessionExists(restore.sessionId) ? { resumeSessionId: restore.sessionId } : { sessionId: restore.sessionId }) : {};
      return this.addClaudeCodeNode({
        ...id,
        ...resume,
        name: input.name,
        ws,
        cwd,
        claudePath,
        ...(setup && { setup }),
        ...(master && { preset: 'mestre', capabilities: MAESTRO_CAPABILITIES, systemExtra: MASTER_SKILL, role: role ?? 'Mestre' }),
        ...(!master && role && { role }),
        ...(team.instructions && role && { instructions: roleText(role, team.instructions) }),
        ...(input.model && { model: input.model }),
        ...(effort && { effort }),
        ...(restore?.skills && { skills: restore.skills }),
        ...(restore?.mdExcludes && { mdExcludes: restore.mdExcludes }),
        ...(restore?.autoCompactPct !== undefined && { autoCompactPct: restore.autoCompactPct }),
      });
    }
    if (input.preset === 'codex') {
      const foundCodex = this.#codex();
      if (!foundCodex && !this.#checkLogin()) throw new Error('Codex não encontrado neste computador (instale com npm i -g @openai/codex)');
      const codex = foundCodex ?? { file: 'codex', prefix: [] };
      const setup = this.#checkLogin() && (!restore || !foundCodex);
      return this.addCodexNode({
        ...id,
        name: input.name,
        ws,
        cwd,
        codex,
        ...(input.model && { model: input.model }),
        ...(effort && { effort }),
        ...(setup && { setup }),
        ...(restore?.sessionId && { resume: restore.sessionId }),
        ...(role && { role }),
        ...(team.instructions && role && { instructions: roleText(role, team.instructions) }),
      });
    }
    if (input.preset === 'shell') {
      const shell =
        process.platform === 'win32'
          ? { file: 'powershell.exe', args: ['-NoLogo'] }
          : { file: process.env['SHELL'] || '/bin/sh', args: [] as string[] };
      return this.addNode({ ...id, name: input.name, ws, preset: 'shell', ...(role && { role }), profile: SHELL_PROFILE, spawn: { ...shell, cwd } });
    }
    const extra = this.#opts.extraPresets?.find((p) => p.preset.id === input.preset);
    if (!extra) throw new Error(`preset desconhecido: ${input.preset}`);
    return this.addNode({ ...id, name: input.name, ws, preset: input.preset, ...extra.create({ name: input.name, ws, cwd }) });
  }

  /** Encerra o terminal de um nó (ele fica na lista como `exited`). */
  async stopNode(nodeId: string): Promise<void> {
    const s = this.manager.get(nodeId);
    if (!s) throw new Error(`nó sem terminal: ${nodeId}`);
    // Parado por você: não volta ao reabrir (um agente que caiu sozinho volta).
    const info = this.#nodes.get(nodeId);
    if (info) info.dismissed = true;
    this.#scheduleSave();
    await s.kill();
  }

  /** "Destravar" (G0): o humano diz que o agente está parado; o nó volta a ocioso. */
  unstickNode(nodeId: string): void {
    const runtime = this.#nodes.get(nodeId)?.runtime;
    if (!runtime) throw new Error(`nó sem terminal: ${nodeId}`);
    runtime.unstick();
  }

  /**
   * Tira o nó do canvas (C1): encerra o processo se ainda vivo (forçando, se preciso), desfaz as
   * ligações e esquece a posição. As conversas com ele continuam no disco. Mesmo que o processo
   * não saia, o nó sai da lista.
   */
  async removeNode(nodeId: string, opts: { keepAgentDir?: boolean } = {}): Promise<void> {
    const info = this.#nodes.get(nodeId);
    if (!info) throw new Error(`nó inexistente: ${nodeId}`);
    info.dismissed = true;
    try {
      await this.manager.get(nodeId)?.kill();
    } catch (e) {
      console.error(`regented: ${info.ref.name} não saiu; removido mesmo assim:`, e);
    }
    await this.manager.remove(nodeId);
    // H47: acordando (reinício com a mesma conversa): fica "vivo", para mensagens não se perderem.
    if (!this.#waking.has(nodeId)) this.directory.setAlive(nodeId, false);
    this.#hibernated.delete(nodeId);
    this.tokens.revoke(nodeId);
    const gone = this.directory.connections().filter(([a, b]) => a === nodeId || b === nodeId);
    for (const [a, b] of gone) this.directory.disconnect(a, b);
    if (gone.length) this.#emitConnections();
    this.#layout.delete(nodeId);
    this.#usage.delete(nodeId);
    this.#nodes.delete(nodeId);
    if (!opts.keepAgentDir) this.skills.removeAgent(nodeId);
    for (const l of this.#nodeRemovedListeners) l(nodeId);
    this.#scheduleSave();
  }

  onNodeRemoved(listener: (id: string) => void): () => void {
    this.#nodeRemovedListeners.add(listener);
    return () => this.#nodeRemovedListeners.delete(listener);
  }

  /** Atende um pedido do barramento como o humano local (a UI usa isto). */
  callAsHuman(id: string | number, method: string, params: unknown): Promise<RpcResponse> {
    if (!this.#ctx) throw new Error('daemon não iniciado');
    return dispatch(this.#ctx, { jsonrpc: '2.0', id, method, params, auth: { token: this.tokens.humanToken } });
  }

  /** Dois nós vivos com o mesmo nome no workspace deixariam `regente ask <nome>` ambíguo. */
  #checkName(name: string, ws: string): void {
    const lower = name.toLowerCase();
    for (const n of this.#nodes.values()) {
      if (n.ref.ws === ws && n.ref.name.toLowerCase() === lower && this.directory.get(n.ref.node)?.alive !== false) {
        throw new NodeNameTaken(name);
      }
    }
  }

  #checkLogin(): boolean {
    return this.#opts.checkLogin ?? !this.#opts.spawner;
  }

  /** H37: agentes ainda se preparando (instalar a CLI, entrar na conta) e quantas vezes tentou cada coisa. */
  #setup = new Set<string>();
  #setupTries = new Map<string, { install: number; login: number }>();

  /**
   * A fase de preparação do agente (H37), ou nulo se ele já pode rodar: primeiro instala a CLI
   * (Claude Code pelo instalador oficial; Codex pelo npm, com o Node.js antes se faltar), depois
   * abre o login no navegador. Cada fase roda no terminal do agente; ao terminar, ele reinicia e
   * passa para a próxima. Duas tentativas de cada; depois disso, segue (a CLI mostra o erro).
   */
  #setupPhase(node: string, kind: 'claude' | 'codex', cwd: string, configDir?: string): SpawnSpec | null {
    if (!this.#setup.has(node)) return null;
    const tries = this.#setupTries.get(node) ?? { install: 0, login: 0 };
    this.#setupTries.set(node, tries);
    const done = () => {
      this.#setup.delete(node);
      this.#setupTries.delete(node);
      return null;
    };
    const claude = kind === 'claude' ? this.#claude() : null;
    const codex = kind === 'codex' ? this.#codex() : null;
    if (!claude && !codex) {
      if (tries.install >= 2) return done();
      tries.install++;
      this.#afterSetupPhase(node);
      return installSpec(kind, cwd);
    }
    const logged = claude ? claudeLoggedIn(claude) : codexLoggedIn();
    if (!logged && tries.login < 2) {
      tries.login++;
      this.#afterSetupPhase(node);
      if (claude) return { file: claude, args: ['auth', 'login'], cwd, env: claudeEnv(process.env, configDir) };
      return { file: codex!.file, args: [...codex!.prefix, 'login'], cwd, env: codexEnv(process.env) };
    }
    return done();
  }

  /** A fase terminou: procura a CLI de novo (acabou de ser instalada) e reinicia o agente. */
  #afterSetupPhase(node: string): void {
    setTimeout(() => {
      void this.manager
        .get(node)
        ?.whenExited()
        .then(() => {
          this.#claudePath = undefined;
          this.#codexPath = undefined;
          if (this.#nodes.get(node)?.runtime) return this.restartNode(node);
          return undefined;
        })
        .catch((e: unknown) => console.error(`regented: preparando o agente (${node}):`, e));
    }, 0);
  }

  #claudeLookedAt = 0;
  /**
   * Acha o Claude Code; sem ele, procura de novo a cada pouco (H35): instalar ou entrar com o
   * Regente aberto passa a valer sem reabrir. Um caminho dado nas opções (testes) vale sempre.
   */
  #claude(): string | null {
    if (this.#opts.claudePath !== undefined) return this.#opts.claudePath;
    if (this.#claudePath === undefined || (this.#claudePath === null && Date.now() - this.#claudeLookedAt > 3000)) {
      this.#claudeLookedAt = Date.now();
      // H36: um erro procurando (PATH estranho, registro) não pode derrubar a lista de agentes.
      try {
        this.#claudePath = findClaude();
      } catch (e) {
        console.error('regented: procurando o Claude Code:', e);
        this.#claudePath = null;
      }
    }
    return this.#claudePath;
  }

  #codexPath: CodexCommand | null | undefined;
  #codexLookedAt = 0;
  /** Acha o Codex; sem ele, procura de novo a cada pouco (você pode instalar com o app aberto). */
  #codex(): CodexCommand | null {
    if (this.#opts.codexPath !== undefined) return this.#opts.codexPath;
    if (this.#codexPath === undefined || (this.#codexPath === null && Date.now() - this.#codexLookedAt > 3000)) {
      this.#codexLookedAt = Date.now();
      try {
        this.#codexPath = findCodex();
      } catch (e) {
        console.error('regented: procurando o Codex:', e);
        this.#codexPath = null;
      }
    }
    return this.#codexPath;
  }

  /**
   * Nó Codex (H22): as instruções do Regente vão como `developer_instructions` e o fim de cada
   * resposta chega pelo `notify` (vira o hook `Stop`, com a resposta e o id da conversa). O resto do
   * estado é pela tela. Usa o login do seu Codex.
   */
  addCodexNode(input: { id?: string; name: string; ws: string; cwd: string; codex: CodexCommand; model?: string; resume?: string; role?: string; instructions?: string; effort?: string; setup?: boolean }): NodeInfo {
    let setup = !!input.setup;
    // Instruções lidas a cada início (H32): o papel (papel.md, editável) e o resumo do cofre.
    const instructionsFor = (ref: NodeRef) => {
      const rules = agentRulesDir(this.skills.agentDir(ref.node));
      const roleFile = join(rules, ROLE_FILE);
      if (input.instructions && !existsSync(roleFile)) {
        mkdirSync(rules, { recursive: true });
        writeFileSync(roleFile, input.instructions);
      }
      let role = '';
      try {
        role = readFileSync(roleFile, 'utf8');
      } catch {
        // sem papel
      }
      const cofre = this.#vaultDigest(ref);
      // H47: só o núcleo do manual fixo (o resto no `regente manual`, sob demanda).
      return [REGENTE_SYSTEM_PROMPT, SKILL_CORE, role, cofre].filter(Boolean).join('\n');
    };
    return this.addNode({
      ...(input.id && { id: input.id }),
      ...(input.model && { model: input.model }),
      ...(input.resume && { sessionId: input.resume }),
      name: input.name,
      ws: input.ws,
      preset: 'codex',
      role: input.role ?? null,
      ...(input.effort && { effort: input.effort }),
      profile: CODEX_PROFILE,
      spawn: (ref) => {
        // H37: instalar (se faltar) e entrar na conta pelo navegador, antes de ser o Codex.
        if (setup) {
          setup = false;
          this.#setup.add(ref.node);
        }
        const phase = this.#setupPhase(ref.node, 'codex', input.cwd);
        if (phase) return phase;
        const codex = this.#codex() ?? input.codex;
        return {
        file: codex.file,
        args: [
          ...codex.prefix,
          ...codexArgs({
            cwd: input.cwd,
            instructions: instructionsFor(ref),
            notify: codexNotify(this.#opts.cliPath),
            model: input.model,
            effort: input.effort,
            resume: input.resume,
            mcp: { ...regenteMcpServer(this.#opts.cliPath), envVars: REGENTE_MCP_ENV_VARS },
          }),
        ],
        cwd: input.cwd,
        env: codexEnv(process.env),
        };
      },
    });
  }

  /**
   * Nó Claude Code (ADR-001, item 3): hooks por `--settings` gerado em
   * `run/<nó>/settings.json`, skill pelo plugin em `runtime/claude-plugin`,
   * env sem as marcas da sessão de quem lançou o daemon.
   */
  addClaudeCodeNode(input: AddClaudeCodeInput): NodeInfo {
    const claude = input.claudePath ?? findClaude() ?? (input.setup ? 'claude' : null);
    if (!claude) throw new Error('Claude Code não encontrado (instale ou passe claudePath)');
    const pluginDir = writeClaudePlugin(join(this.root, 'runtime', 'claude-plugin'));
    const sessionId = input.resumeSessionId ?? input.sessionId ?? randomUUID();
    const settings = claudeSettings({ cliPath: this.#opts.cliPath });
    if (this.#opts.trustClaudeFolders) {
      try {
        trustClaudeFolder(input.cwd, input.configDir ?? process.env['CLAUDE_CONFIG_DIR']);
      } catch (e) {
        // Sem confiança gravada o Claude só pergunta, como antes.
        console.error('regented: não consegui marcar a pasta como confiável no Claude Code:', e);
      }
    }
    const skills = [...(input.skills ?? [])];
    let missing: string[] = [];
    let setup = !!input.setup;
    const info = this.addNode({
      ...(input.id && { id: input.id }),
      ...(input.model && { model: input.model }),
      ...(input.effort && { effort: input.effort }),
      name: input.name,
      ws: input.ws,
      preset: input.preset ?? 'claude-code',
      role: input.role ?? null,
      ...(input.capabilities && { capabilities: input.capabilities }),
      profile: CLAUDE_CODE_PROFILE,
      sessionId,
      spawn: (ref) => {
        // H37: instalar o Claude Code (se faltar) e entrar na conta pelo navegador, antes de ser o agente.
        if (setup) {
          setup = false;
          this.#setup.add(ref.node);
        }
        const phase = this.#setupPhase(ref.node, 'claude', input.cwd, input.configDir);
        if (phase) return phase;
        const dir = join(runDir(this.root), ref.node);
        mkdirSync(dir, { recursive: true });
        const settingsFile = join(dir, 'settings.json');
        // MDs tirados só deste agente (H18): lidos a cada início, então valem ao reiniciar.
        const live = this.#nodes.get(ref.node);
        const excludes = live?.mdExcludes ?? input.mdExcludes ?? [];
        writeFileSync(settingsFile, JSON.stringify({ ...settings, ...(excludes.length && { claudeMdExcludes: excludes.map(mdKey) }) }, null, 2) + '\n');
        const pct = live ? live.autoCompactPct : input.autoCompactPct;
        // Diz ao agente que ele está no Regente (F0): sem isso, skills globais de outros hubs ganhavam.
        const systemFile = join(dir, 'system.md');
        writeFileSync(systemFile, input.systemExtra ? `${REGENTE_SYSTEM_PROMPT}
${input.systemExtra}` : REGENTE_SYSTEM_PROMPT);
        // H32: papel (uma vez; depois é do humano, no painel de MDs) e o resumo do cofre (a cada início).
        const rules = agentRulesDir(this.skills.agentDir(ref.node));
        mkdirSync(rules, { recursive: true });
        const roleFile = join(rules, ROLE_FILE);
        if (input.instructions && !existsSync(roleFile)) writeFileSync(roleFile, input.instructions);
        const cofre = this.#vaultDigest(ref);
        const cofreFile = join(rules, 'cofre.md');
        if (cofre) writeFileSync(cofreFile, cofre);
        else rmSync(cofreFile, { force: true });
        // H25: o MCP do Regente (ferramentas dos apps de criação ligados a este agente).
        const mcpConfigFile = join(dir, 'mcp.json');
        writeFileSync(mcpConfigFile, JSON.stringify(claudeMcpConfig(this.#opts.cliPath), null, 2) + '\n');
        // Skills deste agente (F2): a pasta vai sempre no `--add-dir` (uma skill instalada depois
        // entra com `/reload-skills`, sem reiniciar).
        missing = this.skills.installFor(ref.node, skills).missing;
        return {
          file: claude,
          args: claudeArgs({
            sessionId,
            settingsFile,
            pluginDir,
            appendSystemPromptFile: systemFile,
            addDirs: [this.skills.agentDir(ref.node)],
            mcpConfigFile,
            ...(input.resumeSessionId && { resume: true }),
            ...(input.model && { model: input.model }),
            ...(input.effort && { effort: input.effort }),
            ...(input.extraArgs && { extraArgs: input.extraArgs }),
          }),
          cwd: input.cwd,
          env: {
            ...claudeEnv(process.env, input.configDir),
            // MDs da pasta do agente (`--add-dir`) entram como memória (H18).
            CLAUDE_CODE_ADDITIONAL_DIRECTORIES_CLAUDE_MD: '1',
            // O próprio Claude também compacta nesse ponto, se estiver ocupado demais para o `/compact` (H18).
            ...(pct !== null && { CLAUDE_AUTOCOMPACT_PCT_OVERRIDE: String(pct ?? AUTO_COMPACT_DEFAULT) }),
          },
        };
      },
    });
    if (skills.length) info.skills = skills;
    if (input.mdExcludes?.length) info.mdExcludes = [...input.mdExcludes];
    if (input.autoCompactPct !== undefined) info.autoCompactPct = input.autoCompactPct;
    // Skill que ainda não está guardada (outro computador, cache apagado): baixa e põe no lugar.
    if (missing.length) void this.setNodeSkills(info.ref.node, skills).catch((e: unknown) => console.error(`regented: skills de ${info.ref.name}:`, e));
    return info;
  }

  /**
   * Skills de um agente (F2): baixa as que faltam, deixa a pasta do agente só com elas, grava e pede
   * ao agente aberto para recarregar as skills (sem reiniciar).
   */
  async setNodeSkills(nodeId: string, ids: readonly string[]): Promise<NodeInfo> {
    const info = this.#nodes.get(nodeId);
    if (!info) throw new Error(`nó inexistente: ${nodeId}`);
    if (!isClaude(info.preset)) throw new Error(`${info.ref.name} não aceita skills (só agentes Claude Code, por enquanto)`);
    const list = [...new Set(ids)];
    const unknown = list.filter((id) => !this.skills.get(id));
    if (unknown.length) throw new Error(`skill desconhecida: ${unknown.join(', ')}`);
    const names = new Map<string, string>();
    for (const id of list) {
      const name = this.skills.get(id)!.name;
      if (names.has(name)) throw new Error(`duas skills com o mesmo nome (${name}): ${names.get(name)} e ${id}`);
      names.set(name, id);
    }
    for (const id of list) await this.skills.ensure(id);
    // Outro pedido pode ter chegado durante o download: vale o mais recente.
    this.skills.installFor(nodeId, list);
    const before = (info.skills ?? []).join('\n');
    if (list.length) info.skills = list;
    else delete info.skills;
    // O Claude Code não vê sozinho uma skill nova na pasta: `/reload-skills` recarrega na sessão
    // aberta (testado), sem reiniciar o agente nem perder a conversa. Entra quando ele estiver ocioso.
    if (before !== list.join('\n')) info.runtime?.command('/reload-skills');
    this.#scheduleSave();
    for (const l of this.#nodeChangedListeners) l(info);
    return info;
  }

  /**
   * Nó externo, sem terminal (base do `regente attach`, UC4): recebe por pull
   * (`inbox`). Devolve o token, que quem registrou entrega à sessão externa.
   */
  addExternalNode(input: Omit<AddNodeInput, 'profile' | 'spawn'> & { owner?: string; proxy?: boolean }): { info: NodeInfo; token: string } {
    this.#checkName(input.name, input.ws);
    if (input.id && this.#nodes.has(input.id)) throw new Error(`nó já existe: ${input.id}`);
    const ref: NodeRef = { kind: 'node', node: input.id ?? newId('node'), name: input.name, ws: input.ws };
    this.directory.add(ref);
    const token = this.tokens.issue(ref.node);
    const info: NodeInfo = {
      ref,
      preset: input.preset,
      role: input.role ?? null,
      capabilities: input.capabilities ?? DEFAULT_CAPABILITIES,
      ...(input.owner && { owner: input.owner }),
      ...(input.proxy && { proxy: true }),
    };
    this.#nodes.set(ref.node, info);
    for (const l of this.#nodeListeners) l(info);
    return { info, token };
  }

  // ───────────────────────────── desfazer (H17)

  #trash = new Map<string, TrashEntry>();

  /**
   * Apaga um item pela UI guardando o que precisa para voltar (o agente encerra o processo; a nota,
   * o anexo e as imagens ficam no disco até a lixeira esquecer deles). Falso se o id não existe.
   */
  async trashItem(id: string): Promise<boolean> {
    const base = { id, layout: this.#layout.get(id), links: this.#linksOf(id) };
    let entry: TrashEntry | null = null;
    const info = this.#nodes.get(id);
    if (info) {
      if (info.runtime && !info.proxy) {
        entry = {
          ...base,
          kind: 'node',
          input: { ws: info.ref.ws, preset: info.preset, name: info.ref.name, ...(info.cwd && { cwd: info.cwd }), ...(info.model && { model: info.model }) },
          restore: this.#restoreOf(info),
        };
      }
      await this.removeNode(id);
    } else if (this.notes.get(id)) {
      entry = { ...base, kind: 'note', note: this.notes.get(id)! };
      this.notes.forget(id);
    } else if (this.portals.get(id)) {
      entry = { ...base, kind: 'portal', portal: this.portals.get(id)! };
      this.portals.remove(id);
    } else if (this.attachments.get(id)) {
      entry = { ...base, kind: 'attachment', attachment: this.attachments.get(id)! };
      this.attachments.forget(id);
    } else if (this.folders.get(id)) {
      entry = { ...base, kind: 'folder', folder: this.folders.get(id)! };
      this.folders.remove(id);
    } else if (this.automations.get(id)) {
      entry = { ...base, kind: 'automation', automation: this.automations.get(id)! };
      this.automations.remove(id);
    } else if (this.crafts.get(id)) {
      entry = { ...base, kind: 'craft', craft: { ...this.crafts.get(id)! } };
      this.crafts.remove(id);
    } else return false;
    if (entry) {
      this.#trash.delete(id);
      this.#trash.set(id, entry);
      while (this.#trash.size > TRASH_MAX) {
        const [oldest, e] = this.#trash.entries().next().value as [string, TrashEntry];
        this.#trash.delete(oldest);
        this.#purge(e);
      }
    }
    return true;
  }

  /** Volta itens apagados (mesmo id, lugar e ligações); devolve os que voltaram. */
  restoreItems(ids: readonly string[]): string[] {
    const entries = ids.map((id) => this.#trash.get(id)).filter((e): e is TrashEntry => !!e).sort((a, b) => TRASH_ORDER[a.kind] - TRASH_ORDER[b.kind]);
    const back: TrashEntry[] = [];
    for (const e of entries) {
      try {
        if (e.kind === 'node') this.addFromPreset(e.input, e.restore);
        else if (e.kind === 'note') this.notes.revive(e.note);
        else if (e.kind === 'portal') this.portals.revive(e.portal);
        else if (e.kind === 'attachment') this.attachments.revive(e.attachment);
        else if (e.kind === 'folder') this.folders.revive(e.folder);
        else if (e.kind === 'craft') this.crafts.restore(e.craft);
        else this.automations.revive(e.automation);
      } catch (err) {
        console.error(`regented: não consegui desfazer ${e.id}:`, err);
        continue;
      }
      this.#trash.delete(e.id);
      back.push(e);
    }
    const rects: Record<string, SavedRect> = {};
    for (const e of back) {
      if (!e.layout) continue;
      this.#layout.set(e.id, e.layout);
      rects[e.id] = e.layout;
    }
    if (Object.keys(rects).length) for (const l of this.#layoutListeners) l(rects, null);
    for (const e of back) for (const l of e.links) this.#relink(l);
    this.#scheduleSave();
    return back.map((e) => e.id);
  }

  // ───────────────────────────── MDs e contexto de cada agente (H18)

  #restoreOf(info: NodeInfo): NodeRestore {
    return {
      id: info.ref.node,
      ...(info.effort && { effort: info.effort }),
      ...(info.sessionId && { sessionId: info.sessionId }),
      ...(info.skills?.length && { skills: [...info.skills] }),
      ...(info.mdExcludes?.length && { mdExcludes: [...info.mdExcludes] }),
      ...(info.autoCompactPct !== undefined && { autoCompactPct: info.autoCompactPct }),
    };
  }

  /** Agente Claude deste computador (os MDs e o contexto só valem para ele). */
  #claudeNode(node: string): NodeInfo {
    const info = this.#nodes.get(node);
    if (!info) throw new Error(`agente inexistente: ${node}`);
    if (!isClaude(info.preset) || !info.runtime || info.proxy) throw new Error('só agentes Claude deste computador têm MDs');
    return info;
  }

  #mdPlace(info: NodeInfo): MdPlace {
    return {
      cwd: info.cwd ?? homedir(),
      configDir: process.env['CLAUDE_CONFIG_DIR'] || join(homedir(), '.claude'),
      agentDir: this.skills.agentDir(info.ref.node),
      excludes: info.mdExcludes ?? [],
    };
  }

  /** Os MDs que o Claude do agente carrega, o limiar de compactar e o uso atual. */
  agentMd(node: string): { entries: MdEntry[]; autoCompactPct: number | null; usage: NodeUsage | null } {
    const info = this.#claudeNode(node);
    return {
      entries: listAgentMd(this.#mdPlace(info)),
      autoCompactPct: info.autoCompactPct === undefined ? AUTO_COMPACT_DEFAULT : info.autoCompactPct,
      usage: this.usageOf(node) ?? null,
    };
  }

  readAgentMd(node: string, path: string): string {
    const place = this.#mdPlace(this.#claudeNode(node));
    if (!mdAllowed(place, path)) throw new Error('esse arquivo não é um MD deste agente');
    const buf = readFileSync(path);
    if (buf.length > MD_MAX_BYTES) throw new Error('MD grande demais para o painel (máx. 200 KB)');
    return buf.toString('utf8');
  }

  writeAgentMd(node: string, path: string, text: string): void {
    const place = this.#mdPlace(this.#claudeNode(node));
    if (!mdAllowed(place, path)) throw new Error('esse arquivo não é um MD deste agente');
    if (Buffer.byteLength(text) > MD_MAX_BYTES) throw new Error('MD grande demais (máx. 200 KB)');
    writeFileSync(path, text);
  }

  /** MD novo só deste agente (em branco, com texto, ou copiado de um arquivo do computador). */
  addAgentMd(node: string, name: string, input: { text?: string; from?: string }): string {
    const place = this.#mdPlace(this.#claudeNode(node));
    let text = input.text ?? '';
    if (input.from) {
      if (!input.from.toLowerCase().endsWith('.md')) throw new Error('só arquivos .md');
      const buf = readFileSync(input.from);
      if (buf.length > MD_MAX_BYTES) throw new Error('MD grande demais (máx. 200 KB)');
      text = buf.toString('utf8');
    }
    const path = newAgentMdPath(place.agentDir, name);
    writeFileSync(path, text);
    return path;
  }

  /** Tira um MD deste agente: o dele é apagado; os outros ficam no disco e saem só daqui. */
  removeAgentMd(node: string, path: string): void {
    const info = this.#claudeNode(node);
    const place = this.#mdPlace(info);
    const entry = listAgentMd(place).find((e) => mdKey(e.path).toLowerCase() === mdKey(path).toLowerCase());
    if (!entry) throw new Error('esse arquivo não é um MD deste agente');
    if (entry.remove === 'delete') {
      // Só apaga dentro da pasta do agente (os MDs "dele").
      if (!mdKey(entry.path).toLowerCase().startsWith(`${mdKey(place.agentDir).toLowerCase()}/`)) throw new Error('fora da pasta do agente');
      rmSync(entry.path, { force: true });
      return;
    }
    const key = mdKey(entry.path);
    if (!(info.mdExcludes ?? []).some((x) => x.toLowerCase() === key.toLowerCase())) info.mdExcludes = [...(info.mdExcludes ?? []), key];
    this.#scheduleSave();
  }

  /** Volta a carregar um MD tirado deste agente. */
  includeAgentMd(node: string, path: string): void {
    const info = this.#claudeNode(node);
    const key = mdKey(path).toLowerCase();
    info.mdExcludes = (info.mdExcludes ?? []).filter((x) => x.toLowerCase() !== key);
    if (!info.mdExcludes.length) delete info.mdExcludes;
    this.#scheduleSave();
  }

  /** Limiar de compactar sozinho (30–95%), ou nulo para desligar. */
  setAutoCompact(node: string, pct: number | null): void {
    const info = this.#claudeNode(node);
    info.autoCompactPct = pct;
    this.#scheduleSave();
  }

  /**
   * Modelo e esforço do agente (H34): grava e reinicia mantendo a conversa (`--resume`), como no
   * "Aplicar" dos MDs. Nulo volta ao padrão da CLI.
   */
  async setNodeModel(node: string, model: string | null, effort: string | null): Promise<NodeInfo> {
    const info = this.#nodes.get(node);
    if (!info) throw new Error(`agente inexistente: ${node}`);
    if (!isClaude(info.preset) && info.preset !== 'codex') throw new Error(`${info.ref.name} não tem modelo para escolher (só Claude Code e Codex)`);
    if (model) info.model = model;
    else delete info.model;
    if (effort) info.effort = effort;
    else delete info.effort;
    this.#scheduleSave();
    return this.restartNode(node);
  }

  /**
   * Reinicia o agente mantendo a conversa (H18): o Claude relê os MDs e o ambiente ao voltar com
   * `--resume` (conferido no `claude` 2.1). Mesmo id, lugar, ligações e skills.
   */
  async restartNode(node: string): Promise<NodeInfo> {
    const info = this.#nodes.get(node)?.preset === 'codex' ? this.#nodes.get(node)! : this.#claudeNode(node);
    if (!info.runtime || info.proxy) throw new Error('só agentes deste computador reiniciam');
    const input = { ws: info.ref.ws, preset: info.preset, name: info.ref.name, ...(info.cwd && { cwd: info.cwd }), ...(info.model && { model: info.model }) };
    const restore = this.#restoreOf(info);
    const layout = this.#layout.get(node);
    const links = this.#linksOf(node);
    await this.removeNode(node, { keepAgentDir: true });
    const back = this.addFromPreset(input, restore);
    if (layout) {
      this.#layout.set(node, layout);
      for (const l of this.#layoutListeners) l({ [node]: layout }, null);
    }
    for (const l of links) this.#relink(l);
    this.#scheduleSave();
    return back;
  }

  /** A lixeira esqueceu: apaga de vez os arquivos que tinham ficado para desfazer. */
  #purge(e: TrashEntry): void {
    try {
      if (e.kind === 'note') {
        removeNoteFile(this.root, e.note.ws, e.note.id);
        for (const img of e.note.images) rmSync(attachmentDir(this.root, e.note.ws, img.id), { recursive: true, force: true });
      } else if (e.kind === 'attachment') this.attachments.purge(e.attachment);
    } catch (err) {
      console.error(`regented: não consegui apagar ${e.id}:`, err);
    }
  }

  async stop(): Promise<void> {
    if (this.#timer) clearInterval(this.#timer);
    this.#timer = null;
    // Grava o que estava pendente antes de matar os agentes; a saída deles não muda o canvas.
    // As gravações em curso terminam antes (uma delas, mais velha, não pode sobrescrever esta).
    this.#stopping = true;
    if (this.#saveTimer) {
      clearTimeout(this.#saveTimer);
      this.#saveTimer = null;
      await this.#saveQueue;
      this.#saveNowSync();
    } else {
      await this.#saveQueue;
    }
    // Os apps de criação abertos fecham antes de tudo (H27: o daemon pode ser encerrado à força
    // logo depois, se o resto demorar).
    this.crafts.shutdown();
    // O que estava na lixeira não volta depois de fechar: apaga de vez.
    for (const e of this.#trash.values()) this.#purge(e);
    this.#trash.clear();
    this.remotes.closeAll('o Regente foi fechado');
    await this.shareHost.close();
    await this.#ui?.close();
    await this.#server?.close();
    await this.manager.shutdown();
    // Só apaga o daemon.json se ainda for o deste processo.
    try {
      const file = daemonInfoFile(this.root);
      const current = JSON.parse(readFileSync(file, 'utf8')) as { pid?: number };
      if (current.pid === process.pid) rmSync(file);
    } catch {
      // já não existe
    }
  }

  /** Põe a pasta da CLI no PATH do nó, para `regente` funcionar sem caminho (a skill usa assim). */
  #cliOnPath(extra: Record<string, string | undefined> = {}): Record<string, string> {
    const cli = this.#opts.cliPath;
    if (/\.[cm]?[jt]s$/i.test(cli)) return {};
    const keyOf = (env: Record<string, string | undefined>) => Object.keys(env).find((k) => k.toUpperCase() === 'PATH');
    const extraKey = keyOf(extra);
    const baseKey = keyOf(process.env);
    const current = (extraKey ? extra[extraKey] : baseKey ? process.env[baseKey] : '') ?? '';
    return { [extraKey ?? baseKey ?? 'PATH']: [dirname(cli), current].filter(Boolean).join(delimiter) };
  }

  #tick(): void {
    for (const info of this.#nodes.values()) {
      const rt = info.runtime;
      if (!rt || this.#ticking.has(rt.node)) continue;
      this.#ticking.add(rt.node);
      void rt
        .tick()
        .catch((e: unknown) => console.error(`regented: tick de ${info.ref.name} falhou:`, e))
        .finally(() => this.#ticking.delete(rt.node));
    }
    const now = Date.now();
    if (now - this.#lastUsageTick >= 1500) {
      this.#lastUsageTick = now;
      this.#pollUsage();
    }
    if (this.#bus && now - this.#lastBusTick >= 1000) {
      this.#lastBusTick = now;
      this.#bus.tick();
      this.automations.tick();
    }
    if (now - this.#lastHibernateTick >= Math.min(5000, this.#hibernateAfterMs() || 5000)) {
      this.#lastHibernateTick = now;
      this.#checkHibernate(now);
    }
  }

  // ───────────────────────────── H47: agentes ociosos dormem

  #hibernateAfterMs(): number {
    return this.#opts.hibernateAfterMs ?? 0;
  }

  /** Está dormindo (processo encerrado, acorda ao receber mensagem ou com um clique). */
  isHibernated(node: string): boolean {
    return this.#hibernated.has(node);
  }

  /** Quantos agentes deste computador estão dormindo e quantos acordados (painel de uso). */
  hibernation(): { asleep: number; awake: number } {
    let awake = 0;
    for (const n of this.#nodes.values()) if (n.runtime && !n.proxy && !this.#hibernated.has(n.ref.node) && n.runtime.status.state !== 'exited') awake++;
    return { asleep: this.#hibernated.size, awake };
  }

  #checkHibernate(now: number): void {
    const after = this.#hibernateAfterMs();
    if (!after || this.#stopping) return;
    for (const info of this.#nodes.values()) {
      const id = info.ref.node;
      if (!this.#mayHibernate(info)) continue;
      const s = info.runtime!.status;
      if (s.state !== 'idle' || s.humanDraft || s.delivering || now - s.since < after) continue;
      void this.hibernate(id).catch((e: unknown) => console.error(`regented: não consegui pôr ${info.ref.name} para dormir:`, e));
    }
  }

  /** Só agentes deste computador que voltam com a mesma conversa, sem nada para fazer agora. */
  #mayHibernate(info: NodeInfo): boolean {
    const id = info.ref.node;
    if (!info.runtime || info.proxy || this.#hibernated.has(id) || this.#waking.has(id) || this.#setup.has(id)) return false;
    if (!isClaude(info.preset) && info.preset !== 'codex') return false;
    if (!this.#restoreOf(info)?.sessionId) return false;
    if (this.isForeign(info.ref.ws)) return false;
    const bus = this.#bus;
    return !bus || (!bus.peek(id) && !bus.deliveringOf(id) && !bus.processingOf(id));
  }

  /** Põe o agente para dormir: o processo sai e a memória volta; ele continua no canvas. */
  async hibernate(node: string): Promise<void> {
    const info = this.#nodes.get(node);
    if (!info || !this.#mayHibernate(info)) return;
    this.#hibernated.add(node);
    for (const l of this.#nodeChangedListeners) l(info);
    try {
      await this.manager.get(node)?.kill();
    } catch (e) {
      this.#hibernated.delete(node);
      throw e;
    }
    this.directory.setAlive(node, true);
    for (const l of this.#nodeChangedListeners) l(info);
  }

  /** Acorda (mesma conversa, mesmo lugar e ligações); as mensagens na fila são entregues depois. */
  wakeNode(node: string): Promise<NodeInfo> {
    const going = this.#waking.get(node);
    if (going) return going;
    const p = this.restartNode(node).finally(() => this.#waking.delete(node));
    this.#waking.set(node, p);
    return p;
  }
}

/**
 * A conversa do Claude Code ainda existe? (`--resume` de uma sessão que não existe sai na hora.)
 * Ela fica em `<config>/projects/<pasta>/<sessão>.jsonl`, onde `<config>` é `CLAUDE_CONFIG_DIR` ou `~/.claude`.
 */
export function claudeSessionExists(sessionId: string, configDir = process.env['CLAUDE_CONFIG_DIR'] || join(homedir(), '.claude')): boolean {
  if (!/^[A-Za-z0-9-]{1,128}$/.test(sessionId)) return false;
  const projects = join(configDir, 'projects');
  try {
    return readdirSync(projects, { withFileTypes: true }).some((d) => d.isDirectory() && existsSync(join(projects, d.name, `${sessionId}.jsonl`)));
  } catch {
    return false;
  }
}

/** Nome de arquivo sem pasta nem caracteres que o Windows recusa. */
function safeFileName(name: string): string {
  const base = [...basename(name.replace(/\\/g, '/'))]
    .map((c) => (c.charCodeAt(0) < 32 || '<>:"|?*'.includes(c) ? '_' : c))
    .join('')
    .trim();
  return (base && base !== '.' && base !== '..' ? base : 'imagem.png').slice(0, 120);
}
