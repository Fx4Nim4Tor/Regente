import { canTransition, type Envelope, type Sender } from '@regente/protocol';
import type { LoadedThread, ThreadEvent } from '@regente/storage';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { MessageBus, participantKey, type BusEvent } from './bus.ts';
import { StaticDirectory } from './directory.ts';
import { BusError } from './errors.ts';
import { FakeClock, node } from './test-helpers.ts';

/**
 * Propriedades do PLANO (seção 8.1) sobre sequências aleatórias de operações:
 * nenhuma resposta vai para o ask errado, nenhuma mensagem é entregue duas
 * vezes, a ordem FIFO por par é mantida; e o estado sobrevive à releitura do log.
 */

const NODES = [node('A'), node('B'), node('C'), node('D')];
const HUMAN: Sender = { kind: 'human', name: 'Você' };
const SENDERS: Sender[] = [...NODES, HUMAN];

type Op =
  | { op: 'send'; kind: 'ask' | 'say'; from: number; to: number; ttl: number | null }
  | { op: 'begin'; node: number }
  | { op: 'confirm'; node: number }
  | { op: 'abort'; node: number; requeue: boolean }
  | { op: 'reply'; node: number; pick: number; inferred: boolean }
  | { op: 'idle'; node: number }
  | { op: 'read'; node: number; pick: number }
  | { op: 'wait'; from: number; pick: number; timeout: number }
  | { op: 'cancel'; from: number; pick: number }
  | { op: 'gone'; node: number }
  | { op: 'time'; ms: number };

const idx = fc.integer({ min: 0, max: NODES.length - 1 });
const pick = fc.nat({ max: 20 });
const opArb: fc.Arbitrary<Op> = fc.oneof(
  {
    weight: 6,
    arbitrary: fc.record({
      op: fc.constant('send' as const),
      kind: fc.constantFrom('ask' as const, 'say' as const),
      from: fc.integer({ min: 0, max: SENDERS.length - 1 }),
      to: idx,
      ttl: fc.option(fc.integer({ min: 1, max: 5000 }), { freq: 4 }),
    }),
  },
  { weight: 4, arbitrary: fc.record({ op: fc.constant('begin' as const), node: idx }) },
  { weight: 4, arbitrary: fc.record({ op: fc.constant('confirm' as const), node: idx }) },
  { weight: 1, arbitrary: fc.record({ op: fc.constant('abort' as const), node: idx, requeue: fc.boolean() }) },
  { weight: 4, arbitrary: fc.record({ op: fc.constant('reply' as const), node: idx, pick, inferred: fc.boolean() }) },
  { weight: 2, arbitrary: fc.record({ op: fc.constant('idle' as const), node: idx }) },
  { weight: 2, arbitrary: fc.record({ op: fc.constant('read' as const), node: idx, pick }) },
  {
    weight: 2,
    arbitrary: fc.record({
      op: fc.constant('wait' as const),
      from: fc.integer({ min: 0, max: SENDERS.length - 1 }),
      pick,
      timeout: fc.integer({ min: 0, max: 3000 }),
    }),
  },
  { weight: 1, arbitrary: fc.record({ op: fc.constant('cancel' as const), from: idx, pick }) },
  { weight: 1, arbitrary: fc.record({ op: fc.constant('gone' as const), node: idx }) },
  { weight: 2, arbitrary: fc.record({ op: fc.constant('time' as const), ms: fc.integer({ min: 1, max: 3000 }) }) },
);

interface Run {
  bus: MessageBus;
  events: BusEvent[];
  /** Entregas que passaram na frente de uma mensagem mais antiga do mesmo remetente. */
  fifoViolations: string[];
}

