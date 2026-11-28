import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { CraftInstaller } from './install.ts';

const dirs: string[] = [];
const servers: Server[] = [];
afterEach(() => {
  for (const s of servers.splice(0)) s.close();
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

/** Um "GitHub" de mentira com uma versão do FilmCraft. */
async function fakeGithub(o: { version: string; zip: Buffer; sum?: string }) {
  const asked: string[] = [];
  const asset = `filmcraft-${o.version}-windows-x64-portable.zip`;
  const s = createServer((req, res) => {
    asked.push(`${req.method} ${req.url}`);
    if (req.url === '/storytold/filmcraft/releases/latest') return res.writeHead(302, { location: `https://github.com/storytold/filmcraft/releases/tag/v${o.version}` }).end();
    if (req.url === `/storytold/filmcraft/releases/download/v${o.version}/SHA256SUMS.txt`) {
      const sum = o.sum ?? createHash('sha256').update(o.zip).digest('hex');
      return res.end(`0000000000000000000000000000000000000000000000000000000000000000  outro.zip\n${sum}  ${asset}\n`);
    }
    if (req.url === `/storytold/filmcraft/releases/download/v${o.version}/${asset}`) return res.writeHead(200, { 'content-length': o.zip.length }).end(o.zip);
    res.writeHead(404).end();
  });
  servers.push(s);
  await new Promise<void>((r) => s.listen(0, '127.0.0.1', r));
  return { base: `http://127.0.0.1:${(s.address() as AddressInfo).port}`, asked };
}

function setup() {
  const root = mkdtempSync(join(tmpdir(), 'regente-craft-'));
  dirs.push(root);
  // "Descompactar": o zip de mentira vira uma pasta com o app e a CLI (como o zip real do FilmCraft).
  const extracted: string[] = [];
  const extract = async (zip: string, dir: string) => {
    extracted.push(readFileSync(zip, 'utf8'));
    const inner = join(dir, 'filmcraft-portable');
    mkdirSync(inner, { recursive: true });
    writeFileSync(join(inner, 'filmcraft.exe'), readFileSync(zip));
    writeFileSync(join(inner, 'filmcraft-cli.exe'), 'cli');
    writeFileSync(join(inner, 'portable.txt'), 'portátil');
  };
  return { root, extract, extracted };
}

describe('instalação dos apps de criação (H25)', () => {
  it('acha a versão pelo redirecionamento, baixa, confere o SHA-256, instala e grava a versão', async () => {
    const { root, extract } = setup();
    const gh = await fakeGithub({ version: '0.20.1', zip: Buffer.from('zip da 0.20.1') });
    const inst = new CraftInstaller({ root, base: gh.base, extract });
    expect(inst.installed('filmcraft')).toBeNull();
    expect(await inst.latest('filmcraft')).toBe('0.20.1');
    const progress: number[] = [];
    const r = await inst.install('filmcraft', (d) => progress.push(d));
    expect(r).toMatchObject({ app: 'filmcraft', version: '0.20.1', dir: join(root, 'apps', 'filmcraft', '0.20.1') });
    expect(readFileSync(join(r.dir, 'filmcraft.exe'), 'utf8')).toBe('zip da 0.20.1');
    expect(existsSync(join(r.dir, 'portable.txt'))).toBe(true);
    expect(inst.installed('filmcraft')?.version).toBe('0.20.1');
    expect(progress.at(-1)).toBe(Buffer.byteLength('zip da 0.20.1'));
    // Nada de API do GitHub (limite de 60 por hora sem login).
    expect(gh.asked.some((u) => u.includes('api'))).toBe(false);
    // Sem sobras.
    expect(existsSync(join(root, 'apps', 'filmcraft', '.baixando-0.20.1'))).toBe(false);
  });

  it('SHA-256 que não confere: não instala nada', async () => {
    const { root, extract, extracted } = setup();
    const gh = await fakeGithub({ version: '0.20.1', zip: Buffer.from('zip adulterado'), sum: 'a'.repeat(64) });
    const inst = new CraftInstaller({ root, base: gh.base, extract });
    await expect(inst.install('filmcraft')).rejects.toThrow(/não confere com o SHA-256/);
    expect(extracted).toEqual([]);
    expect(inst.installed('filmcraft')).toBeNull();
  });

  it('versão nova: instala ao lado, troca a atual e apaga a antiga', async () => {
    const { root, extract } = setup();
    const v1 = await fakeGithub({ version: '0.20.1', zip: Buffer.from('um') });
    await new CraftInstaller({ root, base: v1.base, extract }).install('filmcraft');
    const v2 = await fakeGithub({ version: '0.21.0', zip: Buffer.from('dois') });
    const inst = new CraftInstaller({ root, base: v2.base, extract });
    expect(await inst.latest('filmcraft')).toBe('0.21.0');
    await inst.install('filmcraft');
    expect(inst.installed('filmcraft')?.version).toBe('0.21.0');
    expect(existsSync(join(root, 'apps', 'filmcraft', '0.20.1'))).toBe(false);
  });

  it('sem internet: diz que não achou a versão', async () => {
    const { root, extract } = setup();
    const inst = new CraftInstaller({ root, base: 'http://127.0.0.1:1', extract });
    expect(await inst.latest('filmcraft', 2000)).toBeNull();
    await expect(inst.install('filmcraft')).rejects.toThrow(/sem internet/);
  });
});
