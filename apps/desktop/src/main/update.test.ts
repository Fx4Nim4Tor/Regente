import { createHash, generateKeyPairSync, sign } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { afterEach, describe, expect, it } from 'vitest';
import { UPDATE_WATCH_MS, blobPath, changedFiles, downloadFiles, fetchRelease, isNewer, parseManifest, verifyRelease, watchUpdates, type Manifest } from './update.ts';

const sha = (s: string | Buffer) => createHash('sha256').update(s).digest('hex');
const { publicKey, privateKey } = generateKeyPairSync('ed25519');
const PUB = publicKey.export({ type: 'spki', format: 'der' }).toString('base64');
const signed = (m: Manifest, key = privateKey) => {
  const body = JSON.stringify(m);
  return JSON.stringify({ manifest: body, sig: sign(null, Buffer.from(body), key).toString('base64') });
};
const file = (path: string, content: string) => ({ path, sha256: sha(content), size: Buffer.byteLength(content) });
const release = (build: number, files: Array<{ path: string; sha256: string; size: number }>): Manifest => ({ app: 'regente', platform: 'win32-x64', build, version: `1.0.${build}`, files });

const dirs: string[] = [];
const servers: Server[] = [];
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
  for (const s of servers.splice(0)) s.close();
});

describe('atualização (H23)', () => {
  it('só aceita a lista assinada com a chave do app, e sem caminhos para fora da pasta', () => {
    const m = release(10, [file('resources/app/out/main.cjs', 'x')]);
    expect(verifyRelease(signed(m), PUB)).toEqual(m);
    const other = generateKeyPairSync('ed25519').privateKey;
    expect(verifyRelease(signed(m, other), PUB)).toBeNull();
    const tampered = JSON.parse(signed(m)) as { manifest: string; sig: string };
    tampered.manifest = tampered.manifest.replace('1.0.10', '1.0.11');
    expect(verifyRelease(JSON.stringify(tampered), PUB)).toBeNull();
    for (const bad of ['../fora.exe', 'C:/Windows/x.dll', 'a\\b', '/abs', 'a//b']) expect(parseManifest(JSON.stringify(release(1, [{ ...file('ok', 'x'), path: bad }])))).toBeNull();
  });

  it('compara: só o que mudou ou é novo; versão mais nova e da mesma plataforma', () => {
    const local = release(10, [file('a', '1'), file('b', '2')]);
    const remote = release(12, [file('a', '1'), file('b', '3'), file('c', '4')]);
    expect(changedFiles(local, remote).map((f) => f.path)).toEqual(['b', 'c']);
    expect(isNewer(local, remote)).toBe(true);
    expect(isNewer(local, release(10, []))).toBe(false);
    expect(isNewer(local, { ...remote, platform: 'darwin-arm64' })).toBe(false);
    expect(isNewer(null, remote)).toBe(false);
  });

  it('baixa comprimido, confere o hash de cada arquivo e recusa um corrompido; sem servidor abre normal', async () => {
    const a = Buffer.from('conteúdo A'.repeat(1000));
    const b = Buffer.from('conteúdo B');
    const blobs = new Map([
      [`/${blobPath(sha(a))}`, gzipSync(a)],
      [`/${blobPath(sha(b))}`, gzipSync(Buffer.from('outro conteúdo'))],
    ]);
    const m = release(2, [
      { path: 'resources/app/a.js', sha256: sha(a), size: a.length },
      { path: 'dup/a.js', sha256: sha(a), size: a.length },
    ]);
    const server = createServer((req, res) => {
      if (req.url?.startsWith('/latest.json')) return res.end(signed(m));
      const body = blobs.get(req.url ?? '');
      if (!body) return res.writeHead(404).end();
      res.end(body);
    });
    servers.push(server);
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

    expect(await fetchRelease(base, 2000, PUB)).toEqual(m);
    expect(await fetchRelease('http://127.0.0.1:1', 500, PUB)).toBeNull();

    const staging = mkdtempSync(join(tmpdir(), 'regente-upd-'));
    dirs.push(staging);
    const seen: number[] = [];
    await downloadFiles(base, m.files, staging, (done) => seen.push(done));
    expect(readFileSync(join(staging, 'resources', 'app', 'a.js'))).toEqual(a);
    expect(readFileSync(join(staging, 'dup', 'a.js'))).toEqual(a);
    expect(seen.at(-1)).toBeGreaterThan(0);

    await expect(downloadFiles(base, [{ path: 'b.txt', sha256: sha(b), size: b.length }], staging, () => {})).rejects.toThrow(/corrompido/);
  });
});

describe('conferência periódica com o Regente aberto (H26)', () => {
  it('a cada 6 h só confere; avisa uma vez por versão nova e não baixa nada', async () => {
    let tick: (() => void) | null = null;
    let every = 0;
    let remote: Manifest | null = release(5, []);
    let checks = 0;
    const told: number[] = [];
    const w = watchUpdates({
      local: () => release(5, []),
      check: async () => {
        checks++;
        return remote;
      },
      onNew: (r) => told.push(r.build),
      timers: { set: (fn, ms) => ((tick = fn), (every = ms), 1), clear: () => (tick = null) },
    });
    expect(every).toBe(UPDATE_WATCH_MS);
    expect(UPDATE_WATCH_MS).toBe(6 * 60 * 60_000);
    // Mesma versão: nada.
    expect(await w.now()).toBeNull();
    // Saiu a 6: avisa uma vez só, mesmo conferindo de novo.
    remote = release(6, [file('a.txt', 'novo')]);
    expect((await w.now())?.build).toBe(6);
    expect(await w.now()).toBeNull();
    tick!();
    await new Promise((r) => setTimeout(r, 0));
    expect(told).toEqual([6]);
    // Saiu a 7: avisa de novo.
    remote = release(7, []);
    expect((await w.now())?.build).toBe(7);
    expect(told).toEqual([6, 7]);
    // Sem rede: nada.
    remote = null;
    expect(await w.now()).toBeNull();
    expect(checks).toBe(6);
    w.stop();
    expect(tick).toBeNull();
  });
});
