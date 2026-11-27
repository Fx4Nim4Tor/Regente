/**
 * Imagem do Android 14 com Play Store (G3), instalada pelo próprio Regente (o SDK daqui não tem
 * `sdkmanager`). O mesmo caminho do SDK Manager do Android Studio:
 *
 * - lê o índice oficial do Google (`sys-img2-*.xml`), que traz o arquivo, o tamanho, o SHA-1 e a
 *   licença;
 * - a licença é mostrada e aceita por você (o aceite fica em `<sdk>/licenses/<id>`, como o Android
 *   Studio grava: um SHA-1 do texto por linha);
 * - baixa, confere o SHA-1, descompacta em `<sdk>/system-images/android-34/google_apis_playstore/x86_64`
 *   e grava o `package.xml`, para o Android Studio também reconhecer a imagem.
 *
 * Por que a API 34: as imagens da API 37 (as únicas daqui) são novas demais; muitos apps ainda
 * não rodam nelas (e as x86_64 recentes podem usar páginas de memória de 16 KB).
 */
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createReadStream, createWriteStream, existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync, appendFileSync, readdirSync } from 'node:fs';
import { get as httpsGet } from 'node:https';
import { get as httpGet, type IncomingMessage } from 'node:http';
import { join } from 'node:path';

export const PHONE_IMAGE = { api: 34, tag: 'google_apis_playstore', abi: 'x86_64' } as const;
const PACKAGE_PATH = `system-images;android-${PHONE_IMAGE.api};${PHONE_IMAGE.tag};${PHONE_IMAGE.abi}`;
const DEFAULT_BASE = `https://dl.google.com/android/repository/sys-img/${PHONE_IMAGE.tag}/`;
const INDEXES = ['sys-img2-4.xml', 'sys-img2-3.xml'];

export interface ImageInfo {
  /** URL completo do .zip. */
  url: string;
  size: number;
  sha1: string;
  revision: number;
  licenseId: string;
  licenseText: string;
  /** O `<remotePackage>` do índice (para montar o `package.xml`). */
  packageXml: string;
}

/** Pasta onde a imagem fica no SDK. */
export function imageDir(sdk: string): string {
  return join(sdk, 'system-images', `android-${PHONE_IMAGE.api}`, PHONE_IMAGE.tag, PHONE_IMAGE.abi);
}

export function imageInstalled(sdk: string): boolean {
  const d = imageDir(sdk);
  return existsSync(join(d, 'system.img')) && existsSync(join(d, 'source.properties'));
}

const decode = (s: string) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');

/** Acha a imagem no índice (texto do XML). Sem regex pesada: o índice tem ~250 KB. */
export function parseIndex(xml: string, base: string): ImageInfo | null {
  const start = xml.indexOf(`<remotePackage path="${PACKAGE_PATH}"`);
  if (start < 0) return null;
  const end = xml.indexOf('</remotePackage>', start);
  if (end < 0) return null;
  const pkg = xml.slice(start, end + '</remotePackage>'.length);
  if (/obsolete="true"/.test(pkg.slice(0, 200))) return null;
  // Arquivo para qualquer sistema (imagens não dependem do sistema do computador).
  const archives = [...pkg.matchAll(/<archive>([\s\S]*?)<\/archive>/g)].map((m) => m[1]!);
  const archive = archives.find((a) => !/<host-os>/.test(a)) ?? archives[0];
  if (!archive) return null;
  const size = Number(archive.match(/<size>(\d+)<\/size>/)?.[1]);
  const sha1 = archive.match(/<checksum type="sha1">([0-9a-f]{40})<\/checksum>/)?.[1];
  const file = archive.match(/<url>([^<]+)<\/url>/)?.[1];
  const revision = Number(pkg.match(/<revision><major>(\d+)<\/major>/)?.[1]);
  const licenseId = pkg.match(/<uses-license ref="([^"]+)"/)?.[1];
  if (!(size > 0) || !sha1 || !file || !licenseId || !/^[\w.-]+\.zip$/.test(file)) return null;
  const lic = xml.match(new RegExp(`<license id="${licenseId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"[^>]*>([\\s\\S]*?)</license>`));
  if (!lic) return null;
  return { url: new URL(file, base).toString(), size, sha1, revision, licenseId, licenseText: decode(lic[1]!), packageXml: pkg };
}

