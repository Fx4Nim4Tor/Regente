/**
 * A janela: um canvas ocupando tudo, com barra de ferramentas flutuante no topo,
 * workspace no canto superior esquerdo (e o trilho de workspaces abaixo dele), ações no
 * direito e zoom no canto inferior direito. As conversas ficam num painel que desliza.
 *
 * Workspaces (L7): todos os nós de todos os workspaces ficam no xyflow; os de fora do
 * workspace aberto ficam `hidden`. Assim os terminais deles continuam vivos (o xterm guarda
 * a tela e segue recebendo bytes) e trocar de workspace é instantâneo.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent as ReactDragEvent, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent } from 'react';
import {
  Background,
  BackgroundVariant,
  ConnectionMode,
  MarkerType,
  ReactFlow,
  ReactFlowProvider,
  SelectionMode,
  applyNodeChanges,
  useReactFlow,
  useStore,
  useStoreApi,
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
import { ScreenshotTool } from './Screenshot.tsx';
import { FloatingEdge } from './Links.tsx';
import { NoteNode, type NoteFlowNode } from './NoteNode.tsx';
import { PlaceCapture } from './Placement.tsx';
import { attachFiles, expectPortal, takeAttachment, takeAutomation, takeCraft, takeNote, takePortal, takeTerminal } from './placement-store.ts';
import { AttachmentNode, type AttachmentFlowNode } from './AttachmentNode.tsx';
import { FolderNode, type FolderFlowNode } from './FolderNode.tsx';
import { AUTOMATION_H, AUTOMATION_W, AutomationNode, type AutomationFlowNode } from './AutomationNode.tsx';
import { CRAFT_H, CRAFT_W, CraftNode, type CraftFlowNode } from './CraftNode.tsx';
import { onDownloadFolder } from './portal-store.ts';
import { noteRemovedExtras, popStep, pushStep, setLocator, type Rect, type UndoLink } from './undo-store.ts';
import { PORTAL_H, PORTAL_W, PortalNode, type PortalFlowNode } from './PortalNode.tsx';
import { runAndroid } from './AndroidNode.tsx';
import { setTool, useTool } from './tool-store.ts';
import { Cursors, ShareBanner, usePresenceSender } from './Share.tsx';
import { drawingInBox, moveDrawing, pickDrawing, polylineInBox, type Box } from '../shared/drawing.ts';
import { Icon } from './Icon.tsx';
import { NODE_H, NODE_W, onStage } from './canvas-layout.ts';
import { TerminalLayer, TerminalNode, type TermFlowNode } from './TerminalNode.tsx';
import { Toolbar } from './Toolbar.tsx';
import { NewWorkspace, WorkspaceMenu, WorkspaceRail, WorkspaceSwitch } from './Workspaces.tsx';
import { openCraft, session, useSession } from './session.ts';
import { useTheme } from './theme.ts';
import { ConfirmDialog, ask, choose } from './Confirm.tsx';
import { SkillsSidebar } from './SkillsSidebar.tsx';
import { MdPanel } from './MdPanel.tsx';
import { TeamProposalDialog } from './TeamProposal.tsx';
import { VaultPanel } from './VaultPanel.tsx';
import { UsagePanel } from './UsagePanel.tsx';
import { toggleSkills, useSkills } from './skills-store.ts';

const nodeTypes = { terminal: TerminalNode, note: NoteNode, portal: PortalNode, attachment: AttachmentNode, folder: FolderNode, automation: AutomationNode, craft: CraftNode };
const edgeTypes = { floating: FloatingEdge };

type CanvasNode = TermFlowNode | NoteFlowNode | PortalFlowNode | AttachmentFlowNode | FolderFlowNode | AutomationFlowNode | CraftFlowNode;
const NOTE_W = 280;
/** Pasta de downloads nova (o daemon usa o mesmo). */
const FOLDER_W = 300;
const FOLDER_H = 260;
const NOTE_H = 240;
const NO_DRAWINGS: UiDrawing[] = [];
const NONE: ReadonlySet<string> = new Set();
const sameSet = (a: ReadonlySet<string>, b: ReadonlySet<string>) => a.size === b.size && [...a].every((x) => b.has(x));

/** A ligação (pelo caminho desenhado pelo xyflow, em coordenadas do canvas) encosta no retângulo? */
/** Mesmos valores (os objetos do daemon por identidade; listas pequenas, como agentes, pelo conteúdo). */
function sameData(a: Record<string, unknown>, b: Record<string, unknown>): boolean {
  const ka = Object.keys(a);
  if (ka.length !== Object.keys(b).length) return false;
  return ka.every((k) => a[k] === b[k] || (Array.isArray(a[k]) && Array.isArray(b[k]) && JSON.stringify(a[k]) === JSON.stringify(b[k])));
}

/**
 * H28: o bloco que não mudou continua o mesmo objeto, e o React Flow não redesenha. Antes, cada
 * mensagem do daemon (um agente mudando de estado) redesenhava todos os blocos do canvas.
 */
function keepNode<N extends { hidden?: boolean; selected?: boolean; data: Record<string, unknown> }>(was: N, hidden: boolean, data: N['data']): N {
  const d = sameData(was.data, data) ? was.data : data;
  const selected = !hidden && !!was.selected;
  if (d === was.data && !!was.hidden === hidden && !!was.selected === selected) return was;
  return { ...was, hidden, selected, data: d };
}

function linkInBox(id: string, r: Box): boolean {
  const path = document.querySelector<SVGPathElement>(`.react-flow__edge[data-id="${CSS.escape(id)}"] path.react-flow__edge-path`);
  if (!path) return false;
  const len = path.getTotalLength();
  const n = Math.max(8, Math.ceil(len / 12));
  const pts: number[] = [];
  for (let i = 0; i <= n; i++) {
    const q = path.getPointAtLength((len * i) / n);
    pts.push(q.x, q.y);
  }
  return polylineInBox(pts, r);
}

/** Tamanho de um anexo novo (o daemon usa o mesmo). */
const ATTACHMENT_SIZE = {
  image: { w: 360, h: 300 },
  pdf: { w: 440, h: 560 },
  text: { w: 420, h: 340 },
  other: { w: 280, h: 140 },
} as const;

