import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { RpcErrorCode, type Sender } from '@regente/protocol';
import { afterEach, describe, expect, it } from 'vitest';
import { MessageBus, type BusOptions } from './bus.ts';
import { StaticDirectory } from './directory.ts';
import { BusError } from './errors.ts';
import { openBus } from './persist.ts';
import { FakeClock, OTHER_WS, WS, node } from './test-helpers.ts';

const LIDER = node('Líder');
const DEV = node('Dev');
const REV = node('Revisor');
const QA = node('QA');
const FORA = node('Dev', OTHER_WS);
const HUMAN: Sender = { kind: 'human', name: 'Você' };

function setup(opts: Partial<BusOptions> = {}, dirOpts: { requireConnections?: boolean } = {}) {
  const clock = new FakeClock();
  const directory = new StaticDirectory(dirOpts).add(LIDER).add(DEV).add(REV).add(QA).add(FORA);
  const bus = new MessageBus({ directory, clock, ...opts });
  return { bus, clock, directory };
}

/** Entrega completa como a máquina de estados fará: tira da fila e confirma. */
function deliver(bus: MessageBus, nodeId: string) {
  const m = bus.beginDelivery(nodeId);
  if (!m) throw new Error('fila vazia');
  return bus.confirmDelivery(m.id);
}

function busError(fn: () => unknown): BusError {
  try {
    fn();
  } catch (e) {
    if (e instanceof BusError) return e;
    throw e;
  }
  throw new Error('esperava BusError');
}

describe('envio e endereçamento', () => {
  it('enfileira por destino em ordem FIFO e reaproveita a thread do par', () => {
    const { bus } = setup();
    const a = bus.send({ kind: 'ask', from: LIDER, to: 'Dev', text: 'um' });
    const b = bus.send({ kind: 'say', from: LIDER, to: 'dev', text: 'dois' });
    const c = bus.send({ kind: 'ask', from: REV, to: DEV.node, text: 'três' });
    expect(bus.queueOf(DEV.node)).toEqual([a.id, b.id, c.id]);
    expect(b.thread).toBe(a.thread);
    expect(c.thread).not.toBe(a.thread);
    expect(bus.thread(a.thread)).toMatchObject({ ws: WS, participants: [LIDER.node, DEV.node] });
    expect(a).toMatchObject({ status: 'queued', hops: 1, max_hops: 4, to: DEV });
  });

  it('resolve Nome@workspace e recusa alvos inválidos com o código certo', () => {
    const { bus, directory } = setup();
    expect(bus.send({ kind: 'say', from: LIDER, to: `Dev@${OTHER_WS}`, text: 'oi' }).to).toEqual(FORA);

    const cases: Array<[() => unknown, string, number]> = [
      [() => bus.send({ kind: 'ask', from: LIDER, to: 'Ninguém', text: 'x' }), 'not_found', RpcErrorCode.NOT_FOUND],
      [() => bus.send({ kind: 'ask', from: HUMAN, to: 'Dev', text: 'x' }), 'ambiguous', RpcErrorCode.NOT_FOUND],
      [() => bus.send({ kind: 'ask', from: LIDER, to: 'Líder', text: 'x' }), 'self', RpcErrorCode.REJECTED],
      [
        () => bus.send({ kind: 'ask', from: LIDER, to: 'Dev', text: 'x', thread: 't_01M8A0EJNSY0JE0WVY63VN5KBV' }),
        'thread_not_found',
        RpcErrorCode.NOT_FOUND,
      ],
    ];
    for (const [fn, reason, code] of cases) {
      const e = busError(fn);
      expect([e.reason, e.code]).toEqual([reason, code]);
    }
    directory.setAlive(QA.node, false);
    expect(busError(() => bus.send({ kind: 'ask', from: LIDER, to: 'QA', text: 'x' })).code).toBe(RpcErrorCode.GONE);
  });

  it('com conexões obrigatórias, nó sem conexão não é alcançável (o humano é)', () => {
    const { bus, directory } = setup({}, { requireConnections: true });
    expect(busError(() => bus.send({ kind: 'ask', from: LIDER, to: 'Dev', text: 'x' })).reason).toBe('not_connected');
    directory.connect(DEV.node, LIDER.node);
    expect(bus.send({ kind: 'ask', from: LIDER, to: 'Dev', text: 'x' }).status).toBe('queued');
    expect(bus.send({ kind: 'say', from: HUMAN, to: 'Revisor', text: 'x' }).status).toBe('queued');
  });

  it('interrupt fura a fila, atrás de outros interrupts', () => {
    const { bus } = setup();
    const n1 = bus.send({ kind: 'say', from: LIDER, to: 'Dev', text: 'n1' });
    const i1 = bus.send({ kind: 'say', from: LIDER, to: 'Dev', text: 'i1', priority: 'interrupt' });
    const i2 = bus.send({ kind: 'ask', from: REV, to: 'Dev', text: 'i2', priority: 'interrupt' });
    expect(bus.queueOf(DEV.node)).toEqual([i1.id, i2.id, n1.id]);
  });

  it('recusa fila cheia e excesso de envios; replies não contam no limite', () => {
    const { bus, clock } = setup({ maxQueue: 2, rateLimit: { max: 3, windowMs: 1000 } });
    bus.send({ kind: 'say', from: LIDER, to: 'Dev', text: '1' });
    bus.send({ kind: 'say', from: LIDER, to: 'Dev', text: '2' });
    expect(busError(() => bus.send({ kind: 'say', from: LIDER, to: 'Dev', text: '3' })).reason).toBe('queue_full');

    const q = bus.send({ kind: 'ask', from: REV, to: 'Líder', text: 'q' });
    bus.send({ kind: 'say', from: LIDER, to: 'Revisor', text: '3' });
    expect(busError(() => bus.send({ kind: 'say', from: LIDER, to: 'QA', text: '4' })).reason).toBe('rate_limit');
    expect(bus.reply({ from: LIDER, corr: q.id, text: 'ok' }).kind).toBe('reply');
    clock.advance(1001);
    expect(bus.send({ kind: 'say', from: LIDER, to: 'QA', text: '4' }).status).toBe('queued');
  });
});

