import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { newId } from '@regente/protocol';
import { afterEach, describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import { Daemon, installSpec } from './daemon.ts';
import { FakePty } from './pty/fake-pty.ts';
import type { PtySpawner } from './pty/manager.ts';
import { usableCwd } from './pty/node-pty.ts';

const running: Daemon[] = [];
let root: string | null = null;
afterEach(async () => {
  for (const d of running.splice(0)) await d.stop();
  if (root) rmSync(root, { recursive: true, force: true });
  root = null;
});

const ws = newId('workspace');

async function open() {
  const spawned: string[][] = [];
  const spawner: PtySpawner = (_file, args, opts) => {
    spawned.push(args);
    return new FakePty(opts);
  };
  const d = new Daemon({ root: root!, cliPath: join(root!, 'regente.ts'), spawner, claudePath: 'claude', workspace: ws, persistCanvas: true });
  await d.start();
  running.push(d);
  return { d, spawned };
}

const flag = (args: string[], f: string) => (args.includes(f) ? args[args.indexOf(f) + 1] : undefined);

describe('modelo e esforço do agente (H34)', () => {
  it('nasce com o modelo e o esforço pedidos; trocar reinicia na mesma conversa; reabrir mantém', async () => {
    root = mkdtempSync(join(tmpdir(), 'regente-model-'));
    let { d, spawned } = await open();
    const a = d.addFromPreset({ ws, preset: 'claude-code', name: 'Dev', cwd: root, model: 'sonnet', effort: 'low' });
    expect(flag(spawned[0]!, '--model')).toBe('sonnet');
    expect(flag(spawned[0]!, '--effort')).toBe('low');
    const session = a.sessionId;

    const b = await d.setNodeModel(a.ref.node, 'opus', 'high');
    expect(b.ref.node).toBe(a.ref.node);
    expect(b.sessionId).toBe(session);
    expect(b).toMatchObject({ model: 'opus', effort: 'high' });
    expect(flag(spawned[1]!, '--model')).toBe('opus');
    expect(flag(spawned[1]!, '--effort')).toBe('high');

    // Voltar ao padrão: sem as opções.
    await d.setNodeModel(a.ref.node, null, null);
    expect(spawned[2]).not.toContain('--model');
    expect(spawned[2]).not.toContain('--effort');
    await d.setNodeModel(a.ref.node, 'fable', 'max');

    await d.stop();
    running.splice(0);
    ({ d, spawned } = await open());
    const back = d.nodes().find((n) => n.ref.node === a.ref.node)!;
    expect(back).toMatchObject({ model: 'fable', effort: 'max' });
    expect(flag(spawned[0]!, '--effort')).toBe('max');
  });

  it('terminal comum não tem modelo para escolher', async () => {
    root = mkdtempSync(join(tmpdir(), 'regente-model-'));
    const { d } = await open();
    const sh = d.addFromPreset({ ws, preset: 'shell', name: 'Sh', cwd: root });
    await expect(d.setNodeModel(sh.ref.node, 'opus', 'high')).rejects.toThrow(/não tem modelo/);
  });

  it('H37: sem o Claude Code, ele continua na lista sem aviso: instala ao adicionar', async () => {
    root = mkdtempSync(join(tmpdir(), 'regente-model-'));
    const d = new Daemon({ root, cliPath: join(root, 'regente.ts'), claudePath: null, codexPath: null, workspace: ws, checkLogin: true });
    await d.start();
    running.push(d);
    const claude = d.presets().find((p) => p.id === 'claude-code')!;
    expect(claude.label).toBe('Claude Code (instala ao adicionar)');
    expect(claude.missing).toBeUndefined();
    expect(d.presets().find((p) => p.id === 'codex')).toMatchObject({ label: 'Codex (OpenAI) (instala ao adicionar)' });
    expect(d.presets().find((p) => p.id === 'codex')!.missing).toBeUndefined();
    expect(d.presets().some((p) => p.id === 'mestre')).toBe(true);
  });

  it('H37: adicionar sem o Claude Code: o terminal do agente instala (duas tentativas) e depois segue', async () => {
    root = mkdtempSync(join(tmpdir(), 'regente-model-'));
    const ptys: Array<{ file: string; args: string[]; pty: FakePty }> = [];
    const spawner: PtySpawner = (file, args, opts) => {
      const pty = new FakePty(opts);
      ptys.push({ file, args, pty });
      return pty;
    };
    const d = new Daemon({ root, cliPath: join(root, 'regente.ts'), spawner, claudePath: null, workspace: ws, checkLogin: true });
    await d.start();
    running.push(d);
    d.addFromPreset({ ws, preset: 'claude-code', name: 'Dev', cwd: root });
    const install = ptys[0]!.args.join(' ');
    expect(install).toMatch(process.platform === 'win32' ? /claude\.ai\/install\.ps1/ : /claude\.ai\/install\.sh/);
    await new Promise((r) => setTimeout(r, 20));
    ptys[0]!.pty.emitExit(0);
    // Ainda sem o Claude (o caminho é fixo no teste): tenta instalar de novo, uma vez.
    await expect.poll(() => ptys.length, { timeout: 5000 }).toBe(2);
    expect(ptys[1]!.args.join(' ')).toContain('install');
    await new Promise((r) => setTimeout(r, 20));
    ptys[1]!.pty.emitExit(1);
    // Desiste de instalar e sobe como agente (a CLI mostra o erro).
    await expect.poll(() => ptys.length, { timeout: 5000 }).toBe(3);
    expect(ptys[2]!.args).toContain('--session-id');
  });

  it('H35: conta não logada: o terminal faz o login primeiro e, ao terminar, volta como agente (mesma conversa)', async () => {
    root = mkdtempSync(join(tmpdir(), 'regente-model-'));
    // Um "claude" que diz que não há conta logada.
    const fake = join(root, process.platform === 'win32' ? 'claude.cmd' : 'claude');
    writeFileSync(fake, process.platform === 'win32' ? '@echo {"loggedIn": false}\r\n' : `#!/bin/sh\necho '{"loggedIn": false}'\n`, { mode: 0o755 });
    const ptys: Array<{ args: string[]; pty: FakePty }> = [];
    const spawner: PtySpawner = (_file, args, opts) => {
      const pty = new FakePty(opts);
      ptys.push({ args, pty });
      return pty;
    };
    const d = new Daemon({ root, cliPath: join(root, 'regente.ts'), spawner, claudePath: fake, workspace: ws, checkLogin: true });
    await d.start();
    running.push(d);
    const a = d.addFromPreset({ ws, preset: 'claude-code', name: 'Dev', cwd: root });
    expect(ptys[0]!.args).toEqual(['auth', 'login']);
    await new Promise((r) => setTimeout(r, 20));
    ptys[0]!.pty.emitExit(0);
    // Continua sem conta (o Claude falso diz sempre que não): abre o login de novo, uma vez.
    await expect.poll(() => ptys.length, { timeout: 5000 }).toBe(2);
    expect(ptys[1]!.args).toEqual(['auth', 'login']);
    await new Promise((r) => setTimeout(r, 20));
    ptys[1]!.pty.emitExit(0);
    await expect.poll(() => ptys.length, { timeout: 5000 }).toBe(3);
    expect(ptys[2]!.args).toContain('--session-id');
    expect(d.nodes().find((n) => n.ref.node === a.ref.node)?.sessionId).toBe(a.sessionId);
  });
});

describe('H38: pasta que não existe neste computador', () => {
  it('o terminal abre na pasta do usuário em vez de falhar (erro 267 do Windows)', async () => {
    root = mkdtempSync(join(tmpdir(), 'regente-model-'));
    const cwds: string[] = [];
    const spawner: PtySpawner = (_file, _args, opts) => {
      cwds.push(opts.cwd);
      return new FakePty(opts);
    };
    const d = new Daemon({ root, cliPath: join(root, 'regente.ts'), spawner, claudePath: 'claude', workspace: ws });
    await d.start();
    running.push(d);
    d.addFromPreset({ ws, preset: 'claude-code', name: 'Dev', cwd: 'C:\\Users\\outra-pessoa\\Projeto-que-nao-existe' });
    d.addFromPreset({ ws, preset: 'shell', name: 'Sh', cwd: join(root, 'sumiu') });
    // O FakePty não abre terminal de verdade: a troca final para a pasta do usuário é no node-pty.
    expect(cwds).toEqual(['C:\\Users\\outra-pessoa\\Projeto-que-nao-existe', join(root, 'sumiu')]);
    // Com a pasta do workspace existindo, ela vale no lugar da que sumiu.
    d.workspaces().find((w) => w.id === ws)!.folder = root;
    d.addFromPreset({ ws, preset: 'shell', name: 'Sh2', cwd: join(root, 'sumiu') });
    expect(cwds[2]).toBe(root);
    expect(usableCwd(join(root, 'sumiu'))).toBe(homedir());
    expect(usableCwd(root)).toBe(root);
  });
});

describe('H37: comandos de instalação', () => {
  it.runIf(process.platform === 'win32')('o PowerShell entende os dois (só analisa, não roda)', () => {
    for (const kind of ['claude', 'codex'] as const) {
      const spec = installSpec(kind, 'C:/');
      const args = spec.args ?? [];
      const script = args[args.length - 1]!;
      const r = spawnSync('powershell.exe', ['-NoProfile', '-Command', '$e=$null; [void][System.Management.Automation.Language.Parser]::ParseInput($env:REGENTE_TEST_SCRIPT,[ref]$null,[ref]$e); $e.Count'], {
        encoding: 'utf8',
        env: { ...process.env, REGENTE_TEST_SCRIPT: script },
      });
      expect(r.stdout.trim(), `${kind}: ${r.stderr}`).toBe('0');
    }
  });
});