/** Navegador novo com o endereço dado (URL arrastada ou colada no canvas, C5). */
function openPortalAt(url: string, at: { x: number; y: number }, ws: string | null): void {
  const rect = { x: Math.round(at.x), y: Math.round(at.y), w: PORTAL_W, h: PORTAL_H };
  if (ws) expectPortal(ws, rect);
  session.request('portal.add', { ...(ws && { ws }), ...rect, url }).catch((e: Error) => session.say(`não consegui abrir o endereço: ${e.message}`));
}

/** Espera o arrasto/zoom parar antes de mandar o layout ao daemon. */
const LAYOUT_DEBOUNCE_MS = 400;
const FIT = { padding: 0.18, maxZoom: 1 } as const;

/** Posição de um nó novo: fileiras de três, com folga. */
const slot = (i: number) => ({ x: 80 + (i % 3) * (NODE_W + 60), y: 110 + Math.floor(i / 3) * (NODE_H + 60) });

const RAIL_KEY = 'regente.rail';
function readRail(): boolean {
  try {
    return localStorage.getItem(RAIL_KEY) !== '0';
  } catch {
    return true;
  }
}

/** Lugar de itens que o Ctrl+Z trouxe de volta (H17): usado quando o item reaparece. */
const pendingRects = new Map<string, Rect>();
/** Agentes voltando pelo Ctrl+Z: o canvas não se reenquadra por eles (fica onde você estava). */
let undoAgents = 0;
function takePending(id: string): Rect | undefined {
  const r = pendingRects.get(id);
  if (r) pendingRects.delete(id);
  return r;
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
  const sessionNow = useRef(s);
  sessionNow.current = s;
  const [theme, toggleTheme] = useTheme();
  const [chat, setChat] = useState(false);
  /** H32: painel do cofre do workspace. */
  const [vault, setVault] = useState(false);
  // H47: painel de uso do workspace.
  const [usage, setUsage] = useState(false);
  const skillsOpen = useSkills().open;
  const [flowNodes, setFlowNodes] = useState<CanvasNode[]>([]);
  const rf = useReactFlow();
  const active = s.active;
  const activeRef = useRef(active);
  activeRef.current = active;
  // Workspace de outra pessoa (C6): quem só vê não mexe no canvas.
  // H28: ao abrir um workspace (o Regente abrindo ou trocando de workspace), os editores dele já
  // abrem; um bloco colocado depois espera o Abrir. Cada um só uma vez por sessão do Regente
  // (fechou à mão, fica fechado).
  const autoOpened = useRef(new Set<string>());
  const craftsNow = useRef(s.crafts);
  craftsNow.current = s.crafts;
  const catalogNow = useRef(s.craftCatalog);
  catalogNow.current = s.craftCatalog;
  const craftsLoaded = s.craftCatalog.length > 0;
  useEffect(() => {
    if (!active || !craftsLoaded) return;
    const installed = new Set(catalogNow.current.filter((e) => e.installed).map((e) => e.app));
    for (const c of craftsNow.current) {
      if (c.ws !== active || c.running || c.starting || autoOpened.current.has(c.id) || !installed.has(c.app)) continue;
      autoOpened.current.add(c.id);
      openCraft(c.id).catch(() => {});
    }
  }, [active, craftsLoaded]);
  const remote = s.workspaces.find((w) => w.id === active)?.remote;
  const readOnly = remote?.role === 'view';
  const readOnlyRef = useRef(readOnly);
  readOnlyRef.current = readOnly;
  useEffect(() => {
    if (readOnly) setTool('select');
  }, [readOnly]);
  const wsById = useMemo(() => new Map(s.workspaces.map((w) => [w.id, w])), [s.workspaces]);

  // Agentes e notas do daemon viram nós do canvas: no lugar salvo (L4) ou, se novos, numa vaga
  // (agente) ou no meio da tela (nota, onde o botão "Nova nota" a pediu). Os de outros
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
        // Terminal remoto (C6): quem entrou para editar digita em todos (H35: acesso total); quem
        // entrou para ver, só com liberação. Terminal seu compartilhado: botão de liberar.
        const r0 = wsById.get(node.ws)?.remote;
        const share = s.shares[node.ws];
        const data = {
          node,
          remote: !!r0 && !node.local,
          canType: !r0 || !!node.local || r0.role === 'edit' || r0.grants.includes(node.id),
          ...(share && node.terminal && { granted: share.grants.includes(node.id) }),
        };
        if (was?.type === 'terminal') return keepNode(was, hidden, data);
        // Lugar escolhido no modo "posicionar" (C2), senão o salvo, senão a próxima vaga.
        const r = takePending(node.id) ?? takeTerminal(node.ws, node.name) ?? s.layout?.nodes[node.id];
        return r
          ? { id: node.id, type: 'terminal', hidden, position: { x: r.x, y: r.y }, width: r.w, height: r.h, data }
          : { id: node.id, type: 'terminal', hidden, position: slot(i), width: NODE_W, height: NODE_H, data };
      });
      const notes = s.notes.map((note): NoteFlowNode => {
        const hidden = note.ws !== active;
        const was = old.get(note.id);
        if (was?.type === 'note') return keepNode(was, hidden, { note });
        const r = takePending(note.id) ?? s.layout?.nodes[note.id] ?? takeNote(note.ws);
        if (r) return { id: note.id, type: 'note', hidden, position: { x: r.x, y: r.y }, width: r.w, height: r.h, data: { note } };
        const c = rf.screenToFlowPosition({ x: window.innerWidth / 2, y: window.innerHeight / 2 });
        return { id: note.id, type: 'note', hidden, position: { x: Math.round(c.x - NOTE_W / 2), y: Math.round(c.y - NOTE_H / 2) }, width: NOTE_W, height: NOTE_H, data: { note } };
      });
      const portals = s.portals.map((portal): PortalFlowNode => {
        // A página (<webview>) mora na camada de tela (G1) e continua viva com o nó escondido.
        const hidden = portal.ws !== active;
        const was = old.get(portal.id);
        const data = { portal, downloads: s.folders.find((f) => f.portal === portal.id)?.path };
        if (was?.type === 'portal') return keepNode(was, hidden, data);
        const r = takePending(portal.id) ?? s.layout?.nodes[portal.id] ?? takePortal(portal.ws) ?? { x: 120, y: 120, w: PORTAL_W, h: PORTAL_H };
        return { id: portal.id, type: 'portal', hidden, position: { x: r.x, y: r.y }, width: r.w, height: r.h, data };
      });
      const folders = s.folders.map((folder): FolderFlowNode => {
        const hidden = folder.ws !== active;
        const was = old.get(folder.id);
        const portalTitle = folder.portal ? (s.portals.find((p) => p.id === folder.portal)?.title ?? '') : null;
        const data = { folder, portalTitle };
        if (was?.type === 'folder') return keepNode(was, hidden, data);
        // Pasta nova (o layout da assinatura ainda não a tem): no lugar da pasta anterior deste
        // navegador, senão à direita dele. Sem isso ela nascia em (120, 120), longe do navegador.
        const prev = folder.portal ? [...old.values()].find((n) => n.type === 'folder' && n.data.folder.portal === folder.portal) : undefined;
        const host = folder.portal ? portals.find((p) => p.id === folder.portal) : undefined;
        const r =
          takePending(folder.id) ??
          s.layout?.nodes[folder.id] ??
          (prev && { x: prev.position.x, y: prev.position.y, w: prev.width ?? FOLDER_W, h: prev.height ?? FOLDER_H }) ??
          (host && { x: Math.round(host.position.x + (host.width ?? PORTAL_W) + 40), y: Math.round(host.position.y), w: FOLDER_W, h: FOLDER_H }) ?? { x: 120, y: 120, w: FOLDER_W, h: FOLDER_H };
        return { id: folder.id, type: 'folder', hidden, position: { x: r.x, y: r.y }, width: r.w, height: r.h, data };
      });
      const files = s.attachments.map((attachment): AttachmentFlowNode => {
        const hidden = attachment.ws !== active;
        const was = old.get(attachment.id);
        if (was?.type === 'attachment') return keepNode(was, hidden, { attachment });
        const size = ATTACHMENT_SIZE[attachment.kind];
        const r = takePending(attachment.id) ?? s.layout?.nodes[attachment.id] ?? { ...(takeAttachment(attachment.ws) ?? { x: 120, y: 120 }), ...size };
        return { id: attachment.id, type: 'attachment', hidden, position: { x: r.x, y: r.y }, width: r.w, height: r.h, data: { attachment } };
      });
      // H21: blocos de automação, com os agentes ligados a cada um (para os seletores do bloco).
      const automations = s.automations.map((automation): AutomationFlowNode => {
        const hidden = automation.ws !== active;
        const was = old.get(automation.id);
        const linked = s.connections.flatMap((c) => (c.a === automation.id ? [c.b] : c.b === automation.id ? [c.a] : []));
        const agents = s.nodes.filter((n) => linked.includes(n.id)).map((n) => ({ id: n.id, name: n.name }));
        const data = { automation, agents };
        if (was?.type === 'automation') return keepNode(was, hidden, data);
        const r = takePending(automation.id) ?? s.layout?.nodes[automation.id] ?? takeAutomation(automation.ws) ?? { x: 120, y: 120, w: AUTOMATION_W, h: AUTOMATION_H };
        return { id: automation.id, type: 'automation', hidden, position: { x: r.x, y: r.y }, width: r.w, height: r.h, data };
      });
      // H25: apps de criação, com os agentes ligados e a versão instalada.
      const crafts = s.crafts.map((craft): CraftFlowNode => {
        const hidden = craft.ws !== active;
        const was = old.get(craft.id);
        const linked = s.connections.flatMap((c) => (c.a === craft.id ? [c.b] : c.b === craft.id ? [c.a] : []));
        const agents = s.nodes.filter((n) => linked.includes(n.id)).map((n) => ({ id: n.id, name: n.name }));
        const data = { craft, agents, version: s.craftCatalog.find((e) => e.app === craft.app)?.installed ?? null };
        if (was?.type === 'craft') return keepNode(was, hidden, data);
        const r = takePending(craft.id) ?? s.layout?.nodes[craft.id] ?? takeCraft(craft.ws) ?? { x: 120, y: 120, w: CRAFT_W, h: CRAFT_H };
        return { id: craft.id, type: 'craft', hidden, position: { x: r.x, y: r.y }, width: r.w, height: r.h, data };
      });
      return [...terms, ...notes, ...portals, ...files, ...folders, ...automations, ...crafts];
    });
  }, [s.nodes, s.notes, s.portals, s.attachments, s.folders, s.automations, s.crafts, s.craftCatalog, s.connections, s.layout, s.shares, wsById, active, rf]);

  // Aparelhos Android em uso (E1): os que nenhum nó usa (em nenhum workspace) desligam sozinhos depois de um tempo.
  const avdsInUse = [...new Set(s.portals.filter((p) => p.device === 'android' && p.avd && !wsById.get(p.ws)?.remote).map((p) => p.avd!))].sort().join('\n');
  useEffect(() => {
    void window.regente.android.keep(avdsInUse ? avdsInUse.split('\n') : []).catch(() => {});
  }, [avdsInUse]);

  // Comandos dos agentes para os Androids (E3): registrados aqui, valem mesmo com o nó fora da tela.
  const androidPortals = s.portals
    .filter((p) => p.device === 'android' && p.avd && !wsById.get(p.ws)?.remote)
    .map((p) => `${p.id}=${p.avd}`)
    .join('\n');
  useEffect(() => {
    if (!androidPortals) return undefined;
    const offs = androidPortals.split('\n').map((line) => {
      const [id, avd] = line.split('=') as [string, string];
      return session.onPortalCommand(id, (c) => runAndroid(avd, c));
    });
    return () => offs.forEach((off) => off());
  }, [androidPortals]);

  // Posições mudadas por outra pessoa (C6): aplica, menos no que você está arrastando agora.
  const sent = useRef(new Map<string, string>());
  useEffect(() => {
    const m = s.moves;
    if (!m.seq) return;
    setFlowNodes((ns) =>
      ns.map((n) => {
        const r = m.nodes[n.id];
        if (!r || n.dragging) return n;
        sent.current.set(n.id, `${r.x},${r.y},${r.w},${r.h}`);
        return { ...n, position: { x: r.x, y: r.y }, width: r.w, height: r.h };
      }),
    );
  }, [s.moves]);

  // Arrastar arquivos para o canvas anexa (C5); arrastar ou colar um endereço abre um navegador.
  const onDrop = useCallback(
    (e: ReactDragEvent) => {
      if (readOnlyRef.current) return;
      const files = [...e.dataTransfer.files];
      const url = e.dataTransfer.getData('text/uri-list').split('\n')[0]?.trim() || e.dataTransfer.getData('text/plain').trim();
      if (!files.length && !/^https?:\/\//i.test(url)) return;
      e.preventDefault();
      const at = rf.screenToFlowPosition({ x: e.clientX, y: e.clientY });
      const ws = activeRef.current;
      if (files.length) {
        attachFiles(files.map((f) => window.regente.pathForFile(f)).filter(Boolean), at, (m, p) => session.request(m, p), ws, (t) => session.say(t));
        return;
      }
      openPortalAt(url, at, ws);
    },
    [rf],
  );
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      if ((e.target as Element).closest?.('input, textarea, select, [contenteditable="true"], .xterm') || readOnlyRef.current) return;
      const text = e.clipboardData?.getData('text/plain').trim() ?? '';
      if (!/^https?:\/\/\S+$/i.test(text)) return;
      e.preventDefault();
      const c = rf.screenToFlowPosition({ x: window.innerWidth / 2, y: window.innerHeight / 2 });
      openPortalAt(text, { x: c.x - PORTAL_W / 2, y: c.y - PORTAL_H / 2 }, activeRef.current);
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [rf]);

  const visibleNodes = useMemo(() => s.nodes.filter((n) => n.ws === active), [s.nodes, active]);

  // Desenhos: a janela é a dona (o daemon só guarda), um conjunto por workspace; vão ao
  // daemon quando param de mudar.
  const [byWs, setByWs] = useState<Record<string, UiDrawing[]>>({});
  const dirty = useRef(new Set<string>());
  useEffect(() => {
    dirty.current.clear();
    setByWs(s.drawings);
  }, [s.drawings]);
  // Desenhos de outra pessoa substituem os deste workspace.
  useEffect(() => {
    const d = s.drawn;
    if (!d) return;
    dirty.current.delete(d.ws);
    setByWs((m) => ({ ...m, [d.ws]: d.drawings }));
  }, [s.drawn]);
  const drawings = (active && byWs[active]) || NO_DRAWINGS;
  const setDrawings = useCallback((fn: (list: UiDrawing[]) => UiDrawing[]) => {
    const ws = activeRef.current;
    if (!ws) return;
    dirty.current.add(ws);
    setByWs((m) => ({ ...m, [ws]: fn(m[ws] ?? []) }));
  }, []);
  // ───────── desfazer (H17)
  const drawingsNow = useRef(drawings);
  drawingsNow.current = drawings;
  const nodesNow = useRef<CanvasNode[]>([]);
  nodesNow.current = flowNodes;
  /** Onde cada item do workspace aberto está agora, e os desenhos. */
  const snapshot = useCallback(() => {
    const rects: Record<string, Rect> = {};
    for (const n of nodesNow.current) if (onStage(n)) rects[n.id] = { x: n.position.x, y: n.position.y, w: n.width ?? NODE_W, h: n.height ?? NODE_H };
    return { rects, drawings: drawingsNow.current };
  }, []);
  /** Guarda o passo se algo mudou desde a foto. */
  const commitMove = useCallback(
    (before: { rects: Record<string, Rect>; drawings: UiDrawing[] }) => {
      const ws = activeRef.current;
      if (!ws) return;
      const now = snapshot();
      const rects: Record<string, Rect> = {};
      for (const [id, r] of Object.entries(before.rects)) {
        const c = now.rects[id];
        if (c && (c.x !== r.x || c.y !== r.y || c.w !== r.w || c.h !== r.h)) rects[id] = r;
      }
      const drew = now.drawings !== before.drawings;
      if (!Object.keys(rects).length && !drew) return;
      pushStep(ws, { kind: 'move', rects, ...(drew && { drawings: before.drawings }) });
    },
    [snapshot],
  );
  const gesture = useRef<{ rects: Record<string, Rect>; drawings: UiDrawing[] } | null>(null);

  useEffect(() => {
    if (dirty.current.size === 0) return undefined;
    const t = setTimeout(() => {
      for (const ws of dirty.current) {
        session.request('drawings.set', { ws, drawings: byWs[ws] ?? [] }).catch((e: Error) => session.say(`não consegui salvar o desenho: ${e.message}`));
      }
      dirty.current.clear();
    }, LAYOUT_DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [byWs]);

  const [draft, setDraft] = useState<UiDrawing | null>(null);
  // Seleção além dos nós (H6): desenhos (inclusive textos) e ligações, pelo clique ou pelo
  // retângulo de seleção. Os nós continuam com o `selected` do xyflow.
  const [picked, setPicked] = useState<ReadonlySet<string>>(NONE);
  const [pickedLinks, setPickedLinks] = useState<ReadonlySet<string>>(NONE);
  const pickedRef = useRef(picked);
  pickedRef.current = picked;
  const pickedLinksRef = useRef(pickedLinks);
  pickedLinksRef.current = pickedLinks;
  const clearPicks = useCallback(() => {
    setPicked(NONE);
    setPickedLinks(NONE);
  }, []);
  const tool = useTool();
  const store = useStoreApi();
  // Clique no fundo vazio (o clique num desenho é tratado no `grab`): limpa, menos com Ctrl/Shift.
  const pickAt = useCallback(
    (e: ReactMouseEvent) => {
      if (!(e.ctrlKey || e.metaKey || e.shiftKey)) clearPicks();
    },
    [clearPicks],
  );

  // Retângulo de seleção: pega também os desenhos e as ligações que encostam nele.
  const selRect = useStore((st) => (st.userSelectionActive ? st.userSelectionRect : null));
  const linkIds = useRef<string[]>([]);
  useEffect(() => {
    if (!selRect) return;
    const [tx, ty, k] = store.getState().transform;
    const r: Box = { x: (selRect.x - tx) / k, y: (selRect.y - ty) / k, w: selRect.width / k, h: selRect.height / k };
    const ds = new Set(drawings.filter((d) => drawingInBox(d, r)).map((d) => d.id));
    const ls = new Set(linkIds.current.filter((id) => linkInBox(id, r)));
    setPicked((was) => (sameSet(was, ds) ? was : ds));
    setPickedLinks((was) => (sameSet(was, ls) ? was : ls));
  }, [selRect, drawings, store]);

  // Apertar num desenho escolhe ele (Ctrl/Shift soma ou tira) e arrastar move a seleção
  // inteira: desenhos e nós escolhidos andam juntos. Sem isto o xyflow começaria um retângulo.
  const grab = (e: ReactPointerEvent) => {
    if (e.button !== 0 || tool !== 'select' || !(e.target as Element).classList?.contains('react-flow__pane')) return;
    const at = (ev: { clientX: number; clientY: number }) => rf.screenToFlowPosition({ x: ev.clientX, y: ev.clientY });
    const f = at(e);
    const hit = pickDrawing(drawings, f.x, f.y, 8 / rf.getZoom());
    if (!hit) return;
    e.stopPropagation();
    e.preventDefault();
    if (e.ctrlKey || e.metaKey || e.shiftKey) {
      setPicked((was) => {
        const next = new Set(was);
        if (!next.delete(hit)) next.add(hit);
        return next;
      });
      return;
    }
    const keep = picked.has(hit);
    if (!keep) {
      setPicked(new Set([hit]));
      setPickedLinks(NONE);
      setFlowNodes((ns) => ns.map((n) => (n.selected ? { ...n, selected: false } : n)));
    }
    if (readOnlyRef.current) return;
    const ids = keep ? picked : new Set([hit]);
    const nodeIds = new Set(keep ? rf.getNodes().filter((n) => n.selected && onStage(n)).map((n) => n.id) : []);
    let last = f;
    const before = snapshot();
    const move = (ev: PointerEvent) => {
      const g = at(ev);
      const dx = g.x - last.x;
      const dy = g.y - last.y;
      if (!dx && !dy) return;
      last = g;
      setDrawings((list) => list.map((d) => (ids.has(d.id) ? moveDrawing(d, dx, dy) : d)));
      if (nodeIds.size) setFlowNodes((ns) => ns.map((n) => (nodeIds.has(n.id) ? { ...n, position: { x: n.position.x + dx, y: n.position.y + dy } } : n)));
    };
    const up = () => {
      commitMove(before);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  };
  // Delete/Backspace apaga o que estiver selecionado (fora de campos de texto e terminais):
  // agentes e notas (com uma confirmação para o grupo) e o desenho escolhido.
  useEffect(() => {
    const onKey = async (e: KeyboardEvent) => {
      if ((e.key !== 'Delete' && e.key !== 'Backspace') || typing(e) || readOnlyRef.current) return;
      const chosen = rf.getNodes().filter((n) => n.selected && onStage(n)) as CanvasNode[];
      const links = [...pickedLinksRef.current].filter((id) => linkIds.current.includes(id));
      if (chosen.length) {
        const terms = chosen.filter((n): n is TermFlowNode => n.type === 'terminal');
        const notes = chosen.filter((n): n is NoteFlowNode => n.type === 'note');
        const portals = chosen.filter((n): n is PortalFlowNode => n.type === 'portal');
        const files = chosen.filter((n): n is AttachmentFlowNode => n.type === 'attachment');
        const dirs = chosen.filter((n): n is FolderFlowNode => n.type === 'folder');
        const autos = chosen.filter((n): n is AutomationFlowNode => n.type === 'automation');
        const crafts = chosen.filter((n): n is CraftFlowNode => n.type === 'craft');
        const what = [
          terms.length && `${terms.length} ${terms.length === 1 ? 'agente' : 'agentes'} (o processo será encerrado)`,
          notes.length && `${notes.length} ${notes.length === 1 ? 'nota' : 'notas'}`,
          portals.length && `${portals.length} ${portals.length === 1 ? 'navegador' : 'navegadores'}`,
          files.length && `${files.length} ${files.length === 1 ? 'anexo' : 'anexos'}`,
          dirs.length && `${dirs.length} ${dirs.length === 1 ? 'pasta' : 'pastas'} do canvas (os arquivos ficam no computador)`,
          autos.length && `${autos.length} ${autos.length === 1 ? 'automação' : 'automações'}`,
          crafts.length && `${crafts.length} ${crafts.length === 1 ? 'app de criação' : 'apps de criação'} (aberto, fecha)`,
          links.length && `${links.length} ${links.length === 1 ? 'ligação' : 'ligações'}`,
        ]
          .filter(Boolean)
          .join(' e ');
        if (!(await ask(`Remover ${what}?`))) return;
        for (const t of terms) session.request('node.remove', { node: t.id }).catch((err: Error) => session.say(`não consegui remover ${t.data.node.name}: ${err.message}`));
        for (const n of notes) session.request('note.remove', { note: n.id }).catch((err: Error) => session.say(`não consegui apagar a nota: ${err.message}`));
        for (const f of files) session.request('attachment.remove', { attachment: f.id }).catch((err: Error) => session.say(`não consegui remover o anexo: ${err.message}`));
        for (const d of dirs) session.request('folder.remove', { folder: d.id }).catch((err: Error) => session.say(`não consegui tirar a pasta: ${err.message}`));
        for (const x of autos) session.request('automation.remove', { automation: x.id }).catch((err: Error) => session.say(`não consegui apagar a automação: ${err.message}`));
        for (const x of crafts) session.request('craft.remove', { craft: x.id }).catch((err: Error) => session.say(`não consegui tirar o app: ${err.message}`));
        for (const p of portals) session.request('portal.remove', { portal: p.id }).catch((err: Error) => session.say(`não consegui fechar o navegador: ${err.message}`));
      }
      for (const id of links) {
        const [a, b] = id.split('|') as [string, string];
        // A de um nó removido já sai junto com ele.
        if (!chosen.some((n) => n.id === a || n.id === b)) session.request('connection.remove', { a, b }).catch((err: Error) => session.say(`não consegui desligar: ${err.message}`));
      }
      const gone = pickedRef.current;
      // Entra no mesmo passo de desfazer que os itens apagados (H17).
      const loose = links
        .map((id) => id.split('|') as [string, string])
        .filter(([a, b]) => !chosen.some((n) => n.id === a || n.id === b))
        .map(([a, b]): UndoLink => {
          const lead = sessionNow.current.connections.find((c) => pairKey(c.a, c.b) === pairKey(a, b))?.lead;
          return lead ? [a, b, lead] : [a, b];
        });
      if (activeRef.current && (gone.size || loose.length)) noteRemovedExtras(activeRef.current, { ...(gone.size && { drawings: drawingsNow.current }), links: loose });
      if (gone.size) setDrawings((list) => list.filter((d) => !gone.has(d.id)));
      clearPicks();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [setDrawings, clearPicks, rf]);

  // Layout de volta ao daemon quando para de mudar (posição, tamanho ou enquadramento do workspace aberto).
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const viewports = useRef<Record<string, Viewport>>({});
  const sendLayout = useCallback(
    (ws: string | null, viewport: Viewport | null) => {
      // Só o que mudou desde o último envio (assim uma posição velha não desfaz a de outra pessoa).
      const nodes = rf
        .getNodes()
        .map((n) => ({ node: n.id, x: n.position.x, y: n.position.y, w: n.width ?? NODE_W, h: n.height ?? NODE_H }))
        .filter((n) => {
          const key = `${n.x},${n.y},${n.w},${n.h}`;
          if (sent.current.get(n.node) === key) return false;
          sent.current.set(n.node, key);
          return true;
        });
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
  // ou enquadra os nós dele. Depois, quando chega um agente nele, enquadra todos (até 100%).
  useEffect(() => {
    if (s.layout) viewports.current = { ...s.layout.viewports, ...viewports.current };
  }, [s.layout]);
  const seen = useRef<{ ws: string | null; count: number }>({ ws: null, count: 0 });
  const fitSoon = useCallback(() => setTimeout(() => void rf.fitView({ ...FIT, duration: 250, nodes: rf.getNodes().filter(onStage) }), 60), [rf]);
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
      clearPicks();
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
    if (undoAgents > 0) {
      undoAgents = Math.max(0, undoAgents - (count - prev.count));
      return undefined;
    }
    const t = fitSoon();
    return () => clearTimeout(t);
  }, [active, visibleNodes.length, s.notes, rf, sendLayout, fitSoon, clearPicks]);

  // Arrastar nós escolhidos leva junto os desenhos escolhidos; escolher um nó sem Ctrl/Shift
  // tira desenhos e ligações da seleção.
  const flowRef = useRef(flowNodes);
  flowRef.current = flowNodes;
  const dragAt = useRef(new Map<string, { x: number; y: number }>());
  const onNodesChange = useCallback(
    (changes: NodeChange<CanvasNode>[]) => {
      const st = store.getState();
      if (!st.userSelectionActive && !st.multiSelectionActive && changes.some((c) => c.type === 'select' && c.selected)) clearPicks();
      // Desfazer (H17): foto de onde tudo estava no começo de um arrasto/redimensionar; o passo entra no fim.
      const going = changes.some((c) => (c.type === 'position' && c.dragging) || (c.type === 'dimensions' && c.resizing));
      const ending = changes.some((c) => (c.type === 'position' && c.dragging === false) || (c.type === 'dimensions' && c.resizing === false));
      if (going && !gesture.current) gesture.current = snapshot();
      if (ending && gesture.current) {
        const before = gesture.current;
        gesture.current = null;
        setTimeout(() => commitMove(before), 0);
      }
      const pos = changes.find((c) => c.type === 'position' && c.position);
      if (pos?.type === 'position' && pos.position) {
        const node = flowRef.current.find((n) => n.id === pos.id);
        const prev = dragAt.current.get(pos.id) ?? node?.position;
        if (pos.dragging) dragAt.current.set(pos.id, pos.position);
        else dragAt.current.clear();
        const ids = pickedRef.current;
        if (pos.dragging && node?.selected && prev && ids.size) {
          const dx = pos.position.x - prev.x;
          const dy = pos.position.y - prev.y;
          if (dx || dy) setDrawings((list) => list.map((d) => (ids.has(d.id) ? moveDrawing(d, dx, dy) : d)));
        }
      }
      setFlowNodes((ns) => applyNodeChanges(changes, ns));
    },
    [store, clearPicks, setDrawings, snapshot, commitMove],
  );
  // Clique num terminal: seleciona só ele; com Ctrl/Shift, soma (ou tira) da seleção.
  const focus = useCallback(
    (id: string, additive: boolean) => {
      if (!additive) clearPicks();
      setFlowNodes((ns) =>
        ns.map((n) => {
          const selected = additive ? (n.id === id ? !n.selected : !!n.selected) : n.id === id;
          return n.selected === selected ? n : { ...n, selected };
        }),
      );
    },
    [clearPicks],
  );

  // Organizar: grade dos nós do workspace aberto, depois enquadra.
  const organize = useCallback(() => {
    const before = snapshot();
    setTimeout(() => commitMove(before), 0);
    const vis = rf.getNodes().filter(onStage);
    const pos = arrange(
      vis.map((n) => ({ id: n.id, kind: n.type === 'note' ? 'note' : 'terminal', x: n.position.x, y: n.position.y, w: n.width ?? NODE_W, h: n.height ?? NODE_H })),
      s.connections.map((c) => [c.a, c.b] as const),
    );
    setFlowNodes((ns) => ns.map((n) => (pos.has(n.id) ? { ...n, position: pos.get(n.id)! } : n)));
    fitSoon();
  }, [rf, s.connections, fitSoon, snapshot, commitMove]);

  // Botão apertado fora de um navegador (redimensionar, arrastar nó, seleção): as páginas deixam de
  // receber o mouse até soltar (H7). O <webview> é outro processo; com o cursor sobre ele a janela
  // parava de receber o movimento, e encolher um navegador pela alça travava no meio.
  useEffect(() => {
    const cls = document.documentElement.classList;
    const down = (e: PointerEvent) => {
      if ((e.target as Element).tagName !== 'WEBVIEW') cls.add('pressing');
    };
    const up = () => cls.remove('pressing');
    window.addEventListener('pointerdown', down, true);
    window.addEventListener('pointerup', up, true);
    window.addEventListener('pointercancel', up, true);
    window.addEventListener('blur', up);
    return () => {
      window.removeEventListener('pointerdown', down, true);
      window.removeEventListener('pointerup', up, true);
      window.removeEventListener('pointercancel', up, true);
      window.removeEventListener('blur', up);
    };
  }, []);

  // Primeiro download de um navegador (H8): a pasta escolhida aparece à direita dele.
  useEffect(
    () =>
      onDownloadFolder((portal, dir) => {
        const n = rf.getNode(portal);
        const x = n ? n.position.x + (n.width ?? PORTAL_W) + 40 : 120;
        const y = n ? n.position.y : 120;
        session.request('folder.add', { portal, path: dir, x: Math.round(x), y: Math.round(y) }).catch((e: Error) => session.say(`não consegui mostrar a pasta de downloads: ${e.message}`));
      }),
    [rf],
  );

  // Tela de abertura (H17): quando o canvas recebeu o estado e desenhou, a janela aparece.
  const shown = useRef(false);
  useEffect(() => {
    if (shown.current || s.status !== 'open' || !active) return;
    shown.current = true;
    requestAnimationFrame(() => requestAnimationFrame(() => window.regente.ready?.()));
  }, [s.status, active]);

  // Desfazer (H17): onde cada item está, para a remoção voltar no mesmo lugar.
  useEffect(() => {
    setLocator((id) => {
      const n = rf.getNode(id);
      const ws = activeRef.current;
      return n && ws ? { ws, rect: { x: n.position.x, y: n.position.y, w: n.width ?? NODE_W, h: n.height ?? NODE_H } } : null;
    });
    return () => setLocator(null);
  }, [rf]);
  // Ctrl+Z: volta o último movimento ou a última remoção deste workspace (fora de campos e terminais).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey || e.key.toLowerCase() !== 'z') return;
      if (e.defaultPrevented || typing(e) || readOnlyRef.current) return;
      const ws = activeRef.current;
      const step = ws ? popStep(ws) : undefined;
      if (!step) return;
      e.preventDefault();
      clearPicks();
      if (step.drawings) setDrawings(() => step.drawings!);
      if (step.kind === 'move') {
        setFlowNodes((ns) => ns.map((n) => {
          const r = step.rects[n.id];
          return r ? { ...n, position: { x: r.x, y: r.y }, width: r.w, height: r.h } : n;
        }));
        return;
      }
      for (const [id, r] of Object.entries(step.rects)) pendingRects.set(id, r);
      undoAgents += step.ids.filter((id) => id.startsWith('n_')).length;
      const relink = () => {
        for (const [a, b, lead] of step.links) {
          session
            .request('connection.add', { a, b })
            .then(() => lead && session.request('connection.mode', { a, b, lead }))
            .catch(() => {});
        }
      };
      if (step.ids.length) {
        session
          .request('trash.restore', { ids: step.ids })
          .then(relink)
          .catch((err: Error) => session.say(`não consegui desfazer: ${err.message}`));
      } else relink();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [clearPicks, setDrawings]);

  // Shift+1: enquadrar tudo (como nos editores de canvas).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.shiftKey && !e.ctrlKey && !e.altKey && !e.metaKey && e.code === 'Digit1' && !typing(e)) {
        e.preventDefault();
        void rf.fitView({ ...FIT, duration: 200, nodes: rf.getNodes().filter(onStage) });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [rf]);

  // Ligações: o daemon é a fonte; a aresta "flutua" e sai pelo lado mais próximo (Links.tsx).
  const [filter, setFilter] = useState<PairFilter | null>(null);
  // Clicar fora do painel de conversas o fecha (o botão dele alterna; clicar numa ligação reabre).
  useEffect(() => {
    if (!chat) return undefined;
    const onDown = (e: PointerEvent) => {
      if ((e.target as Element).closest?.('.chat, #toggle-chat, .confirm-backdrop')) return;
      setChat(false);
    };
    window.addEventListener('pointerdown', onDown, true);
    return () => window.removeEventListener('pointerdown', onDown, true);
  }, [chat]);
  const activeLinks = useMemo(() => activePairs(s.messages, s.nodes), [s.messages, s.nodes]);
  const hiddenIds = useMemo(() => new Set(flowNodes.filter((n) => !onStage(n)).map((n) => n.id)), [flowNodes]);
  const edges = useMemo((): Edge[] => {
    return s.connections.map(({ a, b, lead }) => {
      const key = pairKey(a, b);
      const on = activeLinks.has(key);
      const hidden = hiddenIds.has(a) || hiddenIds.has(b);
      // H20: "um manda e o outro obedece": a linha sai de quem manda, com seta em quem obedece.
      const [source, target] = lead === b ? [b, a] : [a, b];
      const className = `link${on ? ' active' : ''}${lead ? ' lead' : ''}`;
      return {
        id: key,
        source,
        target,
        type: 'floating',
        hidden,
        selected: !hidden && pickedLinks.has(key),
        sourceHandle: 'right',
        targetHandle: 'left',
        // H28: ligação em uso só muda de cor e engrossa (o tracejado animado redesenhava a linha a cada quadro).
        className,
        ...(lead && { markerEnd: { type: MarkerType.ArrowClosed, width: 18, height: 18, color: 'var(--link-lead)' } }),
        data: { a, b, ...(lead && { lead }) },
      };
    });
  }, [s.connections, hiddenIds, activeLinks, pickedLinks]);
  linkIds.current = edges.filter((e) => !e.hidden).map((e) => e.id);
  const visibleLinks = edges.filter((e) => !e.hidden).length;

  const onConnect = useCallback((c: Connection) => {
    if (c.source === c.target) return;
    const a = c.source;
    const b = c.target;
    const fail = (e: Error) => session.say(`não consegui ligar: ${e.message}`);
    const now = sessionNow.current;
    const na = now.nodes.find((n) => n.id === a);
    const nb = now.nodes.find((n) => n.id === b);
    // Só agentes conversam: os outros blocos (nota, navegador, app...) ligam direto.
    if (!na || !nb || now.connections.some((x) => pairKey(x.a, x.b) === pairKey(a, b))) {
      session.request('connection.add', { a, b }).catch(fail);
      return;
    }
    // H31: ao ligar dois agentes, pergunta logo como vão conversar (a seta mostra quem manda).
    void choose(`Como ${na.name} e ${nb.name} vão conversar?`, [
      { label: 'Conversa livre', hint: 'Os dois conversam de igual para igual.' },
      { label: `${na.name} manda em ${nb.name}`, hint: `${nb.name} obedece, responde e só pergunta para tirar dúvida.` },
      { label: `${nb.name} manda em ${na.name}`, hint: `${na.name} obedece, responde e só pergunta para tirar dúvida.` },
    ]).then((i) => {
      if (i === null) return;
      const lead = i === 1 ? a : i === 2 ? b : null;
      session
        .request('connection.add', { a, b })
        .then(() => lead && session.request('connection.mode', { a, b, lead }))
        .catch(fail);
    });
  }, []);

  // Clique numa ligação: escolhe ela e abre a conversa do par; com Ctrl/Shift só soma (ou tira) da seleção.
  const openPair = useCallback((e: ReactMouseEvent, edge: Edge) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey) {
      setPickedLinks((was) => {
        const next = new Set(was);
        if (!next.delete(edge.id)) next.add(edge.id);
        return next;
      });
      return;
    }
    setPicked(NONE);
    setPickedLinks(new Set([edge.id]));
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
        // sem armazenamento: só nesta sessão
      }
      return !v;
    });
  const [pop, setPop] = useState<'menu' | 'new' | null>(null);
  const closePop = useCallback(() => setPop(null), []);

  const sendPresence = usePresenceSender();

  const status = s.status === 'open' ? 'conectado' : s.status === 'connecting' ? 'conectando…' : 'sem daemon, tentando de novo…';

  return (
    <div className="app" data-platform={window.regente.platform} data-rail={rail}>
      <div className="canvas" onDragOver={(e) => e.preventDefault()} onDrop={onDrop} onPointerMove={sendPresence} onPointerDownCapture={grab}>
        <DrawingLayer drawings={drawings} draft={draft} selected={picked} />
        <ReactFlow
          nodes={flowNodes}
          edges={edges}
          nodeTypes={nodeTypes}
          edgeTypes={edgeTypes}
          onNodesChange={onNodesChange}
          onConnect={onConnect}
          nodesDraggable={!readOnly}
          nodesConnectable={!readOnly}
          onEdgeClick={openPair}
          onPaneClick={pickAt}
          // Arrastar no fundo desenha um retângulo de seleção; o canvas anda com o botão do meio,
          // o direito ou Espaço + arrastar. Ctrl/Shift + clique somam à seleção.
          selectionOnDrag={tool === 'select'}
          selectionMode={SelectionMode.Partial}
          panOnDrag={tool === 'select' ? [1, 2] : false}
          multiSelectionKeyCode={['Control', 'Meta', 'Shift']}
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
        <Cursors />
        <Composer />
        <PlaceCapture />
        <DrawCapture
          onDraft={setDraft}
          onCommit={(d) => {
            setDrawings((list) => [...list, d]);
            clearPicks();
          }}
        />
        {/* Sem agente e sem app de criação (H27: o bloco grande ficaria por baixo do aviso). */}
        {active && visibleNodes.length === 0 && !s.crafts.some((c) => c.ws === active) && (
          <p id="empty" className="empty">
            Nenhum agente neste workspace. Clique em <Icon name="terminal" size={15} /> na barra para criar um.
          </p>
        )}
        {s.connectionsRequired && visibleNodes.length > 1 && visibleLinks === 0 && (
          <p id="link-hint" className="hint">
            Para dois agentes conversarem, arraste da bolinha na lateral de um até o outro.
          </p>
        )}
      </div>

      <header className="topbar">
        <div className="top-left no-drag">
          <button id="toggle-rail" className={`icon-btn${rail ? ' active' : ''}`} title={rail ? 'Esconder workspaces' : 'Mostrar workspaces'} aria-label="Barra lateral" aria-pressed={rail} onClick={toggleRail}>
            <Icon name="sidebar" />
          </button>
          <WorkspaceSwitch open={pop === 'menu'} onToggle={() => setPop((p) => (p === 'menu' ? null : 'menu'))} />
          {/* H33: o cofre (estilo Obsidian) abre daqui, ao lado do nome do workspace. */}
          <button
            id="toggle-vault"
            className={`icon-btn ws-vault-btn${vault ? ' active' : ''}`}
            title="Cofre deste workspace: memória compartilhada dos agentes (como o Obsidian)"
            aria-label="Cofre"
            aria-pressed={vault}
            aria-expanded={vault}
            onClick={() => {
              if (!vault) {
                setChat(false);
                toggleSkills(false);
                setPop(null);
              }
              setVault((v) => !v);
            }}
          >
            <Icon name="vault" />
          </button>
          {/* H47: o uso do workspace (acordados, dormindo, tokens, cache). */}
          <button
            id="toggle-usage"
            className={`icon-btn${usage ? ' active' : ''}`}
            title="Uso deste workspace: agentes acordados e dormindo, tokens e cache"
            aria-label="Uso do workspace"
            aria-pressed={usage}
            onClick={() => setUsage((v) => !v)}
          >
            <Icon name="gauge" />
          </button>
        </div>
        <Toolbar />
        <div className="top-right no-drag">
          <button
            id="toggle-skills"
            className={`icon-btn${skillsOpen ? ' active' : ''}`}
            title="Biblioteca de skills (arraste até um agente para instalar)"
            aria-label="Skills"
            aria-pressed={skillsOpen}
            onClick={() => {
              if (!skillsOpen) {
                setChat(false);
                setVault(false);
              }
              toggleSkills();
            }}
          >
            <Icon name="skills" />
          </button>
          <button
            id="toggle-chat"
            className={`icon-btn${chat ? ' active' : ''}`}
            title="Conversas entre agentes"
            aria-label="Conversas"
            aria-pressed={chat}
            onClick={() => {
              if (!chat) {
                toggleSkills(false);
                setVault(false);
              }
              setChat((v) => !v);
            }}
          >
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
      <ShareBanner onManage={() => setPop('menu')} />
      {pop === 'menu' && <WorkspaceMenu onClose={closePop} />}
      {pop === 'new' && <NewWorkspace onClose={closePop} />}
      {rail && <WorkspaceRail onNew={() => setPop((p) => (p === 'new' ? null : 'new'))} />}

      <ScreenshotTool />
      <ConfirmDialog />
      <ChatPanel open={chat} filter={filter} onFilter={setFilter} />
      <SkillsSidebar />
      <MdPanel />
      <VaultPanel open={vault} onClose={() => setVault(false)} />
      <UsagePanel open={usage} onClose={() => setUsage(false)} />
      <TeamProposalDialog />
      <ZoomControls onOrganize={organize} canOrganize={visibleNodes.length + s.notes.filter((n) => n.ws === active).length + s.portals.filter((p) => p.ws === active).length + s.attachments.filter((a) => a.ws === active).length + s.folders.filter((f) => f.ws === active).length > 1} />
    </div>
  );
}

function ZoomControls({ onOrganize, canOrganize }: { onOrganize: () => void; canOrganize: boolean }) {
  const rf = useReactFlow();
  const { zoom } = useViewport();
  return (
    <div className="zoom no-drag">
      <button id="organize" className="icon-btn" title="Organizar: arrumar os nós em grade" aria-label="Organizar" disabled={!canOrganize} onClick={onOrganize}>
        <Icon name="arrange" />
      </button>
      <button id="fit" className="icon-btn" title="Enquadrar tudo (Shift+1)" aria-label="Enquadrar tudo" onClick={() => void rf.fitView({ ...FIT, duration: 200, nodes: rf.getNodes().filter(onStage) })}>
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
