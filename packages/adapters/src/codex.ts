import { bundledCodex, envGet, findNode, searchDirs } from './locate.ts';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { AgentProfile } from './profile.ts';

/**
 * Adaptador do Codex CLI da OpenAI (H22). Tudo pela linha de comando, sem tocar em `~/.codex` nem
 * no projeto (fontes: documentação oficial do Codex CLI, não conferida num Codex instalado):
 *
 *   codex [resume <id>] -C <pasta> --sandbox workspace-write --ask-for-approval on-request
 *         -c developer_instructions="…" -c notify=["regente","hook","Stop","--codex"]
 *
 * - `developer_instructions`: instruções extras da sessão (as do Regente: a skill inteira).
 * - `notify`: o Codex roda o comando no fim de cada resposta, com um JSON como último argumento
 *   (`type: agent-turn-complete`, `last-assistant-message`, `thread-id`…). Vira o hook `Stop`.
 * - O resto do estado (ocupado, ocioso) é pela tela, como num shell.
 *
 * O login é o do seu Codex (`CODEX_HOME`, padrão `~/.codex`): o agente usa a mesma conta.
 */
export const CODEX_PROFILE: AgentProfile = {
  id: 'codex',
  // Só o fim de turno vem por hook (notify); o resto é pela tela.
  hooks: false,
  // O compositor começa com `›` nas versões novas e `>` nas antigas.
  prompt: /^\s*[›>▌](?: |$)/,
  dialogs: [
    { pattern: /sign in with chatgpt|provide your own api key|press enter to (log|sign) ?in/i, reason: 'Codex: login necessário' },
    { pattern: /do you trust (the files in )?this (folder|directory)|trust this (folder|directory)/i, reason: 'Codex: confiar nesta pasta?' },
    { pattern: /would you like to (run|make) (the following|these)|allow (this )?command\?|approve (this )?(command|edit)/i, reason: 'Codex: pede aprovação para um comando' },
  ],
  multilinePaste: true,
  enterDelayMs: 400,
};

/** Modelos que o formulário oferece (vazio: o padrão da sua configuração do Codex). */
export const CODEX_MODELS: readonly string[] = [];

/** String TOML básica (o valor de `-c chave=valor` é lido como TOML). */
export const tomlString = (s: string): string => JSON.stringify(s);

export interface CodexArgsOptions {
  /** H34: esforço de raciocínio (o Codex aceita até high). */
  effort?: string | undefined;
  cwd: string;
  /** Texto das instruções do Regente para este agente. */
  instructions: string;
  /** Comando do `notify` (argv), já com o executável da CLI do Regente. */
  notify: readonly string[];
  model?: string | undefined;
  /** Sessão para retomar (`thread-id` que o notify mandou). */
  resume?: string | undefined;
  /** H25: o MCP do Regente (`regente mcp`) e as variáveis que ele precisa herdar. */
  mcp?: { command: string; args: readonly string[]; envVars: readonly string[] } | undefined;
}

export function codexArgs(o: CodexArgsOptions): string[] {
  return [
    ...(o.resume ? ['resume', o.resume] : []),
    '--cd',
    o.cwd,
    '--sandbox',
    'workspace-write',
    '--ask-for-approval',
    'on-request',
    ...(o.model ? ['--model', o.model] : []),
    // H34: o Codex vai até "high"; acima disso fica no máximo dele.
    ...(o.effort ? ['-c', `model_reasoning_effort=${tomlString(o.effort === 'xhigh' || o.effort === 'max' ? 'high' : o.effort)}`] : []),
    '-c',
    `developer_instructions=${tomlString(o.instructions)}`,
    '-c',
    `notify=[${o.notify.map(tomlString).join(',')}]`,
    // H25: o MCP do Regente (apps de criação ligados), com o que ele precisa para falar com o daemon.
    ...(o.mcp
      ? [
          '-c',
          `mcp_servers.regente.command=${tomlString(o.mcp.command)}`,
          '-c',
          `mcp_servers.regente.args=[${o.mcp.args.map(tomlString).join(',')}]`,
          '-c',
          `mcp_servers.regente.env_vars=[${o.mcp.envVars.map(tomlString).join(',')}]`,
          '-c',
          'mcp_servers.regente.tool_timeout_sec=1800',
        ]
      : []),
  ];
}

