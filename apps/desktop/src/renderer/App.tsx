/**
 * A janela: um canvas ocupando tudo, com barra de ferramentas flutuante no topo,
 * workspace no canto superior esquerdo, ações no direito e zoom no canto inferior direito.
 * As conversas ficam num painel que desliza sobre o canvas.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent as ReactMouseEvent } from 'react';
import {
  Background,
  BackgroundVariant,
  ConnectionMode,
  ReactFlow,
  ReactFlowProvider,
  applyNodeChanges,
  useReactFlow,
  useViewport,
  type Connection,
  type Edge,
  type NodeChange,
} from '@xyflow/react';
import type { UiDrawing } from '@regente/protocol';
import { activePairs, pairKey } from '../shared/model.ts';
import { ChatPanel, type PairFilter } from './ChatPanel.tsx';
import { Composer } from './Composer.tsx';
import { DrawCapture, DrawingLayer } from './Drawings.tsx';
import { NoteNode, type NoteFlowNode } from './NoteNode.tsx';
import { useTool } from './tool-store.ts';
import { pickDrawing } from '../shared/drawing.ts';
import { Icon } from './Icon.tsx';
import { NODE_H, NODE_W } from './canvas-layout.ts';
import { TerminalLayer, TerminalNode, type TermFlowNode } from './TerminalNode.tsx';
import { Toolbar } from './Toolbar.tsx';
import { session, useSession } from './session.ts';
import { useTheme } from './theme.ts';

const nodeTypes = { terminal: TerminalNode, note: NoteNode };

type CanvasNode = TermFlowNode | NoteFlowNode;
const NOTE_W = 280;
const NOTE_H = 240;

/** Espera o arrasto/zoom parar antes de mandar o layout ao daemon. */
const LAYOUT_DEBOUNCE_MS = 400;

/** Posição de um nó novo: fileiras de três, com folga. */
const slot = (i: number) => ({ x: 80 + (i % 3) * (NODE_W + 60), y: 110 + Math.floor(i / 3) * (NODE_H + 60) });

export function App() {
  return (
    <ReactFlowProvider>
      <Shell />
    </ReactFlowProvider>
  );
}

