import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import { newId } from '@regente/protocol';
import { afterEach, describe, expect, it } from 'vitest';
import { Daemon } from './daemon.ts';
import { FakePty } from './pty/fake-pty.ts';
import type { PtySpawner, SpawnerOptions } from './pty/manager.ts';

let root: string | undefined;
let daemon: Daemon | undefined;
afterEach(async () => {
  await daemon?.stop();
  if (root) rmSync(root, { recursive: true, force: true });
  daemon = undefined;
  root = undefined;
});

async function start(cliPath: string) {
  root = mkdtempSync(join(tmpdir(), 'regente-daemon-'));
  const spawned: Array<{ file: string; args: string[]; opts: SpawnerOptions }> = [];
  const spawner: PtySpawner = (file, args, opts) => {
    spawned.push({ file, args, opts });
    return new FakePty(opts);
  };
  daemon = new Daemon({ root, cliPath, spawner });
  await daemon.start();
  return { daemon, spawned, root };
}

const envGet = (env: Record<string, string>, key: string) =>
  env[Object.keys(env).find((k) => k.toUpperCase() === key) ?? key];

describe('Daemon.addClaudeCodeNode', () => {
  it('lança o Claude com settings, plugin e sessão, sem as marcas da sessão de quem lançou', async () => {
    const cli = join(tmpdir(), 'bin', 'regente.exe');
    const t = await start(cli);
    process.env['CLAUDE_CODE_CHILD_SESSION'] = '1';
    try {
      const info = t.daemon.addClaudeCodeNode({ name: 'Líder', ws: newId('workspace'), cwd: t.root, claudePath: 'C:/x/claude.exe', model: 'haiku' });
      const s = t.spawned[0]!;
      expect(s.file).toBe('C:/x/claude.exe');
      expect(info).toMatchObject({ preset: 'claude-code', sessionId: expect.any(String) });
      expect(s.args.slice(0, 2)).toEqual(['--session-id', info.sessionId]);

      const settingsFile = s.args[s.args.indexOf('--settings') + 1]!;
      expect(settingsFile).toBe(join(t.root, 'run', info.ref.node, 'settings.json'));
      const settings = JSON.parse(readFileSync(settingsFile, 'utf8')) as {
        hooks: Record<string, Array<{ hooks: Array<{ command: string }> }>>;
      };
      expect(settings.hooks['Stop']![0]!.hooks[0]!.command).toBe(`"${cli.replace(/\\/g, '/')}" hook Stop`);

      const pluginDir = s.args[s.args.indexOf('--plugin-dir') + 1]!;
      expect(existsSync(join(pluginDir, 'skills', 'regente', 'SKILL.md'))).toBe(true);
      expect(s.args).toContain('haiku');
      // F0: o agente sabe que está no Regente pelo system prompt (e não usa CLIs de outros hubs).
      const systemFile = s.args[s.args.indexOf('--append-system-prompt-file') + 1]!;
      expect(systemFile).toBe(join(t.root, 'run', info.ref.node, 'system.md'));
      expect(readFileSync(systemFile, 'utf8')).toMatch(/inside Regente[\s\S]*`regente`[\s\S]*maestri/);

      expect(envGet(s.opts.env, 'CLAUDE_CODE_CHILD_SESSION')).toBeUndefined();
      expect(envGet(s.opts.env, 'REGENTE_NODE_ID')).toBe(info.ref.node);
      expect(envGet(s.opts.env, 'PATH')!.split(delimiter)[0]).toBe(join(tmpdir(), 'bin'));
      // O token só existe no env, nunca nos arquivos gerados.
      expect(readFileSync(settingsFile, 'utf8')).not.toContain(envGet(s.opts.env, 'REGENTE_TOKEN')!);
    } finally {
      delete process.env['CLAUDE_CODE_CHILD_SESSION'];
    }
  });

  it('retoma uma sessão com --resume', async () => {
    const t = await start('C:/r/regente.exe');
    t.daemon.addClaudeCodeNode({ name: 'Dev', ws: newId('workspace'), cwd: t.root, claudePath: 'claude', resumeSessionId: 'sess-1' });
    expect(t.spawned[0]!.args.slice(0, 2)).toEqual(['--resume', 'sess-1']);
  });

  it('CLI em .ts (desenvolvimento) não mexe no PATH', async () => {
    const t = await start(join(tmpdir(), 'src', 'main.ts'));
    t.daemon.addClaudeCodeNode({ name: 'Dev', ws: newId('workspace'), cwd: t.root, claudePath: 'claude' });
    expect(envGet(t.spawned[0]!.opts.env, 'PATH')).toBe(envGet(process.env as Record<string, string>, 'PATH'));
  });

  it('F2: skills por agente numa pasta passada com --add-dir; só Claude Code aceita', async () => {
    const t = await start('C:/r/regente.exe');
    const ws = newId('workspace');
    const a = t.daemon.addClaudeCodeNode({ name: 'Ana', ws, cwd: t.root, claudePath: 'claude' });
    t.daemon.addClaudeCodeNode({ name: 'Bia', ws, cwd: t.root, claudePath: 'claude' });
    const args = t.spawned[0]!.args;
    const dir = args[args.indexOf('--add-dir') + 1]!;
    expect(dir).toBe(join(t.root, 'agents', a.ref.node));
    // A pasta existe desde o início (o Claude Code só observa o que existia ao abrir).
    expect(existsSync(join(dir, '.claude', 'skills'))).toBe(true);
    expect(t.spawned[1]!.args[t.spawned[1]!.args.indexOf('--add-dir') + 1]).not.toBe(dir);

    // Skill já guardada (como se tivesse sido baixada): instala só na Ana.
    const pdf = t.daemon.skills.get('anthropic/pdf')!;
    const cache = join(t.root, 'skills', 'cache', 'anthropics__skills', pdf.sha, 'skills', 'pdf');
    mkdirSync(cache, { recursive: true });
    writeFileSync(join(cache, 'SKILL.md'), '---\nname: pdf\n---\n');
    const sha = createHash('sha256').update('---\nname: pdf\n---\n').digest('hex');
    writeFileSync(join(cache, '.regente-skill.json'), JSON.stringify({ v: 1, id: pdf.id, repo: pdf.repo, sha: pdf.sha, path: pdf.path, files: [{ path: 'SKILL.md', size: 18, sha256: sha }], hash: 'h1' }));
    const changed: string[] = [];
    t.daemon.onNodeChanged((n) => changed.push(n.ref.name));
    const info = await t.daemon.setNodeSkills(a.ref.node, ['anthropic/pdf']);
    expect(info.skills).toEqual(['anthropic/pdf']);
    expect(changed).toContain('Ana');
    expect(readFileSync(join(dir, '.claude', 'skills', 'pdf', 'SKILL.md'), 'utf8')).toContain('name: pdf');
    await expect(t.daemon.setNodeSkills(a.ref.node, ['nao/existe'])).rejects.toThrow(/skill desconhecida/);

    const sh = t.daemon.addFromPreset({ preset: 'shell', name: 'Sh' });
    await expect(t.daemon.setNodeSkills(sh.ref.node, ['anthropic/pdf'])).rejects.toThrow(/não aceita skills/);

    await t.daemon.setNodeSkills(a.ref.node, []);
    expect(readdirSync(join(dir, '.claude', 'skills'))).toEqual([]);
    expect(t.daemon.node(a.ref.node)?.skills).toBeUndefined();
    await t.daemon.removeNode(a.ref.node);
    expect(existsSync(dir)).toBe(false);
  });
});
