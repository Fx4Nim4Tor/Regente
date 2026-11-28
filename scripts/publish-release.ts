/**
 * Publica a versão do Regente para a atualização automática (H23):
 *
 *   node scripts/publish-release.ts              empacota e publica
 *   node scripts/publish-release.ts --no-build   publica o dist que já existe
 *
 * Precisa de `~/.regente-release/env` (`BLOB_READ_WRITE_TOKEN=…`, do armazenamento
 * `regente-updates` na Vercel) e `~/.regente-release/update-key.pem` (a chave que assina; a pública
 * está no app, em `apps/desktop/src/main/update.ts`). Os dois ficam fora do repositório.
 *
 * Sobe só os arquivos que ainda não estão lá (`files/<sha256>.gz`), depois o `.zip` completo
 * (primeira instalação noutra máquina), a página de download e por último o `latest.json` assinado:
 * quem abrir o Regente enquanto isto roda continua vendo a versão anterior inteira. No fim, apaga
 * os arquivos que nem esta nem a versão anterior usam.
 */
import { execFileSync } from 'node:child_process';
import { createPrivateKey, sign } from 'node:crypto';
import { existsSync, readFileSync, rmSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = join(ROOT, 'dist', `Regente-${process.platform}-${process.arch}`);
const SECRETS = join(homedir(), '.regente-release');
const API = 'https://vercel.com/api/blob';
const PUBLIC = 'https://ek7yseqxwt8fg6qz.public.blob.vercel-storage.com';
const args = new Set(process.argv.slice(2));

interface FileEntry {
  path: string;
  sha256: string;
  size: number;
  gzSize?: number;
}
interface Manifest {
  app: string;
  platform: string;
  build: number;
  version: string;
  commit: string;
  dirty: boolean;
  files: FileEntry[];
}

const token = (/BLOB_READ_WRITE_TOKEN\s*=\s*"?([^"\r\n]+)/.exec(readFileSync(join(SECRETS, 'env'), 'utf8'))?.[1] ?? '').trim();
if (!token.startsWith('vercel_blob_rw_')) throw new Error(`token do Blob ausente em ${join(SECRETS, 'env')}`);
const key = createPrivateKey(readFileSync(join(SECRETS, 'update-key.pem')));

if (!args.has('--no-build')) execFileSync(process.execPath, [join(ROOT, 'scripts', 'package-desktop.ts')], { stdio: 'inherit' });
const manifest = JSON.parse(readFileSync(join(DIST, 'resources', 'manifest.json'), 'utf8')) as Manifest;
if (manifest.dirty && !args.has('--allow-dirty')) throw new Error('há mudanças não gravadas no git: grave (commit) antes de publicar');

const auth = { authorization: `Bearer ${token}`, 'x-api-version': '11' };

async function put(pathname: string, body: Buffer | string, type: string, cacheSeconds: number): Promise<void> {
  for (let attempt = 1; ; attempt++) {
    const r = await fetch(`${API}/?pathname=${encodeURIComponent(pathname)}`, {
      method: 'PUT',
      headers: { ...auth, 'x-vercel-blob-access': 'public', 'x-add-random-suffix': '0', 'x-allow-overwrite': '1', 'x-content-type': type, 'x-cache-control-max-age': String(cacheSeconds) },
      body: typeof body === 'string' ? body : new Uint8Array(body),
    });
    if (r.ok) return;
    const text = await r.text();
    if (attempt >= 3) throw new Error(`não consegui enviar ${pathname}: HTTP ${r.status} ${text.slice(0, 300)}`);
    await new Promise((res) => setTimeout(res, 2000 * attempt));
  }
}

async function list(prefix: string): Promise<Array<{ url: string; pathname: string }>> {
  const out: Array<{ url: string; pathname: string }> = [];
  let cursor: string | undefined;
  do {
    const r = await fetch(`${API}?prefix=${encodeURIComponent(prefix)}&limit=1000${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`, { headers: auth });
    if (!r.ok) throw new Error(`não consegui listar o armazenamento: HTTP ${r.status}`);
    const page = (await r.json()) as { blobs: Array<{ url: string; pathname: string }>; cursor?: string; hasMore: boolean };
    out.push(...page.blobs);
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor);
  return out;
}

async function remove(urls: string[]): Promise<void> {
  for (let i = 0; i < urls.length; i += 100) {
    const r = await fetch(`${API}/delete`, { method: 'POST', headers: { ...auth, 'content-type': 'application/json' }, body: JSON.stringify({ urls: urls.slice(i, i + 100) }) });
    if (!r.ok) throw new Error(`não consegui apagar arquivos antigos: HTTP ${r.status}`);
  }
}

