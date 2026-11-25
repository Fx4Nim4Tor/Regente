import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { Envelope, MessageId, MessageStatus, NodeId, ThreadId, WorkspaceId } from '@regente/protocol';
import { z } from 'zod';
import { threadFile } from './paths.ts';

/**
 * Threads em `workspaces/<ws>/threads/<thread>.jsonl` (PLANO 4.1): append-only,
 * legível e fonte da verdade das mensagens. Uma linha por evento:
 *
 *   {"t":"thread", ...cabeçalho}        primeira linha
 *   {"t":"msg","seq":7,"m":{envelope}}  mensagem criada (envelope completo)
 *   {"t":"status","id":"m_…","s":"delivered","at":"…"}
 *   {"t":"read","id":"m_…","node":"n_…","at":"…"}
 *
 * `seq` é a ordem global de criação no daemon (refaz as filas na mesma ordem).
 */

export const THREAD_SCHEMA_VERSION = 1;

const Timestamp = z.iso.datetime();
/** Participante: id de nó ou `user` (o humano). */
const Participant = z.union([NodeId, z.literal('user')]);

export const ThreadHeader = z.strictObject({
  t: z.literal('thread'),
  schemaVersion: z.literal(THREAD_SCHEMA_VERSION),
  id: ThreadId,
  ws: WorkspaceId,
  participants: z.array(Participant),
  created_at: Timestamp,
});
export type ThreadHeader = z.infer<typeof ThreadHeader>;

export const MessageLine = z.strictObject({ t: z.literal('msg'), seq: z.number().int().nonnegative(), m: Envelope });
export const StatusLine = z.strictObject({ t: z.literal('status'), id: MessageId, s: MessageStatus, at: Timestamp });
export const ReadLine = z.strictObject({ t: z.literal('read'), id: MessageId, node: Participant, at: Timestamp });

export const ThreadLine = z.discriminatedUnion('t', [ThreadHeader, MessageLine, StatusLine, ReadLine]);
export type ThreadLine = z.infer<typeof ThreadLine>;
export type ThreadEvent = z.infer<typeof MessageLine> | z.infer<typeof StatusLine> | z.infer<typeof ReadLine>;

export interface LoadedThread {
  header: ThreadHeader;
  events: ThreadEvent[];
}

export interface LoadResult {
  threads: LoadedThread[];
  /** Linhas ignoradas (JSON inválido, schema inválido, arquivo sem cabeçalho). */
  warnings: string[];
}

export class ThreadLog {
  readonly root: string;
  #wsOf = new Map<string, string>();

  constructor(root: string) {
    this.root = root;
  }

  /** Cria o arquivo da thread com o cabeçalho. Recusa thread já existente. */
  createThread(header: Omit<ThreadHeader, 't' | 'schemaVersion'>): void {
    const line = ThreadHeader.parse({ t: 'thread', schemaVersion: THREAD_SCHEMA_VERSION, ...header });
    const file = threadFile(this.root, line.ws, line.id);
    if (existsSync(file)) throw new Error(`thread já existe: ${line.id}`);
    mkdirSync(dirname(file), { recursive: true });
    appendFileSync(file, JSON.stringify(line) + '\n', { flag: 'wx' });
    this.#wsOf.set(line.id, line.ws);
  }

  /** Acrescenta um evento a uma thread conhecida (criada ou carregada por esta instância). */
  append(thread: string, event: ThreadEvent): void {
    const ws = this.#wsOf.get(thread);
    if (!ws) throw new Error(`thread desconhecida: ${thread}`);
    appendFileSync(threadFile(this.root, ws, thread), JSON.stringify(event) + '\n');
  }

  /**
   * Lê todas as threads de todos os workspaces. Tolerante: uma linha cortada no
   * fim (queda no meio da escrita) ou inválida vira aviso e é pulada.
   */
  loadAll(): LoadResult {
    const threads: LoadedThread[] = [];
    const warnings: string[] = [];
    const wsRoot = join(this.root, 'workspaces');
    if (!existsSync(wsRoot)) return { threads, warnings };

    for (const ws of readdirSync(wsRoot)) {
      const dir = join(wsRoot, ws, 'threads');
      if (!existsSync(dir)) continue;
      for (const name of readdirSync(dir).filter((n) => n.endsWith('.jsonl')).sort()) {
        const file = join(dir, name);
        const loaded = parseThreadFile(readFileSync(file, 'utf8'), file, warnings);
        if (!loaded) continue;
        this.#wsOf.set(loaded.header.id, loaded.header.ws);
        threads.push(loaded);
      }
    }
    return { threads, warnings };
  }
}

function parseThreadFile(text: string, file: string, warnings: string[]): LoadedThread | null {
  let header: ThreadHeader | null = null;
  const events: ThreadEvent[] = [];
  const lines = text.split('\n');
  lines.forEach((raw, i) => {
    const line = raw.trim();
    if (!line) return;
    let value: unknown;
    try {
      value = JSON.parse(line);
    } catch {
      warnings.push(`${file}:${i + 1}: JSON inválido`);
      return;
    }
    const parsed = ThreadLine.safeParse(value);
    if (!parsed.success) {
      warnings.push(`${file}:${i + 1}: ${parsed.error.issues[0]?.message ?? 'linha inválida'}`);
      return;
    }
    const ev = parsed.data;
    if (ev.t === 'thread') {
      if (header) warnings.push(`${file}:${i + 1}: cabeçalho repetido`);
      else header = ev;
    } else if (!header) {
      warnings.push(`${file}:${i + 1}: evento antes do cabeçalho`);
    } else {
      events.push(ev);
    }
  });
  if (!header) {
    warnings.push(`${file}: sem cabeçalho de thread`);
    return null;
  }
  return { header, events };
}
