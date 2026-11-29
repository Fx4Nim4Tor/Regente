/**
 * Ligações no canvas (C2):
 *
 * - `ConnHandles`: bolinhas nos quatro lados de cada nó (todas de saída; no modo `Loose` do
 *   xyflow elas também recebem). Enquanto você arrasta uma ligação, o nó inteiro vira alvo:
 *   soltar em qualquer parte dele liga. A camada dos terminais deixa o mouse passar nesse meio tempo.
 * - `FloatingEdge`: a aresta sai e chega pelo lado mais próximo entre os dois nós, em vez de
 *   sempre da direita para a esquerda; várias ligações no mesmo nó não se sobrepõem tanto.
 */
import { BaseEdge, Handle, Position, getBezierPath, useConnection, useInternalNode, useNodeId, type EdgeProps, type InternalNode } from '@xyflow/react';

const SIDES = [
  ['top', Position.Top],
  ['right', Position.Right],
  ['bottom', Position.Bottom],
  ['left', Position.Left],
] as const;

/**
 * `sideY`: altura das bolinhas da esquerda e da direita. No terminal ficam na altura do título,
 * porque o meio da lateral fica sob a camada do xterm (que fica por cima e pegaria o clique).
 */
export function ConnHandles({ hint, sideY }: { hint: string; sideY?: number }) {
  const id = useNodeId();
  // Alvo do tamanho do nó, só durante uma ligação que começou em OUTRO nó. (H28: só esse sim/não,
  // senão todos os nós redesenham a cada movimento do mouse durante a ligação.)
  const target = useConnection((c) => c.inProgress && c.fromNode.id !== id);
  return (
    <>
      {SIDES.map(([side, pos]) => (
        <Handle
          key={side}
          id={side}
          type="source"
          position={pos}
          className="conn-handle"
          title={hint}
          {...(sideY !== undefined && (pos === Position.Left || pos === Position.Right) && { style: { top: sideY } })}
        />
      ))}
      {/* Sempre montado (o xyflow já conhece o alvo quando a ligação começa); só recebe o mouse durante uma ligação. */}
      <Handle id="body" type="target" position={Position.Top} className={`conn-body${target ? ' on' : ''}`} isConnectableStart={false} />

    </>
  );
}

/** Centro e meia-largura/altura de um nó em coordenadas do canvas. */
function box(n: InternalNode) {
  const w = n.measured.width ?? n.width ?? 0;
  const h = n.measured.height ?? n.height ?? 0;
  const { x, y } = n.internals.positionAbsolute;
  return { cx: x + w / 2, cy: y + h / 2, hw: w / 2, hh: h / 2 };
}

/** Lado de `a` voltado para `b` e o ponto no meio desse lado. */
export function sideToward(a: { cx: number; cy: number; hw: number; hh: number }, b: { cx: number; cy: number }): { x: number; y: number; pos: Position } {
  const dx = b.cx - a.cx;
  const dy = b.cy - a.cy;
  // Compara a direção com a proporção do nó: um nó largo prefere sair pelos lados.
  if (Math.abs(dx) * a.hh >= Math.abs(dy) * a.hw) {
    return dx >= 0 ? { x: a.cx + a.hw, y: a.cy, pos: Position.Right } : { x: a.cx - a.hw, y: a.cy, pos: Position.Left };
  }
  return dy >= 0 ? { x: a.cx, y: a.cy + a.hh, pos: Position.Bottom } : { x: a.cx, y: a.cy - a.hh, pos: Position.Top };
}

export function FloatingEdge({ id, source, target, markerEnd, style, interactionWidth }: EdgeProps) {
  const s = useInternalNode(source);
  const t = useInternalNode(target);
  if (!s || !t) return null;
  const a = box(s);
  const b = box(t);
  const from = sideToward(a, b);
  const to = sideToward(b, a);
  const [path] = getBezierPath({ sourceX: from.x, sourceY: from.y, sourcePosition: from.pos, targetX: to.x, targetY: to.y, targetPosition: to.pos });
  return <BaseEdge id={id} path={path} {...(markerEnd && { markerEnd })} {...(style && { style })} interactionWidth={interactionWidth ?? 20} />;
}
