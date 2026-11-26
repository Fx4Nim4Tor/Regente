import { describe, expect, it } from 'vitest';
import { NODE_H, NODE_W, occlusion, type CanvasNode } from './canvas-layout.ts';

const node = (id: string, x: number, y: number, selected = false): CanvasNode => ({ id, position: { x, y }, width: NODE_W, height: NODE_H, selected });

describe('recorte dos terminais sob nós da frente', () => {
  it('nós separados: sem recorte, ordem do array', () => {
    const s = occlusion([node('a', 0, 0), node('b', 1000, 0)], 1);
    expect(s.get('a')).toEqual({ z: 1, clip: undefined });
    expect(s.get('b')).toEqual({ z: 2, clip: undefined });
  });

  it('o de trás ganha um buraco onde o da frente o cobre, na escala do zoom', () => {
    const s = occlusion([node('a', 0, 0), node('b', 100, 100)], 0.5);
    // corpo de a: y de 34 a 332 (360 − 28); b cobre x ≥ 100 e y ≥ 100, menos 8 de margem (bolinhas de ligação)
    expect(s.get('a')?.clip).toBe('path(evenodd, "M0 0H280V149H0Z M46 29H280V149H46Z")');
    expect(s.get('b')?.clip).toBeUndefined();
  });

  it('o selecionado vai para a frente e quem fica atrás é recortado, com a margem do contorno', () => {
    const s = occlusion([node('a', 0, 0, true), node('b', 100, 100)], 1);
    expect(s.get('a')?.z).toBeGreaterThan(s.get('b')!.z);
    expect(s.get('a')?.clip).toBeUndefined();
    // corpo de b começa em (100, 134); a vai até (560, 360) + 8 de margem
    expect(s.get('b')?.clip).toBe('path(evenodd, "M0 0H560V298H0Z M0 0H468V234H0Z")');
  });
});