function fetchText(url: string, timeoutMs = 30_000): Promise<string> {
  return new Promise((resolve, reject) => {
    const req = (url.startsWith('https:') ? httpsGet : httpGet)(url, (res) => {
      if (res.statusCode !== 200) {
        res.resume();
        return reject(new Error(`${url} respondeu ${res.statusCode}`));
      }
      let data = '';
      res.setEncoding('utf8');
      res.on('data', (d: string) => (data += d));
      res.on('end', () => resolve(data));
      res.on('error', reject);
    });
    req.setTimeout(timeoutMs, () => req.destroy(new Error('o índice do Google não respondeu')));
    req.on('error', reject);
  });
}

/** Informações da imagem pelo índice oficial (ou `base`, nos testes). */
export async function fetchImageInfo(base = process.env['REGENTE_ANDROID_REPO'] || DEFAULT_BASE): Promise<ImageInfo> {
  let last: unknown = null;
  for (const name of INDEXES) {
    try {
      const info = parseIndex(await fetchText(new URL(name, base).toString()), base);
      if (info) return info;
    } catch (e) {
      last = e;
    }
  }
  throw new Error(`não achei o Android ${PHONE_IMAGE.api} no índice do Google${last instanceof Error ? ` (${last.message})` : ''}`);
}

/** O hash com que o SDK guarda o aceite de uma licença (SHA-1 do texto, sem espaços nas pontas). */
export function licenseHash(text: string): string {
  return createHash('sha1').update(text.trim(), 'utf8').digest('hex');
}

export function licenseAccepted(sdk: string, id: string, text: string): boolean {
  try {
    const lines = readFileSync(join(sdk, 'licenses', id), 'utf8').split(/\r?\n/).map((l) => l.trim());
    return lines.includes(licenseHash(text));
  } catch {
    return false;
  }
}

/** Grava o aceite (só depois de você aceitar na tela). */
export function acceptLicense(sdk: string, id: string, text: string): void {
  if (!/^[\w.-]{1,100}$/.test(id)) throw new Error('licença inválida');
  if (licenseAccepted(sdk, id, text)) return;
  mkdirSync(join(sdk, 'licenses'), { recursive: true });
  const file = join(sdk, 'licenses', id);
  const before = existsSync(file) ? readFileSync(file, 'utf8') : '';
  appendFileSync(file, `${before && !before.endsWith('\n') ? '\n' : ''}${licenseHash(text)}\n`);
}

export interface InstallProgress {
  phase: 'download' | 'verify' | 'extract' | 'done';
  /** Bytes baixados e total (na fase de download). */
  done: number;
  total: number;
}

function download(url: string, file: string, total: number, onProgress: (p: InstallProgress) => void, signal?: AbortSignal): Promise<string> {
  return new Promise((resolve, reject) => {
    const hash = createHash('sha1');
    let got = 0;
    let lastReport = 0;
    const go = (u: string, hops: number) => {
      const req = (u.startsWith('https:') ? httpsGet : httpGet)(u, (res: IncomingMessage) => {
        if (res.statusCode && res.statusCode >= 300 && res.statusCode < 400 && res.headers.location && hops < 5) {
          res.resume();
          return go(new URL(res.headers.location, u).toString(), hops + 1);
        }
        if (res.statusCode !== 200) {
          res.resume();
          return reject(new Error(`o download respondeu ${res.statusCode}`));
        }
        const out = createWriteStream(file);
        res.on('data', (chunk: Buffer) => {
          hash.update(chunk);
          got += chunk.length;
          const now = Date.now();
          if (now - lastReport > 250) {
            lastReport = now;
            onProgress({ phase: 'download', done: got, total });
          }
        });
        res.pipe(out);
        out.on('finish', () => resolve(hash.digest('hex')));
        out.on('error', reject);
        res.on('error', reject);
      });
      req.setTimeout(60_000, () => req.destroy(new Error('o download parou (sem dados por 60 s)')));
      req.on('error', reject);
      signal?.addEventListener('abort', () => req.destroy(new Error('download cancelado')), { once: true });
    };
    go(url, 0);
  });
}

