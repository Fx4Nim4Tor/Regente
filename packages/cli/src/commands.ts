import { spawnSync } from 'node:child_process';
import { manualText } from '@regente/skills';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, dirname, isAbsolute, join, resolve } from 'node:path';
import { parseArgs, type ParseArgsConfig } from 'node:util';
import {
  ExitCode,
  HookEvent,
  PROTOCOL_VERSION,
  REGENTE_VERSION,
  ReplyStatus,
  SelfStatus,
  normalizeWebUrl,
  type MessageStatus,
  type PortalCommand,
  type ReplyInfo,
  type Sender,
} from '@regente/protocol';
import { codexNotifyPayload } from '@regente/adapters';
import { daemonInfoFile, regenteHome } from '@regente/storage';
import { selfUpdate } from './self-update.ts';
import { CraftTools, serveMcp, type CraftBackend } from './mcp.ts';
import { CliError, RpcClient, resolveIdentity, type Env, type Identity } from './client.ts';

/**
 * Comandos do MVP (PLANO 5.2). Saídas pensadas para agentes: o stdout traz só o
 * que interessa (corpo da resposta, id), o stderr traz os metadados, e o código
 * de saída diz o que aconteceu. `--json` troca o stdout por JSON.
 */

export interface CliIO {
  env: Env;
  stdout: (s: string) => void;
  stderr: (s: string) => void;
  readStdin: () => Promise<string>;
  readFile: (path: string) => string;
}

const DEFAULT_TIMEOUT_MS = 10 * 60_000;
const MAX_TIMEOUT_MS = 24 * 60 * 60_000;
const HOOK_TIMEOUT_MS = 3000;

export const USAGE = `regente ${REGENTE_VERSION} — talk to other agents through the Regente daemon

  regente whoami [--json]
  regente list [--json]
  regente ask <target> [text] [--stdin|--file F] [--timeout 10m] [--thread T] [--no-wait] [--json]
  regente ask --batch <json|-> [--timeout 10m]
  regente say <target> [text] [--stdin|--file F] [--thread T] [--json]
  regente reply <msgId> [text] [--stdin|--file F] [--status ok|error|partial] [--summary "one line"]
  regente wait <msgId> [--timeout 10m] [--json]
  regente orders [--all] [--limit N] [--json]     orders you sent to agents you lead, and how each is going
  regente inbox [list] [--unread] [--limit N] [--json]
  regente inbox read <msgId> [--json]
  regente inbox wait [--timeout 10m] [--json]
  regente status <idle|working|blocked|review|done> [note]
  regente note [list] [--json]                    notes connected to you on the canvas
  regente note read <title|id> [--json]
  regente note write|append <title|id> [text] [--stdin|--file F]
  regente vault [list [folder]] [--json]          the workspace vault: pages with one-line summaries
  regente vault read <page> [--json]
  regente vault write|append <page> [text] [--stdin|--file F]
  regente vault search <words> [--limit N] [--json]
  regente manual [topic]                          the full Regente manual, or only one topic (vault, notes, ...)
  regente team show [--json]                      (Mestre) everything already in the workspace (ids to reuse)
  regente team propose [file.json] [--stdin] [--timeout 30m] [--json]
                                                  (Mestre) propose a team; the human approves it on the canvas
  regente attach [list] [--json]                  files attached to the canvas and connected to you
  regente attach read <name|id>                   text files: prints the text; images/PDFs: prints the path
  regente attach path <name|id>
  regente folder [list] [--json]                  download folders (yours or of browsers connected to you) and their files
  regente folder read <file>                      text files: prints the text; PDFs/images/others: prints the path
  regente folder path <file>
  regente portal [list] [--json]                  portals (browsers and Androids) connected to you
  regente browser [list]                          browsers connected to you
  regente browser [name] <command> [--quiet]      read | click N | type N "text" [--enter] | key enter | wait "text"
                                                  | console | network | do 'type 1 "a"; click 3' ... (regente browser help)
  regente android [list]                          Android simulators connected to you
  regente android [name] <command> [--quiet]      read | tap N | type N "text" | scroll down | key back | launch App
                                                  | do 'tap 1; type 1 "x"; key enter' | screenshot ... (regente android help)
  regente craft [list]                            creative apps (FilmCraft, PhotoCraft) connected to you, and the folder they use
  regente craft <app> tools                       the app's tools (the same as the MCP tools of the regente server)
  regente craft <app> <tool> [key=value ...|'<json>']  call one tool (opens the app); images are saved and their path printed
  regente debug [--json]
  regente mcp                   (internal: the Regente MCP server agents get, with the creative apps' tools)
  regente hook <Event>          (internal: hooks pass JSON on stdin; Codex: hook Stop --codex '<json>')

Targets: name, node id (n_…) or Name@w_…. Durations: 30s, 10m, 1h (plain number = seconds).
Exit codes: 0 ok, 1 usage, 2 daemon unreachable, 3 timeout (message stays alive),
4 target not found/ambiguous, 5 permission denied, 6 target gone, 7 rejected,
8 target replied with error, 9 daemon internal error.`;

/** `10m`, `30s`, `1h`, `500ms`; número puro = segundos. */
export function parseDuration(text: string): number {
  const m = /^(\d+(?:\.\d+)?)(ms|s|m|h)?$/.exec(text.trim());
  if (!m) throw new CliError(ExitCode.USAGE, `invalid duration: ${text} (use e.g. 30s, 10m, 1h)`);
  const unit = { ms: 1, s: 1000, m: 60_000, h: 3_600_000 }[(m[2] ?? 's') as 'ms' | 's' | 'm' | 'h'];
  const ms = Math.round(Number(m[1]) * unit);
  if (ms > MAX_TIMEOUT_MS) throw new CliError(ExitCode.USAGE, 'timeout above 24h');
  return ms;
}

type Options = NonNullable<ParseArgsConfig['options']>;
const TEXT_OPTS: Options = { stdin: { type: 'boolean' }, file: { type: 'string' } };

/** Comandos do `regente android` (os mesmos de apps/desktop/src/main/android/commands.ts). */
const ANDROID_COMMANDS = new Set([
  'read', 'screen', 'tap', 'click', 'long', 'longpress', 'type', 'clear', 'key', 'press', 'back', 'home', 'recents', 'scroll', 'swipe',
  'open', 'launch', 'start', 'apps', 'url', 'wait', 'sleep', 'install', 'rotate', 'screenshot', 'do', 'help', 'guide',
]);

