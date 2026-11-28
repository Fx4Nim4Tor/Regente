import {
  LIMITS,
  canTransition,
  createEnvelope,
  isTerminal,
  newId,
  transition,
  type Attachment,
  type Envelope,
  type MessageStatus,
  type MessageSummary,
  type NodeRef,
  type Priority,
  type ReplyInfo,
  type ReplyStatus,
  type Sender,
} from '@regente/protocol';
import type { LoadedThread } from '@regente/storage';
import { pairKey, type NodeDirectory } from './directory.ts';
import { BusError } from './errors.ts';

/**
 * Barramento de mensagens do daemon (PLANO 2.3, ADR-001): fila FIFO por destino,
 * correlação ask→reply, espera do chamador, caixa de entrada, TTL, limite de
 * saltos e de taxa. Não sabe nada de PTY: quem entrega (tarefa 7) usa
 * `beginDelivery/confirmDelivery/abortDelivery` quando o nó está pronto.
 *
 * Toda mudança vira um `BusEvent`; a persistência (JSONL) é só um ouvinte.
 */

export interface Clock {
  now(): number;
  setTimeout(fn: () => void, ms: number): unknown;
  clearTimeout(handle: unknown): void;
}

export const realClock: Clock = {
  now: () => Date.now(),
  setTimeout: (fn, ms) => setTimeout(fn, ms),
  clearTimeout: (h) => clearTimeout(h as NodeJS.Timeout),
};

export interface ThreadInfo {
  id: string;
  ws: string;
  /** Ids de nó, ou `user` para o humano. */
  participants: string[];
  created_at: string;
}

export type BusEvent =
  | { type: 'thread'; thread: ThreadInfo }
  | { type: 'message'; seq: number; message: Envelope }
  | { type: 'status'; message: Envelope; status: MessageStatus; at: string }
  | { type: 'read'; message: Envelope; reader: string; at: string };

export interface RateLimit {
  max: number;
  windowMs: number;
}

export interface BusOptions {
  directory: NodeDirectory;
  clock?: Clock;
  /** Mensagens pendentes por destino (PLANO: 20). */
  maxQueue?: number;
  /** Envios (ask/say) por nó remetente; replies não contam (PLANO 6.2: 30 em 10 min). */
  rateLimit?: RateLimit;
}

export interface SendInput {
  kind: 'ask' | 'say';
  from: Sender;
  to: string;
  text: string;
  thread?: string;
  attachments?: Attachment[];
  priority?: Priority;
  ttlMs?: number;
}

export interface ReplyInput {
  from: NodeRef;
  corr: string;
  text: string;
  status?: ReplyStatus;
  inferred?: boolean;
}

export interface WaitResult {
  id: string;
  status: MessageStatus;
  reply: ReplyInfo | null;
  timedOut: boolean;
}

export interface InboxQuery {
  unreadOnly?: boolean;
  limit?: number;
}

interface Waiter {
  settle: (timedOut: boolean) => void;
}

/** Chave de quem participa: id do nó ou `user`. */
export function participantKey(s: Sender): string {
  return s.kind === 'node' ? s.node : 'user';
}

export const DEFAULT_MAX_QUEUE = 20;
export const DEFAULT_RATE_LIMIT: RateLimit = { max: 30, windowMs: 10 * 60_000 };

export class MessageBus {
  #dir: NodeDirectory;
  #clock: Clock;
  #maxQueue: number;
  #rate: RateLimit;

  #messages = new Map<string, Envelope>();
  #seq = new Map<string, number>();
  #nextSeq = 0;
  #queues = new Map<string, string[]>();
  #delivering = new Map<string, string>();
  #processing = new Map<string, string>();
  #replyOf = new Map<string, string>();
  #read = new Set<string>();
  #threads = new Map<string, ThreadInfo>();
  #pairThread = new Map<string, string>();
  #sentAt = new Map<string, number[]>();
  #waiters = new Map<string, Set<Waiter>>();
  #inboxWaiters = new Map<string, Set<() => void>>();
  #listeners = new Set<(e: BusEvent) => void>();

