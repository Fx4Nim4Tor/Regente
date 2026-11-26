import { NodeState, newId, type UiMessage } from '@regente/protocol';
import { describe, expect, it } from 'vitest';
import { MessageLog, STATE_LOOK, activePairs, between, describeNode, gridShape, pairKey } from './model.ts';

function msg(over: Partial<UiMessage> = {}): UiMessage {
  return {
    id: newId('message'),
    kind: 'ask',
    thread: newId('thread'),
    corr: null,
    from: 'Você',
    to: 'Líder',
    text: 'pergunte ao Dev',
    status: 'queued',
    replyStatus: null,
    inferred: false,
    hops: 1,
    at: '2026-11-26T10:00:00.000Z',
    ...over,
  };
}

describe('estados', () => {
  it('todo estado tem rótulo e cor própria', () => {
    const colors = NodeState.options.map((s) => STATE_LOOK[s].color);
    expect(new Set(colors).size).toBe(NodeState.options.length);
    for (const s of NodeState.options) expect(STATE_LOOK[s].label).not.toBe('');
  });

  it('descreve motivo e rascunho do humano', () => {
    expect(describeNode({ state: 'idle', reason: null, humanDraft: false })).toBe('ocioso');
    expect(describeNode({ state: 'waiting_input', reason: 'confiança de pasta', humanDraft: true })).toBe(
      'precisa de você · confiança de pasta · rascunho seu no prompt',
    );
  });
});

describe('gridShape', () => {
  it.each([
    [0, 1, 1],
    [1, 1, 1],
    [2, 2, 1],
    [3, 2, 2],
    [4, 2, 2],
    [5, 3, 2],
    [9, 3, 3],
    [10, 4, 3],
  ])('%i painéis → %i colunas × %i linhas', (n, cols, rows) => {
    expect(gridShape(n)).toEqual({ cols, rows });
  });

  it('sempre cabe todo mundo', () => {
    for (let n = 1; n <= 40; n++) {
      const { cols, rows } = gridShape(n);
      expect(cols * rows).toBeGreaterThanOrEqual(n);
      expect(cols).toBeGreaterThanOrEqual(rows);
    }
  });
});

describe('MessageLog', () => {
  it('a mesma mensagem com outro status atualiza, não duplica', () => {
    const log = new MessageLog();
    const m = msg();
    log.upsert(m);
    log.upsert({ ...m, status: 'replied' });
    expect(log.size).toBe(1);
    expect(log.views()[0]).toMatchObject({ status: 'replied', header: expect.stringContaining('respondida') });
  });

  it('a resposta mostra a pergunta que ela responde (correlação)', () => {
    const log = new MessageLog();
    const ask = msg({ text: 'Use o regente para perguntar ao Dev:\n ping' });
    const reply = msg({ kind: 'reply', corr: ask.id, from: 'Líder', to: 'Você', text: 'echo(4): ping', status: 'delivered', replyStatus: 'ok' });
    log.upsert(ask);
    log.upsert(reply);
    const v = log.view(reply);
    expect(v.header).toMatch(/^Líder → Você · resposta · \d\d:\d\d:\d\d$/);
    expect(v.answers).toBe('Use o regente para perguntar ao Dev: ping');
    expect(log.view(ask).answers).toBeNull();
  });

  it('resposta inferida e com erro aparecem no cabeçalho', () => {
    const log = new MessageLog();
    const v = log.view(msg({ kind: 'reply', corr: newId('message'), replyStatus: 'error', inferred: true, status: 'delivered' }));
    expect(v.header).toContain('resposta (erro), inferida da tela');
  });

  it('falhas ficam marcadas', () => {
    const log = new MessageLog();
    for (const status of ['failed', 'expired', 'rejected', 'cancelled'] as const) expect(log.view(msg({ status })).failed).toBe(true);
    for (const status of ['queued', 'delivering', 'delivered', 'replied'] as const) expect(log.view(msg({ status })).failed).toBe(false);
  });

  it('guarda só as últimas `limit` mensagens', () => {
    const log = new MessageLog(3);
    const all = [1, 2, 3, 4, 5].map((i) => msg({ text: `m${i}` }));
    for (const m of all) log.upsert(m);
    expect(log.views().map((v) => v.text)).toEqual(['m3', 'm4', 'm5']);
  });
});

describe('conexões no canvas', () => {
  const nodes = [
    { id: 'n_a', name: 'Líder' },
    { id: 'n_b', name: 'Dev' },
  ];
  const v = (over: Partial<UiMessage>) => new MessageLog().view(msg(over));

  it('pergunta em andamento entre dois nós acende o par; respondida ou do humano, não', () => {
    const open = v({ from: 'Dev', to: 'Líder', status: 'delivered' });
    const done = v({ from: 'Líder', to: 'Dev', status: 'replied' });
    const human = v({ from: 'Você', to: 'Dev', status: 'queued' });
    expect([...activePairs([open], nodes)]).toEqual([pairKey('n_b', 'n_a')]);
    expect(activePairs([done, human], nodes).size).toBe(0);
  });

  it('filtra as mensagens de um par nos dois sentidos', () => {
    const ida = v({ from: 'Líder', to: 'Dev' });
    const volta = v({ kind: 'reply', from: 'Dev', to: 'Líder' });
    const outra = v({ from: 'Você', to: 'Dev' });
    expect(between([ida, volta, outra], 'Dev', 'Líder').map((m) => m.id)).toEqual([ida.id, volta.id]);
  });
});