describe('entrega, resposta e espera', () => {
  it('ciclo completo: entrega, ack, reply correlacionado e espera do chamador', async () => {
    const { bus } = setup();
    const ask = bus.send({ kind: 'ask', from: LIDER, to: 'Dev', text: 'rode os testes' });
    const waiting = bus.wait(ask.id, 60_000, LIDER);

    const d = bus.beginDelivery(DEV.node)!;
    expect(d).toMatchObject({ id: ask.id, status: 'delivering' });
    expect(busError(() => bus.beginDelivery(DEV.node)).reason).toBe('invalid_state');
    bus.confirmDelivery(ask.id);
    expect(bus.processingOf(DEV.node)?.id).toBe(ask.id);

    const r = bus.reply({ from: DEV, corr: ask.id, text: '42 testes ok' });
    const res = await waiting;
    expect(res).toMatchObject({ id: ask.id, status: 'replied', timedOut: false });
    expect(res.reply).toEqual({ id: r.id, from: DEV, text: '42 testes ok', reply_status: 'ok', inferred: false });
    // Quem esperava consumiu a resposta: ela não será injetada no terminal do Líder.
    expect(bus.get(r.id)!.status).toBe('delivered');
    expect(bus.queueOf(LIDER.node)).toEqual([]);
    expect(bus.get(ask.id)!.status_history.map((h) => h.s)).toEqual(['queued', 'delivering', 'delivered', 'replied']);
  });

  it('timeout do chamador não mata a mensagem; a resposta tardia fica na fila e pode ser esperada de novo', async () => {
    const { bus, clock } = setup();
    const ask = bus.send({ kind: 'ask', from: LIDER, to: 'Dev', text: 'demorado' });
    const first = bus.wait(ask.id, 5000);
    deliver(bus, DEV.node);
    clock.advance(5000);
    expect(await first).toMatchObject({ status: 'delivered', timedOut: true, reply: null });

    const r = bus.reply({ from: DEV, corr: ask.id, text: 'enfim' });
    expect(bus.queueOf(LIDER.node)).toEqual([r.id]);
    expect((await bus.wait(ask.id, 5000)).reply?.text).toBe('enfim');
    expect(bus.queueOf(LIDER.node)).toEqual([]);
  });

  it('reply antes do ack avança o ask; resposta não pode vir de outro nó nem duas vezes', () => {
    const { bus } = setup();
    const ask = bus.send({ kind: 'ask', from: LIDER, to: 'Dev', text: 'x' });
    expect(busError(() => bus.reply({ from: REV, corr: ask.id, text: 'eu' })).code).toBe(RpcErrorCode.FORBIDDEN);
    bus.reply({ from: DEV, corr: ask.id, text: 'já' });
    expect(bus.get(ask.id)!.status_history.map((h) => h.s)).toEqual(['queued', 'delivering', 'delivered', 'replied']);
    expect(bus.queueOf(DEV.node)).toEqual([]);
    expect(busError(() => bus.reply({ from: DEV, corr: ask.id, text: 'de novo' })).reason).toBe('already_replied');

    const say = bus.send({ kind: 'say', from: LIDER, to: 'Dev', text: 'fyi' });
    expect(busError(() => bus.reply({ from: DEV, corr: say.id, text: '?' })).reason).toBe('not_an_ask');
  });

  it('reply inferida e com status de erro são guardadas como tal', async () => {
    const { bus } = setup();
    const ask = bus.send({ kind: 'ask', from: LIDER, to: 'Dev', text: 'x' });
    deliver(bus, DEV.node);
    bus.reply({ from: DEV, corr: ask.id, text: 'falhou', status: 'error', inferred: true });
    expect((await bus.wait(ask.id, 0)).reply).toMatchObject({ reply_status: 'error', inferred: true });
  });

  it('entrega sem ack volta para a cabeça da fila ou falha', () => {
    const { bus } = setup();
    const a = bus.send({ kind: 'say', from: LIDER, to: 'Dev', text: 'a' });
    const b = bus.send({ kind: 'say', from: LIDER, to: 'Dev', text: 'b' });
    bus.beginDelivery(DEV.node);
    bus.abortDelivery(a.id, true);
    expect(bus.queueOf(DEV.node)).toEqual([a.id, b.id]);
    bus.beginDelivery(DEV.node);
    expect(bus.abortDelivery(a.id, false).status).toBe('failed');
    expect(bus.queueOf(DEV.node)).toEqual([b.id]);
  });

  it('a pergunta do humano recebe a resposta direto no painel', async () => {
    const { bus } = setup();
    const ask = bus.send({ kind: 'ask', from: HUMAN, to: 'Revisor', text: 'como está?' });
    deliver(bus, REV.node);
    const r = bus.reply({ from: REV, corr: ask.id, text: 'bem' });
    expect(r).toMatchObject({ to: HUMAN, status: 'delivered' });
    expect(bus.inbox('user')).toHaveLength(1);
    expect((await bus.wait(ask.id, 0, HUMAN)).reply?.text).toBe('bem');
  });

  it('só o remetente espera ou cancela; cancelar só enquanto está na fila', () => {
    const { bus } = setup();
    const ask = bus.send({ kind: 'ask', from: LIDER, to: 'Dev', text: 'x' });
    return expect(bus.wait(ask.id, 10, REV)).rejects.toMatchObject({ reason: 'forbidden' }).then(() => {
      expect(busError(() => bus.cancel(ask.id, REV)).reason).toBe('forbidden');
      expect(bus.cancel(ask.id, LIDER).status).toBe('cancelled');
      expect(bus.queueOf(DEV.node)).toEqual([]);
      const b = bus.send({ kind: 'ask', from: LIDER, to: 'Dev', text: 'y' });
      deliver(bus, DEV.node);
      expect(busError(() => bus.cancel(b.id, LIDER)).reason).toBe('not_cancellable');
    });
  });
});

