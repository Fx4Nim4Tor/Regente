import { NOTE_MAX_CHARS, newId, type NoteImage, type UiNote } from '@regente/protocol';
import { readNoteText, removeNoteFile, writeNoteText } from '@regente/storage';

/**
 * Notas do canvas (L6, docs/PLANO-LAYOUT-CANVAS.md). O texto fica em
 * `workspaces/<ws>/notes/<id>.md` quando o daemon guarda o canvas; o título e o lugar,
 * no `workspace.json`. Quem pode ler e escrever (ligação com o agente) é regra do daemon.
 */

export type NoteEvent = { type: 'note'; note: UiNote } | { type: 'removed'; id: string; note?: UiNote };

export class NoteError extends Error {
  readonly reason: 'not_found' | 'too_long';
  constructor(reason: 'not_found' | 'too_long', message: string) {
    super(message);
    this.reason = reason;
  }
}

export class NoteStore {
  #notes = new Map<string, UiNote>();
  #listeners = new Set<(e: NoteEvent) => void>();
  readonly #root: string | null;
  readonly #defaultWs: () => string;
  readonly #now: () => Date;

  /** `root`: onde gravar os textos (nulo = só em memória). `defaultWs`: workspace de uma nota criada sem dizer qual. */
  constructor(root: string | null, defaultWs: () => string, now: () => Date = () => new Date()) {
    this.#root = root;
    this.#defaultWs = defaultWs;
    this.#now = now;
  }

  /** Notas de um workspace. */
  of(ws: string): UiNote[] {
    return this.all().filter((n) => n.ws === ws);
  }

  all(): UiNote[] {
    return [...this.#notes.values()];
  }

  get(id: string): UiNote | undefined {
    return this.#notes.get(id);
  }

  has(id: string): boolean {
    return this.#notes.has(id);
  }

  /** Por id `o_…` ou título (sem diferenciar maiúsculas). */
  find(ref: string): UiNote | undefined {
    const r = ref.trim();
    if (this.#notes.has(r)) return this.#notes.get(r);
    const lower = r.toLowerCase();
    return this.all().find((n) => n.title.toLowerCase() === lower);
  }

  /** Nota nova; título repetido ganha um número ("Nota 2"), para o título servir de endereço na CLI. */
  add(input: { ws?: string; title?: string; text?: string; by?: string | null }): UiNote {
    const note: UiNote = {
      id: newId('note'),
      ws: input.ws ?? this.#defaultWs(),
      title: this.#uniqueTitle(input.title?.trim() || 'Nota'),
      text: input.text ?? '',
      updatedAt: this.#now().toISOString(),
      updatedBy: input.by ?? null,
      images: [],
    };
    this.#check(note.text);
    this.#notes.set(note.id, note);
    this.#write(note);
    this.#emit({ type: 'note', note });
    return note;
  }

  /** Recria uma nota salva (sem gravar de novo nem avisar: o daemon está subindo). */
  restore(id: string, title: string, ws: string, images: NoteImage[] = []): UiNote {
    const note: UiNote = { id, ws, title, text: this.#root ? readNoteText(this.#root, ws, id) : '', updatedAt: this.#now().toISOString(), updatedBy: null, images };
    this.#notes.set(id, note);
    return note;
  }

  update(id: string, patch: { title?: string; text?: string }, by: string | null): UiNote {
    const old = this.#notes.get(id);
    if (!old) throw new NoteError('not_found', `nota inexistente: ${id}`);
    if (patch.text !== undefined) this.#check(patch.text);
    const title = patch.title?.trim() && patch.title.trim() !== old.title ? this.#uniqueTitle(patch.title.trim(), id) : old.title;
    const note: UiNote = { ...old, title, ...(patch.text !== undefined && { text: patch.text }), updatedAt: this.#now().toISOString(), updatedBy: by };
    this.#notes.set(id, note);
    if (patch.text !== undefined) this.#write(note);
    this.#emit({ type: 'note', note });
    return note;
  }

  /** Troca a lista de imagens (D4; os arquivos são do daemon). */
  setImages(id: string, images: NoteImage[], by: string | null): UiNote {
    const old = this.#notes.get(id);
    if (!old) throw new NoteError('not_found', `nota inexistente: ${id}`);
    const note: UiNote = { ...old, images, updatedAt: this.#now().toISOString(), updatedBy: by };
    this.#notes.set(id, note);
    this.#emit({ type: 'note', note });
    return note;
  }

  /** Acrescenta numa linha nova (o texto antigo não termina colado no novo). */
  append(id: string, text: string, by: string | null): UiNote {
    const old = this.#notes.get(id);
    if (!old) throw new NoteError('not_found', `nota inexistente: ${id}`);
    const sep = old.text === '' || old.text.endsWith('\n') ? '' : '\n';
    return this.update(id, { text: old.text + sep + text }, by);
  }

  remove(id: string): boolean {
    const note = this.#notes.get(id);
    if (!note) return false;
    this.#notes.delete(id);
    if (this.#root) removeNoteFile(this.#root, note.ws, id);
    this.#emit({ type: 'removed', id, note });
    return true;
  }

  /** Volta uma nota tirada (desfazer, H17): grava o texto e avisa, como uma nota nova. */
  revive(note: UiNote): UiNote {
    this.#notes.set(note.id, note);
    this.#write(note);
    this.#emit({ type: 'note', note });
    return note;
  }

  /** Tira a nota da memória sem apagar o arquivo (workspace removido: os arquivos ficam no disco). */
  forget(id: string): boolean {
    if (!this.#notes.delete(id)) return false;
    this.#emit({ type: 'removed', id });
    return true;
  }

  onChange(fn: (e: NoteEvent) => void): () => void {
    this.#listeners.add(fn);
    return () => this.#listeners.delete(fn);
  }

  #check(text: string): void {
    if (text.length > NOTE_MAX_CHARS) throw new NoteError('too_long', `nota passaria de ${NOTE_MAX_CHARS} caracteres`);
  }

  #uniqueTitle(base: string, self?: string): string {
    const taken = new Set(this.all().filter((n) => n.id !== self).map((n) => n.title.toLowerCase()));
    if (!taken.has(base.toLowerCase())) return base;
    for (let i = 2; ; i++) {
      const t = `${base.slice(0, 55)} ${i}`;
      if (!taken.has(t.toLowerCase())) return t;
    }
  }

  #write(note: UiNote): void {
    if (this.#root) writeNoteText(this.#root, note.ws, note.id, note.text);
  }

  #emit(e: NoteEvent): void {
    for (const fn of this.#listeners) fn(e);
  }
}
