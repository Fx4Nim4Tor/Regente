/** Geometria do canvas, sem DOM nem React (testável no Node). */

export const NODE_W = 560;
export const NODE_H = 360;
export const MIN_W = 320;
export const MIN_H = 200;
/** Alturas do título e do rodapé da moldura; o terminal ocupa o que sobra entre eles. */
export const HEAD_H = 34;
export const FOOT_H = 28;

export interface CanvasNode {
  id: string;
  position: { x: number; y: number };
  width?: number | undefined;
  height?: number | undefined;
  selected?: boolean | undefined;
}

/**
 * Classe dos navegadores de outro workspace (F3): continuam montados (a página segue viva para os
 * agentes), mas invisíveis e fora de seleção, enquadramento, ligações e recortes.
 */
export const OFFSTAGE = 'offstage';

/** O nó está no workspace aberto (nem escondido, nem fora do palco). */
export function onStage(n: { hidden?: boolean | undefined; className?: string | undefined }): boolean {
  return !n.hidden && n.className !== OFFSTAGE;
}

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

const nodeRect = (n: CanvasNode): Rect => ({ x: n.position.x, y: n.position.y, w: n.width ?? NODE_W, h: n.height ?? NODE_H });
const grow = (r: Rect, m: number): Rect => ({ x: r.x - m, y: r.y - m, w: r.w + 2 * m, h: r.h + 2 * m });
/**
 * O que um nó da frente tem por fora da borda e o terminal de trás não pode cobrir (nem visual
 * nem no mouse): as bolinhas de ligação (12 px, metade para fora, com borda: 8 px) e, se
 * selecionado, o contorno (2px a 3px da borda) e as alças de redimensionar.
 */
const OUTSIDE_MARGIN = 8;

export function bodyRect(n: CanvasNode): Rect {
  const r = nodeRect(n);
  return { x: r.x, y: r.y + HEAD_H, w: r.w, h: r.h - HEAD_H - FOOT_H };
}

export interface Stacking {
  /** z-index do terminal na camada (mesma ordem do xyflow). */
  z: number;
  /** `clip-path` com buracos onde há nós na frente; sem nada na frente, nenhum. */
  clip: string | undefined;
}

/**
 * Como a camada dos terminais fica toda acima do canvas, um terminal de baixo apareceria por
 * cima da moldura de um nó que está na frente dele. Cada terminal ganha a ordem do xyflow
 * (array; o selecionado sobe, como o `elevateNodesOnSelect` do xyflow) e um recorte com
 * buracos onde há nós na frente. O recorte também vale para o mouse: o clique no buraco
 * cai no nó da frente. Buracos que se sobrepõem se anulam no evenodd (caso raro: três nós
 * empilhados no mesmo ponto).
 */
export function occlusion(nodes: readonly CanvasNode[], zoom: number): Map<string, Stacking> {
  const order = nodes.map((n, i) => ({ n, rank: (n.selected ? nodes.length : 0) + i }));
  const out = new Map<string, Stacking>();
  for (const { n, rank } of order) {
    const b = bodyRect(n);
    const holes: string[] = [];
    for (const o of order) {
      if (o.rank <= rank) continue;
      // Bolinhas de ligação (e, no selecionado, contorno e alças) ficam por fora da borda: o buraco inclui essa margem.
      const r = grow(nodeRect(o.n), OUTSIDE_MARGIN);
      const x1 = Math.max(b.x, r.x);
      const y1 = Math.max(b.y, r.y);
      const x2 = Math.min(b.x + b.w, r.x + r.w);
      const y2 = Math.min(b.y + b.h, r.y + r.h);
      if (x2 <= x1 || y2 <= y1) continue;
      const [l, t, rr, bb] = [(x1 - b.x) * zoom, (y1 - b.y) * zoom, (x2 - b.x) * zoom, (y2 - b.y) * zoom];
      holes.push(`M${l} ${t}H${rr}V${bb}H${l}Z`);
    }
    const clip = holes.length ? `path(evenodd, "M0 0H${b.w * zoom}V${b.h * zoom}H0Z ${holes.join(' ')}")` : undefined;
    out.set(n.id, { z: rank + 1, clip });
  }
  return out;
}
