/**
 * Decodifica a entrada de um terminal em raw mode, como um TUI faria:
 * teclas, Enter, Backspace, Ctrl-C/D, sequências de escape e bracketed paste.
 * Aceita sequências cortadas entre pedaços.
 */

export type InputEvent =
  | { type: 'chars'; text: string }
  | { type: 'enter' }
  | { type: 'backspace' }
  | { type: 'ctrl-c' }
  | { type: 'ctrl-d' }
  | { type: 'paste'; text: string }
  | { type: 'key'; seq: string };

const PASTE_START = '\x1b[200~';
const PASTE_END = '\x1b[201~';

export class InputParser {
  #pending = '';
  #paste: string | null = null;
  #lastWasCr = false;

  push(chunk: string): InputEvent[] {
    const out: InputEvent[] = [];
    let s = this.#pending + chunk;
    this.#pending = '';
    let chars = '';
    const flushChars = () => {
      if (chars) out.push({ type: 'chars', text: chars });
      chars = '';
    };

    while (s.length > 0) {
      if (this.#paste !== null) {
        const end = s.indexOf(PASTE_END);
        if (end < 0) {
          // Guarda um possível começo do marcador de fim cortado no pedaço.
          const keep = partialSuffix(s, PASTE_END);
          this.#paste += s.slice(0, s.length - keep);
          this.#pending = s.slice(s.length - keep);
          return out;
        }
        this.#paste += s.slice(0, end);
        out.push({ type: 'paste', text: this.#paste.replace(/\r\n?/g, '\n') });
        this.#paste = null;
        s = s.slice(end + PASTE_END.length);
        continue;
      }

      const c = s[0]!;
      if (c === '\x1b') {
        const seq = readEscape(s);
        if (seq === null) {
          flushChars();
          this.#pending = s;
          return out;
        }
        flushChars();
        if (seq === PASTE_START) this.#paste = '';
        else out.push({ type: 'key', seq });
        s = s.slice(seq.length);
        this.#lastWasCr = false;
        continue;
      }

      s = s.slice(1);
      if (c === '\n' && this.#lastWasCr) {
        this.#lastWasCr = false;
        continue;
      }
      this.#lastWasCr = c === '\r';
      if (c === '\r' || c === '\n') {
        flushChars();
        out.push({ type: 'enter' });
      } else if (c === '\x7f' || c === '\b') {
        flushChars();
        out.push({ type: 'backspace' });
      } else if (c === '\x03') {
        flushChars();
        out.push({ type: 'ctrl-c' });
      } else if (c === '\x04') {
        flushChars();
        out.push({ type: 'ctrl-d' });
      } else if (c >= ' ' || c === '\t') {
        chars += c;
      }
      // Outros controles C0 são ignorados.
    }
    flushChars();
    return out;
  }

  /** Há um paste aberto (início recebido, fim ainda não). */
  get inPaste(): boolean {
    return this.#paste !== null;
  }
}

/** Tamanho da sequência de escape no início de `s`, ou null se ainda incompleta. */
function readEscape(s: string): string | null {
  if (s.length < 2) return null;
  const second = s[1]!;
  if (second === '[') {
    for (let i = 2; i < s.length; i++) {
      const code = s.charCodeAt(i);
      if (code >= 0x40 && code <= 0x7e) return s.slice(0, i + 1);
    }
    return null;
  }
  if (second === 'O') return s.length < 3 ? null : s.slice(0, 3);
  return s.slice(0, 2);
}

/** Maior n tal que o fim de `s` com n chars é prefixo de `marker`. */
function partialSuffix(s: string, marker: string): number {
  for (let n = Math.min(marker.length - 1, s.length); n > 0; n--) {
    if (marker.startsWith(s.slice(s.length - n))) return n;
  }
  return 0;
}
