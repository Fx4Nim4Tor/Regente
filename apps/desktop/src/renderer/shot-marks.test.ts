import { describe, expect, it } from 'vitest';
import { hitMark, markPath, pickMark, type Mark } from './shot-marks.ts';

const mark = (over: Partial<Mark>): Mark => ({ id: 1, kind: 'pen', color: '#e5484d', size: 6, points: [], ...over });

describe('marcas do print (H10)', () => {
  it('caminho: traço livre preenchido, seta e retângulo como linha', () => {
    expect(markPath(mark({ points: [0, 0, 50, 0, 100, 10] }))).toMatchObject({ mode: 'fill', d: expect.stringMatching(/^M[\d.-]+ [\d.-]+L.*Z$/) });
    const arrow = markPath(mark({ kind: 'arrow', points: [0, 0, 100, 0] }));
    expect(arrow.mode).toBe('stroke');
    expect(arrow.d.startsWith('M0 0L100 0M')).toBe(true);
    expect(markPath(mark({ kind: 'rect', points: [50, 40, 10, 10] }))).toEqual({ d: 'M10 10H50V40H10Z', mode: 'stroke' });
  });

  it('borracha: acerta perto do traço, o retângulo só pela borda, o texto pela caixa; o de cima primeiro', () => {
    const line = mark({ id: 1, kind: 'arrow', points: [0, 0, 100, 0] });
    const box = mark({ id: 2, kind: 'rect', points: [200, 200, 300, 300] });
    const text = mark({ id: 3, kind: 'text', size: 20, points: [0, 100], text: 'olá' });
    expect(hitMark(line, 50, 4, 2)).toBe(true);
    expect(hitMark(line, 50, 30, 2)).toBe(false);
    expect(hitMark(box, 250, 201, 2)).toBe(true);
    expect(hitMark(box, 250, 250, 2)).toBe(false);
    expect(hitMark(text, 10, 90, 2)).toBe(true);
    expect(hitMark(text, 200, 90, 2)).toBe(false);
    const over = mark({ id: 9, kind: 'arrow', points: [50, -20, 50, 20] });
    expect(pickMark([line, over], 50, 0, 2)).toBe(9);
    expect(pickMark([line, box], 500, 500, 2)).toBeNull();
  });
});
