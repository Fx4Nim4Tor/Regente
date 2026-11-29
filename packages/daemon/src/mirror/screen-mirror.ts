import serializeAddon from '@xterm/addon-serialize';
import unicode11Addon from '@xterm/addon-unicode11';
import xterm from '@xterm/headless';
import type { IBufferCell, Terminal } from '@xterm/headless';

/**
 * Espelho de tela de um nó: um terminal headless alimentado com os mesmos bytes
 * do PTY. Tudo que o daemon precisa saber da tela (prompt, rascunho, `check`,
 * reconexão da UI) sai daqui, lendo células já interpretadas — nunca bytes crus,
 * porque o ConPTY redesenha a saída (PLANO 9.1, tarefa 4).
 */

export interface MirrorOptions {
  cols: number;
  rows: number;
  /** Linhas de histórico acima da tela. */
  scrollback?: number;
}

export interface ScreenSnapshot {
  cols: number;
  rows: number;
  /** Cursor relativo à área visível. */
  cursor: { x: number; y: number };
  /** Linhas visíveis, sem espaços à direita (o ConPTY também os corta). */
  lines: string[];
  altScreen: boolean;
  bracketedPaste: boolean;
  title: string;
}

export interface Cell {
  /** Caractere(s) da célula; vazio vira espaço. */
  chars: string;
  /** Coluna inicial. */
  x: number;
  /** 1 ou 2 (caractere largo). */
  width: number;
  dim: boolean;
  bold: boolean;
  italic: boolean;
  inverse: boolean;
}

export interface PromptMatch {
  /** Linha absoluta no buffer onde o prompt foi achado. */
  row: number;
  /** Coluna logo após o prompt. */
  inputX: number;
  /** Texto digitado depois do prompt, sem as células ignoradas (placeholder). */
  draft: string;
}

export interface FindPromptOptions {
  /** Quantas linhas acima do cursor procurar o prompt (rascunho multilinha). Padrão 8. */
  lookback?: number;
  /** Células que não contam como rascunho. Padrão: texto esmaecido (placeholder dos TUIs). */
  ignore?: (cell: Cell) => boolean;
}

export interface TextOptions {
  /** Últimas N linhas lógicas (padrão: a tela inteira). */
  lines?: number;
  /** Incluir o histórico acima da tela. */
  scrollback?: boolean;
}

const isDimCell = (c: Cell) => c.dim;

export class ScreenMirror {
  readonly term: Terminal;
  #serializer: InstanceType<typeof serializeAddon.SerializeAddon>;
  #title = '';
  #disposed = false;
  /** Muda a cada escrita e a cada redimensionamento: a tela pode ter mudado. */
  #version = 0;
  /** Escritas pedidas e já interpretadas pelo xterm (a interpretação é assíncrona). */
  #writes = 0;
  #parsed = 0;
  /** Leituras da tela feitas na versão `#cacheVersion` (o tick relê a mesma tela muitas vezes). */
  #cache = new Map<string, unknown>();
  #cacheVersion = -1;

