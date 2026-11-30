import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { newId } from '@regente/protocol';
import { afterEach, describe, expect, it } from 'vitest';
import { Daemon } from './daemon.ts';
import { FakePty } from './pty/fake-pty.ts';
import type { PtySpawner } from './pty/manager.ts';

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
});
