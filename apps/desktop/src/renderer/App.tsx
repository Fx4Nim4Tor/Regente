/**
 * A janela: um canvas ocupando tudo, com barra de ferramentas flutuante no topo,
 * workspace no canto superior esquerdo (e o trilho de workspaces abaixo dele), aÃ§Ãµes no
 * direito e zoom no canto inferior direito. As conversas ficam num painel que desliza.
 *
 * Workspaces (L7): todos os nÃ³s de todos os workspaces ficam no xyflow; os de fora do
 * workspace aberto ficam `hidden`. Assim os terminais deles continuam vivos (o xterm guarda
 * a tela e segue recebendo bytes) e trocar de workspace Ã© instantÃ¢neo.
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
  type Viewport,
} from '@xyflow/react';
import type { UiDrawing } from '@regente/protocol';
import { arrange } from '../shared/arrange.ts';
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
import { NewWorkspace, WorkspaceMenu, WorkspaceRail, WorkspaceSwitch } from './Workspaces.tsx';
import { session, useSession } from './session.ts';
import { useTheme } from './theme.ts';

const nodeTypes = { terminal: TerminalNode, note: NoteNode };

type CanvasNode = TermFlowNode | NoteFlowNode;
const NOTE_W = 280;
const NOTE_H = 240;
const NO_DRAWINGS: UiDrawing[] = [];

/** Espera o arrasto/zoom parar antes de mandar o layout ao daemon. */
const LAYOUT_DEBOUNCE_MS = 400;
const FIT = { padding: 0.18, maxZoom: 1 } as const;

/** PosiÃ§Ã£o de um nÃ³ novo: fileiras de trÃªs, com folga. */
const slot = (i: number) => ({ x: 80 + (i % 3) * (NODE_W + 60), y: 110 + Math.floor(i / 3) * (NODE_H + 60) });

const RAIL_KEY = 'regente.rail';
function readRail(): boolean {
  try {
    return localStorage.getItem(RAIL_KEY) !== '0';
  } catch {
    return true;
  }
}

