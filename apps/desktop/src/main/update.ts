/**
 * Atualização automática (H23). Cada versão publicada fica no Vercel Blob:
 *
 * - `files/<sha256>.gz`: cada arquivo do app, comprimido e guardado pelo hash. Um arquivo que não
 *   mudou entre versões não sobe nem desce de novo;
 * - `latest.json`: `{ manifest, sig }`, a lista da versão (caminho, SHA-256 e tamanho de cada
 *   arquivo) e a assinatura Ed25519 dela. A chave pública vai no app: só versões assinadas com a
 *   chave de quem publica são aceitas, mesmo que alguém troque os arquivos no armazenamento.
 *
 * Ao abrir, o app compara a lista publicada com a sua (`resources/manifest.json`), baixa só o que
 * mudou para uma pasta à parte, confere o hash de cada arquivo e deixa a troca para o ajudante
 * (`regente self-update`), que roda depois que o app fecha.
 */
import { createHash, createPublicKey, verify } from 'node:crypto';
import { createWriteStream, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve, sep } from 'node:path';
import { Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { createGunzip } from 'node:zlib';

/** Onde as versões são publicadas (armazenamento público `regente-updates`). */
export const UPDATE_BASE = 'https://ek7yseqxwt8fg6qz.public.blob.vercel-storage.com';
/** Chave pública (SPKI, base64) de quem publica as versões. */
export const UPDATE_PUBLIC_KEY = 'MCowBQYDK2VwAyEAwvQ/6zMrmwnnHwx3acB++hy21GvxRhvX1bYeGqXrYqU=';

export interface ReleaseFile {
  /** Caminho relativo à pasta do app, com `/`. */
  path: string;
  sha256: string;
  size: number;
  /** Tamanho comprimido (o que de fato desce); só na lista publicada. */
  gzSize?: number;
}

export interface Manifest {
  app: 'regente';
  platform: string;
  build: number;
  version: string;
  commit?: string;
  files: ReleaseFile[];
}

export const blobPath = (sha256: string): string => `files/${sha256}.gz`;

const SHA = /^[0-9a-f]{64}$/;

/** Lista válida: caminhos relativos sem `..`, hashes em hexa. Qualquer coisa fora disso: `null`. */
export function parseManifest(text: string): Manifest | null {
  let m: unknown;
  try {
    m = JSON.parse(text);
  } catch {
    return null;
  }
  const x = m as Partial<Manifest>;
  if (!x || x.app !== 'regente' || typeof x.platform !== 'string' || !Number.isInteger(x.build) || typeof x.version !== 'string' || !Array.isArray(x.files)) return null;
  for (const f of x.files) {
    if (!f || typeof f.path !== 'string' || !SHA.test(f.sha256) || !Number.isInteger(f.size) || f.size < 0) return null;
    if (f.path.startsWith('/') || /^[a-z]:/i.test(f.path) || f.path.split('/').some((p) => p === '..' || p === '' || p === '.') || f.path.includes('\\')) return null;
  }
  return x as Manifest;
}

/** `latest.json` publicado: a lista, se a assinatura confere com a chave do app. */
export function verifyRelease(text: string, publicKey: string = UPDATE_PUBLIC_KEY): Manifest | null {
  let outer: { manifest?: unknown; sig?: unknown };
  try {
    outer = JSON.parse(text) as typeof outer;
  } catch {
    return null;
  }
  if (typeof outer.manifest !== 'string' || typeof outer.sig !== 'string') return null;
  try {
    const key = createPublicKey({ key: Buffer.from(publicKey, 'base64'), format: 'der', type: 'spki' });
    if (!verify(null, Buffer.from(outer.manifest, 'utf8'), key, Buffer.from(outer.sig, 'base64'))) return null;
  } catch {
    return null;
  }
  return parseManifest(outer.manifest);
}

/** O que muda: arquivos novos ou com outro conteúdo. */
export function changedFiles(local: Manifest | null, remote: Manifest): ReleaseFile[] {
  const have = new Map((local?.files ?? []).map((f) => [f.path, f.sha256]));
  return remote.files.filter((f) => have.get(f.path) !== f.sha256);
}

/** A versão publicada é mais nova e é para esta plataforma? */
export function isNewer(local: Manifest | null, remote: Manifest): boolean {
  return !!local && remote.platform === local.platform && remote.build > local.build;
}

export function readLocalManifest(file: string): Manifest | null {
  try {
    return parseManifest(readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
}

/** Busca o `latest.json` com prazo; sem internet ou erro: `null` (o app abre normal). */
export async function fetchRelease(base: string, timeoutMs: number, publicKey?: string): Promise<Manifest | null> {
  try {
    const r = await fetch(`${base}/latest.json?t=${Date.now()}`, { signal: AbortSignal.timeout(timeoutMs), cache: 'no-store' });
    if (!r.ok) return null;
    return verifyRelease(await r.text(), publicKey);
  } catch {
    return null;
  }
}

/** Caminho dentro da pasta (nunca fora dela, mesmo com uma lista estranha). */
export function inside(root: string, rel: string): string {
  const p = resolve(root, ...rel.split('/'));
  if (p !== resolve(root) && !p.startsWith(resolve(root) + sep)) throw new Error(`caminho fora da pasta: ${rel}`);
  return p;
}

/**
 * Baixa os arquivos para `staging` (mesma estrutura de pastas), descomprimindo e conferindo o
 * SHA-256 de cada um. `onProgress` recebe os bytes comprimidos já baixados e o total.
 */
export async function downloadFiles(base: string, files: readonly ReleaseFile[], staging: string, onProgress: (done: number, total: number) => void, timeoutMs = 10 * 60_000): Promise<void> {
  const total = files.reduce((n, f) => n + (f.gzSize ?? f.size), 0);
  let done = 0;
  onProgress(0, total);
  // Um arquivo do mesmo conteúdo em dois caminhos desce uma vez só.
  const fetched = new Map<string, string>();
  for (const f of files) {
    const dest = inside(staging, f.path);
    mkdirSync(dirname(dest), { recursive: true });
    const same = fetched.get(f.sha256);
    if (same) {
      writeFileSync(dest, readFileSync(same));
      done += f.gzSize ?? f.size;
      onProgress(done, total);
      continue;
    }
    const r = await fetch(`${base}/${blobPath(f.sha256)}`, { signal: AbortSignal.timeout(timeoutMs) });
    if (!r.ok || !r.body) throw new Error(`não consegui baixar ${f.path} (HTTP ${r.status})`);
    const hash = createHash('sha256');
    const count = new Transform({
      transform(chunk: Buffer, _enc, cb) {
        done += chunk.length;
        onProgress(Math.min(done, total), total);
        cb(null, chunk);
      },
    });
    const digest = new Transform({
      transform(chunk: Buffer, _enc, cb) {
        hash.update(chunk);
        cb(null, chunk);
      },
    });
    const tmp = `${dest}.part`;
    await pipeline(Readable.fromWeb(r.body as never), count, createGunzip(), digest, createWriteStream(tmp));
    if (hash.digest('hex') !== f.sha256) {
      rmSync(tmp, { force: true });
      throw new Error(`arquivo corrompido no download: ${f.path}`);
    }
    renameSync(tmp, dest);
    fetched.set(f.sha256, dest);
  }
}

/** O que o ajudante (`regente self-update`) precisa para trocar os arquivos. */
export interface SwapPlan {
  /** Processo do app que precisa fechar antes. */
  pid: number;
  installDir: string;
  staging: string;
  /** Caminhos relativos a copiar de `staging` para `installDir` (a lista nova por último). */
  files: string[];
  backup: string;
  /** Executável a abrir no fim (o Regente). */
  relaunch: string;
  log: string;
}

export function writeSwapPlan(plan: SwapPlan): string {
  const file = join(plan.staging, 'swap.json');
  writeFileSync(file, JSON.stringify(plan, null, 1));
  return file;
}


/** De quanto em quanto tempo o Regente aberto confere se saiu versão nova (H26). */
export const UPDATE_WATCH_MS = 6 * 60 * 60_000;

/**
 * Conferência periódica com o Regente sempre aberto (H26): só lê a lista publicada e avisa uma
 * vez por versão nova. Não baixa nem reinicia nada; isso só acontece quando a pessoa clica no aviso
 * (o app reinicia e a atualização segue o caminho de sempre, antes de abrir o canvas).
 */
export function watchUpdates(o: {
  local: () => Manifest | null;
  check: () => Promise<Manifest | null>;
  onNew: (remote: Manifest) => void;
  every?: number;
  timers?: { set: (fn: () => void, ms: number) => unknown; clear: (t: unknown) => void };
}): { stop: () => void; now: () => Promise<Manifest | null> } {
  const timers = o.timers ?? { set: (fn, ms) => setInterval(fn, ms), clear: (t) => clearInterval(t as NodeJS.Timeout) };
  let told: number | null = null;
  let running = false;
  const now = async (): Promise<Manifest | null> => {
    if (running) return null;
    running = true;
    try {
      const local = o.local();
      if (!local) return null;
      const remote = await o.check();
      if (!remote || !isNewer(local, remote) || remote.build === told) return null;
      told = remote.build;
      o.onNew(remote);
      return remote;
    } finally {
      running = false;
    }
  };
  const t = timers.set(() => void now().catch(() => {}), o.every ?? UPDATE_WATCH_MS);
  return { stop: () => timers.clear(t), now };
}
