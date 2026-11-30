import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join, sep } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CLAUDE_CODE_PROFILE, claudeArgs, claudeEnv, claudeProjectKey, claudeSettings, cliCommand, findClaude, trustClaudeFolder } from './claude-code.ts';

describe('adaptador Claude Code', () => {
  it('monta a linha de comando de sessão nova e de retomada', () => {
    const base = { sessionId: 'abc', settingsFile: 'C:/r/run/n/settings.json', pluginDir: 'C:/r/runtime/claude-plugin' };
    expect(claudeArgs({ ...base, model: 'haiku' })).toEqual([
      '--session-id', 'abc', '--settings', base.settingsFile, '--plugin-dir', base.pluginDir, '--model', 'haiku',
    ]);
    expect(claudeArgs({ ...base, resume: true }).slice(0, 2)).toEqual(['--resume', 'abc']);
  });

  it('H34: esforço vai como --effort, junto do modelo', () => {
    const base = { sessionId: 'abc', settingsFile: 's.json', pluginDir: 'p' };
    const args = claudeArgs({ ...base, model: 'opus', effort: 'xhigh' });
    expect(args.slice(args.indexOf('--model'), args.indexOf('--model') + 4)).toEqual(['--model', 'opus', '--effort', 'xhigh']);
    expect(claudeArgs(base)).not.toContain('--effort');
  });

  it('hooks chamam a CLI com caminho entre aspas e barras normais', () => {
    const s = claudeSettings({ cliPath: 'C:\\Program Files\\Regente\\regente.exe' }) as {
      hooks: Record<string, Array<{ hooks: Array<{ command: string; timeout: number }> }>>;
      permissions: { allow: string[] };
    };
    expect(Object.keys(s.hooks).sort()).toEqual(['Notification', 'SessionEnd', 'SessionStart', 'Stop', 'UserPromptSubmit']);
    expect(s.hooks['Stop']![0]!.hooks[0]).toMatchObject({ command: '"C:/Program Files/Regente/regente.exe" hook Stop', timeout: 10 });
    expect(s.hooks['SessionStart']![0]!.hooks[0]).toMatchObject({ timeout: 30 });
    expect(s.permissions.allow).toEqual(['Bash(regente:*)', 'mcp__regente']);
    expect(JSON.stringify(s)).not.toMatch(/[0-9a-f]{64}/);
  });

  it('CLI em .ts roda pelo Node (desenvolvimento)', () => {
    expect(cliCommand('C:\\r\\main.ts', 'C:\\node\\node.exe')).toBe('"C:/node/node.exe" "C:/r/main.ts"');
  });

  it('remove as marcas da sessão de quem lançou e mantém configuração do usuário', () => {
    const env = claudeEnv(
      {
        PATH: '/bin',
        CLAUDECODE: '1',
        CLAUDE_CODE_CHILD_SESSION: '1',
        CLAUDE_CODE_SESSION_ID: 'x',
        CLAUDE_CODE_MESSAGING_TOKEN: 'segredo',
        CLAUDE_CODE_USER_EMAIL: 'a@b',
        CLAUDE_CODE_GIT_BASH_PATH: 'C:/git/bin/bash.exe',
        CLAUDE_CODE_USE_BEDROCK: '1',
        ANTHROPIC_API_KEY: 'k',
      },
      'C:/perfis/trabalho',
    );
    expect(env).toEqual({
      CLAUDECODE: undefined,
      CLAUDE_CODE_CHILD_SESSION: undefined,
      CLAUDE_CODE_SESSION_ID: undefined,
      CLAUDE_CODE_MESSAGING_TOKEN: undefined,
      CLAUDE_CODE_USER_EMAIL: undefined,
      CLAUDE_CONFIG_DIR: 'C:/perfis/trabalho',
    });
  });

  it('perfil: prompt do 2.x e do antigo; diálogos de primeiro uso', () => {
    for (const line of ['❯ abc', '❯', '> abc', '>']) expect(CLAUDE_CODE_PROFILE.prompt.test(line), line).toBe(true);
    expect(CLAUDE_CODE_PROFILE.prompt.test('❯❯ x')).toBe(false);
    const reasons = (screen: string) => CLAUDE_CODE_PROFILE.dialogs.filter((d) => d.pattern.test(screen)).map((d) => d.reason);
    expect(reasons('Choose the text style that looks best')).toHaveLength(1);
    expect(reasons('Do you trust the files in this folder?')).toEqual(['Claude Code: confiar nesta pasta?']);
    expect(reasons('Select login method:')).toEqual(['Claude Code: login necessário']);
    expect(reasons('❯ Try "create a util logging.py"')).toEqual([]);
  });
});

describe('confiar na pasta do agente (C1)', () => {
  const tmp = () => mkdtempSync(join(tmpdir(), 'regente-trust-'));

  it('grava só hasTrustDialogAccepted da pasta, mantendo o resto do arquivo', () => {
    const dir = tmp();
    try {
      const file = join(dir, '.claude.json');
      writeFileSync(file, JSON.stringify({ numStartups: 3, projects: { 'C:/outro': { allowedTools: ['x'] } } }));
      const proj = join(dir, 'Projeto');
      expect(trustClaudeFolder(proj + sep, dir)).toBe(true);
      const saved = JSON.parse(readFileSync(file, 'utf8'));
      expect(saved).toEqual({
        numStartups: 3,
        projects: { 'C:/outro': { allowedTools: ['x'] }, [claudeProjectKey(proj)]: { hasTrustDialogAccepted: true } },
      });
      // Já confiável (ela ou uma pasta acima): não grava de novo.
      expect(trustClaudeFolder(proj, dir)).toBe(false);
      expect(trustClaudeFolder(join(proj, 'sub'), dir)).toBe(false);
      expect(trustClaudeFolder(proj + '-outro', dir)).toBe(true); // prefixo do nome não é pasta acima
      expect(readdirSync(dir)).toEqual(['.claude.json']);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('não cria nem estraga um arquivo que não existe ou não é JSON', () => {
    const dir = tmp();
    try {
      expect(trustClaudeFolder('C:/x', dir)).toBe(false);
      expect(readdirSync(dir)).toEqual([]);
      writeFileSync(join(dir, '.claude.json'), '{quebrado');
      expect(trustClaudeFolder('C:/x', dir)).toBe(false);
      expect(readFileSync(join(dir, '.claude.json'), 'utf8')).toBe('{quebrado');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('chave como o Claude Code grava: barras normais, drive maiúsculo, sem barra final', () => {
    if (process.platform === 'win32') expect(claudeProjectKey('c:\\Users\\Eu\\')).toBe('C:/Users/Eu');
    else expect(claudeProjectKey('/home/eu/')).toBe('/home/eu');
  });

  it('H35: acha o Claude fora do PATH (pasta do npm global)', () => {
    const dir = mkdtempSync(join(tmpdir(), 'regente-find-'));
    try {
      const npm = join(dir, 'npm');
      mkdirSync(npm);
      const name = process.platform === 'win32' ? 'claude.cmd' : 'claude';
      writeFileSync(join(npm, name), 'x');
      // O instalador nativo (~/.local/bin) vem antes; sem ele neste computador, acha o do npm.
      const found = findClaude({ PATH: '', APPDATA: dir });
      const native = ['claude.exe', 'claude.cmd', 'claude'].some((n) => existsSync(join(homedir(), '.local', 'bin', n)) || existsSync(join(homedir(), '.claude', 'local', n)));
      if (native) expect(found).toBeTruthy();
      else expect(found).toBe(join(npm, name));
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
