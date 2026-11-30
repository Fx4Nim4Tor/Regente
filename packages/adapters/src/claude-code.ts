import { bundledClaude, searchDirs } from './locate.ts';
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import type { HookEvent } from '@regente/protocol';
import type { AgentProfile } from './profile.ts';

/**
 * Adaptador do Claude Code (ADR-001, item 3; PLANO 5.3). Tudo entra pela linha
 * de comando, sem tocar em `~/.claude` nem no projeto:
 *
 *   claude --session-id <uuid> --settings <run/<nó>/settings.json> --plugin-dir <runtime/claude-plugin>
 *
 * Os hooks chamam `regente hook <evento>`; a skill vem pelo plugin.
 */

/** Diálogos vistos no E1 e na tarefa 9 (Claude Code 2.1.301). Nunca são aceitos sozinhos. */
export const CLAUDE_CODE_PROFILE: AgentProfile = {
  id: 'claude-code',
  hooks: true,
  // `❯ ` no Claude Code 2.x; `> ` em versões antigas. O placeholder vem esmaecido.
  prompt: /^[❯>](?: |$)/,
  dialogs: [
    { pattern: /choose the text style/i, reason: 'Claude Code: escolher o tema (primeiro uso)' },
    { pattern: /select login method|please run \/login|invalid api key/i, reason: 'Claude Code: login necessário' },
    { pattern: /do you trust the files|trust this folder/i, reason: 'Claude Code: confiar nesta pasta?' },
    { pattern: /press enter to continue/i, reason: 'Claude Code: aviso de primeiro uso (Enter para continuar)' },
  ],
  multilinePaste: true,
  // No E1, 400 ms entre o paste e o Enter funcionou de primeira.
  enterDelayMs: 400,
};

/** Hooks que o daemon usa (`SessionEnd` só registra; a saída vem do PTY). */
export const CLAUDE_HOOK_EVENTS: readonly HookEvent[] = ['SessionStart', 'UserPromptSubmit', 'Stop', 'Notification', 'SessionEnd'];

/** Segundos que o Claude Code espera um hook antes de desistir. */
const HOOK_TIMEOUT_S = 10;
/**
 * `SessionStart` ganha mais folga (G0): ao retomar várias sessões juntas o hook já levou 14,8 s,
 * e o nó ficava em "iniciando" até virar "incerto".
 */
const SESSION_START_TIMEOUT_S = 30;

/** Caminho com `/`, entre aspas: funciona no Git Bash (shell dos hooks no Windows) e no sh. */
function quote(path: string): string {
  return `"${path.replace(/\\/g, '/')}"`;
}

/** Comando que chama a CLI: `.ts/.js` rodam pelo Node (desenvolvimento), o resto é executável. */
export function cliCommand(cliPath: string, nodePath: string = process.execPath): string {
  return /\.[cm]?[jt]s$/i.test(cliPath) ? `${quote(nodePath)} ${quote(cliPath)}` : quote(cliPath);
}

export interface ClaudeSettingsOptions {
  cliPath: string;
  nodePath?: string;
}

/**
 * `settings.json` passado com `--settings`. Não contém segredos (o token vai no
 * env do PTY). Libera só a própria CLI do Regente no Bash, para o agente poder
 * responder sem pedir permissão a cada mensagem; nada mais muda nas permissões.
 */
export function claudeSettings(opts: ClaudeSettingsOptions): Record<string, unknown> {
  const cli = cliCommand(opts.cliPath, opts.nodePath);
  const hooks = Object.fromEntries(
    CLAUDE_HOOK_EVENTS.map((event) => [event, [{ hooks: [{ type: 'command', command: `${cli} hook ${event}`, timeout: event === 'SessionStart' ? SESSION_START_TIMEOUT_S : HOOK_TIMEOUT_S }] }]]),
  );
  // H25: as ferramentas do MCP do Regente (apps de criação ligados) sem pedir permissão a cada uso.
  return { hooks, permissions: { allow: ['Bash(regente:*)', 'mcp__regente'] } };
}

export interface ClaudeArgsOptions {
  /** H34: esforço de raciocínio (low, medium, high, xhigh, max). */
  effort?: string | undefined;
  sessionId: string;
  settingsFile: string;
  pluginDir: string;
  /** Retoma a sessão `sessionId` em vez de começar uma nova. */
  resume?: boolean;
  model?: string;
  /** Instruções da role (PLANO 5.3). */
  appendSystemPromptFile?: string;
  /** H25: o `--mcp-config` com o MCP do Regente. */
  mcpConfigFile?: string;
  /** Pastas extras (`--add-dir`); o Claude Code carrega e observa as skills em `.claude/skills` delas (F2). */
  addDirs?: readonly string[];
  extraArgs?: readonly string[];
}

