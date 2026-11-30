import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { delimiter, join } from 'node:path';

/**
 * Achar CLIs e saber se a conta está logada (H35). O PATH do Regente é o de quando ele abriu:
 * quem instala o Claude Code ou o Codex depois (ou instala por um caminho que mexe no PATH do
 * usuário) só aparece relendo o PATH do registro do Windows.
 */

const envKey = (env: Record<string, string | undefined>, name: string) => Object.keys(env).find((k) => k.toUpperCase() === name);
export const envGet = (env: Record<string, string | undefined>, name: string): string | undefined => {
  const k = envKey(env, name);
  return k ? env[k] : undefined;
};

/** `%VAR%` com o ambiente dado (o registro guarda o PATH assim). */
function expand(s: string, env: Record<string, string | undefined>): string {
  return s.replace(/%([^%]+)%/g, (all, name: string) => envGet(env, name) ?? all);
}

/** PATH do usuário e da máquina como estão agora no registro (só Windows; vazio se falhar). */
export function registryPath(env: Record<string, string | undefined> = process.env): string[] {
  if (process.platform !== 'win32') return [];
  const out: string[] = [];
  for (const key of ['HKCU\\Environment', 'HKLM\\SYSTEM\\CurrentControlSet\\Control\\Session Manager\\Environment']) {
    try {
      const text = execFileSync('reg', ['query', key, '/v', 'Path'], { encoding: 'utf8', windowsHide: true, timeout: 3000, stdio: ['ignore', 'pipe', 'ignore'] });
      const m = /Path\s+REG_(?:EXPAND_)?SZ\s+(.*)/i.exec(text);
      if (m) out.push(...expand(m[1]!.trim(), env).split(';').filter(Boolean));
    } catch {
      // sem acesso: fica o PATH do processo
    }
  }
  return out;
}

/** Pastas onde CLIs de agentes costumam ficar no Windows, fora do PATH. */
export function commonBinDirs(env: Record<string, string | undefined> = process.env): string[] {
  const home = homedir();
  const appData = envGet(env, 'APPDATA');
  const local = envGet(env, 'LOCALAPPDATA');
  return [
    join(home, '.local', 'bin'),
    join(home, '.claude', 'local'),
    ...(appData ? [join(appData, 'npm')] : []),
    ...(local ? [join(local, 'Programs', 'claude'), join(local, 'Microsoft', 'WinGet', 'Links'), join(local, 'pnpm'), join(local, 'Volta', 'bin')] : []),
    join(home, 'scoop', 'shims'),
    join(home, '.bun', 'bin'),
    join(home, '.cargo', 'bin'),
    join(home, 'AppData', 'Roaming', 'npm'),
  ];
}

/** O PATH do processo, depois as pastas comuns e por fim o PATH do registro (sem repetir). */
export function searchDirs(env: Record<string, string | undefined> = process.env, registry = false): string[] {
  const dirs = (envGet(env, 'PATH') ?? '').split(delimiter).filter(Boolean);
  dirs.push(...commonBinDirs(env));
  if (registry) dirs.push(...registryPath(env));
  const seen = new Set<string>();
  return dirs.filter((d) => {
    const k = d.toLowerCase();
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

/** Node.exe para rodar um pacote npm (o `codex.cmd` precisa dele). */
export function findNode(dirs: readonly string[], env: Record<string, string | undefined> = process.env): string | null {
  const name = process.platform === 'win32' ? 'node.exe' : 'node';
  const extra = [envGet(env, 'NVM_SYMLINK'), envGet(env, 'ProgramFiles') && join(envGet(env, 'ProgramFiles')!, 'nodejs'), envGet(env, 'LOCALAPPDATA') && join(envGet(env, 'LOCALAPPDATA')!, 'Programs', 'nodejs')].filter(
    (x): x is string => !!x,
  );
  for (const d of [...dirs, ...extra]) if (existsSync(join(d, name))) return join(d, name);
  return null;
}

/** Roda uma CLI rápida (`.cmd` precisa do shell); `null` se não rodou. */
function runQuick(file: string, args: string[], env: Record<string, string | undefined>): { code: number; out: string } | null {
  const r = spawnSync(file, args, { encoding: 'utf8', windowsHide: true, timeout: 15000, env: env as NodeJS.ProcessEnv, shell: /\.(cmd|bat)$/i.test(file) });
  if (r.error || r.status === null) return null;
  return { code: r.status, out: r.stdout ?? '' };
}

/**
 * O Claude Code tem conta logada? Pergunta ao próprio (`claude auth status --json`). Na dúvida
 * (não rodou, saída estranha), diz que sim: o Claude pede o login sozinho se precisar.
 */
export function claudeLoggedIn(claude: string, env: Record<string, string | undefined> = process.env): boolean {
  const r = runQuick(claude, ['auth', 'status', '--json'], env);
  if (!r) return true;
  try {
    return (JSON.parse(r.out) as { loggedIn?: boolean }).loggedIn !== false;
  } catch {
    return true;
  }
}

/** O Codex tem conta? (`~/.codex/auth.json` ou uma chave da OpenAI no ambiente.) */
export function codexLoggedIn(env: Record<string, string | undefined> = process.env): boolean {
  if (envGet(env, 'OPENAI_API_KEY')) return true;
  const home = envGet(env, 'CODEX_HOME') ?? join(homedir(), '.codex');
  return existsSync(join(home, 'auth.json'));
}