function Shell() {
  const s = useSession();
  const [theme, toggleTheme] = useTheme();
  const [chat, setChat] = useState(false);
  const [flowNodes, setFlowNodes] = useState<CanvasNode[]>([]);
  const rf = useReactFlow();
  const known = useRef(0);

  // Agentes e notas do daemon viram nós do canvas: no lugar salvo (L4) ou, se novos, numa vaga
  // (agente) ou no meio da tela (nota, onde o botão "Nova nota" a pediu).
  useEffect(() => {
    setFlowNodes((prev) => {
      const old = new Map(prev.map((n) => [n.id, n]));
      const terms = s.nodes.map((node, i): TermFlowNode => {
        const was = old.get(node.id);
        if (was?.type === 'terminal') return { ...was, data: { node } };
        const r = s.layout?.nodes[node.id];
        return r
          ? { id: node.id, type: 'terminal', position: { x: r.x, y: r.y }, width: r.w, height: r.h, data: { node } }
          : { id: node.id, type: 'terminal', position: slot(i), width: NODE_W, height: NODE_H, data: { node } };
      });
      const notes = s.notes.map((note): NoteFlowNode => {
        const was = old.get(note.id);
        if (was?.type === 'note') return { ...was, data: { note } };
        const r = s.layout?.nodes[note.id];
        if (r) return { id: note.id, type: 'note', position: { x: r.x, y: r.y }, width: r.w, height: r.h, data: { note } };
        const c = rf.screenToFlowPosition({ x: window.innerWidth / 2, y: window.innerHeight / 2 });
        return { id: note.id, type: 'note', position: { x: Math.round(c.x - NOTE_W / 2), y: Math.round(c.y - NOTE_H / 2) }, width: NOTE_W, height: NOTE_H, data: { note } };
      });
      return [...terms, ...notes];
    });
  }, [s.nodes, s.notes, s.layout, rf]);

  // Desenhos: a janela é a dona (o daemon só guarda); vão ao daemon quando param de mudar.
  const [drawings, setDrawings] = useState<UiDrawing[]>([]);
  const [draft, setDraft] = useState<UiDrawing | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const fromSession = useRef(true);
  useEffect(() => {
    fromSession.current = true;
    setDrawings(s.drawings);
  }, [s.drawings]);
  useEffect(() => {
    if (fromSession.current) {
      fromSession.current = false;
      return undefined;
    }
    const t = setTimeout(() => session.request('drawings.set', { drawings }).catch((e: Error) => session.say(`não consegui salvar o desenho: ${e.message}`)), LAYOUT_DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [drawings]);
  const tool = useTool();
  const pickAt = useCallback(
    (e: ReactMouseEvent) => {
      const f = rf.screenToFlowPosition({ x: e.clientX, y: e.clientY });
      setPicked(pickDrawing(drawings, f.x, f.y, 8 / rf.getZoom()));
    },
    [rf, drawings],
  );
  // Delete/Backspace apaga o desenho escolhido (fora de campos de texto e terminais).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!picked || (e.key !== 'Delete' && e.key !== 'Backspace')) return;
      if ((e.target as Element).closest?.('input, textarea, [contenteditable="true"], .xterm')) return;
      setDrawings((list) => list.filter((d) => d.id !== picked));
      setPicked(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [picked]);

  // Ao abrir: volta ao enquadramento salvo. Depois, quando chega um agente, enquadra todos (até 100%).
  useEffect(() => {
    const first = known.current === 0 && s.nodes.length > 0;
    const grew = s.nodes.length > known.current;
    known.current = s.nodes.length;
    if (first && s.layout?.viewport) {
      void rf.setViewport(s.layout.viewport);
      return undefined;
    }
    if (!grew) return undefined;
    const t = setTimeout(() => void rf.fitView({ padding: 0.18, maxZoom: 1, duration: 250 }), 60);
    return () => clearTimeout(t);
  }, [s.nodes.length, s.layout, rf]);

  // Layout de volta ao daemon quando para de mudar (posição, tamanho ou enquadramento).
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saveLayout = useCallback(() => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      const nodes = rf.getNodes().map((n) => ({ node: n.id, x: n.position.x, y: n.position.y, w: n.width ?? NODE_W, h: n.height ?? NODE_H }));
      session.request('layout.set', { nodes, viewport: rf.getViewport() }).catch(() => {});
    }, LAYOUT_DEBOUNCE_MS);
  }, [rf]);
  const geometry = flowNodes.map((n) => `${n.id}:${n.position.x},${n.position.y},${n.width},${n.height}`).join(';');
  useEffect(() => {
    if (geometry) saveLayout();
  }, [geometry, saveLayout]);

  const onNodesChange = useCallback((changes: NodeChange<CanvasNode>[]) => setFlowNodes((ns) => applyNodeChanges(changes, ns)), []);
  const focus = useCallback((id: string) => setFlowNodes((ns) => ns.map((n) => (n.selected === (n.id === id) ? n : { ...n, selected: n.id === id }))), []);

  // Ligações: o daemon é a fonte; a aresta sai do nó da esquerda para o da direita (sem laço).
  const [filter, setFilter] = useState<PairFilter | null>(null);
  const active = useMemo(() => activePairs(s.messages, s.nodes), [s.messages, s.nodes]);
  const edges = useMemo((): Edge[] => {
    const x = new Map(flowNodes.map((n) => [n.id, n.position.x]));
    return s.connections.map(({ a, b }) => {
      const [source, target] = (x.get(a) ?? 0) <= (x.get(b) ?? 0) ? [a, b] : [b, a];
      const key = pairKey(a, b);
      const on = active.has(key);
      return { id: key, source, target, sourceHandle: 'right', targetHandle: 'left', animated: on, className: on ? 'link active' : 'link', data: { a, b } };
    });
  }, [s.connections, flowNodes, active]);

  const onConnect = useCallback((c: Connection) => {
    if (c.source === c.target) return;
    session.request('connection.add', { a: c.source, b: c.target }).catch((e: Error) => session.say(`não consegui ligar: ${e.message}`));
  }, []);

  const openPair = useCallback((_e: unknown, edge: Edge) => {
    const [a, b] = edge.id.split('|') as [string, string];
    setFilter({ a, b });
    setChat(true);
  }, []);

  const status = s.status === 'open' ? 'conectado' : s.status === 'connecting' ? 'conectando…' : 'sem daemon, tentando de novo…';

  return (
    <div className="app" data-platform={window.regente.platform}>
      <div className="canvas">
        <DrawingLayer drawings={drawings} draft={draft} selected={picked} />
        <ReactFlow
          nodes={flowNodes}
          edges={edges}
          nodeTypes={nodeTypes}
          onNodesChange={onNodesChange}
          onConnect={onConnect}
          onEdgeClick={openPair}
          onPaneClick={pickAt}
          panOnDrag={tool === 'select'}
          onMoveEnd={saveLayout}
          connectionMode={ConnectionMode.Loose}
          connectionRadius={36}
          minZoom={0.1}
          maxZoom={2}
          deleteKeyCode={null}
          zoomOnDoubleClick={false}
          proOptions={{ hideAttribution: true }}
        >
          <Background variant={BackgroundVariant.Dots} gap={22} size={1.6} color="var(--dot)" />
        </ReactFlow>
        <TerminalLayer onFocus={focus} />
        <Composer />
        <DrawCapture
          onDraft={setDraft}
          onCommit={(d) => {
            setDrawings((list) => [...list, d]);
            setPicked(null);
          }}
        />
        {s.nodes.length === 0 && (
          <p id="empty" className="empty">
            Nenhum agente ainda. Clique em <Icon name="terminal" size={15} /> na barra para criar um.
          </p>
        )}
        {s.connectionsRequired && s.nodes.length > 1 && s.connections.length === 0 && (
          <p id="link-hint" className="hint">
            Para dois agentes conversarem, arraste da bolinha na lateral de um até o outro.
          </p>
        )}
      </div>

      <header className="topbar">
        <div className="top-left no-drag">
          <button className="icon-btn" disabled title="Barra lateral (em breve)" aria-label="Barra lateral">
            <Icon name="sidebar" />
          </button>
          <span className="workspace" title="Workspace atual">
            <Icon name="folder" size={15} />
            Regente
          </span>
        </div>
        <Toolbar />
        <div className="top-right no-drag">
          <button id="toggle-chat" className={`icon-btn${chat ? ' active' : ''}`} title="Conversas entre agentes" aria-label="Conversas" aria-pressed={chat} onClick={() => setChat((v) => !v)}>
            <Icon name="chat" />
          </button>
          <button className="icon-btn" title={theme === 'dark' ? 'Tema claro' : 'Tema escuro'} aria-label="Alternar tema" onClick={toggleTheme}>
            <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
          </button>
          <span id="conn" className="conn" data-status={s.status} title={s.detail}>
            {status}
          </span>
        </div>
      </header>

      <ChatPanel open={chat} filter={filter} onFilter={setFilter} />
      <ZoomControls />
    </div>
  );
}

function ZoomControls() {
  const rf = useReactFlow();
  const { zoom } = useViewport();
  return (
    <div className="zoom no-drag">
      <button className="icon-btn" title="Enquadrar tudo" aria-label="Enquadrar tudo" onClick={() => void rf.fitView({ padding: 0.18, maxZoom: 1, duration: 200 })}>
        <Icon name="fit" />
      </button>
      <span className="zoom-group">
        <button className="icon-btn" title="Menos zoom" aria-label="Menos zoom" onClick={() => void rf.zoomOut({ duration: 150 })}>
          <Icon name="minus" size={16} />
        </button>
        <button className="zoom-value" title="Voltar a 100%" onClick={() => void rf.zoomTo(1, { duration: 150 })}>
          {Math.round(zoom * 100)}%
        </button>
        <button className="icon-btn" title="Mais zoom" aria-label="Mais zoom" onClick={() => void rf.zoomIn({ duration: 150 })}>
          <Icon name="plus" size={16} />
        </button>
      </span>
    </div>
  );
}
