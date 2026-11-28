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
import { useReactFlow, useViewport, type ReactFlowInstance } from '@xyflow/react';
import { thinPoints } from '../shared/drawing.ts';
import { onStage } from './canvas-layout.ts';
import { Icon, type IconName } from './Icon.tsx';
import { session } from './session.ts';
import { MARKER_ALPHA, markFont, markPath, paintMarks, pickMark, type Mark, type MarkKind } from './shot-marks.ts';
import { setTool, useTool } from './tool-store.ts';

type Shot = { src: string; width: number; height: number; name: string };
type Target = { id: string; name: string; kind: string; rect: { x: number; y: number; w: number; h: number } };

/** Ferramenta do print e o editor; montado uma vez na janela. */
export function ScreenshotTool() {
  const tool = useTool();
  const rf = useReactFlow();
  const [shot, setShot] = useState<Shot | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <>
      {tool === 'shot' && !busy && (
        <ShotPicker
          onPick={async (t) => {
            setBusy(true);
            try {
              const s = await capture(t, rf);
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

/** Espera o terminal refazer a fonte depois do zoom assentar (150 ms) e a tela desenhar. */
const SETTLE_MS = 450;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Os navegadores na tela já redesenharam no zoom atual (H3/H5)? Espera até `maxMs`. */
async function portalsSettled(maxMs: number): Promise<void> {
  const t0 = Date.now();
  while (Date.now() - t0 < maxMs) {
    const boxes = [...document.querySelectorAll<HTMLElement>('.portal-box:not(.offstage)')];
    if (boxes.every((b) => b.dataset['settledZoom'] === b.dataset['zoom'] && !b.querySelector('.portal-cover'))) return;
    await sleep(50);
  }
}

/**
 * Item nítido em qualquer distância: o canvas vai até ele em 100% (ou o maior zoom em que ele
 * cabe), `grab` tira o print e o canvas volta para onde estava. Tudo por baixo de uma imagem
 * congelada da janela (H13): a aproximação não aparece.
 */
async function closeUp<T>(t: Target, rf: ReactFlowInstance, grab: () => Promise<T>): Promise<T> {
  const node = rf.getNode(t.id);
  const canvas = document.querySelector('.canvas')?.getBoundingClientRect();
  const before = rf.getViewport();
  if (!node || !canvas) return grab();
  const w = node.width ?? node.measured?.width ?? 0;
  const h = node.height ?? node.measured?.height ?? 0;
  // Espaço livre: tira a barra do topo e uma folga.
  const zoom = Math.max(before.zoom, Math.min(1, (canvas.width - 80) / Math.max(1, w), (canvas.height - 160) / Math.max(1, h)));
  if (Math.abs(zoom - before.zoom) < 0.001 && onScreen(t.id, t.kind, canvas)) return grab();
  const frozen = await window.regente.freeze(true).catch(() => false);
  try {
    await rf.setViewport({ x: canvas.width / 2 - (node.position.x + w / 2) * zoom, y: 40 + canvas.height / 2 - (node.position.y + h / 2) * zoom, zoom });
    await sleep(SETTLE_MS);
    await portalsSettled(2000);
    await frames(2);
    return await grab();
  } finally {
    await rf.setViewport(before);
    if (frozen) {
      // Volta tudo ao zoom de antes (terminais e navegadores) antes de descongelar.
      await sleep(SETTLE_MS);
      await portalsSettled(2000);
      await frames(2);
      await window.regente.freeze(false).catch(() => false);
    }
  }
}

/** Pedaço da janela onde está o conteúdo do item (terminal, nota, anexo, pasta). */
async function grabRegion(t: Target): Promise<string | null> {
  const r = contentOf(t.id, t.kind)?.getBoundingClientRect();
  if (!r) return null;
  return window.regente.captureRegion(Math.max(0, r.left), Math.max(0, r.top), Math.min(r.width, innerWidth - Math.max(0, r.left)), Math.min(r.height, innerHeight - Math.max(0, r.top)));
}

/** O conteúdo do item está inteiro na tela? */
function onScreen(id: string, kind: string, canvas: DOMRect): boolean {
  const r = contentOf(id, kind)?.getBoundingClientRect();
  return !!r && r.left >= canvas.left && r.top >= canvas.top + 56 && r.right <= canvas.right && r.bottom <= canvas.bottom;
}

/** Tira o print (a película já saiu da tela). */
async function capture(t: Target, rf: ReactFlowInstance): Promise<Shot | null> {
  await frames(2);
  let src: string | null = null;
  if (t.kind === 'portal') {
    const android = document.querySelector(`.react-flow__node[data-id="${CSS.escape(t.id)}"] canvas.android-screen`) as HTMLCanvasElement | null;
    if (android && android.style.visibility !== 'hidden') {
      // Do aparelho, no tamanho real: o quadro do nó vem do tamanho em que ele aparece (pequeno de longe).
      const avd = (rf.getNode(t.id)?.data as { portal?: { avd?: string } } | undefined)?.portal?.avd;
      const full = avd ? await window.regente.android.run(avd, 'screenshot', 'full').catch(() => null) : null;
      src = typeof full === 'string' && full ? `data:image/png;base64,${full}` : android.toDataURL('image/png');
    } else {
      // A página desenha na escala do zoom: de longe ela é pequena. Em 100% sai nítida.
      const wv = document.querySelector(`.portal-box[data-portal-view="${CSS.escape(t.id)}"] webview`) as unknown as { getWebContentsId(): number } | null;
      if (wv) src = await closeUp(t, rf, async () => `data:image/png;base64,${await window.regente.capturePortal(wv.getWebContentsId())}`);
    }
  }
  if (!src) src = await closeUp(t, rf, () => grabRegion(t));
  if (!src) return null;
  const { width, height } = await sizeOf(src);
  return { src, width, height, name: t.name };
}

// ───────────────────────────── editor

type EditTool = MarkKind | 'eraser';
const COLORS = [
  ['#e5484d', 'Vermelho'],
  ['#ffd60a', 'Amarelo'],
  ['#30a46c', 'Verde'],
  ['#0090ff', 'Azul'],
  ['#111111', 'Preto'],
  ['#ffffff', 'Branco'],
] as const;
const SIZES = [
  ['fina', 3],
  ['média', 6],
  ['grossa', 12],
] as const;
const TOOLS: ReadonlyArray<[EditTool, string, IconName | 'Aa']> = [
  ['pen', 'Caneta', 'pencil'],
  ['marker', 'Marca-texto', 'marker'],
  ['arrow', 'Seta', 'arrow'],
  ['rect', 'Retângulo', 'square'],
  ['text', 'Texto', 'Aa'],
  ['eraser', 'Borracha (apaga o traço inteiro)', 'eraser'],
];

function ShotEditor({ shot, onClose }: { shot: Shot; onClose: () => void }) {
  const [tool, setEditTool] = useState<EditTool>('pen');
  const [color, setColor] = useState<string>(COLORS[0][0]);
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

  // Escala da imagem na tela: grande, ocupando a área (até 3x; a cópia sai no tamanho real).
  useLayoutEffect(() => {
    const el = area.current;
    if (!el) return undefined;
    const measure = () => setFit(Math.min(3, (el.clientWidth - 48) / shot.width, (el.clientHeight - 48) / shot.height));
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
      {/* Barra flutuante no padrão da barra do canvas (pílula no meio do topo, fora dos botões da janela). */}
      <div className="shot-bar">
        <div className="toolbar" role="toolbar" aria-label="Ferramentas do print">
          {TOOLS.map(([t, label, icon]) => (
            <button key={t} type="button" className={`tool${tool === t ? ' active' : ''}`} title={label} aria-label={label} aria-pressed={tool === t} data-shot-tool={t} onClick={() => setEditTool(t)}>
              {icon === 'Aa' ? <span className="tool-label">Aa</span> : <Icon name={icon} />}
            </button>
          ))}
          <span className="shot-sep" aria-hidden="true" />
          <div className="shot-colors" role="radiogroup" aria-label="Cor">
            {COLORS.map(([c, name]) => (
              <button key={c} type="button" role="radio" aria-checked={color === c} title={name} aria-label={name} className={`shot-color${color === c ? ' active' : ''}`} onClick={() => setColor(c)}>
                <span style={{ background: c }} />
              </button>
            ))}
          </div>
          <span className="shot-sep" aria-hidden="true" />
          {SIZES.map(([label, n]) => (
            <button key={n} type="button" role="radio" aria-checked={size === n} className={`tool shot-size${size === n ? ' active' : ''}`} title={`Espessura: ${label}`} aria-label={`Espessura: ${label}`} onClick={() => setSize(n)}>
              <span style={{ width: n + 3, height: n + 3 }} />
            </button>
          ))}
          <span className="shot-sep" aria-hidden="true" />
          <button type="button" className="tool" title="Desfazer (Ctrl+Z)" aria-label="Desfazer" onClick={doUndo}>
            <Icon name="undo" />
          </button>
          <button type="button" className="tool" title="Refazer (Ctrl+Y)" aria-label="Refazer" onClick={doRedo}>
            <Icon name="redo" />
          </button>
          <span className="shot-sep" aria-hidden="true" />
          <button type="button" className="tool" title="Fechar sem copiar (Esc)" aria-label="Cancelar" data-shot-cancel onClick={onClose}>
            <Icon name="close" />
          </button>
          <button type="button" className="shot-save" title="Salvar: copia para a área de transferência (Ctrl+C)" aria-label="Salvar e copiar" onClick={() => void copy()}>
            <Icon name="copy" size={16} />
            Salvar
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