export function claudeArgs(o: ClaudeArgsOptions): string[] {
  return [
    ...(o.resume ? ['--resume', o.sessionId] : ['--session-id', o.sessionId]),
    '--settings',
    o.settingsFile,
    '--plugin-dir',
    o.pluginDir,
    ...(o.model ? ['--model', o.model] : []),
    ...(o.effort ? ['--effort', o.effort] : []),
    ...(o.appendSystemPromptFile ? ['--append-system-prompt-file', o.appendSystemPromptFile] : []),
    ...(o.addDirs ?? []).flatMap((d) => ['--add-dir', d]),
    ...(o.mcpConfigFile ? ['--mcp-config', o.mcpConfigFile] : []),
    ...(o.extraArgs ?? []),
  ];
}

/**
 * Variáveis `CLAUDE_*` que são configuração do usuário e devem passar para o
 * agente. As demais marcam a sessão de quem lançou o daemon (id de sessão,
 * token do app, e-mail da conta, "sessão filha") e não podem vazar.
 */
const KEEP_CLAUDE_VARS = new Set([
  'CLAUDE_CONFIG_DIR',
  'CLAUDE_CODE_USE_BEDROCK',
  'CLAUDE_CODE_USE_VERTEX',
  'CLAUDE_CODE_USE_FOUNDRY',
  'CLAUDE_CODE_SKIP_BEDROCK_AUTH',
  'CLAUDE_CODE_SKIP_VERTEX_AUTH',
  'CLAUDE_CODE_GIT_BASH_PATH',
  'CLAUDE_CODE_MAX_OUTPUT_TOKENS',
]);

/**
 * Ajustes de env para um nó Claude Code: `undefined` remove a variável herdada
 * (ver `buildNodeEnv`). `configDir` escolhe o perfil de conta (`CLAUDE_CONFIG_DIR`, E8).
 */
export function claudeEnv(base: Record<string, string | undefined>, configDir?: string): Record<string, string | undefined> {
  const out: Record<string, string | undefined> = {};
  for (const key of Object.keys(base)) {
    const k = key.toUpperCase();
    if ((k === 'CLAUDECODE' || k.startsWith('CLAUDE_')) && !KEEP_CLAUDE_VARS.has(k)) out[key] = undefined;
  }
  if (configDir) out['CLAUDE_CONFIG_DIR'] = configDir;
  return out;
}

/** Chave de pasta em `projects` do `.claude.json`: absoluta, com `/` e a letra do drive em maiúscula (como o Claude Code grava). */
export function claudeProjectKey(dir: string): string {
  const abs = resolve(dir).replace(/\\/g, '/').replace(/\/+$/, '');
  return /^[a-z]:/.test(abs) ? abs[0]!.toUpperCase() + abs.slice(1) : abs;
}

/**
 * Marca a pasta como confiável no Claude Code, como o diálogo "Do you trust the files in this
 * folder?" faria: `projects["<pasta>"].hasTrustDialogAccepted = true` em `<config>/.claude.json`
 * (`CLAUDE_CONFIG_DIR`) ou `~/.claude.json`. Quem cria o agente numa pasta já está confiando nela.
 *
 * Mexe só nessa chave e grava por arquivo temporário + rename. Não toca no arquivo se ele não
 * existir, não for JSON válido, ou se a pasta (ou uma pasta acima) já for confiável.
 * Devolve se gravou.
 */
export function trustClaudeFolder(dir: string, configDir?: string): boolean {
  const file = configDir ? join(configDir, '.claude.json') : join(homedir(), '.claude.json');
  let config: { projects?: Record<string, { hasTrustDialogAccepted?: boolean } & Record<string, unknown>> } & Record<string, unknown>;
  try {
    const parsed: unknown = JSON.parse(readFileSync(file, 'utf8'));
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return false;
    config = parsed as typeof config;
  } catch {
    return false;
  }
  const key = claudeProjectKey(dir);
  const projects = config.projects && typeof config.projects === 'object' ? config.projects : {};
  const lower = key.toLowerCase();
  const trusted = Object.entries(projects).some(([k, v]) => {
    const p = k.toLowerCase();
    return v?.hasTrustDialogAccepted === true && (p === lower || lower.startsWith(p.endsWith('/') ? p : `${p}/`));
  });
  if (trusted) return false;
  config.projects = { ...projects, [key]: { ...projects[key], hasTrustDialogAccepted: true } };
  const tmp = `${file}.regente-${process.pid}.tmp`;
  writeFileSync(tmp, JSON.stringify(config, null, 2));
  renameSync(tmp, file);
  return true;
}

/**
 * Acha o executável do Claude Code: o PATH do Regente, as pastas de instalação comuns e, se ainda
 * não achou, o PATH atual do registro do Windows (instalado depois de o Regente abrir, H35).
 */
export function findClaude(env: Record<string, string | undefined> = process.env): string | null {
  const names = process.platform === 'win32' ? ['claude.exe', 'claude.cmd'] : ['claude'];
  for (const registry of [false, true]) {
    for (const d of searchDirs(env, registry)) for (const n of names) if (existsSync(join(d, n))) return join(d, n);
  }
  // H38: o do app Claude ou de uma extensão de editor.
  return bundledClaude(env);
}