describe('saltos, TTL e nós que saem', () => {
  it('ask feito enquanto processa outra mensagem herda hops+1 até max_hops', () => {
    const { bus } = setup();
    const chain = [LIDER, DEV, REV, QA, LIDER];
    let prev = bus.send({ kind: 'ask', from: HUMAN, to: 'Líder', text: 'começa' });
    deliver(bus, LIDER.node);
    for (let i = 0; i < 3; i++) {
      const from = chain[i]!;
      const to = chain[i + 1]!;
      const m = bus.send({ kind: 'ask', from, to: to.name, text: `salto ${i + 2}` });
      expect(m.hops).toBe(prev.hops + 1);
      deliver(bus, to.node);
      prev = m;
    }
    expect(prev.hops).toBe(4);
    const e = busError(() => bus.send({ kind: 'ask', from: QA, to: 'Líder', text: 'quinto' }));
    expect([e.reason, e.code]).toEqual(['max_hops', RpcErrorCode.REJECTED]);

    // Depois do fim do turno, um envio novo começa do zero.
    bus.nodeIdle(QA.node);
    expect(bus.send({ kind: 'ask', from: QA, to: 'Líder', text: 'novo assunto' }).hops).toBe(1);
  });

  it('TTL vencido expira o que está pendente e acorda quem espera', async () => {
    const { bus, clock } = setup();
    const queued = bus.send({ kind: 'say', from: LIDER, to: 'Dev', text: 'a', ttlMs: 1000 });
    const ask = bus.send({ kind: 'ask', from: REV, to: 'QA', text: 'b', ttlMs: 2000 });
    deliver(bus, QA.node);
    const waiting = bus.wait(ask.id, 60_000);
    clock.advance(1000);
    expect(bus.tick().map((m) => m.id)).toEqual([queued.id]);
    expect(bus.queueOf(DEV.node)).toEqual([]);
    clock.advance(1000);
    bus.tick();
    expect(await waiting).toMatchObject({ status: 'expired', reply: null, timedOut: false });
    expect(busError(() => bus.reply({ from: QA, corr: ask.id, text: 'tarde' })).reason).toBe('closed');
  });

  it('nó que sai: mensagens pendentes para ele falham e quem espera é acordado', async () => {
    const { bus } = setup();
    const a = bus.send({ kind: 'ask', from: LIDER, to: 'Dev', text: 'a' });
    const b = bus.send({ kind: 'say', from: REV, to: 'Dev', text: 'b' });
    deliver(bus, DEV.node);
    const waiting = bus.wait(a.id, 60_000);
    const failed = bus.nodeGone(DEV.node).map((m) => m.id);
    expect(failed.sort()).toEqual([a.id, b.id].sort());
    expect(await waiting).toMatchObject({ status: 'failed' });
    expect(bus.queueOf(DEV.node)).toEqual([]);
  });
});

