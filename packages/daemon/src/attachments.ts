import { copyFileSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { basename, extname, join } from 'node:path';
import { ATTACHMENT_MAX_BYTES, newId, type AttachmentKind, type UiAttachment } from '@regente/protocol';
import { attachmentDir } from '@regente/storage';

/**
 * Anexos (C5): arquivos copiados para `workspaces/<ws>/attachments/<id>/<nome>`, mostrados no
 * canvas e legíveis pelos agentes ligados a eles. A cópia isola o anexo do original (apagar ou
 * mudar o original não muda o anexo).
 */

export type AttachmentEvent = { type: 'attachment'; attachment: UiAttachment } | { type: 'removed'; id: string };

const IMAGE = new Set(['.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg', '.bmp', '.ico', '.avif']);
const TEXT = new Set([
  '.txt', '.md', '.markdown', '.json', '.jsonl', '.yaml', '.yml', '.toml', '.ini', '.csv', '.tsv', '.log', '.xml',
  '.html', '.htm', '.css', '.scss', '.js', '.mjs', '.cjs', '.ts', '.tsx', '.jsx', '.py', '.rb', '.go', '.rs', '.java',
  '.kt', '.c', '.h', '.cpp', '.hpp', '.cs', '.php', '.swift', '.sh', '.ps1', '.bat', '.sql', '.graphql', '.prisma', '.vue', '.svelte',
]);
/** O que `read` devolve de um anexo de texto (o resto o agente lê pelo caminho). */
export const ATTACHMENT_READ_MAX = 1024 * 1024;

export function kindOf(name: string): AttachmentKind {
  const ext = extname(name).toLowerCase();
  if (IMAGE.has(ext)) return 'image';
  if (ext === '.pdf') return 'pdf';
  if (TEXT.has(ext) || !ext) return 'text';
  return 'other';
}

export class AttachmentError extends Error {}

export class AttachmentStore {
  #items = new Map<string, UiAttachment>();
  #listeners = new Set<(e: AttachmentEvent) => void>();
  readonly #root: string;
  readonly #defaultWs: () => string;

  constructor(root: string, defaultWs: () => string) {
    this.#root = root;
    this.#defaultWs = defaultWs;
  }

  all(): UiAttachment[] {
    return [...this.#items.values()];
  }

  of(ws: string): UiAttachment[] {
    return this.all().filter((a) => a.ws === ws);
  }

  get(id: string): UiAttachment | undefined {
    return this.#items.get(id);
  }

  has(id: string): boolean {
    return this.#items.has(id);
  }

  /** Por id `f_…` ou nome do arquivo (sem diferenciar maiúsculas), entre os dados. */
  find(ref: string, among: readonly UiAttachment[] = this.all()): UiAttachment | undefined {
    const r = ref.trim();
    return among.find((a) => a.id === r) ?? among.find((a) => a.name.toLowerCase() === r.toLowerCase());
  }

  /** Caminho do arquivo copiado. */
  pathOf(a: UiAttachment): string {
    return join(attachmentDir(this.#root, a.ws, a.id), a.name);
  }

  /** Copia um arquivo do computador para o workspace. */
  add(input: { ws?: string; path: string }): UiAttachment {
    let size: number;
    try {
      const st = statSync(input.path);
      if (!st.isFile()) throw new AttachmentError(`não é um arquivo: ${input.path}`);
      size = st.size;
    } catch (e) {
      if (e instanceof AttachmentError) throw e;
      throw new AttachmentError(`arquivo não encontrado: ${input.path}`);
    }
    if (size > ATTACHMENT_MAX_BYTES) throw new AttachmentError(`arquivo grande demais (máx. ${ATTACHMENT_MAX_BYTES / 1024 / 1024} MB)`);
    const name = basename(input.path).slice(0, 200);
    const a: UiAttachment = { id: newId('attachment'), ws: input.ws ?? this.#defaultWs(), name, kind: kindOf(name), size };
    mkdirSync(attachmentDir(this.#root, a.ws, a.id), { recursive: true });
    copyFileSync(input.path, this.pathOf(a));
    this.#items.set(a.id, a);
    this.#emit({ type: 'attachment', attachment: a });
    return a;
  }

  /** Cria um anexo a partir do conteúdo (importar um modelo, C3). */
  addData(input: { ws: string; name: string; data: Buffer }): UiAttachment {
    const name = basename(input.name).slice(0, 200);
    const a: UiAttachment = { id: newId('attachment'), ws: input.ws, name, kind: kindOf(name), size: input.data.length };
    mkdirSync(attachmentDir(this.#root, a.ws, a.id), { recursive: true });
    writeFileSync(this.pathOf(a), input.data);
    this.#items.set(a.id, a);
    this.#emit({ type: 'attachment', attachment: a });
    return a;
  }

  /** Recria um anexo salvo (sem avisar: o daemon está subindo). */
  restore(a: UiAttachment): void {
    this.#items.set(a.id, a);
  }

  /** Texto de um anexo de texto (até 1 MB); nulo para imagem, PDF e outros. */
  readText(a: UiAttachment): string | null {
    if (a.kind !== 'text') return null;
    const buf = readFileSync(this.pathOf(a));
    const text = buf.subarray(0, ATTACHMENT_READ_MAX).toString('utf8');
    return buf.length > ATTACHMENT_READ_MAX ? `${text}\n…(cortado em 1 MB; o arquivo inteiro está no caminho)` : text;
  }

  /** Apaga o anexo e a cópia do arquivo. */
  remove(id: string): boolean {
    const a = this.#items.get(id);
    if (!a) return false;
    this.#items.delete(id);
    rmSync(attachmentDir(this.#root, a.ws, a.id), { recursive: true, force: true });
    this.#emit({ type: 'removed', id });
    return true;
  }

  /** Volta um anexo tirado (desfazer, H17): o arquivo continuou na pasta dele. */
  revive(a: UiAttachment): void {
    this.#items.set(a.id, a);
    this.#emit({ type: 'attachment', attachment: a });
  }

  /** Apaga de vez a cópia de um anexo já tirado da memória (a lixeira esqueceu dele). */
  purge(a: UiAttachment): void {
    rmSync(attachmentDir(this.#root, a.ws, a.id), { recursive: true, force: true });
  }

  /** Tira da memória sem apagar o arquivo (workspace removido: os arquivos ficam no disco). */
  forget(id: string): boolean {
    if (!this.#items.delete(id)) return false;
    this.#emit({ type: 'removed', id });
    return true;
  }

  onChange(fn: (e: AttachmentEvent) => void): () => void {
    this.#listeners.add(fn);
    return () => this.#listeners.delete(fn);
  }

  #emit(e: AttachmentEvent): void {
    for (const fn of this.#listeners) fn(e);
  }
}
