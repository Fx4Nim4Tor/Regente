import { describe, expect, it } from 'vitest';
import {
  Envelope,
  MessageStatus,
  canTransition,
  createEnvelope,
  isTerminal,
  transition,
  type MessageStatus as Status,
} from './envelope.ts';
import { newId } from './ids.ts';
import { DEV, LIDER, THREAD, ask } from './fixtures.ts';

describe('createEnvelope', () => {
  it('monta um ask válido em queued', () => {
    const m = ask('implemente /health');
    expect(m).toMatchObject({
      v: 1,
      kind: 'ask',
      corr: null,
      expects_reply: true,
      status: 'queued',
      hops: 1,
      max_hops: 4,
      priority: 'normal',
      inferred: false,
      body: { text: 'implemente /health', format: 'markdown', attachments: [] },
    });
    expect(m.status_history).toEqual([{ s: 'queued', at: m.created_at }]);
    expect(Envelope.safeParse(JSON.parse(JSON.stringify(m))).success).toBe(true);
  });

  it('monta um reply correlacionado', () => {
    const q = ask('oi');
    const r = createEnvelope({
      kind: 'reply',
      thread: THREAD,
      from: DEV,
      to: LIDER,
      text: 'feito',
      corr: q.id,
      replyStatus: 'ok',
    });
    expect(r).toMatchObject({ kind: 'reply', corr: q.id, reply_status: 'ok', expects_reply: false });
  });

  it('aceita o humano como remetente', () => {
    const m = createEnvelope({ kind: 'say', thread: THREAD, from: { kind: 'human', name: 'Você' }, to: DEV, text: 'oi' });
    expect(m.from.kind).toBe('human');
  });

  it('o humano só recebe reply (resposta a uma pergunta feita pelo painel)', () => {
    const human = { kind: 'human' as const, name: 'Você' };
    const q = createEnvelope({ kind: 'ask', thread: THREAD, from: human, to: DEV, text: 'status?' });
    const r = createEnvelope({ kind: 'reply', thread: THREAD, from: DEV, to: human, text: 'ok', corr: q.id, replyStatus: 'ok' });
    expect(r.to.kind).toBe('human');
    expect(() => createEnvelope({ kind: 'say', thread: THREAD, from: DEV, to: human, text: 'oi' })).toThrow(/só reply/);
  });
});

describe('regras do envelope', () => {
  const base = ask('x');
  const bad = (patch: Record<string, unknown>) => Envelope.safeParse({ ...base, ...patch }).success;

  it('reply sem corr ou sem reply_status é inválido', () => {
    expect(bad({ kind: 'reply', expects_reply: false, reply_status: 'ok' })).toBe(false);
    expect(bad({ kind: 'reply', expects_reply: false, corr: newId('message') })).toBe(false);
  });

  it('ask com corr, ou say esperando resposta, é inválido', () => {
    expect(bad({ corr: newId('message') })).toBe(false);
    expect(bad({ kind: 'say' })).toBe(false);
  });

  it('só reply pode ser inferida', () => {
    expect(bad({ inferred: true })).toBe(false);
  });

  it('hops acima de max_hops é inválido (anti-loop)', () => {
    expect(bad({ hops: 5, max_hops: 4 })).toBe(false);
    expect(bad({ max_hops: 17 })).toBe(false);
  });

  it('não envia para si mesmo', () => {
    expect(bad({ to: LIDER })).toBe(false);
  });

  it('status precisa bater com o histórico', () => {
    expect(bad({ status: 'delivered' })).toBe(false);
  });

  it('rejeita campos desconhecidos e versão errada', () => {
    expect(bad({ extra: 1 })).toBe(false);
    expect(bad({ v: 2 })).toBe(false);
  });

  it('rejeita corpo acima do limite', () => {
    expect(bad({ body: { ...base.body, text: 'x'.repeat(512 * 1024 + 1) } })).toBe(false);
  });
});

describe('transições de status', () => {
  it('segue o caminho feliz de um ask', () => {
    let m = ask('x');
    for (const s of ['delivering', 'delivered', 'replied'] as const) m = transition(m, s);
    expect(m.status).toBe('replied');
    expect(m.status_history.map((e) => e.s)).toEqual(['queued', 'delivering', 'delivered', 'replied']);
    expect(Envelope.safeParse(m).success).toBe(true);
  });

  it('permite reenfileirar uma entrega abortada', () => {
    expect(canTransition('delivering', 'queued')).toBe(true);
  });

  it('recusa pular etapas ou sair de estado final', () => {
    expect(() => transition(ask('x'), 'replied')).toThrow(/transição inválida/);
    expect(canTransition('replied', 'queued')).toBe(false);
  });

  it('estados finais não têm saída', () => {
    const finals: Status[] = ['replied', 'expired', 'failed', 'cancelled', 'rejected'];
    for (const from of finals) {
      for (const to of MessageStatus.options) expect(canTransition(from, to)).toBe(false);
      expect(isTerminal(from, true)).toBe(true);
    }
  });

  it('delivered é final só para mensagens sem resposta', () => {
    expect(isTerminal('delivered', false)).toBe(true);
    expect(isTerminal('delivered', true)).toBe(false);
  });
});
