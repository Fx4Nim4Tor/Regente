/**
 * Downloads dos navegadores do canvas (H8). Cada navegador baixa na sua pasta: no primeiro download
 * dele (seu ou de um agente) o sistema pergunta qual pasta, e a janela põe essa pasta no canvas. Daí
 * em diante os arquivos vão direto para ela, sem perguntar.
 *
 * A janela informa a pasta de cada navegador (pelo id do webContents) ao abrir o portal; quem decide
 * onde salvar é este módulo, no `will-download` da sessão dos portais.
 */
import { existsSync, readdirSync, statSync } from 'node:fs';
import { basename, extname, isAbsolute, join, relative } from 'node:path';
import type { DownloadItem, WebContents } from 'electron';
import type { DownloadEntry } from './page.ts';

export interface DownloadHooks {
  /** Pergunta a pasta (diálogo nativo, modal); nulo se cancelou. */
  pick(): string | null;
  /** Aviso para a janela sobre um portal (pasta escolhida, download começou/terminou). */
  event(ev: Record<string, unknown>): void;
  /** O agente fica sabendo (comando `download` e linhas `!`). */
  track(wc: WebContents, entry: DownloadEntry): void;
}

/** Nome de arquivo seguro no Windows (sem pasta, sem caracteres proibidos). */
export function safeName(name: string): string {
  const clean = [...basename(name)].filter((c) => c >= ' ' && !'<>:"/\\|?*'.includes(c)).join('').trim().replace(/[. ]+$/, '');
  return (clean || 'download').slice(0, 180);
}

/** `nome.pdf`, ou `nome (1).pdf`, `nome (2).pdf`… se já existe ou está sendo baixado. */
export function freePath(dir: string, name: string, taken: ReadonlySet<string>): string {
  const ext = extname(name);
  const stem = name.slice(0, name.length - ext.length);
  for (let i = 0; ; i++) {
    const p = join(dir, i ? `${stem} (${i})${ext}` : name);
    if (!existsSync(p) && !taken.has(p.toLowerCase())) return p;
  }
}

/** Arquivos da pasta (sem subpastas e sem downloads pela metade), os mais novos primeiro. */
export function listDownloads(dir: string): Array<{ name: string; size: number; mtime: number }> {
  let names: string[];
  try {
    names = readdirSync(dir);
  } catch {
    return [];
  }
  const out: Array<{ name: string; size: number; mtime: number }> = [];
  for (const name of names) {
    if (/\.(crdownload|part|tmp)$/i.test(name)) continue;
    try {
      const st = statSync(join(dir, name));
      if (st.isFile()) out.push({ name, size: st.size, mtime: st.mtimeMs });
    } catch {
      // apagado no meio
    }
  }
  return out.sort((a, b) => b.mtime - a.mtime).slice(0, 500);
}

/** Caminho de um arquivo dentro da pasta, ou nulo se o nome sai dela. */
export function fileIn(dir: string, name: string): string | null {
  if (!isAbsolute(dir)) return null;
  const p = join(dir, basename(name));
  const rel = relative(dir, p);
  return !rel || rel.startsWith('..') || isAbsolute(rel) ? null : p;
}

export class PortalDownloads {
  #dirs = new Map<number, string>();
  #taken = new Set<string>();
  readonly #hooks: DownloadHooks;

  constructor(hooks: DownloadHooks) {
    this.#hooks = hooks;
  }

  /** Pasta de um navegador (a janela informa ao abrir o portal; nulo: tirou a pasta do canvas). */
  setDir(wc: number, dir: string | null): void {
    if (dir) this.#dirs.set(wc, dir);
    else this.#dirs.delete(wc);
  }

  /** `will-download` da sessão dos portais: decide a pasta (perguntando na primeira vez) e acompanha. */
  handle(e: Electron.Event, item: DownloadItem, wc: WebContents): void {
    let dir = this.#dirs.get(wc.id);
    if (!dir || !existsSync(dir)) {
      const picked = this.#hooks.pick();
      if (!picked) {
        e.preventDefault();
        const entry: DownloadEntry = { name: safeName(item.getFilename()), path: '', state: 'cancelled', bytes: 0, error: 'no download folder was chosen' };
        this.#hooks.track(wc, entry);
        this.#hooks.event({ kind: 'notice', wc: wc.id, text: `Download cancelado: nenhuma pasta escolhida (${entry.name})` });
        return;
      }
      dir = picked;
      this.#dirs.set(wc.id, dir);
      this.#hooks.event({ kind: 'download-folder', wc: wc.id, dir });
    }
    const path = freePath(dir, safeName(item.getFilename()), this.#taken);
    const key = path.toLowerCase();
    this.#taken.add(key);
    item.setSavePath(path);
    const entry: DownloadEntry = { name: basename(path), path, state: 'progressing', bytes: 0 };
    this.#hooks.track(wc, entry);
    this.#hooks.event({ kind: 'download', wc: wc.id, state: 'progressing', name: entry.name, dir });
    item.once('done', (_ev, state) => {
      this.#taken.delete(key);
      entry.state = state;
      entry.bytes = item.getReceivedBytes();
      if (state === 'interrupted') entry.error = 'the download was interrupted';
      if (!wc.isDestroyed()) this.#hooks.track(wc, entry);
      this.#hooks.event({ kind: 'download', wc: wc.id, state, name: entry.name, dir });
    });
  }
}