  constructor(opts: BusOptions) {
    this.#dir = opts.directory;
    this.#clock = opts.clock ?? realClock;
    this.#maxQueue = opts.maxQueue ?? DEFAULT_MAX_QUEUE;
    this.#rate = opts.rateLimit ?? DEFAULT_RATE_LIMIT;
  }

  // ───────────────────────────── eventos e consultas

  onEvent(listener: (e: BusEvent) => void): () => void {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  get(id: string): Envelope | undefined {
    return this.#messages.get(id);
  }

  /** Todas as mensagens, na ordem de criação. */
  all(): Envelope[] {
    return [...this.#messages.values()].sort((a, b) => this.#seq.get(a.id)! - this.#seq.get(b.id)!);
  }

  thread(id: string): ThreadInfo | undefined {
    return this.#threads.get(id);
  }

  /** Ids na fila do nó, na ordem de entrega. */
  queueOf(nodeId: string): readonly string[] {
    return this.#queues.get(nodeId) ?? [];
  }

  replyTo(askId: string): Envelope | undefined {
    const r = this.#replyOf.get(askId);
    return r ? this.#messages.get(r) : undefined;
  }

  /** Mensagem sendo injetada no nó agora (entre `beginDelivery` e o ack). */
  deliveringOf(nodeId: string): Envelope | undefined {
    const id = this.#delivering.get(nodeId);
    return id ? this.#messages.get(id) : undefined;
  }

  /** Mensagem que o nó está processando (contexto para herdar `hops`). */
  processingOf(nodeId: string): Envelope | undefined {
    const id = this.#processing.get(nodeId);
    return id ? this.#messages.get(id) : undefined;
  }

  // ───────────────────────────── envio

  send(input: SendInput): Envelope {
    const res = this.#dir.resolve(input.from, input.to);
    if (!res.ok) {
      const msg = { not_found: 'alvo inexistente', ambiguous: 'nome ambíguo', not_connected: 'alvo não conectado' };
      throw new BusError(res.reason, `${msg[res.reason]}: ${input.to}`, { target: input.to });
    }
    const target = res.node;
    if (!target.alive) throw new BusError('gone', `${target.ref.name} foi encerrado`, { target: target.ref.node });
    if (input.from.kind === 'node' && input.from.node === target.ref.node) {
      throw new BusError('self', 'um nó não pode mandar mensagem para si mesmo');
    }
    // Ligação "um manda e o outro obedece" (H20): quem segue só pergunta (dúvida) e responde.
    if (input.from.kind === 'node' && input.kind === 'say') {
      const lead = this.#dir.lead?.(input.from.node, target.ref.node) ?? null;
      if (lead === target.ref.node) {
        throw new BusError('forbidden', `você segue ${target.ref.name}: responda às ordens com regente reply ou tire uma dúvida com regente ask, sem mandar avisos`, { target: target.ref.node });
      }
    }
    if (input.thread !== undefined && !this.#threads.has(input.thread)) {
      throw new BusError('thread_not_found', `thread inexistente: ${input.thread}`);
    }

    const now = this.#clock.now();
    const proc = input.from.kind === 'node' ? this.processingOf(input.from.node) : undefined;
    const hops = proc ? proc.hops + 1 : 1;
    const maxHops = proc ? proc.max_hops : LIMITS.defaultMaxHops;
    if (hops > maxHops) {
      throw new BusError('max_hops', `limite de ${maxHops} saltos atingido (evita pingue-pongue)`, { via: proc?.id });
    }
    if (input.from.kind === 'node' && !this.#underRate(input.from.node, now)) {
      throw new BusError('rate_limit', `limite de ${this.#rate.max} mensagens por ${this.#rate.windowMs / 60_000} min`);
    }
    const queue = this.#queue(target.ref.node);
    if (queue.length >= this.#maxQueue) {
      throw new BusError('queue_full', `fila de ${target.ref.name} cheia (${this.#maxQueue})`, { target: target.ref.node });
    }

    const fromKey = participantKey(input.from);
    const thread =
      input.thread ??
      this.#pairThread.get(pairKey(fromKey, target.ref.node)) ??
      this.#createThread(input.from.kind === 'node' ? input.from.ws : target.ref.ws, [fromKey, target.ref.node], now);

    const m = createEnvelope({
      kind: input.kind,
      thread,
      from: input.from,
      to: target.ref,
      text: input.text,
      hops,
      maxHops,
      now: new Date(now),
      ...(input.attachments && { attachments: input.attachments }),
      ...(input.priority && { priority: input.priority }),
      ...(input.ttlMs !== undefined && { ttlMs: input.ttlMs }),
    });
    if (input.from.kind === 'node') this.#sentAt.get(input.from.node)!.push(now);
    this.#store(m);
    if (m.priority === 'interrupt') {
      const firstNormal = queue.findIndex((id) => this.#messages.get(id)?.priority !== 'interrupt');
      queue.splice(firstNormal < 0 ? queue.length : firstNormal, 0, m.id);
    } else {
      queue.push(m.id);
    }
    this.#notifyInbox(target.ref.node);
    return m;
  }

  reply(input: ReplyInput): Envelope {
    const ask = this.#messages.get(input.corr);
    if (!ask) throw new BusError('not_found', `mensagem inexistente: ${input.corr}`);
    if (ask.kind !== 'ask') throw new BusError('not_an_ask', `${input.corr} não é um ask`);
    if (ask.to.kind !== 'node' || ask.to.node !== input.from.node) {
      throw new BusError('forbidden', `${input.corr} não foi enviada para você`);
    }
    if (this.#replyOf.has(ask.id)) throw new BusError('already_replied', `${ask.id} já foi respondida`);
    if (isTerminal(ask.status, true)) {
      throw new BusError('closed', `${ask.id} está ${ask.status}; não aceita resposta`, { status: ask.status });
    }

    // Resposta antes do ack de entrega (ex.: CLI sem hook): avança o ask até delivered.
    if (ask.status === 'queued') {
      this.#removeFromQueue(ask);
      this.#setStatus(ask.id, 'delivering');
    }
    if (this.#messages.get(ask.id)!.status === 'delivering') {
      this.#delivering.delete(ask.to.node);
      this.#setStatus(ask.id, 'delivered');
    }

    const now = this.#clock.now();
    const r = createEnvelope({
      kind: 'reply',
      thread: ask.thread,
      from: ask.to,
      to: ask.from,
      text: input.text,
      corr: ask.id,
      replyStatus: input.status ?? 'ok',
      inferred: input.inferred ?? false,
      hops: ask.hops,
      maxHops: ask.max_hops,
      now: new Date(now),
    });
    this.#store(r);
    this.#replyOf.set(ask.id, r.id);
    if (r.to.kind === 'node') {
      this.#queue(r.to.node).push(r.id);
      this.#notifyInbox(r.to.node);
    } else {
      // O painel mostra tudo; não há terminal para entregar.
      this.#consume(r.id);
    }
    this.#setStatus(ask.id, 'replied');
    return this.#messages.get(r.id)!;
  }

  /** Remetente desiste de uma mensagem que ainda está na fila. */
  cancel(id: string, by: Sender): Envelope {
    const m = this.#messages.get(id);
    if (!m) throw new BusError('not_found', `mensagem inexistente: ${id}`);
    if (participantKey(m.from) !== participantKey(by)) throw new BusError('forbidden', 'só o remetente pode cancelar');
    if (m.status !== 'queued') throw new BusError('not_cancellable', `${id} está ${m.status}`, { status: m.status });
    this.#removeFromQueue(m);
    return this.#setStatus(id, 'cancelled');
  }

  // ───────────────────────────── espera do chamador

  /**
   * Espera um ask terminar (resposta, expiração, falha). O timeout é do chamador:
   * estourou, a mensagem continua viva e a resposta tardia vai para a fila dele.
   * Quem espera e recebe a resposta a consome (não é injetada de novo).
   */
  wait(id: string, timeoutMs: number, by?: Sender): Promise<WaitResult> {
    const m = this.#messages.get(id);
    if (!m) return Promise.reject(new BusError('not_found', `mensagem inexistente: ${id}`));
    if (by && participantKey(m.from) !== participantKey(by)) {
      return Promise.reject(new BusError('forbidden', 'só o remetente pode esperar a resposta'));
    }
    if (m.kind !== 'ask' || isTerminal(m.status, true)) return Promise.resolve(this.#waitResult(id, false));

    return new Promise((resolve) => {
      const set = this.#waiters.get(id) ?? new Set<Waiter>();
      this.#waiters.set(id, set);
      // `handle` é lido só quando a espera termina, sempre depois de criado.
      const waiter: Waiter = {
        settle: (timedOut) => {
          this.#clock.clearTimeout(handle);
          set.delete(waiter);
          if (set.size === 0) this.#waiters.delete(id);
          resolve(this.#waitResult(id, timedOut));
        },
      };
      set.add(waiter);
      const handle = this.#clock.setTimeout(() => waiter.settle(true), timeoutMs);
    });
  }

  #waitResult(id: string, timedOut: boolean): WaitResult {
    const ask = this.#messages.get(id)!;
    const r = this.replyTo(id);
    if (r && !timedOut) this.#consume(r.id);
    return {
      id,
      status: ask.status,
      timedOut,
      reply:
        r && !timedOut
          ? { id: r.id, from: r.from, text: r.body.text, reply_status: r.reply_status ?? 'ok', inferred: r.inferred }
          : null,
    };
  }

  // ───────────────────────────── caixa de entrada

  inbox(reader: string, q: InboxQuery = {}): MessageSummary[] {
    const limit = q.limit ?? 50;
    return this.all()
      .filter((m) => participantKey(m.to) === reader && (!q.unreadOnly || !this.#read.has(m.id)))
      .reverse()
      .slice(0, limit)
      .map((m) => ({
        id: m.id,
        kind: m.kind,
        thread: m.thread,
        corr: m.corr,
        from: m.from,
        status: m.status,
        created_at: m.created_at,
        preview: m.body.text.replace(/\s+/g, ' ').slice(0, 200),
        unread: !this.#read.has(m.id),
      }));
  }

  /** Lê uma mensagem da própria caixa. Se ainda estava na fila, ela é consumida (entrega por pull). */
  read(reader: string, id: string): Envelope {
    const m = this.#messages.get(id);
    if (!m) throw new BusError('not_found', `mensagem inexistente: ${id}`);
    if (participantKey(m.to) !== reader) throw new BusError('forbidden', `${id} não é da sua caixa de entrada`);
    if (m.status === 'queued') this.#consume(id);
    else this.#markRead(id, reader);
    return this.#messages.get(id)!;
  }

  /** Próxima mensagem não lida (a mais antiga), esperando até `timeoutMs`. Null no timeout. */
  inboxWait(reader: string, timeoutMs: number): Promise<Envelope | null> {
    const next = () => this.all().find((m) => participantKey(m.to) === reader && !this.#read.has(m.id));
    const ready = next();
    if (ready) return Promise.resolve(this.read(reader, ready.id));
    return new Promise((resolve) => {
      const set = this.#inboxWaiters.get(reader) ?? new Set<() => void>();
      this.#inboxWaiters.set(reader, set);
      const done = (m: Envelope | null) => {
        this.#clock.clearTimeout(handle);
        set.delete(onArrival);
        resolve(m);
      };
      const onArrival = () => {
        const m = next();
        if (m) done(this.read(reader, m.id));
      };
      set.add(onArrival);
      const handle = this.#clock.setTimeout(() => done(null), timeoutMs);
    });
  }

  // ───────────────────────────── entrega (usada pela máquina de estados, tarefa 7)

  /** Próxima mensagem a entregar ao nó, sem tirar da fila. */
  peek(nodeId: string): Envelope | undefined {
    const id = this.#queues.get(nodeId)?.[0];
    return id ? this.#messages.get(id) : undefined;
  }

  /** Tira a cabeça da fila e marca `delivering`. Um nó recebe uma mensagem por vez. */
  beginDelivery(nodeId: string): Envelope | undefined {
    if (this.#delivering.has(nodeId)) {
      throw new BusError('invalid_state', `${nodeId} já tem uma entrega em andamento`);
    }
    const id = this.#queues.get(nodeId)?.shift();
    if (!id) return undefined;
    this.#delivering.set(nodeId, id);
    return this.#setStatus(id, 'delivering');
  }

  /** Ack de entrega (hook `UserPromptSubmit` ou id visto na tela). O nó passa a processá-la. */
  confirmDelivery(id: string): Envelope {
    const m = this.#expectStatus(id, 'delivering');
    this.#delivering.delete(participantKey(m.to));
    this.#processing.set(participantKey(m.to), id);
    return this.#setStatus(id, 'delivered');
  }

  /** Entrega sem confirmação: volta para a cabeça da fila ou falha. */
  abortDelivery(id: string, requeue: boolean): Envelope {
    const m = this.#expectStatus(id, 'delivering');
    const node = participantKey(m.to);
    this.#delivering.delete(node);
    if (!requeue) return this.#setStatus(id, 'failed');
    this.#queue(node).unshift(id);
    return this.#setStatus(id, 'queued');
  }

  /** O nó terminou o turno: o que ele mandar daqui em diante não herda `hops`. */
  nodeIdle(nodeId: string): void {
    this.#processing.delete(nodeId);
  }

  /** O nó saiu: tudo que estava a caminho dele, ou esperando resposta dele, falha. */
  nodeGone(nodeId: string): Envelope[] {
    const failed: Envelope[] = [];
    for (const m of this.all()) {
      if (participantKey(m.to) !== nodeId || isTerminal(m.status, m.expects_reply)) continue;
      if (m.status === 'queued') this.#removeFromQueue(m);
      failed.push(this.#setStatus(m.id, 'failed'));
    }
    this.#delivering.delete(nodeId);
    this.#processing.delete(nodeId);
    return failed;
  }

  /** Expira mensagens com TTL vencido. Chamado periodicamente pelo daemon. */
  tick(): Envelope[] {
    const now = this.#clock.now();
    const expired: Envelope[] = [];
    for (const m of this.all()) {
      if (isTerminal(m.status, m.expects_reply)) continue;
      if (now < Date.parse(m.created_at) + m.ttl_ms) continue;
      if (m.status === 'queued') this.#removeFromQueue(m);
      if (m.status === 'delivering') this.#delivering.delete(participantKey(m.to));
      expired.push(this.#setStatus(m.id, 'expired'));
    }
    return expired;
  }

  // ───────────────────────────── restauração

  /**
   * Refaz o estado a partir das threads gravadas. Não emite eventos (tudo já está
   * em disco). Depois de ligar a persistência, chame `recoverInterrupted()`.
   */
  restore(threads: LoadedThread[]): string[] {
    const warnings: string[] = [];
    const created = new Map<string, string>();
    for (const { header, events } of threads) {
      this.#threads.set(header.id, {
        id: header.id,
        ws: header.ws,
        participants: header.participants,
        created_at: header.created_at,
      });
      if (header.participants.length === 2) {
        const key = pairKey(header.participants[0]!, header.participants[1]!);
        const prev = created.get(key);
        if (!prev || header.created_at >= prev) {
          created.set(key, header.created_at);
          this.#pairThread.set(key, header.id);
        }
      }
      for (const ev of events) {
        if (ev.t === 'msg') {
          this.#messages.set(ev.m.id, ev.m);
          this.#seq.set(ev.m.id, ev.seq);
          this.#nextSeq = Math.max(this.#nextSeq, ev.seq + 1);
        } else if (ev.t === 'status') {
          const m = this.#messages.get(ev.id);
          if (!m || !canTransition(m.status, ev.s)) {
            warnings.push(`status ignorado: ${ev.id} → ${ev.s}`);
            continue;
          }
          this.#messages.set(ev.id, transition(m, ev.s, new Date(ev.at)));
        } else {
          this.#read.add(ev.id);
        }
      }
    }
    const ordered = this.all();
    for (const m of ordered) {
      if (m.kind === 'reply' && m.corr) this.#replyOf.set(m.corr, m.id);
    }
    for (const m of ordered.filter((x) => x.status === 'queued' && x.to.kind === 'node')) {
      const q = this.#queue(participantKey(m.to));
      if (m.priority === 'interrupt') {
        const firstNormal = q.findIndex((id) => this.#messages.get(id)?.priority !== 'interrupt');
        q.splice(firstNormal < 0 ? q.length : firstNormal, 0, m.id);
      } else {
        q.push(m.id);
      }
    }
    for (const m of ordered.filter((x) => x.status === 'delivering')) {
      this.#delivering.set(participantKey(m.to), m.id);
    }
    return warnings;
  }

  /**
   * Mensagens que estavam `delivering` quando o daemon caiu: não dá para saber se
   * o agente recebeu. Marcamos `failed` em vez de reenviar, para nunca entregar
   * duas vezes; o remetente vê a falha e decide.
   */
  recoverInterrupted(): Envelope[] {
    const out: Envelope[] = [];
    for (const [node, id] of [...this.#delivering]) {
      this.#delivering.delete(node);
      out.push(this.#setStatus(id, 'failed'));
    }
    return out;
  }

  // ───────────────────────────── internos

  #queue(nodeId: string): string[] {
    let q = this.#queues.get(nodeId);
    if (!q) {
      q = [];
      this.#queues.set(nodeId, q);
    }
    return q;
  }

  #removeFromQueue(m: Envelope): void {
    const q = this.#queues.get(participantKey(m.to));
    const i = q?.indexOf(m.id) ?? -1;
    if (q && i >= 0) q.splice(i, 1);
  }

  #underRate(nodeId: string, now: number): boolean {
    const recent = (this.#sentAt.get(nodeId) ?? []).filter((t) => t > now - this.#rate.windowMs);
    this.#sentAt.set(nodeId, recent);
    return recent.length < this.#rate.max;
  }

  #createThread(ws: string, participants: string[], now: number): string {
    const info: ThreadInfo = {
      id: newId('thread', now),
      ws,
      participants: [...new Set(participants)],
      created_at: new Date(now).toISOString(),
    };
    this.#threads.set(info.id, info);
    if (info.participants.length === 2) this.#pairThread.set(pairKey(info.participants[0]!, info.participants[1]!), info.id);
    this.#emit({ type: 'thread', thread: info });
    return info.id;
  }

  #store(m: Envelope): void {
    const seq = this.#nextSeq++;
    this.#messages.set(m.id, m);
    this.#seq.set(m.id, seq);
    this.#emit({ type: 'message', seq, message: m });
  }

  #setStatus(id: string, s: MessageStatus): Envelope {
    const at = new Date(this.#clock.now());
    const m = transition(this.#messages.get(id)!, s, at);
    this.#messages.set(id, m);
    this.#emit({ type: 'status', message: m, status: s, at: at.toISOString() });
    if (m.kind === 'ask' && isTerminal(s, true)) {
      for (const w of [...(this.#waiters.get(id) ?? [])]) w.settle(false);
    }
    return m;
  }

  #expectStatus(id: string, s: MessageStatus): Envelope {
    const m = this.#messages.get(id);
    if (!m) throw new BusError('not_found', `mensagem inexistente: ${id}`);
    if (m.status !== s) throw new BusError('invalid_state', `${id} está ${m.status}, esperado ${s}`);
    return m;
  }

  /** Entrega por pull (CLI que esperava, `inbox read`): tira da fila, marca entregue e lida. */
  #consume(id: string): void {
    const m = this.#messages.get(id)!;
    if (m.status === 'queued') {
      this.#removeFromQueue(m);
      this.#setStatus(id, 'delivering');
      this.#setStatus(id, 'delivered');
    }
    this.#markRead(id, participantKey(m.to));
  }

  #markRead(id: string, reader: string): void {
    if (this.#read.has(id)) return;
    this.#read.add(id);
    const at = new Date(this.#clock.now()).toISOString();
    this.#emit({ type: 'read', message: this.#messages.get(id)!, reader, at });
  }

  #notifyInbox(reader: string): void {
    for (const fn of [...(this.#inboxWaiters.get(reader) ?? [])]) fn();
  }

  #emit(e: BusEvent): void {
    for (const l of this.#listeners) l(e);
  }
}
