import { createServer, type Server, type Socket } from 'node:net';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { Adb } from './adb.ts';
import { parseUiXml } from './agent.ts';

/** E3: cliente do servidor adb pela porta TCP (contra um servidor falso) e leitura do XML de reserva. */

let server: Server | undefined;
let dir: string | undefined;
afterEach(() => {
  server?.close();
  server = undefined;
  if (dir) rmSync(dir, { recursive: true, force: true });
  dir = undefined;
});

/** Servidor adb falso: lê pedidos `<hex4><texto>` e responde conforme `handle`. */
function fakeAdb(handle: (req: string, sock: Socket, raw: () => Buffer) => boolean | void): Promise<number> {
  server = createServer((sock) => {
    let buf = Buffer.alloc(0);
    let raw = false;
    sock.on('data', (d: Buffer) => {
      buf = Buffer.concat([buf, d]);
      while (!raw && buf.length >= 4) {
        const n = parseInt(buf.subarray(0, 4).toString(), 16);
        if (buf.length < 4 + n) return;
        const req = buf.subarray(4, 4 + n).toString();
        buf = buf.subarray(4 + n);
        raw = !!handle(req, sock, () => buf);
      }
      if (raw) handle('', sock, () => buf);
    });
  });
  return new Promise((r) => server!.listen(0, '127.0.0.1', () => r((server!.address() as { port: number }).port)));
}

describe('adb por TCP', () => {
  it('shell: escolhe o aparelho, roda o comando e devolve a saída até fechar', async () => {
    const seen: string[] = [];
    const port = await fakeAdb((req, sock) => {
      if (!req) return;
      seen.push(req);
      if (req.startsWith('host:transport:')) sock.write('OKAY');
      else if (req.startsWith('shell:')) {
        sock.write('OKAY');
        sock.end('linha 1\nlinha 2\n');
      }
    });
    const adb = new Adb('adb-que-nao-existe', port);
    expect(await adb.shell('emulator-5570', 'echo oi')).toBe('linha 1\nlinha 2\n');
    expect(seen).toEqual(['host:transport:emulator-5570', 'shell:echo oi']);
  });

  it('FAIL vira erro com o motivo do servidor', async () => {
    const port = await fakeAdb((req, sock) => {
      if (req) sock.end(`FAIL${'device offline'.length.toString(16).padStart(4, '0')}device offline`);
    });
    await expect(new Adb('x', port).shell('emulator-5570', 'ls')).rejects.toThrow('device offline');
  });

  it('push: SEND, DATA e DONE pelo sync', async () => {
    dir = mkdtempSync(join(tmpdir(), 'regente-adb-'));
    const file = join(dir, 'a.dex');
    writeFileSync(file, Buffer.from('conteúdo do dex'));
    let got = Buffer.alloc(0);
    let path = '';
    const port = await fakeAdb((req, sock, rest) => {
      if (req === 'host:transport:emulator-5570') {
        sock.write('OKAY');
        return false;
      }
      if (req === 'sync:') {
        sock.write('OKAY');
        return true;
      }
      // Modo bruto: SEND <n> <caminho,modo> DATA <n> <bytes> DONE <mtime>
      const b = rest();
      if (b.includes(Buffer.from('DONE')) && !path) {
        const n = b.readUInt32LE(4);
        path = b.subarray(8, 8 + n).toString();
        let i = 8 + n;
        while (b.toString('latin1', i, i + 4) === 'DATA') {
          const m = b.readUInt32LE(i + 4);
          got = Buffer.concat([got, b.subarray(i + 8, i + 8 + m)]);
          i += 8 + m;
        }
        const ok = Buffer.alloc(8);
        ok.write('OKAY');
        sock.write(ok);
      }
      return true;
    });
    await new Adb('x', port).push('emulator-5570', file, '/data/local/tmp/a.dex');
    expect(path).toBe('/data/local/tmp/a.dex,420');
    expect(got.toString()).toBe('conteúdo do dex');
  });
});

describe('XML do uiautomator (reserva)', () => {
  it('vira o mesmo formato do ajudante: só o que tem texto ou dá para usar', () => {
    const xml = `<?xml version='1.0'?><hierarchy rotation="0"><node index="0" text="" resource-id="" class="android.widget.FrameLayout" package="com.android.settings" content-desc="" checkable="false" checked="false" clickable="false" enabled="true" focused="false" scrollable="false" long-clickable="false" selected="false" bounds="[0,0][1080,2400]"><node text="Wi&#8209;Fi &amp; rede" resource-id="android:id/title" class="android.widget.TextView" package="com.android.settings" content-desc="" checkable="false" checked="false" clickable="true" enabled="true" focused="false" scrollable="false" long-clickable="false" selected="false" bounds="[42,300][600,360]" /><node text="" resource-id="" class="android.widget.EditText" package="com.android.settings" content-desc="" checkable="false" checked="false" clickable="true" enabled="true" focused="true" scrollable="false" long-clickable="false" selected="false" bounds="[0,100][1080,200]" /><node text="" class="android.view.View" content-desc="" checkable="false" clickable="false" scrollable="false" long-clickable="false" bounds="[0,0][10,10]" /></node></hierarchy>`;
    const d = parseUiXml(xml);
    expect(d.pkg).toBe('com.android.settings');
    expect(d.w).toBe(1080);
    expect(d.nodes).toEqual([
      { t: 'Wi‑Fi & rede', id: 'android:id/title', c: 'android.widget.TextView', k: 1, b: [42, 300, 600, 360], p: 1 },
      { c: 'android.widget.EditText', k: 1, e: 1, f: 1, b: [0, 100, 1080, 200], p: 1 },
    ]);
  });
});
