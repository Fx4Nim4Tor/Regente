import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PtyBatcher } from './pty-batch.ts';

describe('PtyBatcher', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  function batcher(opts: { delayMs?: number; maxBytes?: number } = {}) {
    const sent: Array<[string, string]> = [];
    const b = new PtyBatcher((node, data) => sent.push([node, data]), opts);
    return { b, sent };
  }

  it('junta os pedaços de cada nó e manda depois de um quadro, na ordem', () => {
    const { b, sent } = batcher();
    b.push('a', 'x1');
    b.push('b', 'y1');
    b.push('a', 'x2');
    b.push('a', 'x3');
    expect(sent).toEqual([]);
    vi.advanceTimersByTime(15);
    expect(sent).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(sent).toEqual([
      ['a', 'x1x2x3'],
      ['b', 'y1'],
    ]);
    // Um lote só por quadro: nada mais a mandar.
    vi.advanceTimersByTime(100);
    expect(sent).toHaveLength(2);
  });

  it('manda na hora quando o lote de um nó passa do limite', () => {
    const { b, sent } = batcher({ maxBytes: 10 });
    b.push('b', 'outro');
    b.push('a', '12345');
    b.push('a', '67890');
    expect(sent).toEqual([['a', '1234567890']]);
    vi.advanceTimersByTime(16);
    expect(sent).toEqual([
      ['a', '1234567890'],
      ['b', 'outro'],
    ]);
  });

  it('flush manda tudo agora (antes de outra mensagem) e cancela o relógio', () => {
    const { b, sent } = batcher();
    b.push('a', 'x');
    b.flush();
    expect(sent).toEqual([['a', 'x']]);
    vi.advanceTimersByTime(16);
    expect(sent).toHaveLength(1);
    b.push('a', 'y');
    vi.advanceTimersByTime(16);
    expect(sent).toEqual([
      ['a', 'x'],
      ['a', 'y'],
    ]);
  });

  it('dispose descarta o que esperava e ignora o resto', () => {
    const { b, sent } = batcher();
    b.push('a', 'x');
    b.dispose();
    b.push('a', 'y');
    vi.advanceTimersByTime(100);
    expect(sent).toEqual([]);
    expect(vi.getTimerCount()).toBe(0);
  });
});