describe('caixa de entrada', () => {
  it('lista da mais nova para a mais antiga e marca lidas', () => {
    const { bus } = setup();
    const a = bus.send({ kind: 'say', from: LIDER, to: 'Dev', text: 'primeira\nlinha' });
    const b = bus.send({ kind: 'ask', from: REV, to: 'Dev', text: 'segunda' });
    expect(bus.inbox(DEV.node).map((s) => [s.id, s.unread, s.preview])).toEqual([
      [b.id, true, 'segunda'],
      [a.id, true, 'primeira linha'],
    ]);
    deliver(bus, DEV.node);
    bus.read(DEV.node, a.id);
    expect(bus.inbox(DEV.node, { unreadOnly: true }).map((s) => s.id)).toEqual([b.id]);
    expect(busError(() => bus.read(LIDER.node, b.id)).reason).toBe('forbidden');
  });

  it('ler uma mensagem ainda na fila a consome (entrega por pull, sem injeção depois)', () => {
    const { bus } = setup();
    const a = bus.send({ kind: 'ask', from: LIDER, to: 'Dev', text: 'pull' });
    expect(bus.read(DEV.node, a.id).status).toBe('delivered');
    expect(bus.queueOf(DEV.node)).toEqual([]);
  });

  it('inboxWait devolve a não lida mais antiga, espera a próxima ou dá null no timeout', async () => {
    const { bus, clock } = setup();
    const early = bus.inboxWait(DEV.node, 1000);
    const m = bus.send({ kind: 'say', from: LIDER, to: 'Dev', text: 'chegou' });
    expect((await early)?.id).toBe(m.id);
    const late = bus.inboxWait(DEV.node, 1000);
    clock.advance(1000);
    expect(await late).toBeNull();
  });
});