function execute(ops: Op[]): Run {
  const clock = new FakeClock();
  const directory = new StaticDirectory();
  for (const n of NODES) directory.add(n);
  const bus = new MessageBus({ directory, clock, maxQueue: 6, rateLimit: { max: 1000, windowMs: 1000 } });
  const events: BusEvent[] = [];
  bus.onEvent((e) => events.push(e));
  const fifoViolations: string[] = [];
  const of = <T>(arr: T[], i: number): T | undefined => (arr.length ? arr[i % arr.length] : undefined);

  for (const o of ops) {
    try {
      switch (o.op) {
        case 'send': {
          const from = SENDERS[o.from]!;
          bus.send({ kind: o.kind, from, to: NODES[o.to]!.node, text: `${o.kind} ${o.from}->${o.to}`, ...(o.ttl && { ttlMs: o.ttl }) });
          break;
        }
        case 'begin': {
          const n = NODES[o.node]!.node;
          if (bus.deliveringOf(n)) break; // o daemon só injeta uma por vez
          const order = new Map(bus.all().map((x, i) => [x.id, i]));
          const queued = bus.queueOf(n).map((id) => bus.get(id)!);
          const m = bus.beginDelivery(n);
          if (!m) break;
          const older = queued.filter(
            (q) => q.id !== m.id && participantKey(q.from) === participantKey(m.from) && order.get(q.id)! < order.get(m.id)!,
          );
          if (older.length) fifoViolations.push(`${m.id} entregue antes de ${older.map((q) => q.id).join(', ')}`);
          break;
        }
        case 'confirm': {
          const m = bus.deliveringOf(NODES[o.node]!.node);
          if (m) bus.confirmDelivery(m.id);
          break;
        }
        case 'abort': {
          const m = bus.deliveringOf(NODES[o.node]!.node);
          if (m) bus.abortDelivery(m.id, o.requeue);
          break;
        }
        case 'reply': {
          const me = NODES[o.node]!;
          const open = bus.all().filter((m) => m.kind === 'ask' && participantKey(m.to) === me.node);
          const ask = of(open, o.pick);
          if (ask) bus.reply({ from: me, corr: ask.id, text: `r:${ask.id}`, inferred: o.inferred });
          break;
        }
        case 'idle':
          bus.nodeIdle(NODES[o.node]!.node);
          break;
        case 'read': {
          const n = NODES[o.node]!.node;
          const m = of(bus.inbox(n), o.pick);
          if (m) bus.read(n, m.id);
          break;
        }
        case 'wait': {
          const from = SENDERS[o.from]!;
          const mine = bus.all().filter((m) => m.kind === 'ask' && participantKey(m.from) === participantKey(from));
          const ask = of(mine, o.pick);
          if (ask) void bus.wait(ask.id, o.timeout, from);
          break;
        }
        case 'cancel': {
          const from = NODES[o.from]!;
          const ask = of(bus.all().filter((m) => participantKey(m.from) === from.node), o.pick);
          if (ask) bus.cancel(ask.id, from);
          break;
        }
        case 'gone':
          directory.setAlive(NODES[o.node]!.node, false);
          bus.nodeGone(NODES[o.node]!.node);
          break;
        case 'time':
          clock.advance(o.ms);
          bus.tick();
          break;
      }
    } catch (e) {
      // Recusas do barramento são esperadas; qualquer outro erro é bug.
      if (!(e instanceof BusError) || e.reason === 'invalid_state') throw e;
    }
  }
  return { bus, events, fifoViolations };
}

/** Converte os eventos em threads como o ThreadLog as leria do disco. */
function asLoadedThreads(events: BusEvent[]): LoadedThread[] {
  const threads = new Map<string, LoadedThread>();
  for (const e of events) {
    if (e.type === 'thread') {
      threads.set(e.thread.id, { header: { t: 'thread', schemaVersion: 1, ...e.thread }, events: [] });
      continue;
    }
    const ev: ThreadEvent =
      e.type === 'message'
        ? { t: 'msg', seq: e.seq, m: e.message }
        : e.type === 'status'
          ? { t: 'status', id: e.message.id, s: e.status, at: e.at }
          : { t: 'read', id: e.message.id, node: e.reader, at: e.at };
    threads.get(e.message.thread)!.events.push(ev);
  }
  return [...threads.values()];
}

