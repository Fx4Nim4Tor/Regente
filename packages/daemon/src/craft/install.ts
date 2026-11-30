/**
 * Instalação dos apps de criação (H25), direto do GitHub oficial, sem pedir administrador:
 *
 * 1. a versão mais nova vem do redirecionamento de `/<repo>/releases/latest` (sem a API do
 *    GitHub, que limita a 60 consultas por hora sem login);
 * 2. baixa o zip portátil e o `SHA256SUMS.txt` da mesma versão e confere o SHA-256;
 * 3. descompacta em `<raiz>/apps/<app>/<versão>/` (com o `tar` do Windows) e grava `current.json`.
 *
 * O zip traz um `portable.txt`: os apps guardam preferências ao lado do executável, não no perfil.
 */
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createWriteStream, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import type { ReadableStream as WebReadableStream } from 'node:stream/web';
import { CRAFT, type CraftApp } from './catalog.ts';

export interface CraftInstall {
  app: CraftApp;
  version: string;
  /** Pasta com o executável e a CLI. */
  dir: string;
  installedAt: string;
}

/** `regente.json` da instalação. */
export interface CraftSettings {
  /** Modo de desenho atual (H28). */
  graphics?: string;
  /** Antigo (H27): desenho pelo processador ligado. */
  safeGraphics?: boolean;
  /** H41: versão da regra da escada (2: queda no meio do uso não rebaixa para sempre). */
  graphicsRev?: number;
  /** Por que desceu de modo (a mensagem da queda). */
  reason?: string;
}

export interface InstallerOptions {
  /** Raiz do Regente (os apps ficam em `<raiz>/apps`). */
  root: string;
  /** Testes: outro "GitHub". */
  base?: string;
  /** Testes: outro `raw.githubusercontent.com` (README). */
  raw?: string;
  /** Descompactar um zip numa pasta. */
  extract?: (zip: string, dir: string) => Promise<void>;
}

const tarExe = () => (process.platform === 'win32' ? join(process.env['SystemRoot'] ?? 'C:\\Windows', 'System32', 'tar.exe') : 'tar');

export const extractZip = (zip: string, dir: string): Promise<void> =>
  new Promise((res, rej) => execFile(tarExe(), ['-xf', zip, '-C', dir], { windowsHide: true, timeout: 10 * 60_000 }, (e) => (e ? rej(new Error(`não consegui descompactar: ${e.message}`)) : res())));

export const appsDir = (root: string): string => join(root, 'apps');

export class CraftInstaller {
  readonly #root: string;
  readonly #base: string;
  readonly #raw: string;
  readonly #extract: (zip: string, dir: string) => Promise<void>;

  constructor(o: InstallerOptions) {
    this.#root = o.root;
    this.#base = (o.base ?? 'https://github.com').replace(/\/+$/, '');
    this.#raw = (o.raw ?? 'https://raw.githubusercontent.com').replace(/\/+$/, '');
    this.#extract = o.extract ?? extractZip;
  }

  /**
   * Página do app (H27): o README da versão e as notas dela (da página da versão no GitHub,
   * convertidas para Markdown simples). Sem a API do GitHub.
   */
  async details(app: CraftApp, version: string, timeoutMs = 15_000): Promise<{ readme: string; notes: string }> {
    const repo = CRAFT[app].repo;
    const get = async (url: string) => {
      const r = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
      if (!r.ok) throw new Error(`o GitHub respondeu ${r.status}`);
      return r.text();
    };
    const [readme, page] = await Promise.all([get(`${this.#raw}/${repo}/v${version}/README.md`), get(`${this.#base}/${repo}/releases/tag/v${version}`).catch(() => '')]);
    return { readme: readmeText(readme), notes: releaseNotes(page) };
  }

