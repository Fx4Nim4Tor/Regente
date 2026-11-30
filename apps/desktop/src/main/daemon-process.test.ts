import { execFile } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { daemonInfoFile } from '@regente/storage';
import { afterEach, describe, expect, it } from 'vitest';
import { DaemonSupervisor, readUiConnection } from './daemon-process.ts';

/**
 * O supervisor com o `regented` de verdade (o código-fonte, no Node do teste,
 * no lugar do bundle no Electron). A CLI só precisa existir: nenhum agente sobe.
 */
const REPO = fileURLToPath(new URL('../../../../', import.meta.url));
const MAIN = join(REPO, 'packages', 'daemon', 'src', 'main.ts');

let root: string | undefined;
const sups: DaemonSupervisor[] = [];
afterEach(async () => {
  for (const s of sups.splice(0)) await s.stop();
  if (root) rmSync(root, { recursive: true, force: true });
  root = undefined;
});

function supervisor(): DaemonSupervisor {
  root ??= mkdtempSync(join(tmpdir(), 'regente-sup-'));
  const cli = join(root, 'regente.cmd');
  writeFileSync(cli, '');
  const s = new DaemonSupervisor({ root, script: MAIN, cliPath: cli, execPath: process.execPath });
  sups.push(s);
  return s;
}

describe('DaemonSupervisor', () => {
  it('sobe o daemon, devolve a ponte anunciada e o encerra ao parar', async () => {
    const s = supervisor();
    const conn = await s.connection();
    expect(conn.url).toMatch(/^ws:\/\/127\.0\.0\.1:\d+$/);
    expect(conn).toEqual(readUiConnection(root!));
    expect(s.child).not.toBeNull();
    // Pedidos seguidos não sobem outro daemon.
    expect(await s.connection()).toEqual(conn);
    // O workspace padrão fica estável entre execuções.
    expect(JSON.parse(readFileSync(join(root!, 'workspace.json'), 'utf8')).id).toMatch(/^w_/);

    await s.stop();
    expect(s.child).toBeNull();
    expect(existsSync(daemonInfoFile(root!))).toBe(false);
  }, 30_000);

  it('usa um daemon que já está no ar, sem lançar outro nem encerrá-lo', async () => {
    const owner = supervisor();
    const conn = await owner.connection();
    const guest = supervisor();
    expect(await guest.connection()).toEqual(conn);
    expect(guest.child).toBeNull();
    await guest.stop();
    expect(readUiConnection(root!)).toEqual(conn);
  }, 30_000);

  it('o regented recusa subir um segundo daemon na mesma raiz', async () => {
    const s = supervisor();
    await s.connection();
    const code = await new Promise<number | null>((resolve) => {
      const p = execFile(process.execPath, [MAIN, '--root', root!, '--cli', join(root!, 'regente.cmd')], () => {});
      p.on('exit', (c) => resolve(c));
    });
    expect(code).toBe(3);
  }, 30_000);

  it('falha com o motivo quando o daemon não sobe', async () => {
    root = mkdtempSync(join(tmpdir(), 'regente-sup-'));
    const s = new DaemonSupervisor({ root, script: MAIN, cliPath: join(root, 'nao-existe.exe'), execPath: process.execPath });
    await expect(s.connection()).rejects.toThrow(/CLI do Regente não encontrada/);
  }, 30_000);

  it('H36: daemon.json velho com o número de um processo que é de outro programa não trava: sobe um daemon novo', async () => {
    const s = supervisor();
    // O "dono" é este processo do teste (vivo, mas não é um daemon) e a ponte não responde.
    const pipe = process.platform === 'win32' ? `\\.\\pipe\\regente-morto-${Date.now()}` : join(root!, 'morto.sock');
    mkdirSync(dirname(daemonInfoFile(root!)), { recursive: true });
    writeFileSync(
      daemonInfoFile(root!),
      JSON.stringify({ v: 1, pid: process.pid, sock: pipe, token: 'a'.repeat(64), version: '0.0.0', started_at: new Date().toISOString(), ui: { url: 'ws://127.0.0.1:1', token: 'b'.repeat(64) } }),
    );
    const conn = await s.connection();
    expect(conn.url).not.toBe('ws://127.0.0.1:1');
    expect(s.child).not.toBeNull();
  }, 30_000);
});