const mb = (n: number) => `${(n / 1_000_000).toFixed(1)} MB`;

// A versão publicada agora (para não apagar os arquivos dela: quem ainda a tem pode estar baixando).
const previous = await fetch(`${PUBLIC}/latest.json?t=${Date.now()}`)
  .then(async (r) => (r.ok ? (JSON.parse(JSON.parse(await r.text()).manifest as string) as Manifest) : null))
  .catch(() => null);
if (previous && previous.platform === manifest.platform && previous.build >= manifest.build) {
  throw new Error(`a versão publicada (${previous.version}) já é igual ou mais nova que esta (${manifest.version})`);
}

// 1. Arquivos que ainda não estão lá.
const have = new Set((await list('files/')).map((b) => b.pathname));
const unique = new Map(manifest.files.map((f) => [f.sha256, f]));
let sent = 0;
const sizes = new Map<string, number>();
const todo = [...unique.values()];
for (const f of todo) {
  const name = `files/${f.sha256}.gz`;
  const gz = gzipSync(readFileSync(join(DIST, ...f.path.split('/'))), { level: 9 });
  sizes.set(f.sha256, gz.length);
  if (have.has(name)) continue;
  process.stderr.write(`enviando ${f.path} (${mb(gz.length)})… `);
  await put(name, gz, 'application/gzip', 31536000);
  sent += gz.length;
  process.stderr.write('ok\n');
}
for (const f of manifest.files) f.gzSize = sizes.get(f.sha256)!;
console.warn(`arquivos: ${unique.size} (${mb(sent)} novos enviados)`);

// 2. Instalação completa (.zip), para baixar noutra máquina.
const zipName = `Regente-${manifest.platform}.zip`;
const zip = join(ROOT, 'dist', zipName);
rmSync(zip, { force: true });
execFileSync('tar', ['-a', '-c', '-f', zip, '--exclude', 'Regente.lnk', '-C', join(ROOT, 'dist'), `Regente-${process.platform}-${process.arch}`], { stdio: 'inherit' });
process.stderr.write(`enviando ${zipName} (${mb(statSync(zip).size)})… `);
await put(zipName, readFileSync(zip), 'application/zip', 300);
process.stderr.write('ok\n');

// 3. Página de download.
const html = `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Regente</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;font:16px system-ui,sans-serif;background:#f5f5f2;color:#1f2328}main{text-align:center;max-width:460px;padding:24px}h1{margin:0 0 6px}p{color:#6b7078}a.btn{display:inline-block;margin-top:14px;padding:12px 22px;border-radius:10px;background:#2f6df6;color:#fff;text-decoration:none;font-weight:600}small{display:block;margin-top:18px;color:#6b7078}</style>
<main><h1>Regente</h1><p>Versão ${manifest.version} para Windows. Descompacte e abra o <b>Regente.exe</b>; as próximas versões chegam sozinhas ao abrir.</p>
<a class="btn" href="${PUBLIC}/${zipName}">Baixar o Regente (${mb(statSync(zip).size)})</a>
<small>Na primeira vez o Windows pode avisar "aplicativo não reconhecido": clique em Mais informações e Executar assim mesmo. Os agentes precisam do Claude Code (e do Codex) instalados.</small></main></html>`;
await put('index.html', html, 'text/html; charset=utf-8', 300);

// 4. A versão em si, assinada (por último).
const body = JSON.stringify(manifest);
const sig = sign(null, Buffer.from(body, 'utf8'), key).toString('base64');
await put('latest.json', JSON.stringify({ manifest: body, sig }), 'application/json', 60);
console.warn(`publicada a versão ${manifest.version} (${manifest.commit})`);

// 5. Limpeza: só ficam os arquivos desta versão e da anterior.
const keep = new Set([...manifest.files, ...(previous?.files ?? [])].map((f) => `files/${f.sha256}.gz`));
const stale = (await list('files/')).filter((b) => !keep.has(b.pathname));
if (stale.length) {
  await remove(stale.map((b) => b.url));
  console.warn(`apagados ${stale.length} arquivos de versões antigas`);
}
rmSync(zip, { force: true });
console.warn(`página de download: ${PUBLIC}/index.html`);
if (!existsSync(DIST)) process.exitCode = 1;
