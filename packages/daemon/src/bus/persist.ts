import { ThreadLog } from '@regente/storage';
import type { Envelope } from '@regente/protocol';
import { MessageBus, type BusOptions } from './bus.ts';

/** Grava cada evento do barramento nas threads JSONL. Devolve a função que desliga. */
export function persistTo(bus: MessageBus, log: ThreadLog): () => void {
  return bus.onEvent((e) => {
    switch (e.type) {
      case 'thread':
        log.createThread(e.thread);
        break;
      case 'message':
        log.append(e.message.thread, { t: 'msg', seq: e.seq, m: e.message });
        break;
      case 'status':
        log.append(e.message.thread, { t: 'status', id: e.message.id, s: e.status, at: e.at });
        break;
      case 'read':
        log.append(e.message.thread, { t: 'read', id: e.message.id, node: e.reader, at: e.at });
        break;
    }
  });
}

export interface OpenedBus {
  bus: MessageBus;
  log: ThreadLog;
  /** Linhas ou transições ignoradas na leitura. */
  warnings: string[];
  /** Entregas que estavam em andamento quando o daemon parou (viraram `failed`). */
  interrupted: Envelope[];
}

/** Abre o barramento a partir de `root` (normalmente `~/.regente`), já gravando o que mudar. */
export function openBus(root: string, opts: BusOptions): OpenedBus {
  const log = new ThreadLog(root);
  const loaded = log.loadAll();
  const bus = new MessageBus(opts);
  const warnings = [...loaded.warnings, ...bus.restore(loaded.threads)];
  persistTo(bus, log);
  const interrupted = bus.recoverInterrupted();
  return { bus, log, warnings, interrupted };
}