// `size: 'large'`: sem isso o fast-check gera ~6 operações por sequência e filas
// longas quase nunca se formam (a propriedade FIFO não pegava uma fila LIFO).
const ops = fc.array(opArb, { minLength: 10, maxLength: 200, size: 'large' });
const RUNS = { numRuns: 300 };

describe('barramento: propriedades', () => {
  it('toda resposta vai para o ask certo, e no máximo uma por ask', () => {
    fc.assert(
      fc.property(ops, (seq) => {
        const { bus } = execute(seq);
        const replies = bus.all().filter((m) => m.kind === 'reply');
        const seen = new Set<string>();
        for (const r of replies) {
          const ask = bus.get(r.corr!) as Envelope;
          expect(ask.kind).toBe('ask');
          expect(participantKey(r.from)).toBe(participantKey(ask.to));
          expect(participantKey(r.to)).toBe(participantKey(ask.from));
          expect(r.thread).toBe(ask.thread);
          expect(seen.has(ask.id)).toBe(false);
          seen.add(ask.id);
          expect(ask.status).toBe('replied');
        }
        for (const m of bus.all()) {
          if (m.kind === 'ask' && m.status === 'replied') expect(seen.has(m.id)).toBe(true);
        }
      }),
      RUNS,
    );
  });

  it('nenhuma mensagem é entregue duas vezes e todo histórico segue as transições válidas', () => {
    fc.assert(
      fc.property(ops, (seq) => {
        const { bus } = execute(seq);
        for (const m of bus.all()) {
          const h = m.status_history.map((x) => x.s);
          expect(h.filter((s) => s === 'delivered').length).toBeLessThanOrEqual(1);
          expect(h[0]).toBe('queued');
          for (let i = 1; i < h.length; i++) expect(canTransition(h[i - 1]!, h[i]!), `${h.join('→')}`).toBe(true);
          expect(h.at(-1)).toBe(m.status);
        }
      }),
      RUNS,
    );
  });

  it('FIFO por par: nada é injetado antes de uma mensagem mais antiga do mesmo remetente', () => {
    fc.assert(
      fc.property(ops, (seq) => {
        expect(execute(seq).fifoViolations).toEqual([]);
      }),
      RUNS,
    );
  });

  it('filas consistentes: só mensagens queued, do destino certo, sem repetição', () => {
    fc.assert(
      fc.property(ops, (seq) => {
        const { bus } = execute(seq);
        const inQueues = new Set<string>();
        for (const n of NODES) {
          for (const id of bus.queueOf(n.node)) {
            expect(inQueues.has(id)).toBe(false);
            inQueues.add(id);
            const m = bus.get(id)!;
            expect(m.status).toBe('queued');
            expect(participantKey(m.to)).toBe(n.node);
          }
        }
        for (const m of bus.all()) if (m.status === 'queued') expect(inQueues.has(m.id)).toBe(true);
      }),
      RUNS,
    );
  });

  it('reler o log reconstrói o mesmo estado (mensagens, filas, respostas)', () => {
    fc.assert(
      fc.property(ops, (seq) => {
        const { bus, events } = execute(seq);
        const directory = new StaticDirectory();
        for (const n of NODES) directory.add(n);
        const again = new MessageBus({ directory, clock: new FakeClock() });
        expect(again.restore(asLoadedThreads(events))).toEqual([]);
        expect(again.all()).toEqual(bus.all());
        for (const n of NODES) expect(again.queueOf(n.node)).toEqual(bus.queueOf(n.node));
        for (const m of bus.all()) {
          if (m.kind === 'ask') expect(again.replyTo(m.id)?.id).toBe(bus.replyTo(m.id)?.id);
        }
        expect(again.inbox('user')).toEqual(bus.inbox('user'));
        for (const n of NODES) expect(again.inbox(n.node)).toEqual(bus.inbox(n.node));
      }),
      RUNS,
    );
  });
});
