/**
 * L0 (descartável): dois terminais xterm como nós do xyflow, com zoom e pan.
 * Modos (query string):
 *   ?mode=scale     (padrão) o xyflow escala o nó inteiro com transform: scale
 *   ?mode=semantic  o terminal fica em escala 1; o nó muda de tamanho e a fonte acompanha o zoom
 *   ?webgl=1        usa o addon WebGL em vez do renderizador DOM
 * O "terminal" é um eco local (digitou, aparece), só para testar entrada, seleção e fit.
 */
import '@xyflow/react/dist/style.css';
import '@xterm/xterm/css/xterm.css';
import { createRoot } from 'react-dom/client';
import { useEffect, useRef } from 'react';
import { ReactFlow, ReactFlowProvider, useReactFlow, useViewport, type Node, type NodeProps } from '@xyflow/react';
import { Terminal } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';
import { WebglAddon } from '@xterm/addon-webgl';

const q = new URLSearchParams(location.search);
const MODE = q.get('mode') ?? 'scale';
const WEBGL = q.get('webgl') === '1';

declare global {
  interface Window {
    __terms: Record<string, { term: Terminal; fit: FitAddon }>;
    __rf: ReturnType<typeof useReactFlow>;
  }
}
window.__terms = {};

function TermNode({ id, data }: NodeProps<Node<{ title: string }>>) {
  const box = useRef<HTMLDivElement>(null);
  const { zoom } = useViewport();
  const termRef = useRef<{ term: Terminal; fit: FitAddon } | null>(null);

  useEffect(() => {
    const term = new Terminal({
      fontFamily: "'Cascadia Mono', Consolas, monospace",
      fontSize: 13,
      cursorBlink: true,
      allowProposedApi: true,
      theme: { background: '#0b0d11' },
    });
    const fit = new FitAddon();
    term.loadAddon(fit);
    term.open(box.current!);
    if (WEBGL) term.loadAddon(new WebglAddon());
    term.write('ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789\r\nsegunda linha de texto para selecionar\r\n$ ');
    term.onData((d) => term.write(d === '\r' ? '\r\n$ ' : d));
    fit.fit();
    termRef.current = { term, fit };
    window.__terms[id] = termRef.current;
    const ro = new ResizeObserver(() => fit.fit());
    ro.observe(box.current!);
    return () => {
      ro.disconnect();
      term.dispose();
    };
  }, [id]);

  // Modo semântico: o terminal não é escalado; a fonte acompanha o zoom.
  useEffect(() => {
    if (MODE !== 'semantic' || !termRef.current) return;
    termRef.current.term.options.fontSize = Math.max(6, Math.round(13 * zoom));
    termRef.current.fit.fit();
  }, [zoom]);

  return (
    <div className="win" style={{ width: '100%', height: '100%' }}>
      <div className="title">{data.title}</div>
      {/* nodrag/nowheel/nopan: o xyflow não rouba mouse nem roda do terminal */}
      <div ref={box} className="term nodrag nowheel nopan" data-testid={`term-${id}`} />
    </div>
  );
}

/** Modo overlay: o xyflow só desenha a janela vazia; o xterm vive numa camada FORA do transform,
 *  em escala 1, posicionada em pixels de tela. O zoom muda só a fonte (cols/rows ficam fixos). */
const TITLE_H = 26;
function OverlayTerm({ id, node }: { id: string; node: Node }) {
  const box = useRef<HTMLDivElement>(null);
  const ref = useRef<{ term: Terminal; fit: FitAddon } | null>(null);
  const { x, y, zoom } = useViewport();
  const w = (node.style?.width as number) ?? 520;
  const h = (node.style?.height as number) ?? 320;

  useEffect(() => {
    const term = new Terminal({ fontFamily: "'Cascadia Mono', Consolas, monospace", fontSize: 13 * zoom, cursorBlink: true, allowProposedApi: true, theme: { background: '#0b0d11' } });
    const fit = new FitAddon();
    term.loadAddon(fit);
    term.open(box.current!);
    if (WEBGL) term.loadAddon(new WebglAddon());
    term.write('ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789\r\nsegunda linha de texto para selecionar\r\n$ ');
    term.onData((d) => term.write(d === '\r' ? '\r\n$ ' : d));
    fit.fit();
    ref.current = { term, fit };
    window.__terms[id] = ref.current;
    return () => term.dispose();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  // Zoom: só a fonte muda (cols/rows fixos, sem fit e sem resize de PTY).
  useEffect(() => {
    if (ref.current) ref.current.term.options.fontSize = 13 * zoom;
  }, [zoom]);

  return (
    <div
      ref={box}
      className="term-overlay"
      data-testid={`term-${id}`}
      style={{
        position: 'absolute',
        left: x + node.position.x * zoom,
        top: y + (node.position.y + TITLE_H) * zoom,
        width: w * zoom,
        height: (h - TITLE_H) * zoom,
        background: '#0b0d11',
        overflow: 'hidden',
        zIndex: 10,
      }}
    />
  );
}

function Overlay() {
  return (
    <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 5 }}>
      {nodes.map((n) => (
        <div key={n.id} style={{ pointerEvents: 'auto' }}>
          <OverlayTerm id={n.id} node={n} />
        </div>
      ))}
    </div>
  );
}

function ChromeNode({ data }: NodeProps<Node<{ title: string }>>) {
  return (
    <div className="win" style={{ width: '100%', height: '100%' }}>
      <div className="title" style={{ height: TITLE_H, boxSizing: 'border-box' }}>{data.title}</div>
    </div>
  );
}

function Flow() {
  const rf = useReactFlow();
  window.__rf = rf;
  return MODE === 'overlay' ? <Overlay /> : null;
}

const nodes: Node[] = [
  { id: 'a', type: 'term', position: { x: 60, y: 60 }, data: { title: 'Líder' }, style: { width: 520, height: 320 } },
  { id: 'b', type: 'term', position: { x: 640, y: 60 }, data: { title: 'Dev' }, style: { width: 520, height: 320 } },
];

function App() {
  return (
    <ReactFlowProvider>
      <ReactFlow
        nodes={nodes}
        nodeTypes={{ term: MODE === 'overlay' ? ChromeNode : TermNode }}
        defaultViewport={{ x: 0, y: 0, zoom: 1 }}
        minZoom={0.1}
        maxZoom={4}
        proOptions={{ hideAttribution: true }}
      >
        <Flow />
      </ReactFlow>
    </ReactFlowProvider>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