/** Descompacta um .zip com o programa do sistema (`tar` no Windows 10+ e no macOS lê zip; `unzip` no Linux). */
function unzip(zip: string, dest: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const [cmd, args] = process.platform === 'linux' ? ['unzip', ['-q', '-o', zip, '-d', dest]] : ['tar', ['-xf', zip, '-C', dest]];
    const p = spawn(cmd, args, { windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] });
    let err = '';
    p.stderr.on('data', (d: Buffer) => (err += d.toString()));
    p.on('error', reject);
    p.on('exit', (code) => (code === 0 ? resolve() : reject(new Error(`não consegui descompactar a imagem (${cmd} saiu com ${code}): ${err.slice(0, 300)}`))));
  });
}

/** `package.xml` local, no formato que o Android Studio grava (o pacote, a licença e a revisão). */
export function localPackageXml(info: ImageInfo): string {
  const inner = info.packageXml
    .replace(/^<remotePackage /, '<localPackage ')
    .replace(/<\/remotePackage>$/, '</localPackage>')
    .replace(/<channelRef[^>]*\/>/g, '')
    .replace(/<archives>[\s\S]*?<\/archives>/, '')
    .replace(/xsi:type="sys-img:sysImgDetailsType"/, 'xsi:type="ns5:sysImgDetailsType"');
  const lic = info.licenseText.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<ns2:repository xmlns:ns2="http://schemas.android.com/repository/android/common/02" xmlns:ns5="http://schemas.android.com/sdk/android/repo/sys-img2/04" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
<license id="${info.licenseId}" type="text">${lic}</license>
${inner}
</ns2:repository>
`;
}

/**
 * Baixa e instala a imagem. A licença precisa já estar aceita. O download vai para
 * `<sdk>/.temp`; se o SHA-1 não bater, nada é instalado.
 */
export async function installImage(sdk: string, info: ImageInfo, onProgress: (p: InstallProgress) => void, signal?: AbortSignal): Promise<void> {
  if (!licenseAccepted(sdk, info.licenseId, info.licenseText)) throw new Error('a licença do Android SDK ainda não foi aceita');
  if (imageInstalled(sdk)) return onProgress({ phase: 'done', done: info.size, total: info.size });
  const tmp = join(sdk, '.temp', 'regente-android-34');
  rmSync(tmp, { recursive: true, force: true });
  mkdirSync(tmp, { recursive: true });
  const zip = join(tmp, 'image.zip');
  try {
    onProgress({ phase: 'download', done: 0, total: info.size });
    const sha1 = await download(info.url, zip, info.size, onProgress, signal);
    onProgress({ phase: 'verify', done: info.size, total: info.size });
    if (sha1 !== info.sha1 || statSync(zip).size !== info.size) throw new Error('o arquivo baixado não confere com o publicado pelo Google (SHA-1 diferente); nada foi instalado');
    onProgress({ phase: 'extract', done: info.size, total: info.size });
    const out = join(tmp, 'out');
    mkdirSync(out, { recursive: true });
    await unzip(zip, out);
    // O zip traz uma pasta (`x86_64/`) com a imagem.
    const top = readdirSync(out);
    const src = top.length === 1 && existsSync(join(out, top[0]!, 'system.img')) ? join(out, top[0]!) : out;
    if (!existsSync(join(src, 'system.img'))) throw new Error('a imagem baixada não tem system.img');
    writeFileSync(join(src, 'package.xml'), localPackageXml(info));
    const dest = imageDir(sdk);
    mkdirSync(join(dest, '..'), { recursive: true });
    rmSync(dest, { recursive: true, force: true });
    renameSync(src, dest);
    onProgress({ phase: 'done', done: info.size, total: info.size });
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

/** SHA-1 de um arquivo (para testes e conferência). */
export function sha1File(file: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const h = createHash('sha1');
    createReadStream(file)
      .on('data', (d) => h.update(d))
      .on('end', () => resolve(h.digest('hex')))
      .on('error', reject);
  });
}