/** Junta palavras num roteiro do Android, com aspas onde precisa. */
/** Comandos de `regente browser` (o resto, na primeira posição, é o nome do portal). */
const BROWSER_COMMANDS = new Set([
  'read', 'snapshot', 'click', 'tap', 'dblclick', 'hover', 'type', 'fill', 'clear', 'key', 'press', 'select', 'check', 'uncheck', 'upload', 'download',
  'scroll', 'open', 'goto', 'back', 'forward', 'reload', 'url', 'wait', 'sleep', 'console', 'network', 'eval', 'js', 'viewport', 'screenshot',
  'do', 'help', 'guide',
]);

function quoteArgs(args: string[]): string {
  return args.map((a) => (a !== '' && /^[^\s"';\\]+$/.test(a) ? a : `"${a.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n')}"`)).join(' ');
}

function resolvePath(p: string): string {
  return isAbsolute(p) ? p : resolve(process.cwd(), p);
}
const JSON_OPT: Options = { json: { type: 'boolean' } };

function parse(args: string[], options: Options) {
  try {
    return parseArgs({ args, options, allowPositionals: true, strict: true });
  } catch (e) {
    throw new CliError(ExitCode.USAGE, (e as Error).message);
  }
}

async function bodyText(io: CliIO, positional: string[], values: Record<string, unknown>): Promise<string> {
  const sources = [positional.length > 0, values['stdin'] === true, typeof values['file'] === 'string'].filter(Boolean).length;
  if (sources > 1) throw new CliError(ExitCode.USAGE, 'give the text as arguments, --stdin or --file, not more than one');
  let text: string;
  if (values['stdin'] === true) text = await io.readStdin();
  else if (typeof values['file'] === 'string') {
    try {
      text = io.readFile(values['file']);
    } catch {
      throw new CliError(ExitCode.USAGE, `cannot read ${values['file']}`);
    }
  } else text = positional.join(' ');
  if (!text.trim()) throw new CliError(ExitCode.USAGE, 'empty message');
  return text;
}

function senderName(s: Sender): string {
  return s.kind === 'node' ? s.name : 'user';
}

/** Código de saída e linha de stderr para o fim de um ask. */
function outcome(status: MessageStatus, reply: ReplyInfo | null): { code: ExitCode; note: string } {
  if (reply) {
    const flags = [reply.reply_status !== 'ok' ? `status ${reply.reply_status}` : '', reply.inferred ? 'inferred from the end of the turn' : '']
      .filter(Boolean)
      .join(', ');
    return {
      code: reply.reply_status === 'error' ? ExitCode.REMOTE_ERROR : ExitCode.OK,
      note: `reply from ${senderName(reply.from)} (${reply.id}${flags ? `, ${flags}` : ''})`,
    };
  }
  switch (status) {
    case 'expired':
      return { code: ExitCode.TIMEOUT, note: 'the message expired (ttl) without a reply' };
    case 'failed':
      return { code: ExitCode.TARGET_GONE, note: 'delivery failed or the target exited' };
    case 'cancelled':
    case 'rejected':
      return { code: ExitCode.REJECTED, note: `the message was ${status}` };
    default:
      return { code: ExitCode.OK, note: `status ${status}` };
  }
}

/**
 * Argumentos de uma ferramenta (H25): um objeto JSON ou pares `chave=valor` (o valor vira JSON
 * quando dá: `seconds=3.5`, `params={"a":1}`). O PowerShell 5.1 tira as aspas duplas do JSON
 * passado a um programa; `{id:x}` assim volta a ser `{"id":"x"}`.
 */
export function craftParams(args: readonly string[]): Record<string, unknown> {
  if (args.length === 0) return {};
  const joined = args.join(' ').trim();
  if (joined.startsWith('{')) {
    try {
      return JSON.parse(joined) as Record<string, unknown>;
    } catch {
      // Sem aspas (PowerShell): põe aspas nas chaves e nos valores simples.
      const fixed = joined.replace(/([{,]\s*)([A-Za-z_][\w.-]*)\s*:/g, '$1"$2":').replace(/:\s*([A-Za-z_][\w./:-]*)\s*(?=[,}])/g, (m, v: string) => (/^(true|false|null)$/.test(v) ? m : `:"${v}"`));
      try {
        return JSON.parse(fixed) as Record<string, unknown>;
      } catch {
        throw new CliError(ExitCode.USAGE, `the arguments must be one JSON object or key=value pairs: ${joined}`);
      }
    }
  }
  const out: Record<string, unknown> = {};
  for (const a of args) {
    const i = a.indexOf('=');
    if (i <= 0) throw new CliError(ExitCode.USAGE, `expected key=value: ${a}`);
    const v = a.slice(i + 1);
    try {
      out[a.slice(0, i)] = JSON.parse(v);
    } catch {
      out[a.slice(0, i)] = v;
    }
  }
  return out;
}

/** Os apps de criação ligados, pelo daemon (H25). */
function rpcCraftBackend(client: RpcClient): CraftBackend {
  return {
    linked: async () => (await client.call('craft.linked', {})).crafts,
    open: async (id) => (await client.call('craft.open', { craft: id })).craft,
  };
}

function printJson(io: CliIO, value: unknown): void {
  io.stdout(JSON.stringify(value, null, 2) + '\n');
}

/** `wait` com mensagem de timeout útil para quem chamou. */
async function waitFor(client: RpcClient, id: string, timeoutMs: number) {
  try {
    return await client.call('wait', { id, timeout_ms: timeoutMs });
  } catch (e) {
    if (e instanceof CliError && e.exitCode === ExitCode.TIMEOUT) {
      throw new CliError(ExitCode.TIMEOUT, `no reply yet; the message is still alive. Wait again with: regente wait ${id}`, { id });
    }
    throw e;
  }
}

const STATE_NOTICE: Partial<Record<string, string>> = {
  busy: 'is busy; the message is queued and goes in when its current turn ends',
  starting: 'is still starting; the message is queued',
  unknown: 'is in an uncertain state; the message is queued and goes in as soon as its prompt is free (the human can also press "Destravar" on it)',
  waiting_input: 'is waiting for the human (permission or question); the message is queued until that is answered',
  blocked: 'declared itself blocked; the message is queued',
};

/**
 * G0: quem pergunta fica sabendo se o destino não está livre, em vez de esperar calado. Só um
 * aviso: qualquer erro aqui é ignorado.
 */
async function targetNotice(client: RpcClient, target: string): Promise<string | null> {
  try {
    const { peers } = await client.call('list', {});
    const want = target.toLowerCase();
    const peer = peers.find((p) => p.address.toLowerCase() === want || p.name.toLowerCase() === want);
    const notice = peer && STATE_NOTICE[peer.state];
    return notice ? `${peer.name} ${notice}` : null;
  } catch {
    return null;
  }
}

type Command = (client: RpcClient, args: string[], io: CliIO, id: Identity) => Promise<ExitCode>;

const COMMANDS: Record<string, Command> = {
  /** Notas do canvas ligadas a você (L6): list, read, write, append. */
  async note(client, args, io) {
    const [sub = 'list', ...rest] = args;
    if (sub === 'list') {
      const { values } = parse(rest, JSON_OPT);
      const r = await client.call('note.list', {});
      if (values['json']) printJson(io, r);
      else if (r.notes.length === 0) io.stdout('no connected notes\n');
      else for (const n of r.notes) io.stdout(`${n.title}\t${n.chars} chars\t${n.updated_by ? `by ${n.updated_by}` : '-'}\n`);
      return ExitCode.OK;
    }
    if (sub === 'read') {
      const { values, positionals } = parse(rest, JSON_OPT);
      const [ref] = positionals;
      if (!ref) throw new CliError(ExitCode.USAGE, 'usage: regente note read <title|id>');
      const r = await client.call('note.read', { note: ref });
      if (values['json']) printJson(io, r);
      else {
        io.stdout(r.text.endsWith('\n') || r.text === '' ? r.text : `${r.text}\n`);
        // Imagens da nota: o caminho de cada uma (o Claude Code abre imagens pelo caminho).
        if (r.images.length) io.stdout(`\nimages:\n${r.images.map((i) => `${i}\n`).join('')}`);
      }
      return ExitCode.OK;
    }
    if (sub === 'write' || sub === 'append') {
      // Texto de nota começa muito com "- " (item de lista): isso é texto, não opção.
      const { values, positionals } = parse(
        rest.map((a, i) => (/^-[\s\d]/.test(a) && rest[i - 1] !== '--file' ? `\u0000${a}` : a)),
        { ...TEXT_OPTS, ...JSON_OPT },
      );
      for (let i = 0; i < positionals.length; i++) if (positionals[i]!.startsWith('\u0000')) positionals[i] = positionals[i]!.slice(1);
      const [ref, ...words] = positionals;
      if (!ref) throw new CliError(ExitCode.USAGE, `usage: regente note ${sub} <title|id> [text]`);
      const text = await bodyText(io, words, values);
      const r = await client.call('note.write', { note: ref, text, mode: sub === 'append' ? 'append' : 'replace' });
      if (values['json']) printJson(io, r);
      else io.stderr(`${sub === 'append' ? 'appended to' : 'wrote'} ${r.note.title} (${r.note.chars} chars)\n`);
      return ExitCode.OK;
    }
    throw new CliError(ExitCode.USAGE, `unknown note command: ${sub} (list, read, write, append)`);
  },

  /** H32: o cofre do workspace (memória compartilhada em Markdown). */
  async vault(client, args, io) {
    const [sub = 'list', ...rest] = args;
    if (sub === 'list') {
      const { values, positionals } = parse(rest, JSON_OPT);
      const r = await client.call('vault.list', positionals[0] ? { dir: positionals[0] } : {});
      if (values['json']) printJson(io, r);
      else if (r.pages.length === 0) io.stdout(`the vault is empty (${r.root})\n`);
      else for (const pg of r.pages) io.stdout(`${pg.path}\t${pg.summary || pg.title}\n`);
      return ExitCode.OK;
    }
    if (sub === 'read') {
      const { values, positionals } = parse(rest, JSON_OPT);
      const [path] = positionals;
      if (!path) throw new CliError(ExitCode.USAGE, 'usage: regente vault read <page>');
      const r = await client.call('vault.read', { path });
      if (values['json']) printJson(io, r);
      else io.stdout(r.text.endsWith('\n') || r.text === '' ? r.text : `${r.text}\n`);
      return ExitCode.OK;
    }
    if (sub === 'write' || sub === 'append') {
      // Como nas notas: texto que começa com "- " é texto, não opção.
      const { values, positionals } = parse(
        rest.map((a, i) => (/^-[\s\d]/.test(a) && rest[i - 1] !== '--file' ? `\u0000${a}` : a)),
        { ...TEXT_OPTS, ...JSON_OPT },
      );
      for (let i = 0; i < positionals.length; i++) if (positionals[i]!.startsWith('\u0000')) positionals[i] = positionals[i]!.slice(1);
      const [path, ...words] = positionals;
      if (!path) throw new CliError(ExitCode.USAGE, `usage: regente vault ${sub} <page> [text]`);
      const text = await bodyText(io, words, values);
      const r = await client.call('vault.write', { path, text, mode: sub === 'append' ? 'append' : 'replace' });
      if (values['json']) printJson(io, r);
      else io.stderr(`${sub === 'append' ? 'appended to' : 'wrote'} ${r.page.path} (${r.page.bytes} bytes)\n`);
      return ExitCode.OK;
    }
    if (sub === 'search') {
      const { values, positionals } = parse(rest, { ...JSON_OPT, limit: { type: 'string' } });
      const query = positionals.join(' ').trim();
      if (!query) throw new CliError(ExitCode.USAGE, 'usage: regente vault search <words>');
      const limit = values['limit'] ? Math.max(1, Math.min(30, Number(values['limit']) || 10)) : 10;
      const r = await client.call('vault.search', { query, limit });
      if (values['json']) printJson(io, r);
      else if (r.hits.length === 0) io.stdout('nothing found\n');
      else for (const h of r.hits) io.stdout(`${h.path}\t${h.title}\n  ${h.line}\n`);
      return ExitCode.OK;
    }
    throw new CliError(ExitCode.USAGE, `unknown vault command: ${sub} (list, read, write, append, search)`);
  },

  /** H32: o Mestre propõe uma equipe; espera o humano aprovar no canvas. */
  async team(client, args, io) {
    const [sub, ...rest] = args;
    // H40: tudo o que já está no workspace (para aproveitar antes de propor).
    if (sub === 'show') {
      const { values } = parse(rest, JSON_OPT);
      const r = await client.call('team.show', {});
      if (values['json']) {
        printJson(io, r);
        return ExitCode.OK;
      }
      const name = new Map<string, string>([...r.agents.map((a) => [a.id, a.name] as const), ...r.notes.map((n) => [n.id, `note "${n.title}"`] as const), ...r.crafts.map((c) => [c.id, c.app] as const)]);
      io.stdout(`agents (${r.agents.length}):
`);
      for (const a of r.agents) {
        const tags = [a.self ? 'you' : a.mine ? 'created by you' : 'existing', a.preset, a.model, a.state].filter(Boolean).join(', ');
        io.stdout(`  ${a.id}	${a.name}	${a.role ?? '-'}	(${tags})
`);
      }
      io.stdout(`notes (${r.notes.length}):
`);
      for (const n of r.notes) io.stdout(`  ${n.id}	${n.title}
`);
      io.stdout(`creation apps (${r.crafts.length}):
`);
      for (const c of r.crafts) io.stdout(`  ${c.id}	${c.app}
`);
      io.stdout(`links (${r.connections.length}):
`);
      for (const l of r.connections) {
        const [a, b] = [name.get(l.a) ?? l.a, name.get(l.b) ?? l.b];
        io.stdout(l.lead ? `  ${name.get(l.lead) ?? l.lead} -> ${l.lead === l.a ? b : a} (leads)
` : `  ${a} <-> ${b}
`);
      }
      return ExitCode.OK;
    }
    if (sub !== 'propose') throw new CliError(ExitCode.USAGE, 'usage: regente team show [--json] | regente team propose [file.json] [--stdin] [--timeout 30m]');
    const { values, positionals } = parse(rest, { ...TEXT_OPTS, ...JSON_OPT, timeout: { type: 'string' } });
    const file = positionals[0] && positionals[0] !== '-' ? positionals[0] : typeof values['file'] === 'string' ? values['file'] : null;
    let raw: string;
    if (file) {
      try {
        raw = io.readFile(file);
      } catch {
        throw new CliError(ExitCode.USAGE, `cannot read ${file}`);
      }
    } else raw = await io.readStdin();
    let spec: unknown;
    try {
      spec = JSON.parse(raw);
    } catch (e) {
      throw new CliError(ExitCode.USAGE, `the proposal is not valid JSON: ${(e as Error).message}`);
    }
    const timeout = typeof values['timeout'] === 'string' ? parseDuration(values['timeout']) : 30 * 60_000;
    io.stderr('[regente] proposal sent; waiting for the human to approve it on the canvas…\n');
    const r = await client.call('team.propose', { spec: spec as never, timeout_ms: timeout });
    if (values['json']) printJson(io, r);
    else {
      io.stdout(`decision: ${r.decision}${r.message ? ` — ${r.message}` : ''}\n`);
      for (const [ref, id] of Object.entries(r.created)) io.stdout(`agent ${ref}: ${id}\n`);
      for (const [ref, id] of Object.entries(r.notes)) io.stdout(`note ${ref}: ${id}\n`);
      for (const [ref, id] of Object.entries(r.crafts ?? {})) io.stdout(`app ${ref}: ${id}\n`);
      for (const ref of r.installing ?? []) io.stdout(`app ${ref}: installing (appears on the canvas when done)\n`);
      for (const id of r.removed) io.stdout(`removed: ${id}\n`);
      for (const id of r.updated ?? []) io.stdout(`updated role: ${id}\n`);
    }
    return r.decision === 'approved' || r.decision === 'edited' ? ExitCode.OK : r.decision === 'timeout' ? ExitCode.TIMEOUT : ExitCode.REJECTED;
  },

  /** Anexos (arquivos) ligados a você (C5): list, read, path. */
  async attach(client, args, io) {
    const [sub = 'list', ...rest] = args;
    const { values, positionals } = parse(rest, JSON_OPT);
    if (sub === 'list') {
      const r = await client.call('attach.list', {});
      if (values['json']) printJson(io, r);
      else if (r.attachments.length === 0) io.stdout('no connected attachments\n');
      else for (const a of r.attachments) io.stdout(`${a.name}\t${a.kind}\t${a.size} bytes\t${a.path}\n`);
      return ExitCode.OK;
    }
    if (sub === 'read' || sub === 'path') {
      const ref = positionals.join(' ');
      if (!ref) throw new CliError(ExitCode.USAGE, `usage: regente attach ${sub} <name|id>`);
      const r = await client.call('attach.read', { attachment: ref });
      if (values['json']) printJson(io, r);
      else if (sub === 'path') io.stdout(`${r.attachment.path}\n`);
      else if (r.text !== null) io.stdout(r.text.endsWith('\n') || r.text === '' ? r.text : `${r.text}\n`);
      else {
        // Imagem, PDF etc.: o agente abre pelo caminho (o Claude Code lê imagens e PDFs).
        io.stdout(`${r.attachment.path}\n`);
        io.stderr(`[regente] ${r.attachment.name} is a ${r.attachment.kind} file; open it from the path above\n`);
      }
      return ExitCode.OK;
    }
    throw new CliError(ExitCode.USAGE, `unknown attach command: ${sub} (list, read, path)`);
  },

  /**
   * Apps de criação ligados (H25), a reserva do MCP: `regente craft` lista; `regente craft <app>
   * tools` lista as ferramentas; `regente craft <app> <ferramenta> '<json>'` chama uma (abre o app).
   */
  async craft(client, args, io) {
    const tools = new CraftTools(rpcCraftBackend(client));
    try {
      const linked = await tools.refresh();
      const [app, tool, ...rest] = args;
      if (!app || app === 'list') {
        if (linked.length === 0) io.stdout('no creative apps connected to you\n');
        for (const c of linked) io.stdout(`${c.label}\t${c.title} ${c.version ?? '(not installed)'}\t${c.running ? 'open' : 'closed'}\tfolder: ${c.root}\n`);
        return ExitCode.OK;
      }
      const craft = linked.find((c) => c.label === app.toLowerCase() || c.title.toLowerCase() === app.toLowerCase());
      if (!craft) throw new CliError(ExitCode.TARGET_NOT_FOUND, `creative app not connected to you: ${app} (see regente craft)`);
      if (!tool || tool === 'tools') {
        for (const t of await tools.tools()) if (t.name.startsWith(`${craft.label}_`)) io.stdout(`${t.name.slice(craft.label.length + 1)}\t${(t.description ?? '').replace(/^\[[^\]]*\]\s*/, '').split('\n')[0]}\n`);
        return ExitCode.OK;
      }
      const params = craftParams(rest);
      const r = await tools.call(`${craft.label}_${tool}`, params);
      for (const c of r.content ?? []) {
        if (c['type'] === 'text') io.stdout(`${String(c['text'])}\n`);
        else if (c['type'] === 'image' && typeof c['data'] === 'string') {
          const file = join(tmpdir(), `regente-${craft.label}-${Date.now()}.png`);
          writeFileSync(file, Buffer.from(c['data'], 'base64'));
          io.stdout(`image: ${file}\n`);
        }
      }
      return r.isError ? ExitCode.REMOTE_ERROR : ExitCode.OK;
    } finally {
      tools.close();
    }
  },

  /** Pastas de downloads dos navegadores (H8): list, read, path. */
  async folder(client, args, io) {
    const [sub = 'list', ...rest] = args;
    const { values, positionals } = parse(rest, JSON_OPT);
    if (sub === 'list') {
      const r = await client.call('folder.list', {});
      if (values['json']) printJson(io, r);
      else if (r.folders.length === 0) io.stdout('no connected download folders\n');
      else
        for (const f of r.folders) {
          io.stdout(`${f.name}\t${f.path}${f.portal ? `\t(downloads of ${f.portal})` : ''}\n`);
          if (f.files.length === 0) io.stdout('  (empty)\n');
          for (const x of f.files) io.stdout(`  ${x.name}\t${x.size} bytes\t${x.path}\n`);
        }
      return ExitCode.OK;
    }
    if (sub === 'read' || sub === 'path') {
      const ref = positionals.join(' ');
      if (!ref) throw new CliError(ExitCode.USAGE, `usage: regente folder ${sub} <file>`);
      const r = await client.call('folder.read', { file: ref });
      if (values['json']) printJson(io, r);
      else if (sub === 'path' || r.text === null) {
        io.stdout(`${r.file.path}\n`);
        if (sub === 'read') io.stderr(`[regente] ${r.file.name} is not a text file; open it from the path above\n`);
      } else io.stdout(r.text.endsWith('\n') || r.text === '' ? r.text : `${r.text}\n`);
      return ExitCode.OK;
    }
    throw new CliError(ExitCode.USAGE, `unknown folder command: ${sub} (list, read, path)`);
  },

  /** Portais (navegadores) ligados a você (C4). */
  async portal(client, args, io) {
    const [first = 'list', ...rest] = args;
    if (first === 'list') {
      const { values } = parse(rest, JSON_OPT);
      const r = await client.call('portal.list', {});
      if (values['json']) printJson(io, r);
      else if (r.portals.length === 0) io.stdout('no connected portals\n');
      else for (const p of r.portals) io.stdout(`${p.title}\t${p.device}\t${p.url}\n`);
      return ExitCode.OK;
    }
    const ref = first;
    const [cmd, ...more] = rest;
    const { values, positionals } = parse(more, { ...JSON_OPT, ...TEXT_OPTS });
    let command: PortalCommand;
    switch (cmd) {
      case 'open': {
        const [url] = positionals;
        if (!url) throw new CliError(ExitCode.USAGE, 'usage: regente portal <title|id> open <url>');
        const full = normalizeWebUrl(url);
        if (!full) throw new CliError(ExitCode.USAGE, 'the portal only opens http:// or https:// addresses');
        command = { cmd: 'open', url: full };
        break;
      }
      case 'read':
      case 'url':
      case 'screenshot':
      case 'back':
        command = { cmd };
        break;
      case 'click': {
        const selector = positionals.join(' ');
        if (!selector) throw new CliError(ExitCode.USAGE, 'usage: regente portal <title|id> click <css selector>');
        command = { cmd: 'click', selector };
        break;
      }
      case 'type': {
        const [selector, ...words] = positionals;
        if (!selector) throw new CliError(ExitCode.USAGE, 'usage: regente portal <title|id> type <css selector> [text] [--stdin|--file F]');
        command = { cmd: 'type', selector, text: await bodyText(io, words, values) };
        break;
      }
      default:
        throw new CliError(ExitCode.USAGE, `usage: regente portal <title|id> <open|read|url|screenshot|click|type|back> (got: ${cmd ?? 'nothing'})`);
    }
    const r = await client.call('portal.do', { portal: ref, command });
    if (values['json']) printJson(io, r);
    else if (r.ok) io.stdout(r.output.endsWith('\n') || r.output === '' ? r.output : `${r.output}\n`);
    if (!r.ok) throw new CliError(ExitCode.REMOTE_ERROR, `portal ${r.portal.title}: ${r.output}`);
    return ExitCode.OK;
  },

  /**
   * Simulador Android ligado a você (E4). O nome do aparelho é opcional quando só há um. Cada ação
   * já devolve a tela nova; `do '<a>; <b>'` roda vários passos numa chamada.
   */
  async android(client, args, io) {
    let quiet = false;
    let json = false;
    const words = args.filter((a) => {
      if (a === '--quiet' || a === '-q') return !(quiet = true);
      if (a === '--json') return !(json = true);
      return true;
    });
    const r = await client.call('portal.list', {});
    const androids = r.portals.filter((p) => p.device === 'android');
    if (words.length === 0 || (words.length === 1 && words[0] === 'list')) {
      if (json) printJson(io, { portals: androids });
      else if (androids.length === 0) io.stdout('no Android connected to you (ask the human to connect one on the canvas)\n');
      else for (const p of androids) io.stdout(`${p.title}\n`);
      return ExitCode.OK;
    }
    // O primeiro argumento é o aparelho se não for um comando e houver mais depois dele.
    let ref: string | undefined;
    if (words.length > 1 && !ANDROID_COMMANDS.has(words[0]!.toLowerCase())) ref = words.shift();
    if (!ref) {
      if (androids.length === 0) throw new CliError(ExitCode.TARGET_NOT_FOUND, 'no Android connected to you (ask the human to connect one on the canvas)');
      if (androids.length > 1) throw new CliError(ExitCode.USAGE, `several Androids are connected to you; say which: regente android <name> ${words.join(' ')} (${androids.map((p) => p.title).join(', ')})`);
      ref = androids[0]!.id;
    }
    // Caminhos de arquivo relativos à pasta de quem chamou (o app roda em outra).
    if (words[0]?.toLowerCase() === 'install' && words[1]) words[1] = resolvePath(words[1]);
    const script = words[0]?.toLowerCase() === 'do' ? words.slice(1).join('; ') : quoteArgs(words);
    const command: PortalCommand = quiet ? { cmd: 'android', script, quiet: true } : { cmd: 'android', script };
    const res = await client.call('portal.do', { portal: ref, command });
    if (json) printJson(io, res);
    else io.stdout(res.output.endsWith('\n') || res.output === '' ? res.output : `${res.output}\n`);
    if (!res.ok) throw new CliError(ExitCode.REMOTE_ERROR, `android ${res.portal.title}: the command failed (see above)`);
    return ExitCode.OK;
  },

  /**
   * Navegador ligado a você (F3), no molde do Android: o nome do portal é opcional quando só há um;
   * cada ação devolve a página nova; `do '<a>; <b>'` roda vários passos numa chamada.
   */
  async browser(client, args, io) {
    let quiet = false;
    let json = false;
    const words = args.filter((a) => {
      if (a === '--quiet' || a === '-q') return !(quiet = true);
      if (a === '--json') return !(json = true);
      return true;
    });
    const r = await client.call('portal.list', {});
    const browsers = r.portals.filter((p) => p.device !== 'android');
    if (words.length === 0 || (words.length === 1 && words[0] === 'list')) {
      if (json) printJson(io, { portals: browsers });
      else if (browsers.length === 0) io.stdout('no browser connected to you (ask the human to connect one on the canvas)\n');
      else for (const p of browsers) io.stdout(`${p.title}\t${p.url}\n`);
      return ExitCode.OK;
    }
    let ref: string | undefined;
    if (words.length > 1 && !BROWSER_COMMANDS.has(words[0]!.toLowerCase())) ref = words.shift();
    if (!ref) {
      if (browsers.length === 0) throw new CliError(ExitCode.TARGET_NOT_FOUND, 'no browser connected to you (ask the human to connect one on the canvas)');
      if (browsers.length > 1) throw new CliError(ExitCode.USAGE, `several browsers are connected to you; say which: regente browser <name> ${words.join(' ')} (${browsers.map((p) => p.title).join(', ')})`);
      ref = browsers[0]!.id;
    }
    // Arquivos para upload: relativos à pasta de quem chamou (o app roda em outra).
    if (words[0]?.toLowerCase() === 'upload') for (let i = 2; i < words.length; i++) words[i] = resolvePath(words[i]!);
    const script = words[0]?.toLowerCase() === 'do' ? words.slice(1).join('; ') : quoteArgs(words);
    const command: PortalCommand = quiet ? { cmd: 'browser', script, quiet: true } : { cmd: 'browser', script };
    const res = await client.call('portal.do', { portal: ref, command });
    if (json) printJson(io, res);
    else io.stdout(res.output.endsWith('\n') || res.output === '' ? res.output : `${res.output}\n`);
    if (!res.ok) throw new CliError(ExitCode.REMOTE_ERROR, `browser ${res.portal.title}: the command failed (see above)`);
    return ExitCode.OK;
  },

  async whoami(client, args, io) {
    const { values } = parse(args, JSON_OPT);
    const r = await client.call('whoami', {});
    if (values['json']) printJson(io, r);
    else {
      const you = r.you.kind === 'node' ? `${r.you.name} (${r.you.node}, workspace ${r.you.ws})` : `${r.you.name} (human)`;
      io.stdout(`${you}\ncapabilities: ${r.capabilities.join(', ')}\n`);
    }
    return ExitCode.OK;
  },

  async list(client, args, io) {
    const { values } = parse(args, JSON_OPT);
    const r = await client.call('list', {});
    if (values['json']) {
      printJson(io, r);
      return ExitCode.OK;
    }
    io.stdout(`you: ${r.you.kind === 'node' ? r.you.name : 'user (human)'}\n`);
    if (r.peers.length === 0) io.stdout('no connected agents\n');
    for (const p of r.peers) {
      // H20: modo da ligação e o que ele declarou (done, blocked…) no último turno.
      const link = p.link === 'lead' ? '\tyou lead' : p.link === 'follow' ? '\tleads you' : '';
      const declared = p.declared ? `\tsaid ${p.declared}` : '';
      io.stdout(`${p.address}\t${p.state}\t${p.preset}${p.role ? `\t${p.role}` : ''}${link}${declared}\n`);
    }
    return ExitCode.OK;
  },

  async ask(client, args, io) {
    const { values, positionals } = parse(args, {
      ...TEXT_OPTS,
      ...JSON_OPT,
      timeout: { type: 'string' },
      thread: { type: 'string' },
      'no-wait': { type: 'boolean' },
      batch: { type: 'string' },
    });
    const timeoutMs = typeof values['timeout'] === 'string' ? parseDuration(values['timeout']) : DEFAULT_TIMEOUT_MS;
    if (typeof values['batch'] === 'string') return askBatch(client, values['batch'], timeoutMs, io);

    const [target, ...rest] = positionals;
    if (!target) throw new CliError(ExitCode.USAGE, 'usage: regente ask <target> [text]');
    const text = await bodyText(io, rest, values);
    const sent = await client.call('ask', {
      to: target,
      text,
      ...(typeof values['thread'] === 'string' && { thread: values['thread'] }),
    });
    if (values['no-wait']) {
      if (values['json']) printJson(io, sent);
      else io.stdout(`${sent.id}\n`);
      return ExitCode.OK;
    }
    io.stderr(`[regente] asked ${target} (${sent.id}); waiting up to ${Math.round(timeoutMs / 1000)}s\n`);
    const busy = await targetNotice(client, target);
    if (busy) io.stderr(`[regente] ${busy}\n`);
    const r = await waitFor(client, sent.id, timeoutMs);
    const { code, note } = outcome(r.status, r.reply);
    if (values['json']) printJson(io, r);
    else if (r.reply) io.stdout(r.reply.text.endsWith('\n') ? r.reply.text : `${r.reply.text}\n`);
    io.stderr(`[regente] ${note}\n`);
    return code;
  },

  async say(client, args, io) {
    const { values, positionals } = parse(args, { ...TEXT_OPTS, ...JSON_OPT, thread: { type: 'string' } });
    const [target, ...rest] = positionals;
    if (!target) throw new CliError(ExitCode.USAGE, 'usage: regente say <target> [text]');
    const sent = await client.call('say', {
      to: target,
      text: await bodyText(io, rest, values),
      ...(typeof values['thread'] === 'string' && { thread: values['thread'] }),
    });
    if (values['json']) printJson(io, sent);
    else io.stdout(`${sent.id}\n`);
    return ExitCode.OK;
  },

  async reply(client, args, io) {
    const { values, positionals } = parse(args, { ...TEXT_OPTS, ...JSON_OPT, status: { type: 'string' }, summary: { type: 'string' } });
    const [corr, ...rest] = positionals;
    if (!corr) throw new CliError(ExitCode.USAGE, 'usage: regente reply <msgId> [text]');
    const status = ReplyStatus.safeParse(values['status'] ?? 'ok');
    if (!status.success) throw new CliError(ExitCode.USAGE, '--status must be ok, error or partial');
    const summary = typeof values['summary'] === 'string' && values['summary'].trim() ? values['summary'].trim().slice(0, 500) : undefined;
    const r = await client.call('reply', { corr, text: await bodyText(io, rest, values), status: status.data, ...(summary && { summary }) });
    if (values['json']) printJson(io, r);
    else io.stdout(`${r.id}\n`);
    return ExitCode.OK;
  },

  async wait(client, args, io) {
    const { values, positionals } = parse(args, { ...JSON_OPT, timeout: { type: 'string' } });
    const [id] = positionals;
    if (!id) throw new CliError(ExitCode.USAGE, 'usage: regente wait <msgId>');
    const timeoutMs = typeof values['timeout'] === 'string' ? parseDuration(values['timeout']) : DEFAULT_TIMEOUT_MS;
    const r = await waitFor(client, id, timeoutMs);
    const { code, note } = outcome(r.status, r.reply);
    if (values['json']) printJson(io, r);
    else if (r.reply) io.stdout(r.reply.text.endsWith('\n') ? r.reply.text : `${r.reply.text}\n`);
    io.stderr(`[regente] ${note}\n`);
    return code;
  },

  async orders(client, args, io) {
    const { values } = parse(args, { ...JSON_OPT, all: { type: 'boolean' }, limit: { type: 'string' } });
    const limit = typeof values['limit'] === 'string' ? Number(values['limit']) : 30;
    const r = await client.call('orders', { all: values['all'] === true, limit });
    if (values['json']) {
      printJson(io, r);
      return ExitCode.OK;
    }
    if (r.orders.length === 0) io.stdout(values['all'] ? 'you have not asked anyone yet\n' : 'no orders to agents you lead (use --all for every ask you sent)\n');
    for (const o of r.orders) {
      io.stdout(`${o.id}\t${o.to}\t${o.progress}\t${o.text.replace(/\s+/g, ' ')}\n`);
      if (o.note) io.stdout(`  note: ${o.note}\n`);
      if (o.reply) io.stdout(`  reply: ${o.reply.replace(/\s+/g, ' ')}\n`);
    }
    return ExitCode.OK;
  },

  async inbox(client, args, io) {
    const sub = args[0] && !args[0].startsWith('-') ? args[0] : 'list';
    const rest = sub === args[0] ? args.slice(1) : args;
    if (sub === 'list') {
      const { values } = parse(rest, { ...JSON_OPT, unread: { type: 'boolean' }, limit: { type: 'string' } });
      const limit = typeof values['limit'] === 'string' ? Number(values['limit']) : 50;
      if (!Number.isInteger(limit) || limit < 1 || limit > 500) throw new CliError(ExitCode.USAGE, '--limit must be 1..500');
      const r = await client.call('inbox.list', { unread_only: values['unread'] === true, limit });
      if (values['json']) printJson(io, r);
      else {
        if (r.messages.length === 0) io.stdout('inbox is empty\n');
        for (const m of r.messages) {
          io.stdout(`${m.unread ? '*' : ' '} ${m.id}\t${m.kind}\tfrom ${senderName(m.from)}\t${m.status}\t${m.preview}\n`);
        }
      }
      return ExitCode.OK;
    }
    if (sub === 'read') {
      const { values, positionals } = parse(rest, JSON_OPT);
      if (!positionals[0]) throw new CliError(ExitCode.USAGE, 'usage: regente inbox read <msgId>');
      const { message } = await client.call('inbox.read', { id: positionals[0] });
      if (values['json']) printJson(io, message);
      else {
        io.stderr(`[regente] ${message.kind} ${message.id} from ${senderName(message.from)}${message.kind === 'ask' ? ` (answer with: regente reply ${message.id} "<result>")` : ''}\n`);
        io.stdout(message.body.text.endsWith('\n') ? message.body.text : `${message.body.text}\n`);
      }
      return ExitCode.OK;
    }
    if (sub === 'wait') {
      const { values } = parse(rest, { ...JSON_OPT, timeout: { type: 'string' } });
      const timeoutMs = typeof values['timeout'] === 'string' ? parseDuration(values['timeout']) : DEFAULT_TIMEOUT_MS;
      const { message } = await client.call('inbox.wait', { timeout_ms: timeoutMs });
      if (values['json']) printJson(io, message);
      else {
        io.stderr(`[regente] ${message.kind} ${message.id} from ${senderName(message.from)}\n`);
        io.stdout(message.body.text.endsWith('\n') ? message.body.text : `${message.body.text}\n`);
      }
      return ExitCode.OK;
    }
    throw new CliError(ExitCode.USAGE, `unknown inbox command: ${sub}`);
  },

  async status(client, args, io) {
    const { positionals } = parse(args, {});
    const [s, ...note] = positionals;
    const status = SelfStatus.safeParse(s);
    if (!status.success) throw new CliError(ExitCode.USAGE, 'usage: regente status <idle|working|blocked|review|done> [note]');
    const r = await client.call('status.set', { status: status.data, ...(note.length > 0 && { note: note.join(' ') }) });
    io.stdout(`${r.state}\n`);
    return ExitCode.OK;
  },
};

async function askBatch(client: RpcClient, spec: string, timeoutMs: number, io: CliIO): Promise<ExitCode> {
  let map: Record<string, unknown>;
  try {
    map = JSON.parse(spec === '-' ? await io.readStdin() : spec) as Record<string, unknown>;
  } catch {
    throw new CliError(ExitCode.USAGE, '--batch expects a JSON object {"Name": "text", ...}');
  }
  const entries = Object.entries(map ?? {});
  if (entries.length === 0 || entries.some(([, v]) => typeof v !== 'string' || !v.trim())) {
    throw new CliError(ExitCode.USAGE, '--batch expects a non-empty JSON object of name → text');
  }
  const results = await Promise.all(
    entries.map(async ([name, text]) => {
      try {
        const sent = await client.call('ask', { to: name, text: text as string });
        const r = await waitFor(client, sent.id, timeoutMs);
        const { code } = outcome(r.status, r.reply);
        return { code, item: { name, id: sent.id, status: r.status, body: r.reply?.text ?? null, reply_status: r.reply?.reply_status ?? null, inferred: r.reply?.inferred ?? false } };
      } catch (e) {
        const err = e instanceof CliError ? e : new CliError(ExitCode.INTERNAL, String(e));
        const id = (err.data as { id?: string } | undefined)?.id ?? null;
        return { code: err.exitCode, item: { name, id, status: 'error', body: null, error: err.message } };
      }
    }),
  );
  printJson(io, results.map((r) => r.item));
  return results.find((r) => r.code !== ExitCode.OK)?.code ?? ExitCode.OK;
}

/** `regente hook <Evento>`: nunca falha alto (código 2 bloquearia o agente no Claude Code). */
async function hook(args: string[], io: CliIO): Promise<ExitCode> {
  const event = HookEvent.safeParse(args[0]);
  if (!event.success) {
    io.stderr(`regente hook: unknown event ${args[0] ?? '(none)'}\n`);
    return ExitCode.OK;
  }
  try {
    // H22: o `notify` do Codex passa o JSON como último argumento (e o stdin pode nem fechar).
    let payload: Record<string, unknown>;
    if (args[1] === '--codex') {
      const p = codexNotifyPayload(args[2] ?? '');
      if (!p) return ExitCode.OK;
      payload = p;
    } else {
      const raw = await io.readStdin();
      payload = raw.trim() ? (JSON.parse(raw) as Record<string, unknown>) : {};
    }
    const id = resolveIdentity(io.env);
    const client = await RpcClient.open(id);
    try {
      const r = await Promise.race([
        client.call('hook', { event: event.data, payload }),
        new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout')), HOOK_TIMEOUT_MS).unref()),
      ]);
      // Contexto extra para o agente (E5): o Claude Code o junta ao prompt, sem abrir um turno.
      if (r.context && (event.data === 'UserPromptSubmit' || event.data === 'SessionStart')) {
        io.stdout(JSON.stringify({ hookSpecificOutput: { hookEventName: event.data, additionalContext: r.context } }) + '\n');
      }
    } finally {
      client.close();
    }
  } catch (e) {
    io.stderr(`regente hook ${event.data}: ${(e as Error).message}\n`);
  }
  return ExitCode.OK;
}

/**
 * Versão do Regente empacotado (H23): a lista de arquivos ao lado (`resources/manifest.json`, com
 * a CLI em `resources/cli`). Fora do pacote, `null`.
 */
function releaseVersion(): string | null {
  try {
    const m = JSON.parse(readFileSync(join(dirname(process.execPath), '..', 'manifest.json'), 'utf8')) as { app?: string; version?: string };
    return m.app === 'regente' && typeof m.version === 'string' ? m.version : null;
  } catch {
    return null;
  }
}

function findOnPath(env: Env): string | null {
  const dirs = (env['PATH'] ?? env['Path'] ?? '').split(delimiter).filter(Boolean);
  const names = process.platform === 'win32' ? ['regente.exe', 'regente.cmd', 'regente.ps1'] : ['regente'];
  for (const d of dirs) for (const n of names) if (existsSync(join(d, n))) return join(d, n);
  return null;
}

function isElevated(): boolean | null {
  if (process.platform === 'win32') {
    const r = spawnSync('net', ['session'], { stdio: 'ignore', windowsHide: true, timeout: 3000 });
    return r.status === null ? null : r.status === 0;
  }
  return typeof process.getuid === 'function' ? process.getuid() === 0 : null;
}

/** Diagnóstico (PLANO 5.2). Nunca imprime o token. */
async function debug(args: string[], io: CliIO): Promise<ExitCode> {
  const { values } = parse(args, JSON_OPT);
  const env = io.env;
  const info = daemonInfoFile(regenteHome(env));
  const report: Record<string, unknown> = {
    version: REGENTE_VERSION,
    protocol: PROTOCOL_VERSION,
    platform: `${process.platform} ${process.arch}`,
    node: process.versions.node,
    executable: process.execPath,
    identity: env['REGENTE_NODE_ID'] ? `agent ${env['REGENTE_NODE_ID']}` : 'human (no REGENTE_NODE_ID)',
    token: env['REGENTE_TOKEN'] ? `set (${env['REGENTE_TOKEN'].length} chars, hidden)` : 'not set',
    daemon_json: existsSync(info) ? info : `missing (${info})`,
    elevated: isElevated(),
    on_path: findOnPath(env),
    regente_cli_env: env['REGENTE_CLI'] ?? null,
  };
  let code: ExitCode = ExitCode.OK;
  try {
    const id = resolveIdentity(env);
    report['socket'] = `${id.sock} (from ${id.source})`;
    const client = await RpcClient.open(id);
    try {
      const who = await client.call('whoami', {});
      report['connection'] = `ok, you are ${who.you.kind === 'node' ? who.you.name : 'the human'}`;
    } finally {
      client.close();
    }
  } catch (e) {
    const err = e instanceof CliError ? e : new CliError(ExitCode.INTERNAL, String(e));
    report['connection'] = `failed: ${err.message}`;
    code = err.exitCode;
  }
  if (report['elevated'] === true) report['warning'] = 'running elevated: an elevated CLI may not reach a non-elevated daemon';
  if (values['json']) printJson(io, report);
  else for (const [k, v] of Object.entries(report)) io.stdout(`${k}: ${v === null ? '-' : String(v)}\n`);
  return code;
}

/** Ponto de entrada testável: argumentos → código de saída. */
export async function run(argv: string[], io: CliIO): Promise<ExitCode> {
  const [cmd, ...args] = argv;
  try {
    if (!cmd || cmd === 'help' || cmd === '--help' || cmd === '-h') {
      io.stdout(USAGE + '\n');
      return cmd ? ExitCode.OK : ExitCode.USAGE;
    }
    if (cmd === '--version' || cmd === '-v' || cmd === 'version') {
      io.stdout(`regente ${releaseVersion() ?? REGENTE_VERSION} (protocolo v${PROTOCOL_VERSION})\n`);
      return ExitCode.OK;
    }
    // H23, interno: o ajudante da atualização (o app roda uma cópia desta CLI com o plano).
    if (cmd === 'self-update') return args[0] ? ((await selfUpdate(args[0])) as ExitCode) : ExitCode.USAGE;
    if (cmd === 'hook') return await hook(args, io);
    // H25: o MCP do Regente (stdio), que os agentes recebem na configuração.
    if (cmd === 'mcp') {
      const id = resolveIdentity(io.env);
      let client = await RpcClient.open(id);
      // O daemon pode reiniciar (atualização): reconecta no próximo pedido.
      const withClient = async <T,>(fn: (c: RpcClient) => Promise<T>): Promise<T> => {
        try {
          return await fn(client);
        } catch (e) {
          if (!(e instanceof CliError) || e.exitCode !== ExitCode.DAEMON_UNREACHABLE) throw e;
          client = await RpcClient.open(id);
          return await fn(client);
        }
      };
      await serveMcp({
        backend: { linked: () => withClient((c) => rpcCraftBackend(c).linked()), open: (k) => withClient((c) => rpcCraftBackend(c).open(k)) },
        input: process.stdin,
        write: (s) => io.stdout(s),
      });
      client.close();
      return ExitCode.OK;
    }
    if (cmd === 'debug') return await debug(args, io);
    // H47: o manual do Regente, sem precisar do daemon (o Codex lê só a parte que precisa).
    if (cmd === 'manual') {
      io.stdout(manualText(args.join(' ').trim() || undefined));
      return ExitCode.OK;
    }
    const command = COMMANDS[cmd];
    if (!command) throw new CliError(ExitCode.USAGE, `unknown command: ${cmd} (see regente help)`);
    const id = resolveIdentity(io.env);
    const client = await RpcClient.open(id);
    try {
      return await command(client, args, io, id);
    } finally {
      client.close();
    }
  } catch (e) {
    const err = e instanceof CliError ? e : new CliError(ExitCode.INTERNAL, (e as Error).message ?? String(e));
    io.stderr(`regente: ${err.message}\n`);
    return err.exitCode;
  }
}
