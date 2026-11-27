/**
 * Print de um item do canvas (H10), como o Recorte do Windows:
 *
 * 1. `ShotPicker`: com a ferramenta "print", a tela escurece e só o conteúdo de cada item
 *    (página do navegador, tela do Android, terminal, nota, anexo, pasta) fica aceso, com uma
 *    borda azul brilhando. Clicar escolhe; Esc cancela.
 * 2. A captura: navegador pela página inteira em tamanho real (`capturePortal`), Android pela
 *    tela do aparelho, o resto pelo pedaço da janela (`captureRegion`).
 * 3. `ShotEditor`: o print grande, para riscar (caneta, marca-texto, seta, retângulo, texto,
 *    borracha, desfazer). Salvar ou Ctrl+C copia a imagem editada e fecha.
 */
import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { useReactFlow, useViewport } from '@xyflow/react';
import { thinPoints } from '../shared/drawing.ts';
import { onStage } from './canvas-layout.ts';
import { Icon } from './Icon.tsx';
import { session } from './session.ts';
import { MARKER_ALPHA, markFont, markPath, paintMarks, pickMark, type Mark, type MarkKind } from './shot-marks.ts';
import { setTool, useTool } from './tool-store.ts';

type Shot = { src: string; width: number; height: number; name: string };
type Target = { id: string; name: string; kind: string; rect: { x: number; y: number; w: number; h: number } };

/** Ferramenta do print e o editor; montado uma vez na janela. */
export function ScreenshotTool() {
  const tool = useTool();
  const [shot, setShot] = useState<Shot | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <>
      {tool === 'shot' && !busy && (
        <ShotPicker
          onPick={async (t) => {
            setBusy(true);
            try {
              const s = await capture(t);
              if (s) setShot(s);
              else session.say(`não consegui tirar o print de ${t.name}`);
            } finally {
              setBusy(false);
              setTool('select');
            }
          }}
        />
      )}
      {shot && <ShotEditor shot={shot} onClose={() => setShot(null)} />}
    </>
  );
}

/** Onde está o conteúdo de cada item na tela (sem a moldura). */
function contentOf(id: string, type: string | undefined): Element | null {
  const node = document.querySelector(`.react-flow__node[data-id="${CSS.escape(id)}"]`);
  switch (type) {
    case 'terminal':
      return document.querySelector(`.term-box[data-node="${CSS.escape(id)}"]`) ?? node;
    case 'portal': {
      const android = node?.querySelector('canvas.android-screen') as HTMLCanvasElement | null;
      if (android && android.style.visibility !== 'hidden') return android;
      return document.querySelector(`.portal-box[data-portal-view="${CSS.escape(id)}"]`) ?? node;
    }
    case 'note':
      return node?.querySelector('.note-text') ?? node;
    case 'attachment':
      return node?.querySelector('.attachment-body') ?? node;
    case 'folder':
      return node?.querySelector('.folder-files') ?? node;
    default:
      return node;
  }
}