describe('persistência em JSONL', () => {
  let root: string | undefined;
  afterEach(() => {
    if (root) rmSync(root, { recursive: true, force: true });
    root = undefined;
  });

  function open(clock: FakeClock) {
    const directory = new StaticDirectory().add(LIDER).add(DEV).add(REV).add(QA);
    return openBus(root!, { directory, clock });
  }

  it('reabre com os mesmos estados, filas, lidas e threads; entrega interrompida vira failed', async () => {
    root = mkdtempSync(join(tmpdir(), 'regente-bus-'));
    const clock = new FakeClock();
    const first = open(clock).bus;
    const replied = first.send({ kind: 'ask', from: LIDER, to: 'Dev', text: 'a' });
    const waitingReply = first.send({ kind: 'ask', from: LIDER, to: 'Dev', text: 'b' });
    const queued = first.send({ kind: 'say', from: REV, to: 'Dev', text: 'c' });
    deliver(first, DEV.node);
    const r = first.reply({ from: DEV, corr: replied.id, text: 'feito' });
    deliver(first, DEV.node);
    first.read(DEV.node, waitingReply.id);
    const interrupted = first.send({ kind: 'say', from: DEV, to: 'QA', text: 'd' });
    first.beginDelivery(QA.node);

    const files = readdirSync(join(root, 'workspaces', WS, 'threads'));
    expect(files).toHaveLength(3);
    const lines = readFileSync(join(root, 'workspaces', WS, 'threads', `${replied.thread}.jsonl`), 'utf8');
    expect(lines.split('\n')[0]).toContain('"t":"thread"');

    const second = open(clock);
    expect(second.warnings).toEqual([]);
    expect(second.interrupted.map((m) => m.id)).toEqual([interrupted.id]);
    const bus = second.bus;
    expect(bus.get(replied.id)!.status).toBe('replied');
    expect(bus.get(waitingReply.id)!.status).toBe('delivered');
    expect(bus.get(interrupted.id)!.status).toBe('failed');
    expect(bus.queueOf(DEV.node)).toEqual([queued.id]);
    expect(bus.queueOf(LIDER.node)).toEqual([r.id]);
    expect(bus.replyTo(replied.id)?.id).toBe(r.id);
    expect(bus.inbox(DEV.node, { unreadOnly: true }).map((s) => s.id).sort()).toEqual([replied.id, queued.id].sort());

    // A thread do par continua a mesma e a numeração segue depois da última.
    expect(bus.send({ kind: 'say', from: LIDER, to: 'Dev', text: 'e' }).thread).toBe(replied.thread);
    // O ask que esperava resposta continua aceitando o reply depois do reinício.
    const waiting = bus.wait(waitingReply.id, 60_000);
    bus.reply({ from: DEV, corr: waitingReply.id, text: 'depois do reinício' });
    expect((await waiting).reply?.text).toBe('depois do reinício');

    // Uma terceira abertura vê também o que a segunda gravou.
    expect(open(clock).bus.get(interrupted.id)!.status).toBe('failed');
  });
});

describe('ligação "um manda e o outro obedece" (H20)', () => {
  it('quem segue pergunta e responde, mas não manda aviso ao líder; o líder manda tudo', () => {
    const { bus, directory } = setup({}, { requireConnections: true });
    directory.connect(LIDER.node, DEV.node);
    expect(directory.setLead(LIDER.node, DEV.node, LIDER.node)).toBe(true);
    expect(directory.lead(DEV.node, LIDER.node)).toBe(LIDER.node);
    expect(directory.links()).toEqual([{ a: [LIDER.node, DEV.node].sort()[0], b: [LIDER.node, DEV.node].sort()[1], lead: LIDER.node }]);

    // O líder manda ordens e avisos.
    const order = bus.send({ kind: 'ask', from: LIDER, to: 'Dev', text: 'rode os testes' });
    bus.send({ kind: 'say', from: LIDER, to: 'Dev', text: 'e depois o lint' });
    // O seguidor responde a ordem e pode tirar dúvida; aviso ao líder é recusado.
    deliver(bus, DEV.node);
    expect(bus.reply({ from: DEV, corr: order.id, text: 'passou' }).kind).toBe('reply');
    expect(bus.send({ kind: 'ask', from: DEV, to: 'Líder', text: 'qual pasta?' }).kind).toBe('ask');
    const e = busError(() => bus.send({ kind: 'say', from: DEV, to: 'Líder', text: 'faça isso' }));
    expect(e.reason).toBe('forbidden');
    expect(e.code).toBe(RpcErrorCode.FORBIDDEN);

    // Conversa livre de novo: o aviso passa.
    expect(directory.setLead(LIDER.node, DEV.node, null)).toBe(true);
    expect(bus.send({ kind: 'say', from: DEV, to: 'Líder', text: 'pronto' }).kind).toBe('say');
  });

  it('o líder tem de ser um dos dois, só em par ligado, e desligar esquece o modo', () => {
    const { directory } = setup({}, { requireConnections: true });
    expect(directory.setLead(LIDER.node, DEV.node, LIDER.node)).toBe(false);
    directory.connect(LIDER.node, DEV.node);
    expect(() => directory.setLead(LIDER.node, DEV.node, REV.node)).toThrow();
    directory.setLead(LIDER.node, DEV.node, DEV.node);
    expect(directory.setLead(LIDER.node, DEV.node, DEV.node)).toBe(false);
    directory.disconnect(LIDER.node, DEV.node);
    directory.connect(LIDER.node, DEV.node);
    expect(directory.lead(LIDER.node, DEV.node)).toBeNull();
  });
});
