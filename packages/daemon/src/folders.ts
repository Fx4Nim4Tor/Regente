import { readFileSync, readdirSync, statSync } from 'node:fs';
import { basename, isAbsolute, join, relative, resolve } from 'node:path';
import { newId, type FolderFile, type UiFolder } from '@regente/protocol';
import { ATTACHMENT_READ_MAX, kindOf } from './attachments.ts';

/**
 * Pastas de downloads dos navegadores (H8): uma pasta do computador escolhida no primeiro download
 * de um navegador. O canvas mostra os arquivos e os agentes ligados a ela os leem. Tirar a pasta do
 * canvas não apaga nada do disco.
 */

export type FolderEvent = { type: 'folder'; folder: UiFolder } | { type: 'removed'; id: string };

/** Quantos arquivos uma listagem devolve (os mais novos primeiro). */
export const FOLDER_LIST_MAX = 500;

export class FolderError extends Error {}

export const folderName = (f: UiFolder): string => basename(f.path) || f.path;

/** Arquivos da pasta (sem subpastas), os mais novos primeiro. Pasta sumida: lista vazia. */
export function listFolder(path: string): Array<FolderFile & { mtime: number }> {
  let names: string[];
  try {
    names = readdirSync(path);
  } catch {
    return [];
  }
  const out: Array<FolderFile & { mtime: number }> = [];
  for (const name of names) {
    // Download em andamento do Chromium: aparece quando termina.
    if (/\.(crdownload|part|tmp)$/i.test(name)) continue;
    const p = join(path, name);
    try {
      const st = statSync(p);
      if (st.isFile()) out.push({ name, size: st.size, path: p, mtime: st.mtimeMs });
    } catch {
      // apagado no meio
    }
  }
  return out.sort((a, b) => b.mtime - a.mtime).slice(0, FOLDER_LIST_MAX);
}

export class FolderStore {
  #items = new Map<string, UiFolder>();
  #listeners = new Set<(e: FolderEvent) => void>();

  all(): UiFolder[] {
    return [...this.#items.values()];
  }

  of(ws: string): UiFolder[] {
    return this.all().filter((f) => f.ws === ws);
  }

  get(id: string): UiFolder | undefined {
    return this.#items.get(id);
  }

  has(id: string): boolean {
    return this.#items.has(id);
  }

  ofPortal(portal: string): UiFolder | undefined {
    return this.all().find((f) => f.portal === portal);
  }

  /** Pasta nova de um navegador (substitui a que ele tinha). */
  add(input: { ws: string; portal: string; path: string }): UiFolder {
    if (!isAbsolute(input.path)) throw new FolderError(`caminho precisa ser absoluto: ${input.path}`);
    try {
      if (!statSync(input.path).isDirectory()) throw new FolderError(`não é uma pasta: ${input.path}`);
    } catch (e) {
      if (e instanceof FolderError) throw e;
      throw new FolderError(`pasta não encontrada: ${input.path}`);
    }
    const old = this.ofPortal(input.portal);
    if (old) this.remove(old.id);
    const f: UiFolder = { id: newId('folder'), ws: input.ws, path: resolve(input.path), portal: input.portal };
    this.#items.set(f.id, f);
    this.#emit({ type: 'folder', folder: f });
    return f;
  }

  /** Volta uma pasta tirada (desfazer, H17), avisando a UI. */
  revive(f: UiFolder): void {
    this.#items.set(f.id, f);
    this.#emit({ type: 'folder', folder: f });
  }

  restore(f: UiFolder): void {
    this.#items.set(f.id, f);
  }

  /** Um arquivo pelo nome, numa das pastas dadas; texto até 1 MB (PDF, imagem e outros: só o caminho). */
  read(ref: string, among: readonly UiFolder[]): { folder: UiFolder; file: FolderFile; text: string | null } {
    const want = ref.trim().toLowerCase();
    for (const folder of among) {
      const hit = listFolder(folder.path).find((x) => x.name.toLowerCase() === want || x.path.toLowerCase() === want);
      if (!hit) continue;
      // O nome vem da listagem, mas confere: nada fora da pasta.
      const rel = relative(folder.path, hit.path);
      if (rel.startsWith('..') || isAbsolute(rel)) continue;
      const file = { name: hit.name, size: hit.size, path: hit.path };
      if (kindOf(hit.name) !== 'text') return { folder, file, text: null };
      const buf = readFileSync(hit.path);
      const text = buf.subarray(0, ATTACHMENT_READ_MAX).toString('utf8');
      return { folder, file, text: buf.length > ATTACHMENT_READ_MAX ? `${text}\n…(cortado em 1 MB; o arquivo inteiro está no caminho)` : text };
    }
    throw new FolderError(`arquivo não encontrado nas pastas ligadas: ${ref}`);
  }

  remove(id: string): boolean {
    if (!this.#items.delete(id)) return false;
    this.#emit({ type: 'removed', id });
    return true;
  }

  onChange(fn: (e: FolderEvent) => void): () => void {
    this.#listeners.add(fn);
    return () => this.#listeners.delete(fn);
  }

  #emit(e: FolderEvent): void {
    for (const fn of this.#listeners) fn(e);
  }
}