function ShotPicker({ onPick }: { onPick: (t: Target) => void }) {
  const rf = useReactFlow();
  useViewport(); // remede se o canvas andar
  const [hover, setHover] = useState<string | null>(null);
  const [targets, setTargets] = useState<Target[]>([]);

  useLayoutEffect(() => {
    const canvas = document.querySelector('.canvas')?.getBoundingClientRect();
    const list: Target[] = [];
    for (const n of rf.getNodes().filter(onStage)) {
      const el = contentOf(n.id, n.type);
      if (!el || !canvas) continue;
      const r = el.getBoundingClientRect();
      // Só o pedaço visível (dentro do canvas).
      const x = Math.max(r.left, canvas.left);
      const y = Math.max(r.top, canvas.top);
      const w = Math.min(r.right, canvas.right) - x;
      const h = Math.min(r.bottom, canvas.bottom) - y;
      if (w < 8 || h < 8) continue;
      const d = n.data as Record<string, { name?: string; title?: string; path?: string } | undefined>;
      const name = d['node']?.name ?? d['portal']?.title ?? d['note']?.title ?? d['attachment']?.name ?? d['folder']?.path?.split(/[\\/]/).pop() ?? 'item';
      list.push({ id: n.id, name: name || 'item', kind: n.type ?? 'item', rect: { x, y, w, h } });
    }
    // Só quando mudou (senão cada medida causaria outra renderização, sem fim).
    setTargets((was) => (JSON.stringify(was) === JSON.stringify(list) ? was : list));
  });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setTool('select');
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);

  return (
    <div className="shot-picker" role="dialog" aria-label="Escolha o item para o print" onPointerDown={(e) => e.target === e.currentTarget && setTool('select')}>
      <svg className="shot-dim" aria-hidden="true">
        <defs>
          <mask id="shot-holes">
            <rect width="100%" height="100%" fill="white" />
            {targets.map((t) => (
              <rect key={t.id} x={t.rect.x} y={t.rect.y} width={t.rect.w} height={t.rect.h} rx={4} fill="black" />
            ))}
          </mask>
        </defs>
        <rect width="100%" height="100%" mask="url(#shot-holes)" />
      </svg>
      {targets.map((t) => (
        <button
          key={t.id}
          type="button"
          className={`shot-target${hover === t.id ? ' hot' : ''}`}
          data-shot-target={t.id}
          data-kind={t.kind}
          aria-label={`Print de ${t.name}`}
          title={`Print de ${t.name}`}
          style={{ left: t.rect.x, top: t.rect.y, width: t.rect.w, height: t.rect.h }}
          onPointerEnter={() => setHover(t.id)}
          onPointerLeave={() => setHover((h) => (h === t.id ? null : h))}
          onClick={() => onPick(t)}
        />
      ))}
      <div className="shot-hint">
        {targets.length ? 'Clique num item para tirar o print dele' : 'Nenhum item na tela'}
        <button type="button" className="shot-hint-cancel" onClick={() => setTool('select')}>
          Cancelar (Esc)
        </button>
      </div>
    </div>
  );
}

const frames = (n: number) => new Promise<void>((r) => {
  const step = (k: number) => (k <= 0 ? r() : requestAnimationFrame(() => step(k - 1)));
  step(n);
});

const sizeOf = (src: string) =>
  new Promise<{ width: number; height: number }>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => reject(new Error('imagem inválida'));
    img.src = src;
  });

/** Tira o print (a película já saiu da tela). */
async function capture(t: Target): Promise<Shot | null> {
  await frames(2);
  let src: string | null = null;
  if (t.kind === 'portal') {
    const android = document.querySelector(`.react-flow__node[data-id="${CSS.escape(t.id)}"] canvas.android-screen`) as HTMLCanvasElement | null;
    if (android && android.style.visibility !== 'hidden') src = android.toDataURL('image/png');
    else {
      const wv = document.querySelector(`.portal-box[data-portal-view="${CSS.escape(t.id)}"] webview`) as unknown as { getWebContentsId(): number } | null;
      if (wv) src = `data:image/png;base64,${await window.regente.capturePortal(wv.getWebContentsId())}`;
    }
  }
  if (!src) {
    const el = contentOf(t.id, t.kind);
    const r = el?.getBoundingClientRect();
    if (!r) return null;
    src = await window.regente.captureRegion(Math.max(0, r.left), Math.max(0, r.top), Math.min(r.width, innerWidth - r.left), Math.min(r.height, innerHeight - r.top));
  }
  if (!src) return null;
  const { width, height } = await sizeOf(src);
  return { src, width, height, name: t.name };
}

// ───────────────────────────── editor

type EditTool = MarkKind | 'eraser';
const COLORS = ['#e5484d', '#ffd60a', '#30a46c', '#0090ff', '#111111', '#ffffff'] as const;
const SIZES = [
  ['Fino', 3],
  ['Médio', 6],
  ['Grosso', 12],
] as const;
const TOOLS: ReadonlyArray<[EditTool, string]> = [
  ['pen', 'Caneta'],
  ['marker', 'Marca-texto'],
  ['arrow', 'Seta'],
  ['rect', 'Retângulo'],
  ['text', 'Texto'],
  ['eraser', 'Borracha'],
];

