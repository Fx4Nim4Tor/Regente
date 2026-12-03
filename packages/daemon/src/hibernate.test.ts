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

describe('H47: agente ocioso dorme e acorda ao receber mensagem', () => {
  it('dorme depois do tempo ocioso (processo sai, continua "vivo"); mensagem o acorda na mesma conversa e é entregue', async () => {
    root = mkdtempSync(join(tmpdir(), 'regente-sleep-'));
    const ptys: Array<{ args: string[]; pty: FakePty }> = [];
    const spawner: PtySpawner = (_file, args, opts) => {
      const pty = new FakePty(opts);
      ptys.push({ args, pty });
      return pty;
    };
    const d = new Daemon({ root, cliPath: join(root, 'regente.ts'), spawner, claudePath: 'claude', workspace: ws, hibernateAfterMs: 300, tickMs: 20 });
    await d.start();
    running.push(d);
    const dev = d.addFromPreset({ ws, preset: 'claude-code', name: 'Dev', cwd: root });
    const id = dev.ref.node;
    // O "Claude" sobe e fica parado no prompt.
    const ready = async (i: number) => {
      ptys[i]!.pty.emit('\x1b[?2004hclaude\r\n> ');
      await d.session(id)!.mirror.flush();
      d.node(id)!.runtime!.hook('SessionStart', {});
    };
    await ready(0);
    expect(d.node(id)!.runtime!.status.state).toBe('idle');

    // Parado por mais que o tempo: dorme; o processo saiu, mas mandar mensagem continua valendo.
    await expect.poll(() => d.isHibernated(id), { timeout: 5000 }).toBe(true);
    await expect.poll(() => d.node(id)!.runtime!.status.state, { timeout: 5000 }).toBe('exited');
    expect(d.directory.get(id)?.alive).toBe(true);
    expect(d.hibernation()).toEqual({ asleep: 1, awake: 0 });

    // Uma mensagem para ele: acorda com a mesma conversa (--resume) e recebe quando estiver pronto.
    const sent = await d.callAsHuman(1, 'say', { to: 'Dev', text: 'bom dia' });
    expect('error' in sent).toBe(false);
    await expect.poll(() => ptys.length, { timeout: 5000 }).toBe(2);
    // Mesma conversa: --resume quando ela já está no disco do Claude; aqui (sem disco), o mesmo id.
    expect(ptys[1]!.args).toContain(dev.sessionId);
    expect(ptys[1]!.args.some((a) => a === '--resume' || a === '--session-id')).toBe(true);
    await expect.poll(() => d.isHibernated(id)).toBe(false);
    await ready(1);
    await expect.poll(() => ptys[1]!.pty.written.join(''), { timeout: 5000 }).toContain('bom dia');
  });

  it('H48: por padrão (sem configurar), nenhum agente dorme', async () => {
    root = mkdtempSync(join(tmpdir(), 'regente-sleep-'));
    const spawner: PtySpawner = (_file, _args, opts) => new FakePty(opts);
    // H48: sem configurar, ninguém dorme (desligado por padrão).
    const d = new Daemon({ root, cliPath: join(root, 'regente.ts'), spawner, claudePath: 'claude', workspace: ws, tickMs: 20 });
    await d.start();
    running.push(d);
    const dev = d.addFromPreset({ ws, preset: 'claude-code', name: 'Dev', cwd: root });
    await new Promise((r) => setTimeout(r, 400));
    expect(d.isHibernated(dev.ref.node)).toBe(false);
  });
});
