/**
 * Geometria dos desenhos do canvas (L6), sem DOM: acertar um desenho com o mouse, a ponta
 * da seta e o enxugamento dos pontos de um traço livre. Coordenadas do canvas.
 */
import type { UiDrawing } from '@regente/protocol';

/** Tamanho do texto desenhado (px do canvas), usado no desenho e no acerto. */
export const TEXT_SIZE = 22;

function distToSegment(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / len2));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

/** O ponto (x, y) está a até `tol` do desenho? Retângulo conta só pela borda; texto, pela caixa. */
export function hitDrawing(d: UiDrawing, x: number, y: number, tol: number): boolean {
  const p = d.points;
  if (d.kind === 'text') {
    const [tx = 0, ty = 0] = p;
    const w = Math.max(1, (d.text ?? '').length) * TEXT_SIZE * 0.55;
    return x >= tx - tol && x <= tx + w + tol && y >= ty - TEXT_SIZE - tol && y <= ty + tol * 0.5 + 6;
  }
  if (d.kind === 'rect') {
    const [x1 = 0, y1 = 0, x2 = 0, y2 = 0] = p;
    const edges: Array<[number, number, number, number]> = [
      [x1, y1, x2, y1],
      [x2, y1, x2, y2],
      [x2, y2, x1, y2],
      [x1, y2, x1, y1],
    ];
    return edges.some((e) => distToSegment(x, y, ...e) <= tol);
  }
  for (let i = 0; i + 3 < p.length; i += 2) {
    if (distToSegment(x, y, p[i]!, p[i + 1]!, p[i + 2]!, p[i + 3]!) <= tol) return true;
  }
  return p.length === 2 && Math.hypot(x - p[0]!, y - p[1]!) <= tol;
}

/** O desenho de cima (o último da lista) sob o ponto, ou nulo. */
export function pickDrawing(list: readonly UiDrawing[], x: number, y: number, tol: number): string | null {
  for (let i = list.length - 1; i >= 0; i--) if (hitDrawing(list[i]!, x, y, tol)) return list[i]!.id;
  return null;
}

/** Caminho da ponta da seta (duas linhas a partir do fim). */
export function arrowHeadPath(x1: number, y1: number, x2: number, y2: number, len = 16): string {
  const a = Math.atan2(y2 - y1, x2 - x1);
  const spread = Math.PI / 7;
  const l = [x2 - len * Math.cos(a - spread), y2 - len * Math.sin(a - spread)];
  const r = [x2 - len * Math.cos(a + spread), y2 - len * Math.sin(a + spread)];
  return `M${l[0]} ${l[1]}L${x2} ${y2}L${r[0]} ${r[1]}`;
}

/**
 * Tira pontos a menos de `min` do anterior (o mouse manda muitos) e arredonda a 0,1;
 * corta em `maxPairs` pares para caber no limite do protocolo.
 */
export function thinPoints(points: readonly number[], min: number, maxPairs = 4000): number[] {
  const out: number[] = [];
  for (let i = 0; i + 1 < points.length; i += 2) {
    const x = Math.round(points[i]! * 10) / 10;
    const y = Math.round(points[i + 1]! * 10) / 10;
    const n = out.length;
    if (n >= 2 && Math.hypot(x - out[n - 2]!, y - out[n - 1]!) < min && i + 2 < points.length) continue;
    out.push(x, y);
    if (out.length >= maxPairs * 2) break;
  }
  return out;
}

export function newDrawingId(): string {
  return `d_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}