/** Atalho fora de campos de texto e terminais. */
const typing = (e: KeyboardEvent) => !!(e.target as Element).closest?.('input, textarea, select, [contenteditable="true"], .xterm');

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
  const active = s.active;
  const activeRef = useRef(active);
  activeRef.current = active;

  // Agentes e notas do daemon viram nÃ³s do canvas: no lugar salvo (L4) ou, se novos, numa vaga
  // (agente) ou no meio da tela (nota, onde o botÃ£o "Nova nota" a pediu). Os de outros
  // workspaces ficam escondidos.
  useEffect(() => {
    setFlowNodes((prev) => {
      const old = new Map(prev.map((n) => [n.id, n]));
      const perWs = new Map<string, number>();
      const terms = s.nodes.map((node): TermFlowNode => {
        const hidden = node.ws !== active;
        const i = perWs.get(node.ws) ?? 0;
        perWs.set(node.ws, i + 1);
        const was = old.get(node.id);
        if (was?.type === 'terminal') return { ...was, hidden, selected: !hidden && !!was.selected, data: { node } };
        const r = s.layout?.nodes[node.id];
        return r
          ? { id: node.id, type: 'terminal', hidden, position: { x: r.x, y: r.y }, width: r.w, height: r.h, data: { node } }
          : { id: node.id, type: 'terminal', hidden, position: slot(i), width: NODE_W, height: NODE_H, data: { node } };
      });
      const notes = s.notes.map((note): NoteFlowNode => {
        const hidden = note.ws !== active;
        const was = old.get(note.id);
        if (was?.type === 'note') return { ...was, hidden, selected: !hidden && !!was.selected, data: { note } };
        const r = s.layout?.nodes[note.id];
        if (r) return { id: note.id, type: 'note', hidden, position: { x: r.x, y: r.y }, width: r.w, height: r.h, data: { note } };
        const c = rf.screenToFlowPosition({ x: window.innerWidth / 2, y: window.innerHeight / 2 });
        return { id: note.id, type: 'note', hidden, position: { x: Math.round(c.x - NOTE_W / 2), y: Math.round(c.y - NOTE_H / 2) }, width: NOTE_W, height: NOTE_H, data: { note } };
      });
      return [...terms, ...notes];
    });
  }, [s.nodes, s.notes, s.layout, active, rf]);

  const visibleNodes = useMemo(() => s.nodes.filter((n) => n.ws === active), [s.nodes, active]);

  // Desenhos: a janela Ã© a dona (o daemon sÃ³ guarda), um conjunto por workspace; vÃ£o ao
  // daemon quando param de mudar.
  const [byWs, setByWs] = useState<Record<string, UiDrawing[]>>({});
  const dirty = useRef(new Set<string>());
  useEffect(() => {
    dirty.current.clear();
    setByWs(s.drawings);
  }, [s.drawings]);
  const drawings = (active && byWs[active]) || NO_DRAWINGS;
  const setDrawings = useCallback((fn: (list: UiDrawing[]) => UiDrawing[]) => {
    const ws = activeRef.current;
    if (!ws) return;
    dirty.current.add(ws);
    setByWs((m) => ({ ...m, [ws]: fn(m[ws] ?? []) }));
  }, []);
  useEffect(() => {
    if (dirty.current.size === 0) return undefined;
    const t = setTimeout(() => {
      for (const ws of dirty.current) {
        session.request('drawings.set', { ws, drawings: byWs[ws] ?? [] }).catch((e: Error) => session.say(`nÃ£o consegui salvar o desenho: ${e.message}`));
      }
      dirty.current.clear();
    }, LAYOUT_DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [byWs]);

  const [draft, setDraft] = useState<UiDrawing | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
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
      if (!picked || (e.key !== 'Delete' && e.key !== 'Backspace') || typing(e)) return;
      setDrawings((list) => list.filter((d) => d.id !== picked));
      setPicked(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [picked, setDrawings]);

  // Layout de volta ao daemon quando para de mudar (posiÃ§Ã£o, tamanho ou enquadramento do workspace aberto).
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const viewports = useRef<Record<string, Viewport>>({});
  const sendLayout = useCallback(
    (ws: string | null, viewport: Viewport | null) => {
      const nodes = rf.getNodes().map((n) => ({ node: n.id, x: n.position.x, y: n.position.y, w: n.width ?? NODE_W, h: n.height ?? NODE_H }));
      session.request('layout.set', { nodes, viewport, ...(ws && { ws }) }).catch(() => {});
    },
    [rf],
  );
  const saveLayout = useCallback(() => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      const vp = rf.getViewport();
      if (activeRef.current) viewports.current[activeRef.current] = vp;
      sendLayout(activeRef.current, vp);
    }, LAYOUT_DEBOUNCE_MS);
  }, [rf, sendLayout]);
  const geometry = flowNodes.map((n) => `${n.id}:${n.position.x},${n.position.y},${n.width},${n.height}`).join(';');
  useEffect(() => {
    if (geometry) saveLayout();
  }, [geometry, saveLayout]);

  // Enquadramento por workspace. Ao abrir um (inclusive o primeiro, ao subir): volta ao salvo,
  // ou enquadra os nÃ³s dele. Depois, quando chega um agente nele, enquadra todos (atÃ© 100%).
  useEffect(() => {
    if (s.layout) viewports.current = { ...s.layout.viewports, ...viewports.current };
  }, [s.layout]);
  const seen = useRef<{ ws: string | null; count: number }>({ ws: null, count: 0 });
  const fitSoon = useCallback(() => setTimeout(() => void rf.fitView({ ...FIT, duration: 250 }), 60), [rf]);
  useEffect(() => {
    if (!active) return undefined;
    const prev = seen.current;
    const count = visibleNodes.length;
    if (prev.ws !== active) {
      if (prev.ws) {
        // Guarda onde o workspace anterior estava antes de sair dele.
        if (saveTimer.current) clearTimeout(saveTimer.current);
        const vp = rf.getViewport();
        viewports.current[prev.ws] = vp;
        sendLayout(prev.ws, vp);
      }
      seen.current = { ws: active, count };
      setPicked(null);
      setDraft(null);
      (document.activeElement as HTMLElement | null)?.blur?.();
      const vp = viewports.current[active];
      if (vp) {
        void rf.setViewport(vp);
        return undefined;
      }
      if (count === 0 && !s.notes.some((n) => n.ws === active)) {
        void rf.setViewport({ x: 0, y: 0, zoom: 1 });
        return undefined;
      }
      const t = fitSoon();
      return () => clearTimeout(t);
    }
    seen.current = { ws: active, count };
    if (count <= prev.count) return undefined;
    const t = fitSoon();
    return () => clearTimeout(t);
  }, [active, visibleNodes.length, s.notes, rf, sendLayout, fitSoon]);

  const onNodesChange = useCallback((changes: NodeChange<CanvasNode>[]) => setFlowNodes((ns) => applyNodeChanges(changes, ns)), []);
  const focus = useCallback((id: string) => setFlowNodes((ns) => ns.map((n) => (n.selected === (n.id === id) ? n : { ...n, selected: n.id === id }))), []);

  // Organizar: grade dos nÃ³s do workspace aberto, depois enquadra.
  const organize = useCallback(() => {
    const vis = rf.getNodes().filter((n) => !n.hidden);
    const pos = arrange(
      vis.map((n) => ({ id: n.id, kind: n.type === 'note' ? 'note' : 'terminal', x: n.position.x, y: n.position.y, w: n.width ?? NODE_W, h: n.height ?? NODE_H })),
      s.connections.map((c) => [c.a, c.b] as const),
    );
    setFlowNodes((ns) => ns.map((n) => (pos.has(n.id) ? { ...n, position: pos.get(n.id)! } : n)));
    fitSoon();
  }, [rf, s.connections, fitSoon]);

  // Shift+1: enquadrar tudo (como nos editores de canvas).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.shiftKey && !e.ctrlKey && !e.altKey && !e.metaKey && e.code === 'Digit1' && !typing(e)) {
        e.preventDefault();
        void rf.fitView({ ...FIT, duration: 200 });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [rf]);

  // LigaÃ§Ãµes: o daemon Ã© a fonte; a aresta sai do nÃ³ da esquerda para o da direita (sem laÃ§o).
  const [filter, setFilter] = useState<PairFilter | null>(null);
  const activeLinks = useMemo(() => activePairs(s.messages, s.nodes), [s.messages, s.nodes]);
  const edges = useMemo((): Edge[] => {
    const at = new Map(flowNodes.map((n) => [n.id, n]));
    return s.connections.map(({ a, b }) => {
      const [source, target] = (at.get(a)?.position.x ?? 0) <= (at.get(b)?.position.x ?? 0) ? [a, b] : [b, a];
      const key = pairKey(a, b);
      const on = activeLinks.has(key);
      const hidden = !!at.get(a)?.hidden || !!at.get(b)?.hidden;
      return { id: key, source, target, hidden, sourceHandle: 'right', targetHandle: 'left', animated: on, className: on ? 'link active' : 'link', data: { a, b } };
    });
  }, [s.connections, flowNodes, activeLinks]);
  const visibleLinks = edges.filter((e) => !e.hidden).length;

  const onConnect = useCallback((c: Connection) => {
    if (c.source === c.target) return;
    session.request('connection.add', { a: c.source, b: c.target }).catch((e: Error) => session.say(`nÃ£o consegui ligar: ${e.message}`));
  }, []);

  const openPair = useCallback((_e: unknown, edge: Edge) => {
    const [a, b] = edge.id.split('|') as [string, string];
    setFilter({ a, b });
    setChat(true);
  }, []);

  const [rail, setRail] = useState(readRail);
  const toggleRail = () =>
    setRail((v) => {
      try {
        localStorage.setItem(RAIL_KEY, v ? '0' : '1');
      } catch {
        // sem armazenamento: sÃ³ nesta sessÃ£o
      }
      return !v;
    });
  const [pop, setPop] = useState<'menu' | 'new' | null>(null);
  const closePop = useCallback(() => setPop(null), []);

  const status = s.status === 'open' ? 'conectado' : s.status === 'connecting' ? 'conectandoâ€¦' : 'sem daemon, tentando de novoâ€¦';

  return (
    <div className="app" data-platform={window.regente.platform} data-rail={rail}>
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
        {active && visibleNodes.length === 0 && (
          <p id="empty" className="empty">
            Nenhum agente neste workspace. Clique em <Icon name="terminal" size={15} /> na barra para criar um.
          </p>
        )}
        {s.connectionsRequired && visibleNodes.length > 1 && visibleLinks === 0 && (
          <p id="link-hint" className="hint">
            Para dois agentes conversarem, arraste da bolinha na lateral de um atÃ© o outro.
          </p>
        )}
      </div>

      <header className="topbar">
        <div className="top-left no-drag">
          <button id="toggle-rail" className={`icon-btn${rail ? ' active' : ''}`} title={rail ? 'Esconder workspaces' : 'Mostrar workspaces'} aria-label="Barra lateral" aria-pressed={rail} onClick={toggleRail}>
            <Icon name="sidebar" />
          </button>
          <WorkspaceSwitch open={pop === 'menu'} onToggle={() => setPop((p) => (p === 'menu' ? null : 'menu'))} />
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
      {pop === 'menu' && <WorkspaceMenu onClose={closePop} />}
      {pop === 'new' && <NewWorkspace onClose={closePop} />}
      {rail && <WorkspaceRail onNew={() => setPop((p) => (p === 'new' ? null : 'new'))} />}

      <ChatPanel open={chat} filter={filter} onFilter={setFilter} />
      <ZoomControls onOrganize={organize} canOrganize={visibleNodes.length + s.notes.filter((n) => n.ws === active).length > 1} />
    </div>
  );
}

function ZoomControls({ onOrganize, canOrganize }: { onOrganize: () => void; canOrganize: boolean }) {
  const rf = useReactFlow();
  const { zoom } = useViewport();
  return (
    <div className="zoom no-drag">
      <button id="organize" className="icon-btn" title="Organizar: arrumar os nÃ³s em grade" aria-label="Organizar" disabled={!canOrganize} onClick={onOrganize}>
        <Icon name="arrange" />
      </button>
      <button id="fit" className="icon-btn" title="Enquadrar tudo (Shift+1)" aria-label="Enquadrar tudo" onClick={() => void rf.fitView({ ...FIT, duration: 200 })}>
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
