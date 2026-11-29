/**
 * Desenhos do canvas (L6): traço livre, seta, retângulo e texto.
 *
 * - `DrawingLayer`: SVG por baixo dos nós, acompanhando pan e zoom. Não recebe mouse; quem
 *   escolhe um desenho é o clique no fundo do canvas (acerto por geometria, `pickDrawing`).
 * - `DrawCapture`: com uma ferramenta de desenho ou texto ativa, uma película por cima de tudo
 *   recebe o mouse e cria o desenho em coordenadas do canvas.
 */
import { memo, useRef, useState, type PointerEvent } from 'react';
import { useReactFlow, useViewport } from '@xyflow/react';
import { getStroke } from 'perfect-freehand';
import type { UiDrawing } from '@regente/protocol';
import { TEXT_SIZE, arrowHeadPath, newDrawingId, thinPoints } from '../shared/drawing.ts';
import { isPlaceTool, setTool, useTool } from './tool-store.ts';

export function DrawingLayer({ drawings, draft, selected }: { drawings: readonly UiDrawing[]; draft: UiDrawing | null; selected: ReadonlySet<string> }) {
  const { x, y, zoom } = useViewport();
  return (
    <svg className="drawings" aria-hidden="true">
      <g transform={`translate(${x} ${y}) scale(${zoom})`}>
        {drawings.map((d) => (
          <Shape key={d.id} d={d} selected={selected.has(d.id)} />
        ))}
        {draft && <Shape d={draft} selected={false} />}
      </g>
    </svg>
  );
}

// H28: mover ou dar zoom no canvas só muda o transform do <g>; cada forma já desenhada fica igual.
const Shape = memo(function Shape({ d, selected }: { d: UiDrawing; selected: boolean }) {
  const cls = selected ? 'ink selected' : 'ink';
  const p = d.points;
  if (d.kind === 'pen') return <path className={`${cls} fill`} data-drawing={d.id} d={freehand(p)} />;
  if (d.kind === 'arrow') {
    const [x1 = 0, y1 = 0, x2 = 0, y2 = 0] = p;
    return <path className={`${cls} line`} data-drawing={d.id} d={`M${x1} ${y1}L${x2} ${y2}${arrowHeadPath(x1, y1, x2, y2)}`} />;
  }
  if (d.kind === 'rect') {
    const [x1 = 0, y1 = 0, x2 = 0, y2 = 0] = p;
    return <rect className={`${cls} line`} data-drawing={d.id} x={Math.min(x1, x2)} y={Math.min(y1, y2)} width={Math.abs(x2 - x1)} height={Math.abs(y2 - y1)} rx={10} />;
  }
  return (
    <text className={`${cls} fill`} data-drawing={d.id} x={p[0]} y={p[1]} fontSize={TEXT_SIZE}>
      {d.text}
    </text>
  );
});

/** Traço com espessura variável (perfect-freehand), como contorno preenchido. */
function freehand(points: readonly number[]): string {
  const pairs: Array<[number, number]> = [];
  for (let i = 0; i + 1 < points.length; i += 2) pairs.push([points[i]!, points[i + 1]!]);
  const outline = getStroke(pairs, { size: 4.5, thinning: 0.55, smoothing: 0.55, streamline: 0.45 });
  if (outline.length < 2) return '';
  const [first, ...rest] = outline;
  return `M${first![0]} ${first![1]}${rest.map(([a, b]) => `L${a} ${b}`).join('')}Z`;
}

export function DrawCapture({ onDraft, onCommit }: { onDraft: (d: UiDrawing | null) => void; onCommit: (d: UiDrawing) => void }) {
  const tool = useTool();
  const rf = useReactFlow();
  const drag = useRef<{ id: string; points: number[] } | null>(null);
  const [typing, setTyping] = useState<{ sx: number; sy: number; fx: number; fy: number } | null>(null);

  if (tool === 'select' || tool === 'shot' || isPlaceTool(tool)) return null;

  const at = (e: PointerEvent) => rf.screenToFlowPosition({ x: e.clientX, y: e.clientY });
  const shape = (id: string, points: number[]): UiDrawing => {
    const kind = tool === 'arrow' || tool === 'rect' ? tool : 'pen';
    return { id, kind, points: kind === 'pen' ? points : [points[0]!, points[1]!, points.at(-2)!, points.at(-1)!] };
  };

  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    if (tool === 'text') {
      // Sem isto, o mousedown que vem depois tira o foco do campo recém-criado (e ele some vazio).
      e.preventDefault();
      const rect = e.currentTarget.getBoundingClientRect();
      const f = at(e);
      setTyping({ sx: e.clientX - rect.left, sy: e.clientY - rect.top, fx: f.x, fy: f.y });
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    const f = at(e);
    drag.current = { id: newDrawingId(), points: [f.x, f.y] };
    onDraft(shape(drag.current.id, drag.current.points));
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    if (!drag.current) return;
    const f = at(e);
    if (tool === 'pen') drag.current.points.push(f.x, f.y);
    else drag.current.points.splice(2, Infinity, f.x, f.y);
    onDraft(shape(drag.current.id, drag.current.points));
  };
  const up = () => {
    const cur = drag.current;
    drag.current = null;
    onDraft(null);
    if (!cur || cur.points.length < 4) return;
    const d = shape(cur.id, cur.points);
    const points = d.kind === 'pen' ? thinPoints(d.points, 1.5 / rf.getZoom()) : thinPoints(d.points, 0);
    const [x1 = 0, y1 = 0] = points;
    const [x2 = 0, y2 = 0] = points.slice(-2);
    if (Math.hypot(x2 - x1, y2 - y1) < 4 && d.kind !== 'pen') return; // clique sem arrastar
    onCommit({ ...d, points });
  };

  const commitText = (value: string) => {
    const text = value.trim();
    if (typing && text) onCommit({ id: newDrawingId(), kind: 'text', points: [typing.fx, typing.fy], text: text.slice(0, 500) });
    setTyping(null);
    setTool('select');
  };

  return (
    <div className="draw-capture" data-tool={tool} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
      {typing && (
        <input
          className="draw-text"
          aria-label="Texto no canvas"
          autoFocus
          maxLength={500}
          style={{ left: typing.sx, top: typing.sy - TEXT_SIZE * rf.getZoom(), fontSize: TEXT_SIZE * rf.getZoom() }}
          onPointerDown={(e) => e.stopPropagation()}
          onBlur={(e) => commitText(e.currentTarget.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur();
            if (e.key === 'Escape') {
              setTyping(null);
              setTool('select');
            }
          }}
        />
      )}
    </div>
  );
}