/** O `notify` chamando a CLI do Regente: `.ts/.js` pelo Node (desenvolvimento), o resto direto. */
export function codexNotify(cliPath: string, nodePath: string = process.execPath): string[] {
  const base = /\.[cm]?[jt]s$/i.test(cliPath) ? [nodePath, cliPath] : [cliPath];
  return [...base, 'hook', 'Stop', '--codex'];
}

/**
 * O que o `regente hook Stop --codex '<json>'` entende do JSON do `notify` (no formato do hook do
 * Claude, que o daemon já sabe ler). Outros tipos de aviso: `null`.
 */
export function codexNotifyPayload(json: string): Record<string, unknown> | null {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    return null;
  }
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  if (r['type'] !== 'agent-turn-complete') return null;
  const text = r['last-assistant-message'];
  const thread = r['thread-id'];
  return {
    ...(typeof text === 'string' && { last_assistant_message: text }),
    ...(typeof thread === 'string' && { session_id: thread }),
    ...(typeof r['cwd'] === 'string' && { cwd: r['cwd'] }),
  };
}

/** Variáveis que não passam ao agente (as do próprio Codex de quem abriu o Regente). */
export function codexEnv(base: Record<string, string | undefined>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(base)) if (v !== undefined && !/^CODEX_(THREAD|SESSION|SANDBOX)/i.test(k)) out[k] = v;
  return out;
}

export interface CodexCommand {
  /** Executável a rodar. */
  file: string;
  /** Argumentos antes dos do Codex (ex.: o script do Codex quando quem roda é o Node). */
  prefix: string[];
}

/**
 * Acha o Codex. No Windows o `npm i -g @openai/codex` cria `codex.cmd`, que passa pelo cmd.exe e
 * estragaria aspas e quebras de linha das instruções; então, achando o `.cmd`, roda o script do
 * pacote direto pelo Node. Também aceita um `codex.exe` no PATH.
 */
export function findCodex(env: Record<string, string | undefined> = process.env): CodexCommand | null {
  let cmdFallback: string | undefined;
  // O PATH do Regente e as pastas comuns; se não achou, também o PATH atual do registro (H35).
  for (const registry of [false, true]) {
    const dirs = searchDirs(env, registry);
    if (process.platform === 'win32') {
      for (const d of dirs) {
        if (existsSync(join(d, 'codex.exe'))) return { file: join(d, 'codex.exe'), prefix: [] };
        if (existsSync(join(d, 'codex.cmd'))) {
          // O script do pacote ao lado do .cmd (npm global) roda direto pelo Node.
          const script = join(d, 'node_modules', '@openai', 'codex', 'bin', 'codex.js');
          const node = existsSync(join(d, 'node.exe')) ? join(d, 'node.exe') : (findNode(dirs, env) ?? findOnPath('node.exe', dirs));
          if (existsSync(script) && node) return { file: node, prefix: [script] };
          // H38: instalado de outro jeito (pnpm, yarn, nvm...): o próprio .cmd, pelo cmd.
          cmdFallback ??= join(d, 'codex.cmd');
        }
      }
      continue;
    }
    for (const d of dirs) if (existsSync(join(d, 'codex'))) return { file: join(d, 'codex'), prefix: [] };
  }
  // H38: o da extensão do editor ou do app Codex; por último, o .cmd achado.
  const bundled = bundledCodex(env);
  if (bundled) return { file: bundled, prefix: [] };
  if (cmdFallback) return { file: envGet(env, 'ComSpec') ?? 'cmd.exe', prefix: ['/d', '/c', cmdFallback] };
  return null;
}

function findOnPath(name: string, dirs: readonly string[]): string | null {
  for (const d of dirs) if (existsSync(join(d, name))) return join(d, name);
  // Node ao lado do npm global (instalação padrão do Node no Windows).
  const guess = join(dirname(process.execPath), name);
  return existsSync(guess) ? guess : null;
}
