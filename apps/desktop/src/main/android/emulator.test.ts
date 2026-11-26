import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer, type Server } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { consoleCommand, listAvds, parseIni, quickBoot, runningEmulators } from './emulator.ts';

/** E1: achar aparelhos e emuladores ligados pelos arquivos, e falar com o console. */

let dir: string | undefined;
let server: Server | undefined;
afterEach(() => {
  if (dir) rmSync(dir, { recursive: true, force: true });
  dir = undefined;
  server?.close();
  server = undefined;
});

describe('emulador', () => {
  it('lê .ini, lista aparelhos e só os emuladores vivos', () => {
    expect(parseIni('a=1\r\nb = dois=três\n# nada\n')).toEqual({ a: '1', b: 'dois=três' });
    dir = mkdtempSync(join(tmpdir(), 'regente-avd-'));
    const home = join(dir, 'avd');
    mkdirSync(join(home, 'Pixel_7.avd'), { recursive: true });
    writeFileSync(join(home, 'Pixel_7.avd', 'config.ini'), 'hw.lcd.width=1080\n');
    writeFileSync(join(home, 'Pixel_7.ini'), `path=${join(home, 'Pixel_7.avd')}\n`);
    writeFileSync(join(home, 'Quebrado.ini'), 'path=/nao/existe\n');
    expect(listAvds(home).map((a) => a.name)).toEqual(['Pixel_7']);

    const run = join(dir, 'running');
    mkdirSync(run);
    writeFileSync(join(run, 'pid_10.ini'), 'avd.id=Pixel_7\nport.serial=5570\ngrpc.port=8570\n');
    writeFileSync(join(run, 'pid_11.ini'), 'avd.id=Velho\nport.serial=5572\n');
    const r = runningEmulators(run, (pid) => pid === 10);
    expect(r).toEqual([{ pid: 10, avd: 'Pixel_7', port: 5570, grpcPort: 8570, grpcToken: null }]);
  });

  it('boot rápido: sem estado salvo, com estado, e estado de outro modo de vídeo', () => {
    dir = mkdtempSync(join(tmpdir(), 'regente-avd-'));
    expect(quickBoot(dir, 'host')).toBe('none');
    mkdirSync(join(dir, 'snapshots', 'default_boot'), { recursive: true });
    writeFileSync(join(dir, 'snapshots', 'default_boot', 'snapshot.pb'), '');
    writeFileSync(join(dir, 'hardware-qemu.ini'), 'hw.gpu.mode = lavapipe\n');
    expect(quickBoot(dir, 'host')).toBe('gpu-changed');
    expect(quickBoot(dir, 'auto')).toBe('ready');
    writeFileSync(join(dir, 'hardware-qemu.ini'), 'hw.gpu.mode = host\n');
    expect(quickBoot(dir, 'host')).toBe('ready');
  });

  it('console: espera o banner, manda o comando e devolve até o OK', async () => {
    const got: string[] = [];
    server = createServer((s) => {
      s.write('Android Console: type help\r\nOK\r\n');
      s.on('data', (d) => {
        const cmd = String(d).trim();
        got.push(cmd);
        if (cmd === 'avd name') s.write('Pixel_7\r\nOK\r\n');
        else if (cmd === 'kill') {
          s.write('OK: killing emulator, bye bye\r\nOK\r\n');
          s.end();
        } else s.write('KO: unknown command\r\n');
      });
    });
    await new Promise<void>((r) => server!.listen(0, '127.0.0.1', r));
    const port = (server.address() as { port: number }).port;
    expect(await consoleCommand(port, 'avd name')).toBe('Pixel_7');
    await expect(consoleCommand(port, 'kill')).resolves.toContain('killing');
    await expect(consoleCommand(port, 'xyz')).rejects.toThrow(/unknown command/);
    expect(got).toEqual(['avd name', 'kill', 'xyz']);
  });
});
