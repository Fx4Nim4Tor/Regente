/**
 * Terminal no canvas, em duas peças (resultado da L0, docs/PLANO-LAYOUT-CANVAS.md):
 *
 * - `TerminalNode`: só a moldura (título, miolo vazio, rodapé), um nó do xyflow que sofre o zoom.
 * - `TerminalLayer`/`TermView`: o xterm de verdade, numa camada FORA do transform do xyflow,
 *   em pixels de tela. O xterm erra a seleção do mouse quando está dentro de um elemento
 *   escalado; assim o zoom só muda a fonte e cols × rows ficam fixos (o PTY não é redimensionado).
 */
import { useEffect, useRef, type CSSProperties } from 'react';
import { Handle, Position, useNodes, useViewport, type Node, type NodeProps } from '@xyflow/react';
import { FitAddon } from '@xterm/addon-fit';
import { Unicode11Addon } from '@xterm/addon-unicode11';
import { Terminal } from '@xterm/xterm';
import type { UiNode } from '@regente/protocol';
import { STATE_LOOK, describeNode } from '../shared/model.ts';
import { Icon } from './Icon.tsx';
import { session, useSession } from './session.ts';
import { useTheme, xtermTheme } from './theme.ts';

export type TermData = { node: UiNode };
export type TermFlowNode = Node<TermData, 'terminal'>;

export const NODE_W = 560;
export const NODE_H = 360;
const HEAD_H = 34;
const FOOT_H = 28;
const FONT = 13;

export function TerminalNode({ data }: NodeProps<TermFlowNode>) {
  const { presets } = useSession();
  const n = data.node;
  const look = STATE_LOOK[n.state];
  const preset = presets.find((p) => p.id === n.preset)?.label ?? n.preset;

  const stop = () => {
    if (!confirm(`Encerrar ${n.name}? O processo do agente será finalizado.`)) return;
    session.request('node.stop', { node: n.id }).catch((e: Error) => session.say(`não consegui parar ${n.name}: ${e.message}`));
  };

  return (
    <div className="panel" data-state={n.state} data-node={n.id} style={{ '--state': look.color } as CSSProperties}>
      <div className="panel-head">
        <span className="dot" />
        <span className="panel-name">{n.name}</span>
        <span className="panel-preset">{preset}</span>
        <button className="icon-btn panel-stop nodrag" title="Encerrar o processo deste agente" disabled={n.state === 'exited'} onClick={stop}>
          <Icon name="close" size={14} />
        </button>
      </div>
      <div className="panel-body" />
      <div className="panel-foot">
        <Icon name="folder" size={13} />
        <span className="panel-cwd" title={n.cwd ?? ''}>
          {n.cwd ?? ''}
        </span>
        <span className="panel-state" title={describeNode(n)}>
          {describeNode(n)}
        </span>
      </div>
      <Handle type="target" position={Position.Left} className="handle" isConnectable={false} />
      <Handle type="source" position={Position.Right} className="handle" isConnectable={false} />
    </div>
  );
}

export function TerminalLayer({ onFocus }: { onFocus: (id: string) => void }) {
  const nodes = useNodes<TermFlowNode>();
  const { x, y, zoom } = useViewport();
  return (
    <div className="term-layer">
      {nodes.map((n) => (
        <TermView key={n.id} flow={n} x={x} y={y} zoom={zoom} onFocus={onFocus} />
      ))}
    </div>
  );
}

interface Live {
  term: Terminal;
  sent: { cols: number; rows: number };
}

function TermView({ flow, x, y, zoom, onFocus }: { flow: TermFlowNode; x: number; y: number; zoom: number; onFocus: (id: string) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const live = useRef<Live | null>(null);
  const zoomNow = useRef(zoom);
  zoomNow.current = zoom;
  const [theme] = useTheme();
  const themeNow = useRef(theme);
  themeNow.current = theme;
  const node = flow.data.node;
  const id = node.id;
  const w = flow.width ?? NODE_W;
  const bodyH = (flow.height ?? NODE_H) - HEAD_H - FOOT_H;

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const term = new Terminal({
      fontFamily: "'Cascadia Mono', Consolas, 'DejaVu Sans Mono', monospace",
      fontSize: FONT,
      cursorBlink: true,
      scrollback: 5000,
      allowProposedApi: true,
      theme: xtermTheme(themeNow.current),
    });
    const fit = new FitAddon();
    term.loadAddon(fit);
    term.loadAddon(new Unicode11Addon());
    term.unicode.activeVersion = '11';

    // cols × rows saem da medida em escala 1, para não variarem com o zoom em que o nó nasceu.
    const place = (z: number) => {
      el.style.setProperty('--z', String(z));
      el.style.width = `${w * z}px`;
      el.style.height = `${bodyH * z}px`;
    };
    place(1);
    term.open(el);
    fit.fit();
    place(zoomNow.current);
    term.options.fontSize = Math.max(3, FONT * zoomNow.current);

    const state: Live = { term, sent: { cols: 0, rows: 0 } };
    live.current = state;
    const sendSize = () => {
      if (node.state === 'exited') return;
      state.sent = { cols: term.cols, rows: term.rows };
      session.resize(id, term.cols, term.rows);
    };
    sendSize();

    // Teclado do humano vai para o daemon, que controla o rascunho e o PTY.
    term.onData((d) => session.input(id, d));
    term.onBinary((d) => session.input(id, d));
    const detach = session.attach(id, {
      snapshot: (data) => {
        term.reset();
        term.write(data);
        sendSize();
      },
      data: (data) => term.write(data),
    });
    return () => {
      detach();
      live.current = null;
      term.dispose();
    };
    // Só nasce de novo para outro nó; tamanho e zoom são tratados abaixo.
  }, [id]);

  useEffect(() => {
    if (live.current) live.current.term.options.fontSize = Math.max(3, FONT * zoom);
  }, [zoom]);

  useEffect(() => {
    if (live.current) live.current.term.options.theme = xtermTheme(theme);
  }, [theme]);

  const style: CSSProperties & Record<'--z', number> = {
    '--z': zoom,
    left: x + flow.position.x * zoom,
    top: y + (flow.position.y + HEAD_H) * zoom,
    width: w * zoom,
    height: bodyH * zoom,
  };
  return (
    <div
      ref={box}
      className="term-box"
      data-node={id}
      data-name={node.name}
      data-state={node.state}
      style={style}
      onPointerDown={() => onFocus(id)}
    />
  );
}
