import { open, readdir, stat } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import type { NodeUsage } from '@regente/protocol';

/**
 * Contexto e tokens de um agente Claude Code (D3), lidos do registro da conversa que o próprio
 * Claude Code grava em `<config>/projects/<pasta>/<sessão>.jsonl`. Cada resposta do modelo traz
 * `message.usage` (entrada, cache lido, cache criado, saída); a mesma resposta pode aparecer em
 * várias linhas (uma por bloco), então conta uma vez por `message.id`, a última.
 *
 * - contexto: o tamanho da última chamada (entrada + caches + saída), isto é, o que a conversa ocupa;
 * - total: a soma de todas as chamadas desde o início.
 */

interface Call {
  input: number;
  cacheRead: number;
  cacheWrite: number;
  output: number;
}

/** Acumulador incremental (o arquivo cresce; só as linhas novas são lidas). */
export class UsageTally {
  #calls = new Map<string, Call>();
  #last: string | null = null;
  #model: string | null = null;
  #partial = '';

  /** Junta um pedaço do arquivo (pode cortar uma linha no meio). Devolve se algo mudou. */
  feed(chunk: string): boolean {
    const text = this.#partial + chunk;
    const lines = text.split('\n');
    this.#partial = lines.pop() ?? '';
    let changed = false;
    for (const line of lines) if (this.#line(line)) changed = true;
    return changed;
  }

  #line(line: string): boolean {
    if (!line.includes('"usage"')) return false;
    let o: { type?: string; isSidechain?: boolean; message?: { id?: string; model?: string; usage?: Record<string, unknown> } };
    try {
      o = JSON.parse(line) as typeof o;
    } catch {
      return false;
    }
    const m = o.message;
    if (o.type !== 'assistant' || !m?.usage || !m.id) return false;
    const n = (k: string) => (typeof m.usage![k] === 'number' ? (m.usage![k] as number) : 0);
    this.#calls.set(m.id, { input: n('input_tokens'), cacheRead: n('cache_read_input_tokens'), cacheWrite: n('cache_creation_input_tokens'), output: n('output_tokens') });
    // Subagentes (sidechain) somam no total, mas não são o contexto da conversa principal.
    if (!o.isSidechain) this.#last = m.id;
    if (m.model && m.model !== '<synthetic>') this.#model = m.model;
    return true;
  }

  get value(): NodeUsage | null {
    if (this.#calls.size === 0) return null;
    let input = 0;
    let cacheRead = 0;
    let cacheWrite = 0;
    let output = 0;
    for (const c of this.#calls.values()) {
      input += c.input;
      cacheRead += c.cacheRead;
      cacheWrite += c.cacheWrite;
      output += c.output;
    }
    const last = this.#last ? this.#calls.get(this.#last) : undefined;
    const context = last ? last.input + last.cacheRead + last.cacheWrite + last.output : 0;
    const big = (this.#model ?? '').includes('[1m]') || context > 200_000;
    return { context, limit: big ? 1_000_000 : 200_000, total: input + cacheRead + cacheWrite + output, input, cacheRead, cacheWrite, output, calls: this.#calls.size, model: this.#model };
  }
}

/** Segue o arquivo de uma sessão: acha o arquivo (pode ainda não existir) e lê o que cresceu. */
export class SessionUsage {
  readonly sessionId: string;
  #configDir: string;
  #file: string | null = null;
  #offset = 0;
  #tally = new UsageTally();
  #lookedAt = 0;

  constructor(sessionId: string, configDir = process.env['CLAUDE_CONFIG_DIR'] || join(homedir(), '.claude')) {
    this.sessionId = sessionId;
    this.#configDir = configDir;
  }

  get value(): NodeUsage | null {
    return this.#tally.value;
  }

  /**
   * Lê o que é novo, sem bloquear o daemon (o registro de uma conversa retomada pode ter muitos
   * MB). Devolve se o uso mudou. Uma leitura por vez: chamada durante outra devolve false.
   */
  async poll(now = Date.now()): Promise<boolean> {
    if (this.#polling) return false;
    this.#polling = true;
    try {
      return await this.#poll(now);
    } finally {
      this.#polling = false;
    }
  }
  #polling = false;

  async #poll(now: number): Promise<boolean> {
    if (!this.#file) {
      // Procurar entre as pastas de projeto custa; no máximo a cada 5 s até aparecer.
      if (now - this.#lookedAt < 5000) return false;
      this.#lookedAt = now;
      this.#file = await findSessionFile(this.#configDir, this.sessionId);
      if (!this.#file) return false;
    }
    let size: number;
    try {
      size = (await stat(this.#file)).size;
    } catch {
      return false;
    }
    if (size < this.#offset) {
      // Arquivo trocado: recomeça.
      this.#offset = 0;
      this.#tally = new UsageTally();
    }
    if (size === this.#offset) return false;
    const fh = await open(this.#file, 'r');
    try {
      let changed = false;
      const buf = Buffer.alloc(Math.min(size - this.#offset, 4 * 1024 * 1024));
      while (this.#offset < size) {
        const { bytesRead: n } = await fh.read(buf, 0, Math.min(buf.length, size - this.#offset), this.#offset);
        if (n <= 0) break;
        this.#offset += n;
        if (this.#tally.feed(buf.subarray(0, n).toString('utf8'))) changed = true;
      }
      return changed;
    } finally {
      await fh.close();
    }
  }
}

export async function findSessionFile(configDir: string, sessionId: string): Promise<string | null> {
  if (!/^[A-Za-z0-9-]{1,128}$/.test(sessionId)) return null;
  const projects = join(configDir, 'projects');
  try {
    for (const d of await readdir(projects, { withFileTypes: true })) {
      if (!d.isDirectory()) continue;
      const f = join(projects, d.name, `${sessionId}.jsonl`);
      try {
        if ((await stat(f)).isFile()) return f;
      } catch {
        // não está nesta pasta
      }
    }
  } catch {
    // sem pasta de projetos ainda
  }
  return null;
}