  constructor(opts: MirrorOptions) {
    this.term = new xterm.Terminal({
      cols: opts.cols,
      rows: opts.rows,
      scrollback: opts.scrollback ?? 2000,
      allowProposedApi: true,
    });
    this.#serializer = new serializeAddon.SerializeAddon();
    // O addon é tipado contra @xterm/xterm, mas suporta o terminal headless.
    this.term.loadAddon(this.#serializer as unknown as Parameters<Terminal['loadAddon']>[0]);
    // Larguras do Unicode 11 (emoji com 2 colunas), como os terminais atuais e o xterm da UI.
    this.term.loadAddon(new unicode11Addon.Unicode11Addon());
    this.term.unicode.activeVersion = '11';
    this.term.onTitleChange((t) => (this.#title = t));
  }

  write(data: string | Uint8Array): void {
    if (this.#disposed) return;
    this.#version++;
    this.#writes++;
    this.term.write(data, () => this.#parsed++);
  }

  /**
   * Muda sempre que a tela pode ter mudado (escrita ou redimensionamento). Mesma versão e
   * `settled`: a tela é a mesma da última leitura.
   */
  get version(): number {
    return this.#version;
  }

  /** Tudo que foi escrito já foi interpretado (`flush()` não teria o que esperar). */
  get settled(): boolean {
    return this.#parsed === this.#writes;
  }

  /** Resolve quando tudo que foi escrito até aqui já foi interpretado. */
  flush(): Promise<void> {
    if (this.#disposed || this.settled) return Promise.resolve();
    return new Promise((resolve) => this.term.write('', resolve));
  }

  resize(cols: number, rows: number): void {
    if (this.#disposed) return;
    this.#version++;
    this.term.resize(cols, rows);
  }

  /**
   * Leitura da tela guardada por versão. Só guarda com tudo interpretado: no meio de uma
   * interpretação a tela ainda muda sem a versão mudar.
   */
  #memo<T>(key: string, compute: () => T): T {
    if (!this.settled) return compute();
    if (this.#cacheVersion !== this.#version) {
      this.#cache.clear();
      this.#cacheVersion = this.#version;
    }
    if (this.#cache.has(key)) return this.#cache.get(key) as T;
    const value = compute();
    this.#cache.set(key, value);
    return value;
  }

  get cols(): number {
    return this.term.cols;
  }
  get rows(): number {
    return this.term.rows;
  }
  get title(): string {
    return this.#title;
  }
  get bracketedPaste(): boolean {
    return this.term.modes.bracketedPasteMode;
  }
  get altScreen(): boolean {
    return this.term.buffer.active.type === 'alternate';
  }

  /** Linha absoluta do cursor no buffer ativo. */
  get cursorRow(): number {
    const b = this.term.buffer.active;
    return b.baseY + b.cursorY;
  }

  snapshot(): ScreenSnapshot {
    const b = this.term.buffer.active;
    const lines: string[] = [];
    for (let y = 0; y < this.term.rows; y++) lines.push(this.lineText(b.viewportY + y));
    return {
      cols: this.term.cols,
      rows: this.term.rows,
      cursor: { x: b.cursorX, y: b.cursorY },
      lines,
      altScreen: this.altScreen,
      bracketedPaste: this.bracketedPaste,
      title: this.#title,
    };
  }

  /** Texto de uma linha absoluta, sem espaços à direita. */
  lineText(row: number): string {
    return this.term.buffer.active.getLine(row)?.translateToString(true).trimEnd() ?? '';
  }

  /**
   * Texto da tela do topo até a linha do cursor (G0). Deixa de fora o que fica abaixo do prompt
   * (linha de status, rodapé, aviso de modo), que o TUI redesenha mesmo parado.
   */
  bodyText(): string {
    return this.#memo('body', () => this.#bodyText());
  }

  #bodyText(): string {
    const b = this.term.buffer.active;
    const lines: string[] = [];
    for (let y = b.baseY; y <= b.baseY + b.cursorY; y++) lines.push(this.lineText(y));
    return lines.join('\n');
  }

  /** Células de uma linha absoluta (a segunda metade de caracteres largos é omitida). */
  cells(row: number): Cell[] {
    const line = this.term.buffer.active.getLine(row);
    if (!line) return [];
    const out: Cell[] = [];
    let cell: IBufferCell | undefined;
    for (let x = 0; x < line.length; x++) {
      cell = line.getCell(x, cell);
      if (!cell) break;
      const width = cell.getWidth();
      if (width === 0) continue;
      out.push({
        chars: cell.getChars() || ' ',
        x,
        width,
        dim: cell.isDim() !== 0,
        bold: cell.isBold() !== 0,
        italic: cell.isItalic() !== 0,
        inverse: cell.isInverse() !== 0,
      });
    }
    return out;
  }

  /**
   * Texto limpo para `regente check` e para golden tests: linhas lógicas
   * (quebras automáticas reunidas), sem espaços à direita e sem linhas vazias no fim.
   */
  text(opts: TextOptions = {}): string {
    if (opts.lines === undefined && !opts.scrollback) return this.#memo('text', () => this.#text(opts));
    return this.#text(opts);
  }

  #text(opts: TextOptions): string {
    const b = this.term.buffer.active;
    const start = opts.scrollback ? 0 : b.viewportY;
    const end = b.viewportY + this.term.rows;
    const logical: string[] = [];
    for (let row = start; row < end; row++) {
      const line = b.getLine(row);
      if (!line) continue;
      const text = line.translateToString(true);
      if (line.isWrapped && logical.length > 0) logical[logical.length - 1] += text;
      else logical.push(text);
    }
    for (let i = 0; i < logical.length; i++) logical[i] = logical[i]!.trimEnd();
    while (logical.length > 0 && logical[logical.length - 1] === '') logical.pop();
    const lines = opts.lines !== undefined ? logical.slice(-Math.max(0, opts.lines)) : logical;
    return lines.join('\n');
  }

  /**
   * Procura o prompt (regex ancorada no início da linha, ex.: `/^> /`) na linha do
   * cursor ou até `lookback` linhas acima, e devolve o que o humano digitou depois
   * dele. Células esmaecidas (placeholder) não contam como rascunho.
   */
  findPrompt(prompt: RegExp, opts: FindPromptOptions = {}): PromptMatch | null {
    // O resultado é compartilhado entre chamadas na mesma versão: não deve ser alterado.
    if (opts.ignore || prompt.global || prompt.sticky) return this.#findPrompt(prompt, opts);
    return this.#memo(`prompt|${prompt.source}|${prompt.flags}|${opts.lookback ?? 8}`, () => this.#findPrompt(prompt, opts));
  }

  #findPrompt(prompt: RegExp, opts: FindPromptOptions): PromptMatch | null {
    const lookback = opts.lookback ?? 8;
    const ignore = opts.ignore ?? isDimCell;
    const cursor = this.cursorRow;
    for (let row = cursor; row >= Math.max(0, cursor - lookback); row--) {
      const cells = this.cells(row);
      const { text, starts } = joinCells(cells);
      const m = prompt.exec(text);
      if (!m || m.index !== 0) continue;
      const endIdx = m[0].length;
      const firstInput = starts.findIndex((s) => s >= endIdx);
      const inputX = firstInput >= 0 ? cells[firstInput]!.x : (cells.at(-1)?.x ?? 0) + 1;
      const parts: string[] = [draftOf(firstInput >= 0 ? cells.slice(firstInput) : [], ignore)];
      for (let r = row + 1; r <= cursor; r++) parts.push(draftOf(this.cells(r), ignore));
      return { row, inputX, draft: parts.join('\n').trim() };
    }
    return null;
  }

  /** Linha absoluta onde começa a linha lógica de `row` (sobe pelas quebras automáticas). */
  logicalStart(row: number): number {
    const b = this.term.buffer.active;
    let r = row;
    while (r > 0 && b.getLine(r)?.isWrapped) r--;
    return r;
  }

  /**
   * Início (linha absoluta) da última linha lógica que contém `needle`, ou null. `within`: só as
   * linhas lógicas que terminam nas últimas `within` linhas do buffer (padrão: o buffer inteiro).
   */
  findLastRow(needle: string, within = Number.POSITIVE_INFINITY): number | null {
    return this.#memo(`last|${within}|${needle}`, () => this.#findLastRow(needle, within));
  }

  #findLastRow(needle: string, within: number): number | null {
    const b = this.term.buffer.active;
    let end = b.length - 1;
    const stop = Math.max(0, b.length - within);
    while (end >= stop) {
      const start = this.logicalStart(end);
      let text = '';
      for (let r = start; r <= end; r++) text += b.getLine(r)?.translateToString(true) ?? '';
      if (text.includes(needle)) return start;
      end = start - 1;
    }
    return null;
  }

  /** Estado completo da tela em VT, para reidratar um xterm na UI. */
  /**
   * Serializa a tela com tudo o que foi escrito até agora e nada depois: roda
   * dentro do callback do xterm, antes de ele processar os pedaços seguintes.
   * (Um `await flush()` seguido de `serialize()` pode incluir bytes que chegaram
   * depois, e a UI os receberia duas vezes.)
   */
  serializeNow(): Promise<string> {
    if (this.#disposed) return Promise.resolve('');
    return new Promise((resolve) => this.term.write('', () => resolve(this.#serializer.serialize())));
  }

  serialize(): string {
    return this.#serializer.serialize();
  }

  dispose(): void {
    if (this.#disposed) return;
    this.#disposed = true;
    this.term.dispose();
  }
}

function joinCells(cells: Cell[]): { text: string; starts: number[] } {
  let text = '';
  const starts: number[] = [];
  for (const c of cells) {
    starts.push(text.length);
    text += c.chars;
  }
  return { text, starts };
}

function draftOf(cells: Cell[], ignore: (c: Cell) => boolean): string {
  return cells
    .map((c) => (ignore(c) ? ' ' : c.chars))
    .join('')
    .trimEnd();
}
