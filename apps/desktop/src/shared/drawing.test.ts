import type { UiDrawing } from '@regente/protocol';
import { describe, expect, it } from 'vitest';
import { arrowHeadPath, drawingInBox, hitDrawing, moveDrawing, newDrawingId, pickDrawing, polylineInBox, thinPoints } from './drawing.ts';

const pen: UiDrawing = { id: 'p', kind: 'pen', points: [0, 0, 100, 0, 100, 100] };
const rect: UiDrawing = { id: 'r', kind: 'rect', points: [200, 200, 300, 260] };
const text: UiDrawing = { id: 't', kind: 'text', points: [0, 400], text: 'oi' };

describe('desenhos do canvas', () => {
  it('acerta o traço perto da linha, o retângulo só pela borda e o texto pela caixa', () => {
    expect(hitDrawing(pen, 50, 4, 6)).toBe(true);
    expect(hitDrawing(pen, 50, 30, 6)).toBe(false);
    expect(hitDrawing(rect, 250, 202, 6)).toBe(true);
    expect(hitDrawing(rect, 250, 230, 6)).toBe(false);
    expect(hitDrawing(text, 10, 390, 6)).toBe(true);
    expect(hitDrawing(text, 200, 390, 6)).toBe(false);
  });

  it('pega o de cima quando dois se cruzam', () => {
    const over: UiDrawing = { id: 'o', kind: 'arrow', points: [50, -50, 50, 50] };
    expect(pickDrawing([pen, over], 50, 0, 6)).toBe('o');
    expect(pickDrawing([pen, over], 500, 500, 6)).toBeNull();
  });

  it('retângulo de seleção pega o que encosta: linha cruzando, borda do retângulo, caixa do texto', () => {
    // Cruza o traço sem conter nenhum ponto dele.
    expect(drawingInBox(pen, { x: 40, y: -10, w: 20, h: 20 })).toBe(true);
    expect(drawingInBox(pen, { x: 10, y: 20, w: 30, h: 30 })).toBe(false);
    // Dentro do retângulo desenhado, sem tocar a borda: não pega.
    expect(drawingInBox(rect, { x: 220, y: 220, w: 20, h: 20 })).toBe(false);
    expect(drawingInBox(rect, { x: 290, y: 220, w: 20, h: 20 })).toBe(true);
    expect(drawingInBox(text, { x: 15, y: 385, w: 4, h: 4 })).toBe(true);
    expect(drawingInBox(text, { x: 100, y: 385, w: 4, h: 4 })).toBe(false);
    expect(polylineInBox([0, 0], { x: -1, y: -1, w: 2, h: 2 })).toBe(true);
    expect(moveDrawing(rect, 10, -5).points).toEqual([210, 195, 310, 255]);
  });

  it('enxuga pontos próximos, mantém o último e limita o total', () => {
    expect(thinPoints([0, 0, 0.5, 0.5, 1, 1, 10.04, 10.06], 3)).toEqual([0, 0, 10, 10.1]);
    expect(thinPoints(Array.from({ length: 100 }, (_, i) => i * 10), 1, 10)).toHaveLength(20);
  });

  it('ponta da seta termina no ponto final; ids válidos para o protocolo', () => {
    expect(arrowHeadPath(0, 0, 100, 0)).toContain('L100 0');
    expect(newDrawingId()).toMatch(/^[A-Za-z0-9_-]{1,40}$/);
  });
});