  /**
   * Ajustes do Regente para o app instalado: `graphics` é o modo de desenho atual (H28, o nome de
   * um degrau de `CRAFT[app].graphics`); `safeGraphics` é o antigo (H27), lido só para migrar.
   */
  settings(app: CraftApp): CraftSettings {
    try {
      return JSON.parse(readFileSync(join(this.#appDir(app), 'regente.json'), 'utf8')) as CraftSettings;
    } catch {
      return {};
    }
  }

  saveSettings(app: CraftApp, s: CraftSettings): void {
    mkdirSync(this.#appDir(app), { recursive: true });
    writeFileSync(join(this.#appDir(app), 'regente.json'), JSON.stringify({ ...this.settings(app), ...s }, null, 1) + '\n');
  }

  /** Tira o app do computador. */
  uninstall(app: CraftApp): void {
    rmSync(this.#appDir(app), { recursive: true, force: true, maxRetries: 3, retryDelay: 200 });
  }

  #appDir(app: CraftApp): string {
    return join(appsDir(this.#root), app);
  }

  /** A versão instalada, se o executável ainda está lá. */
  installed(app: CraftApp): CraftInstall | null {
    try {
      const c = JSON.parse(readFileSync(join(this.#appDir(app), 'current.json'), 'utf8')) as CraftInstall;
      if (c.app !== app || !existsSync(join(c.dir, CRAFT[app].exe))) return null;
      return c;
    } catch {
      return null;
    }
  }

  /** Versão mais nova publicada (sem o "v"); `null` sem rede. */
  async latest(app: CraftApp, timeoutMs = 10_000): Promise<string | null> {
    try {
      const r = await fetch(`${this.#base}/${CRAFT[app].repo}/releases/latest`, { method: 'HEAD', redirect: 'manual', signal: AbortSignal.timeout(timeoutMs) });
      const tag = /\/releases\/tag\/v?([0-9][^/?#]*)$/.exec(r.headers.get('location') ?? '')?.[1];
      return tag ? decodeURIComponent(tag) : null;
    } catch {
      return null;
    }
  }

  /**
   * Baixa, confere e instala a versão dada (ou a mais nova). `onProgress` recebe bytes baixados
   * e o total (0 enquanto não se sabe).
   */
  async install(app: CraftApp, onProgress: (done: number, total: number) => void = () => {}, version?: string): Promise<CraftInstall> {
    const def = CRAFT[app];
    const v = version ?? (await this.latest(app));
    if (!v) throw new Error(`não consegui ver a versão mais nova do ${def.title} no GitHub (sem internet?)`);
    if (!/^[0-9][0-9A-Za-z.+-]*$/.test(v)) throw new Error(`versão estranha: ${v}`);
    const asset = def.asset(v);
    const url = (name: string) => `${this.#base}/${def.repo}/releases/download/v${v}/${name}`;
    const appDir = this.#appDir(app);
    const tmp = join(appDir, `.baixando-${v}`);
    rmSync(tmp, { recursive: true, force: true });
    mkdirSync(tmp, { recursive: true });
    try {
      // O SHA-256 publicado junto com a versão.
      const sums = await fetch(url('SHA256SUMS.txt'), { signal: AbortSignal.timeout(30_000) });
      if (!sums.ok) throw new Error(`o GitHub não tem a lista de SHA-256 da versão ${v} (${sums.status})`);
      const expected = (await sums.text())
        .split(/\r?\n/)
        .map((l) => /^([0-9a-f]{64})\s+\*?(.+)$/i.exec(l.trim()))
        .find((m) => m?.[2] === asset)?.[1]
        ?.toLowerCase();
      if (!expected) throw new Error(`a versão ${v} não tem o zip para Windows (${asset})`);

      const r = await fetch(url(asset), { signal: AbortSignal.timeout(30 * 60_000) });
      if (!r.ok || !r.body) throw new Error(`download falhou (${r.status})`);
      const total = Number(r.headers.get('content-length') ?? 0);
      const hash = createHash('sha256');
      let done = 0;
      let last = 0;
      const zip = join(tmp, asset);
      const count = new Transform({
        transform(c: Buffer, _enc, next) {
          hash.update(c);
          done += c.length;
          if (done - last > 1_000_000) {
            last = done;
            onProgress(done, total);
          }
          next(null, c);
        },
      });
      await pipeline(Readable.fromWeb(r.body as WebReadableStream<Uint8Array>), count, createWriteStream(zip));
      onProgress(done, total || done);
      const got = hash.digest('hex');
      if (got !== expected) throw new Error(`o arquivo baixado não confere com o SHA-256 publicado (veio ${got.slice(0, 12)}…, esperado ${expected.slice(0, 12)}…)`);

      const out = join(tmp, 'app');
      mkdirSync(out, { recursive: true });
      await this.#extract(zip, out);
      // O executável fica na raiz do zip ou numa pasta única dentro dele.
      let exeDir = out;
      if (!existsSync(join(out, def.exe))) {
        const sub = readdirSync(out, { withFileTypes: true }).filter((e) => e.isDirectory());
        if (sub.length === 1 && existsSync(join(out, sub[0]!.name, def.exe))) exeDir = join(out, sub[0]!.name);
        else throw new Error(`o zip não tem o ${def.exe}`);
      }
      if (!existsSync(join(exeDir, def.cli))) throw new Error(`o zip não tem o ${def.cli}`);

      const final = join(appDir, v);
      rmSync(final, { recursive: true, force: true });
      renameSync(exeDir, final);
      const inst: CraftInstall = { app, version: v, dir: final, installedAt: new Date().toISOString() };
      writeFileSync(join(appDir, 'current.json.tmp'), JSON.stringify(inst, null, 1) + '\n');
      renameSync(join(appDir, 'current.json.tmp'), join(appDir, 'current.json'));
      // Versões antigas: tenta apagar (uma ainda aberta fica para a próxima).
      for (const e of readdirSync(appDir, { withFileTypes: true })) {
        if (!e.isDirectory() || e.name === v || e.name.startsWith('.')) continue;
        try {
          rmSync(join(appDir, e.name), { recursive: true, force: true });
        } catch {
          // em uso
        }
      }
      return inst;
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  }
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'", nbsp: ' ' };

/** As notas da página de uma versão do GitHub (o primeiro `markdown-body`), em Markdown simples. */
export function releaseNotes(html: string): string {
  const start = html.search(/<div[^>]*class="[^"]*markdown-body[^"]*"[^>]*>/);
  if (start < 0) return '';
  // Até o fim do bloco: conta os <div> abertos e fechados.
  const re = /<\/?div\b[^>]*>/g;
  re.lastIndex = start;
  let depth = 0;
  let end = html.length;
  for (let m = re.exec(html); m; m = re.exec(html)) {
    depth += m[0].startsWith('</') ? -1 : 1;
    if (depth === 0) {
      end = m.index;
      break;
    }
  }
  return html
    .slice(start, end)
    .replace(/<h([1-6])[^>]*>/g, (_, n: string) => `\n${'#'.repeat(Number(n))} `)
    .replace(/<\/h[1-6]>/g, '\n')
    .replace(/<li[^>]*>/g, '\n- ')
    .replace(/<(br|\/p|\/ul|\/ol)[^>]*>/g, '\n')
    .replace(/<code>([^<]*)<\/code>/g, '`$1`')
    .replace(/<(strong|b)>([^<]*)<\/(strong|b)>/g, '**$2**')
    .replace(/<[^>]+>/g, '')
    .replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (_, e: string) => ENTITIES[e] ?? '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}


/**
 * README para a página do app (H27): o começo dos READMEs do ArtCraft é HTML (logo, selos), que a
 * leitura segura mostraria como texto cru. Fora dos blocos de código, as tags viram Markdown simples
 * (títulos e quebras) ou somem; imagens somem (a página não carrega imagens de fora).
 */
export function readmeText(md: string): string {
  return md
    .split(/(^```[\s\S]*?^```)/m)
    .map((part, i) =>
      i % 2 === 1
        ? part
        : part
            .replace(/<!--[\s\S]*?-->/g, '')
            .replace(/<h([1-6])[^>]*>([\s\S]*?)<\/h\1>/gi, (_, n: string, t: string) => `\n${'#'.repeat(Number(n))} ${t.replace(/<[^>]+>/g, '').trim()}\n`)
            .replace(/<br\s*\/?>/gi, '\n')
            .replace(/<\/?(b|strong)>/gi, '**')
            .replace(/<\/?(i|em)>/gi, '*')
            .replace(/<\/p>/gi, '\n')
            .replace(/<\/?(p|a|picture|source|img|div|span|sup|sub|details|summary|center|table|tr|td|th|thead|tbody)\b[^>]*>/gi, '')
            .replace(/&mdash;/g, '—')
            .replace(/&nbsp;/g, ' ')
            .replace(/^[ \t]+$/gm, '')
            .replace(/^[ \t]+(?=\S)/gm, (s) => (s.length >= 4 ? s : ''))
            .replace(/\n{3,}/g, '\n\n'),
    )
    .join('')
    .trim();
}
