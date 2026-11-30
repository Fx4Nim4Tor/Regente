import { execFile, execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readdirSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, delimiter, join, sep } from 'node:path';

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

/**
 * H38: CLIs que vêm dentro de apps e extensões (fora do PATH). Quem usa o Claude Code pelo app
 * Claude ou pela extensão do VS Code/Cursor/Windsurf, ou o Codex pelo app ou pela extensão,
 * já tem o programa: não precisa instalar de novo.
 */
function editorExtensionDirs(env: Record<string, string | undefined>): string[] {
  const home = envGet(env, 'USERPROFILE') ?? homedir();
  return ['.vscode', '.vscode-insiders', '.cursor', '.windsurf', '.vscodium', '.trae', '.kiro'].map((d) => join(home, d, 'extensions'));
}

/** Procura `name` até `depth` pastas abaixo de `root` (sem seguir atalhos), só onde `ok` aceitar. */
function findBelow(root: string, name: string, depth: number, ok: (file: string) => boolean, out: string[]): void {
  let entries;
  try {
    entries = readdirSync(root, { withFileTypes: true });
  } catch {
    return;
  }
  for (const e of entries) {
    const full = join(root, e.name);
    if (e.isFile() && e.name.toLowerCase() === name && ok(full)) out.push(full);
    else if (e.isDirectory() && depth > 0) findBelow(full, name, depth - 1, ok, out);
  }
}

/** O mais novo (data do arquivo) entre os achados. */
function newest(files: string[]): string | null {
  let best: string | null = null;
  let when = -1;
  for (const f of files) {
    try {
      const t = statSync(f).mtimeMs;
      if (t > when) {
        when = t;
        best = f;
      }
    } catch {
      // sumiu
    }
  }
  return best;
}

/** O `claude.exe` (a CLI) do app Claude ou de uma extensão de editor, o mais novo. */
export function bundledClaude(env: Record<string, string | undefined> = process.env): string | null {
  if (process.platform !== 'win32') return null;
  const found: string[] = [];
  // Só a CLI: o executável do app (que também se chama Claude.exe) não fica numa pasta "claude-code".
  const cli = (f: string) => f.toLowerCase().split(sep).some((part) => part === 'claude-code' || part === 'native-binary');
  const local = envGet(env, 'LOCALAPPDATA');
  const roaming = envGet(env, 'APPDATA');
  // Só as pastas "claude-code" que o app Claude mantém (a CLI fica em <versão>[\<hash>]\claude.exe).
  const roots: string[] = [];
  const dataDirs = (base: string) => {
    try {
      for (const d of readdirSync(base)) roots.push(join(base, d, 'claude-code'));
    } catch {
      // sem a pasta
    }
  };
  if (local) {
    dataDirs(join(local, 'Claude-Data'));
    try {
      for (const pkg of readdirSync(join(local, 'Packages'))) {
        if (!/^claude/i.test(pkg)) continue;
        roots.push(join(local, 'Packages', pkg, 'LocalCache', 'Roaming', 'Claude', 'claude-code'));
        dataDirs(join(local, 'Packages', pkg, 'LocalCache', 'Local', 'Claude-Data'));
      }
    } catch {
      // sem a pasta
    }
  }
  if (roaming) roots.push(join(roaming, 'Claude', 'claude-code'));
  for (const r of roots) findBelow(r, 'claude.exe', 2, cli, found);
  for (const ext of editorExtensionDirs(env)) {
    try {
      for (const d of readdirSync(ext)) if (/^anthropic\.claude-code/i.test(d)) findBelow(join(ext, d), 'claude.exe', 4, () => true, found);
    } catch {
      // sem o editor
    }
  }
  return newest(found);
}

/** O `codex.exe` (a CLI) de uma extensão de editor ou do app Codex, o mais novo. */
export function bundledCodex(env: Record<string, string | undefined> = process.env): string | null {
  if (process.platform !== 'win32') return null;
  const found: string[] = [];
  // Só a CLI (numa pasta bin/resources/vendor), nunca o executável do app, que fica na raiz dele.
  const cli = (f: string) => f.toLowerCase().split(sep).some((part) => ['bin', 'resources', 'vendor', 'windows-x86_64', 'windows-aarch64'].includes(part));
  for (const ext of editorExtensionDirs(env)) {
    try {
      for (const d of readdirSync(ext)) if (/^openai\.chatgpt/i.test(d)) findBelow(join(ext, d), 'codex.exe', 4, cli, found);
    } catch {
      // sem o editor
    }
  }
  const local = envGet(env, 'LOCALAPPDATA');
  if (local) {
    for (const base of [join(local, 'Programs'), join(local, 'OpenAI'), join(local, 'Packages')]) {
      try {
        for (const d of readdirSync(base)) if (/codex|openai|chatgpt/i.test(d)) findBelow(join(base, d), 'codex.exe', 6, cli, found);
      } catch {
        // sem a pasta
      }
    }
  }
  for (const dir of storeAppDirs(/codex|openai/i)) findBelow(dir, 'codex.exe', 4, cli, found);
  return newest(found.filter((f) => basename(f).toLowerCase() === 'codex.exe'));
}

let storeApps: { at: number; dirs: Array<{ name: string; dir: string }> } = { at: 0, dirs: [] };
let storeAsking = false;
/**
 * Pastas de apps da Microsoft Store (ficam em WindowsApps, que não dá para listar). A consulta ao
 * Windows leva ~1 s: roda em segundo plano, no máximo a cada 5 minutos, e vale o que já se sabe
 * (o daemon procura de novo a cada poucos segundos e pega o resultado na próxima).
 */
function storeAppDirs(name: RegExp): string[] {
  if (process.platform !== 'win32') return [];
  if (!storeAsking && Date.now() - storeApps.at > 5 * 60_000) {
    storeAsking = true;
    execFile(
      'powershell.exe',
      ['-NoProfile', '-Command', 'Get-AppxPackage | ForEach-Object { $_.Name + "|" + $_.InstallLocation }'],
      { encoding: 'utf8', windowsHide: true, timeout: 8000 },
      (_err, stdout) => {
        const dirs: Array<{ name: string; dir: string }> = [];
        for (const line of (stdout ?? '').split(/\r?\n/)) {
          const [n, d] = line.split('|');
          if (n && d) dirs.push({ name: n.trim(), dir: d.trim() });
        }
        storeApps = { at: Date.now(), dirs };
        storeAsking = false;
      },
    ).unref();
  }
  return storeApps.dirs.filter((a) => name.test(a.name)).map((a) => a.dir);
}
