/**
 * Enquadramento NDJSON: um JSON por linha. `JSON.stringify` escapa quebras de
 * linha dentro de strings, então `\n` cru só aparece como separador de frame.
 */

/** Limite padrão de uma linha (caracteres). Cobre o maior corpo permitido com folga. */
export const DEFAULT_MAX_FRAME_CHARS = 8 * 1024 * 1024;

export function encodeFrame(value: unknown): string {
  return JSON.stringify(value) + '\n';
}

export type DecodedFrame =
  | { ok: true; value: unknown }
  | { ok: false; error: 'invalid_json' | 'too_long'; preview: string };

/**
 * Decodificador incremental. Aceita pedaços arbitrários (inclusive cortando um
 * caractere UTF-8 ao meio) e devolve os frames completos.
 */
export class NdjsonDecoder {
  private readonly decoder = new TextDecoder('utf-8', { fatal: false });
  private buffer = '';
  private discarding = false;
  private readonly maxChars: number;

  constructor(maxChars: number = DEFAULT_MAX_FRAME_CHARS) {
    this.maxChars = maxChars;
  }

  push(chunk: Uint8Array | string): DecodedFrame[] {
    this.buffer += typeof chunk === 'string' ? chunk : this.decoder.decode(chunk, { stream: true });
    return this.drain();
  }

  /** Fecha o fluxo. Um resto sem `\n` final é tratado como último frame. */
  end(): DecodedFrame[] {
    this.buffer += this.decoder.decode();
    const frames = this.drain();
    if (this.buffer.length > 0 && !this.discarding) frames.push(parse(this.buffer));
    this.buffer = '';
    this.discarding = false;
    return frames;
  }

  private drain(): DecodedFrame[] {
    const frames: DecodedFrame[] = [];
    let nl: number;
    while ((nl = this.buffer.indexOf('\n')) >= 0) {
      const line = this.buffer.slice(0, nl);
      this.buffer = this.buffer.slice(nl + 1);
      if (this.discarding) {
        this.discarding = false;
        continue;
      }
      if (line.length > this.maxChars) {
        frames.push({ ok: false, error: 'too_long', preview: line.slice(0, 80) });
        continue;
      }
      if (line.trim().length > 0) frames.push(parse(line));
    }
    if (!this.discarding && this.buffer.length > this.maxChars) {
      frames.push({ ok: false, error: 'too_long', preview: this.buffer.slice(0, 80) });
      this.buffer = '';
      this.discarding = true;
    } else if (this.discarding) {
      this.buffer = '';
    }
    return frames;
  }
}

function parse(line: string): DecodedFrame {
  const text = line.endsWith('\r') ? line.slice(0, -1) : line;
  try {
    return { ok: true, value: JSON.parse(text) };
  } catch {
    return { ok: false, error: 'invalid_json', preview: text.slice(0, 80) };
  }
}
