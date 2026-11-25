import { describe, expect, it } from 'vitest';
import { MessageId, NodeId, NodeName, idTime, newId, ulid } from './ids.ts';

describe('ulid / newId', () => {
  it('gera 26 caracteres Crockford com prefixo', () => {
    const id = newId('message');
    expect(id).toMatch(/^m_[0-9A-HJKMNP-TV-Z]{26}$/);
    expect(MessageId.safeParse(id).success).toBe(true);
  });

  it('codifica o tempo e é ordenável', () => {
    const a = newId('message', 1_700_000_000_000);
    const b = newId('message', 1_700_000_000_001);
    expect(idTime(a)).toBe(1_700_000_000_000);
    expect(a.slice(0, 12) < b.slice(0, 12)).toBe(true);
  });

  it('é determinístico com tempo e aleatoriedade injetados', () => {
    const zeros = (n: number) => new Uint8Array(n);
    expect(ulid(0, zeros)).toBe('0'.repeat(26));
  });

  it('não repete em 10 mil gerações', () => {
    const ids = new Set(Array.from({ length: 10_000 }, () => newId('node')));
    expect(ids.size).toBe(10_000);
  });

  it('rejeita prefixo errado e timestamp fora do intervalo', () => {
    expect(NodeId.safeParse(newId('message')).success).toBe(false);
    expect(() => ulid(-1)).toThrow(RangeError);
    expect(() => ulid(2 ** 48)).toThrow(RangeError);
  });
});

describe('NodeName', () => {
  it.each(['Líder', 'Dev 2', 'revisor-api', 'QA.bot'])('aceita %s', (n) => {
    expect(NodeName.safeParse(n).success).toBe(true);
  });

  it.each([
    ['vazio', ''],
    ['com @', 'Dev@WS'],
    ['com colchete', 'Dev]'],
    ['com aspas', 'a"b'],
    ['com =', 'a=b'],
    ['com ESC', 'a\x1bb'],
    ['com quebra de linha', 'a\nb'],
    ['com bidi', 'a‮b'],
    ['reservado', 'User'],
    ['longo demais', 'x'.repeat(41)],
  ])('rejeita nome %s', (_label, n) => {
    expect(NodeName.safeParse(n).success).toBe(false);
  });
});
