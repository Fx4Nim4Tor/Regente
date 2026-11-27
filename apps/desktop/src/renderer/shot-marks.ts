/**
 * Marcas do editor de print (H10), sem DOM: o caminho de cada uma (o mesmo na tela, em SVG, e na
 * imagem copiada, em canvas) e o acerto da borracha. Coordenadas da imagem.
 */
import { getStroke } from 'perfect-freehand';
import { arrowHeadPath } from '../shared/drawing.ts';

export type MarkKind = 'pen' | 'marker' | 'arrow' | 'rect' | 'text';

export interface Mark {
  id: number;
  kind: MarkKind;
  color: string;
  /** Espessura (px da imagem); no texto, o tamanho da fonte. */
  size: number;
  /** Pares x, y. Seta e retângulo: início e fim; texto: o ponto da linha de base. */
  points: number[];
  text?: string;
}

/** Marca-texto: transparente, para o print aparecer por baixo. */
export const MARKER_ALPHA = 0.4;

/** Como desenhar: contorno preenchido (traço livre e texto) ou linha. */
export function markPath(m: Mark): { d: string; mode: 'fill' | 'stroke' } {
  const p = m.points;
  if (m.kind === 'pen' || m.kind === 'marker') {
    const pairs: Array<[number, number]> = [];
    for (let i = 0; i + 1 < p.length; i += 2) pairs.push([p[i]!, p[i + 1]!]);
    const outline =
      m.kind === 'marker'
        ? getStroke(pairs, { size: m.size, thinning: 0, smoothing: 0.5, streamline: 0.4, simulatePressure: false })
        : getStroke(pairs, { size: m.size, thinning: 0.5, smoothing: 0.55, streamline: 0.45 });
    if (outline.length < 2) return { d: '', mode: 'fill' };
    const [first, ...rest] = outline;
    return { d: `M${first![0]} ${first![1]}${rest.map(([a, b]) => `L${a} ${b}`).join('')}Z`, mode: 'fill' };
  }
  const [x1 = 0, y1 = 0, x2 = 0, y2 = 0] = p;
  if (m.kind === 'arrow') return { d: `M${x1} ${y1}L${x2} ${y2}${arrowHeadPath(x1, y1, x2, y2, Math.max(14, m.size * 4))}`, mode: 'stroke' };
  if (m.kind === 'rect') {
    const [x, y, w, h] = [Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1), Math.abs(y2 - y1)];
    return { d: `M${x} ${y}H${x + w}V${y + h}H${x}Z`, mode: 'stroke' };
  }
  return { d: '', mode: 'fill' };
}

function distToSegment(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / len2));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

/** Largura aproximada de um texto (sem medir a fonte). */
export const textWidth = (m: Mark) => Math.max(1, (m.text ?? '').length) * m.size * 0.58;

/** A marca está a até `tol` do ponto? (retângulo pela borda; texto pela caixa) */
export function hitMark(m: Mark, x: number, y: number, tol: number): boolean {
  const p = m.points;
  const t = tol + m.size / 2;
  if (m.kind === 'text') {
    const [tx = 0, ty = 0] = p;
    return x >= tx - tol && x <= tx + textWidth(m) + tol && y >= ty - m.size - tol && y <= ty + tol;
  }
  let segs: number[] = p;
  if (m.kind === 'rect') {
    const [x1 = 0, y1 = 0, x2 = 0, y2 = 0] = p;
    segs = [x1, y1, x2, y1, x2, y2, x1, y2, x1, y1];
  }
  if (segs.length === 2) return Math.hypot(x - segs[0]!, y - segs[1]!) <= t;
  for (let i = 0; i + 3 < segs.length; i += 2) if (distToSegment(x, y, segs[i]!, segs[i + 1]!, segs[i + 2]!, segs[i + 3]!) <= t) return true;
  return false;
}

/** A de cima (a última) sob o ponto. */
export function pickMark(list: readonly Mark[], x: number, y: number, tol: number): number | null {
  for (let i = list.length - 1; i >= 0; i--) if (hitMark(list[i]!, x, y, tol)) return list[i]!.id;
  return null;
}

/** Fonte do texto (a mesma na tela e na cópia). */
export const markFont = (size: number) => `600 ${size}px "Segoe UI", system-ui, sans-serif`;

/** Desenha as marcas por cima da imagem, num canvas do tamanho dela (a cópia final). */
export function paintMarks(ctx: CanvasRenderingContext2D, marks: readonly Mark[]): void {
  for (const m of marks) {
    ctx.save();
    ctx.globalAlpha = m.kind === 'marker' ? MARKER_ALPHA : 1;
    ctx.fillStyle = m.color;
    ctx.strokeStyle = m.color;
    ctx.lineWidth = m.size;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (m.kind === 'text') {
      ctx.font = markFont(m.size);
      ctx.fillText(m.text ?? '', m.points[0] ?? 0, m.points[1] ?? 0);
    } else {
      const { d, mode } = markPath(m);
      if (d) {
        const path = new Path2D(d);
        if (mode === 'fill') ctx.fill(path);
        else ctx.stroke(path);
      }
    }
    ctx.restore();
  }
}
