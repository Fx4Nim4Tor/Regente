import { describe, expect, it } from 'vitest';
import { ARRANGE_GAP, arrange, type ArrangeItem } from './arrange.ts';

const term = (id: string, x: number, y: number, w = 560, h = 360): ArrangeItem => ({ id, kind: 'terminal', x, y, w, h });
const note = (id: string, x: number, y: number): ArrangeItem => ({ id, kind: 'note', x, y, w: 280, h: 240 });

const overlaps = (items: ArrangeItem[], pos: Map<string, { x: number; y: number }>) => {
  const r = items.map((i) => ({ ...i, ...pos.get(i.id)! }));
  return r.some((a, i) => r.some((b, j) => i < j && a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h));
};

describe('Organizar', () => {
  it('agentes em grade na ordem de leitura, a partir do canto do primeiro nó, sem sobrepor', () => {
    const items = [term('c', 900, 500), term('a', 100, 50), term('b', 3000, 60, 700, 500), term('d', 40, 2000)];
    const pos = arrange(items);
    // 4 agentes → 2 colunas; ordem: a (y 50), b (y 60), c, d.
    expect(pos.get('a')).toEqual({ x: 40, y: 50 });
    expect(pos.get('b')).toEqual({ x: 40 + 560 + ARRANGE_GAP, y: 50 });
    // A fileira 1 tem a altura do maior (b: 500); a coluna 0 tem a largura do maior dela (560).
    expect(pos.get('c')).toEqual({ x: 40, y: 50 + 500 + ARRANGE_GAP });
    expect(pos.get('d')).toEqual({ x: 40 + 560 + ARRANGE_GAP, y: 50 + 500 + ARRANGE_GAP });
    expect(overlaps(items, pos)).toBe(false);
  });

  it('notas numa coluna à direita, as ligadas na ordem dos agentes', () => {
    const items = [term('a', 0, 0), term('b', 700, 0), note('solta', 0, 900), note('do-b', 50, 800), note('do-a', 400, 1200)];
    const pos = arrange(items, [
      ['b', 'do-b'],
      ['do-a', 'a'],
    ]);
    const x = 2 * 560 + 2 * ARRANGE_GAP;
    expect(pos.get('do-a')).toEqual({ x, y: 0 });
    expect(pos.get('do-b')).toEqual({ x, y: 240 + 32 });
    expect(pos.get('solta')).toEqual({ x, y: 2 * (240 + 32) });
    expect(overlaps(items, pos)).toBe(false);
  });

  it('nada para arrumar; só notas', () => {
    expect(arrange([]).size).toBe(0);
    expect(arrange([note('n', 10, 20)]).get('n')).toEqual({ x: 10, y: 20 });
  });
});