function ShotEditor({ shot, onClose }: { shot: Shot; onClose: () => void }) {
  const [tool, setEditTool] = useState<EditTool>('pen');
  const [color, setColor] = useState<string>(COLORS[0]);
  const [size, setSize] = useState<number>(SIZES[1][1]);
  const [marks, setMarks] = useState<Mark[]>([]);
  const [draft, setDraft] = useState<Mark | null>(null);
  const [typing, setTyping] = useState<{ x: number; y: number } | null>(null);
  const undo = useRef<Mark[][]>([]);
  const redo = useRef<Mark[][]>([]);
  const area = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const seq = useRef(1);
  const [fit, setFit] = useState(1);

  // Escala da imagem na tela: inteira na área, nunca maior que o tamanho real.
  useLayoutEffect(() => {
    const el = area.current;
    if (!el) return undefined;
    const measure = () => setFit(Math.min(1, (el.clientWidth - 32) / shot.width, (el.clientHeight - 32) / shot.height));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [shot.width, shot.height]);

  /** Espessura em px da imagem: o mesmo tamanho na tela, qualquer que seja a escala. */
  const px = (n: number) => n / fit;

  const commit = (next: Mark[]) => {
    undo.current.push(marks);
    redo.current = [];
    setMarks(next);
  };
  const doUndo = () => {
    const prev = undo.current.pop();
    if (!prev) return;
    redo.current.push(marks);
    setMarks(prev);
  };
  const doRedo = () => {
    const next = redo.current.pop();
    if (!next) return;
    undo.current.push(marks);
    setMarks(next);
  };

  const copy = async () => {
    const img = new Image();
    img.src = shot.src;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = shot.width;
    c.height = shot.height;
    const ctx = c.getContext('2d')!;
    ctx.drawImage(img, 0, 0);
    paintMarks(ctx, marks);
    const ok = await window.regente.copyImage(c.toDataURL('image/png')).catch(() => false);
    if (ok) {
      session.say('Print copiado: é só colar (Ctrl+V)');
      onClose();
    } else session.say('não consegui copiar o print');
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as Element).closest?.('input')) return;
      const k = e.key.toLowerCase();
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.ctrlKey && k === 'z' && !e.shiftKey) {
        e.preventDefault();
        doUndo();
      } else if (e.ctrlKey && (k === 'y' || (k === 'z' && e.shiftKey))) {
        e.preventDefault();
        doRedo();
      } else if (e.ctrlKey && k === 'c') {
        e.preventDefault();
        void copy();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  });

  const at = (e: { clientX: number; clientY: number }) => {
    const r = svg.current!.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * shot.width, y: ((e.clientY - r.top) / r.height) * shot.height };
  };
  const erase = (e: { clientX: number; clientY: number }) => {
    const p = at(e);
    const hit = pickMark(marks, p.x, p.y, px(6));
    if (hit !== null) commit(marks.filter((m) => m.id !== hit));
  };

  const down = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (e.button !== 0) return;
    const p = at(e);
    if (tool === 'text') {
      e.preventDefault();
      setTyping(p);
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    if (tool === 'eraser') {
      erase(e);
      setDraft({ id: 0, kind: 'pen', color, size: 0, points: [] }); // marca "apagando"
      return;
    }
    const width = tool === 'marker' ? px(size * 3.5) : px(size);
    setDraft({ id: seq.current++, kind: tool, color, size: width, points: [p.x, p.y, p.x, p.y] });
  };
  const move = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (!draft) return;
    if (tool === 'eraser') return erase(e);
    const p = at(e);
    setDraft((d) => {
      if (!d) return d;
      if (d.kind === 'pen' || d.kind === 'marker') return { ...d, points: [...d.points, p.x, p.y] };
      return { ...d, points: [d.points[0]!, d.points[1]!, p.x, p.y] };
    });
  };
  const up = () => {
    const d = draft;
    setDraft(null);
    if (!d || tool === 'eraser') return;
    const [x1 = 0, y1 = 0] = d.points;
    const [x2 = 0, y2 = 0] = d.points.slice(-2);
    if ((d.kind === 'arrow' || d.kind === 'rect') && Math.hypot(x2 - x1, y2 - y1) < px(4)) return;
    const points = d.kind === 'pen' || d.kind === 'marker' ? thinPoints(d.points, px(1.5)) : d.points;
    commit([...marks, { ...d, points }]);
  };
  const commitText = (value: string) => {
    const text = value.trim().slice(0, 300);
    if (typing && text) commit([...marks, { id: seq.current++, kind: 'text', color, size: px(size * 3 + 10), points: [typing.x, typing.y], text }]);
    setTyping(null);
  };

  const shown = draft && tool !== 'eraser' ? [...marks, draft] : marks;
  const fontPx = size * 3 + 10; // tamanho do texto na tela

  return (
    <div className="shot-editor" role="dialog" aria-label="Editar o print">
      <div className="shot-bar">
        <div className="shot-tools" role="toolbar" aria-label="Ferramentas do print">
          {TOOLS.map(([t, label]) => (
            <button key={t} type="button" className={`shot-tool${tool === t ? ' active' : ''}`} aria-pressed={tool === t} onClick={() => setEditTool(t)}>
              {label}
            </button>
          ))}
        </div>
        <div className="shot-colors" role="radiogroup" aria-label="Cor">
          {COLORS.map((c) => (
            <button key={c} type="button" role="radio" aria-checked={color === c} aria-label={`Cor ${c}`} className={`shot-color${color === c ? ' active' : ''}`} style={{ background: c }} onClick={() => setColor(c)} />
          ))}
        </div>
        <div className="shot-sizes" role="radiogroup" aria-label="Espessura">
          {SIZES.map(([label, n]) => (
            <button key={n} type="button" role="radio" aria-checked={size === n} className={`shot-size${size === n ? ' active' : ''}`} title={label} aria-label={label} onClick={() => setSize(n)}>
              <span style={{ width: n + 2, height: n + 2 }} />
            </button>
          ))}
        </div>
        <div className="shot-actions">
          <button type="button" className="icon-btn" title="Desfazer (Ctrl+Z)" aria-label="Desfazer" onClick={doUndo}>
            <Icon name="back" size={16} />
          </button>
          <button type="button" className="icon-btn" title="Refazer (Ctrl+Y)" aria-label="Refazer" onClick={doRedo}>
            <Icon name="forward" size={16} />
          </button>
          <button type="button" className="shot-cancel" onClick={onClose}>
            Cancelar
          </button>
          <button type="button" className="shot-save" title="Copiar para a área de transferência (Ctrl+C)" onClick={() => void copy()}>
            Salvar e copiar
          </button>
        </div>
      </div>
      <div className="shot-area" ref={area}>
        <div className="shot-canvas" style={{ width: shot.width * fit, height: shot.height * fit }}>
          <img src={shot.src} alt={`Print de ${shot.name}`} draggable={false} />
          <svg
            ref={svg}
            className={`shot-ink tool-${tool}`}
            viewBox={`0 0 ${shot.width} ${shot.height}`}
            onPointerDown={down}
            onPointerMove={move}
            onPointerUp={up}
            onPointerCancel={up}
          >
            {shown.map((m) => {
              if (m.kind === 'text') {
                return (
                  <text key={m.id} data-mark={m.kind} x={m.points[0]} y={m.points[1]} fill={m.color} style={{ font: markFont(m.size) }}>
                    {m.text}
                  </text>
                );
              }
              const { d, mode } = markPath(m);
              return mode === 'fill' ? (
                <path key={m.id} data-mark={m.kind} d={d} fill={m.color} opacity={m.kind === 'marker' ? MARKER_ALPHA : 1} />
              ) : (
                <path key={m.id} data-mark={m.kind} d={d} fill="none" stroke={m.color} strokeWidth={m.size} strokeLinecap="round" strokeLinejoin="round" />
              );
            })}
          </svg>
          {typing && (
            <input
              className="shot-text"
              aria-label="Texto no print"
              autoFocus
              maxLength={300}
              style={{ left: typing.x * fit, top: typing.y * fit - fontPx, fontSize: fontPx, color }}
              onPointerDown={(e) => e.stopPropagation()}
              onBlur={(e) => commitText(e.currentTarget.value)}
              onKeyDown={(e) => {
                e.stopPropagation();
                if (e.key === 'Enter') e.currentTarget.blur();
                if (e.key === 'Escape') setTyping(null);
              }}
            />
          )}
        </div>
      </div>
    </div>
  );
}
