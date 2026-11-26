import { z } from 'zod';
import { MessageKind, MessageStatus, ReplyStatus } from './envelope.ts';
import { MessageId, NodeId, NodeName, NoteId, NoteText, NoteTitle, ThreadId, WorkspaceId } from './ids.ts';
import { NodeState } from './states.ts';

/**
 * Protocolo da UI (PLANO 2.4): JSON-RPC 2.0 sobre WebSocket em 127.0.0.1, com
 * token próprio, separado do token do humano na CLI (a UI digita nos terminais,
 * o que é mais do que a CLI pode). O primeiro pedido de cada conexão é
 * `ui.hello` com o token; depois dele a conexão age como o humano local.
 *
 * Pedidos da UI: os métodos `ui.*`, `pty.*`, `node.*` abaixo e os do barramento
 * (`ask`, `say`, `list`, `wait`, `inbox.*`), que o daemon atende como o humano.
 * Notificações do daemon (sem `id`): `UiNotification`.
 */

export const UI_TOKEN = z.string().regex(/^[0-9a-f]{64}$/);

/** Maior pedaço de teclado/colagem aceito num `pty.input`. */
export const UI_MAX_INPUT = 64 * 1024;

export const UiPreset = z.strictObject({
  id: z.string(),
  label: z.string(),
  /** Pede pasta de trabalho (os agentes de código, sim; o shell usa a do usuário se vier vazia). */
  needsCwd: z.boolean(),
});
export type UiPreset = z.infer<typeof UiPreset>;

/**
 * Desenho no canvas (L6), em coordenadas do canvas. `points` é plano (x0, y0, x1, y1…):
 * traço livre = todos os pontos; seta e retângulo = início e fim; texto = posição.
 */
export const UiDrawing = z.strictObject({
  id: z.string().regex(/^[A-Za-z0-9_-]{1,40}$/),
  kind: z.enum(['pen', 'arrow', 'rect', 'text']),
  points: z.array(z.number().finite()).min(2).max(8000),
  text: z.string().max(500).optional(),
});
export type UiDrawing = z.infer<typeof UiDrawing>;
export const MAX_DRAWINGS = 2000;

/** Cores do trilho de workspaces (índice numa paleta da UI). */
export const WORKSPACE_COLORS = 8;

/**
 * Workspace (L7): um canvas próprio, com seus agentes, notas e desenhos. Um **andar** é um
 * workspace filho (`parent`) que trabalha numa cópia isolada do projeto: um worktree do git
 * (`worktree`) num branch próprio (`branch`).
 */
export const UiWorkspace = z.strictObject({
  id: WorkspaceId,
  name: z.string().trim().min(1).max(60),
  color: z.number().int().min(0).max(WORKSPACE_COLORS - 1),
  /** Pasta do projeto: pasta padrão dos terminais novos e base dos andares. */
  folder: z.string().max(4096).nullable(),
  parent: WorkspaceId.nullable(),
  branch: z.string().max(200).nullable(),
  /** Raiz do worktree do andar (para removê-lo). */
  worktree: z.string().max(4096).nullable(),
});
export type UiWorkspace = z.infer<typeof UiWorkspace>;

/** Nota como a UI a vê (o texto vai inteiro: notas são pequenas). */
export interface UiNote {
  id: string;
  /** Workspace em que a nota está. */
  ws: string;
  title: string;
  text: string;
  updatedAt: string;
  /** Quem escreveu por último (nome do agente ou do humano). */
  updatedBy: string | null;
}

const LayoutTarget = z.union([NodeId, NoteId]);

export const UiParams = {
  'ui.hello': z.strictObject({ token: UI_TOKEN }),
  'ui.subscribe': z.strictObject({}),
  'pty.input': z.strictObject({ node: NodeId, data: z.string().min(1).max(UI_MAX_INPUT) }),
  'pty.resize': z.strictObject({
    node: NodeId,
    cols: z.number().int().min(2).max(1000),
    rows: z.number().int().min(1).max(500),
  }),
  'node.add': z.strictObject({
    /** Workspace do nó (padrão: o aberto). */
    ws: WorkspaceId.optional(),
    preset: z.string().min(1).max(64),
    name: NodeName,
    cwd: z.string().max(4096).optional(),
    model: z.string().max(128).optional(),
  }),
  'node.stop': z.strictObject({ node: NodeId }),
  /** Encerra (se vivo) e tira o nó do canvas; as conversas ficam no disco. */
  'node.remove': z.strictObject({ node: NodeId }),
  /** Liga/desliga dois nós (sem direção). Com conexões obrigatórias, só ligados conversam. */
  'connection.add': z.strictObject({ a: LayoutTarget, b: LayoutTarget }),
  'connection.remove': z.strictObject({ a: LayoutTarget, b: LayoutTarget }),
  /** Posição/tamanho dos nós e enquadramento, quando param de mudar; o daemon guarda para reabrir. */
  'layout.set': z.strictObject({
    nodes: z.array(z.strictObject({ node: LayoutTarget, x: z.number().finite(), y: z.number().finite(), w: z.number().finite().positive(), h: z.number().finite().positive() })).max(1000),
    /** Enquadramento do workspace `ws` (cada workspace guarda o seu). */
    ws: WorkspaceId.optional(),
    viewport: z.strictObject({ x: z.number().finite(), y: z.number().finite(), zoom: z.number().finite().positive() }).nullable(),
  }),
  /** Nota nova na posição dada do canvas. */
  'note.add': z.strictObject({
    ws: WorkspaceId.optional(),
    title: NoteTitle.optional(),
    x: z.number().finite(),
    y: z.number().finite(),
    /** Tamanho escolhido ao arrastar (padrão 280 × 240). */
    w: z.number().finite().positive().optional(),
    h: z.number().finite().positive().optional(),
  }),
  'note.update': z.strictObject({ note: NoteId, title: NoteTitle.optional(), text: NoteText.optional() }),
  'note.remove': z.strictObject({ note: NoteId }),
  /** Todos os desenhos de um workspace (substitui a lista). */
  'drawings.set': z.strictObject({ ws: WorkspaceId.optional(), drawings: z.array(UiDrawing).max(MAX_DRAWINGS) }),
  /** Workspace novo; com `parent`, um andar dele (worktree do git num branch novo). */
  'workspace.add': z.strictObject({
    name: UiWorkspace.shape.name,
    folder: z.string().max(4096).optional(),
    parent: WorkspaceId.optional(),
  }),
  'workspace.update': z.strictObject({
    ws: WorkspaceId,
    name: UiWorkspace.shape.name.optional(),
    color: UiWorkspace.shape.color.optional(),
    folder: z.string().max(4096).nullable().optional(),
  }),
  /** Encerra os agentes e tira o workspace da lista; num andar, remove o worktree (o branch fica). */
  'workspace.remove': z.strictObject({ ws: WorkspaceId }),
  /** O workspace aberto na janela (volta aberto ao reabrir o app). */
  'workspace.open': z.strictObject({ ws: WorkspaceId }),
  /** Modelo do workspace (C3), sem nada pessoal; a janela grava no arquivo que você escolher. */
  'workspace.export': z.strictObject({ ws: WorkspaceId }),
  /** Workspace novo a partir de um modelo; o daemon valida o conteúdo (`@regente/storage`). */
  'workspace.import': z.strictObject({
    template: z.unknown(),
    name: UiWorkspace.shape.name.optional(),
    folder: z.string().max(4096).optional(),
  }),
} as const;
export type UiMethod = keyof typeof UiParams;
export const UI_METHODS = Object.keys(UiParams) as UiMethod[];

/** Um nó como a UI o vê. */
export const UiNode = z.strictObject({
  id: NodeId,
  ws: WorkspaceId,
  name: NodeName,
  preset: z.string(),
  role: z.string().nullable(),
  state: NodeState,
  reason: z.string().nullable(),
  humanDraft: z.boolean(),
  /** Terminal próprio (nós externos não têm). */
  terminal: z.boolean(),
  cwd: z.string().nullable(),
});
export type UiNode = z.infer<typeof UiNode>;

/** Uma mensagem como a lista da UI mostra. */
export const UiMessage = z.strictObject({
  id: MessageId,
  kind: MessageKind,
  thread: ThreadId,
  corr: MessageId.nullable(),
  from: z.string(),
  to: z.string(),
  text: z.string(),
  status: MessageStatus,
  replyStatus: ReplyStatus.nullable(),
  inferred: z.boolean(),
  hops: z.number().int(),
  at: z.string(),
});
export type UiMessage = z.infer<typeof UiMessage>;

export interface UiHelloResult {
  human: string;
  version: string;
  presets: UiPreset[];
  /** Pasta sugerida para novos nós. */
  defaultCwd: string;
  /** Só nós ligados conversam entre si (o humano fala com todos). */
  connectionsRequired: boolean;
}

/** Ligação entre dois nós, sem direção (`a` < `b`). */
export interface UiConnection {
  a: string;
  b: string;
}

export interface UiRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface UiViewport {
  x: number;
  y: number;
  zoom: number;
}

/** Layout salvo: por id de nó, e o enquadramento de cada workspace (ausente antes do primeiro uso). */
export interface UiLayout {
  nodes: Record<string, UiRect>;
  viewports: Record<string, UiViewport>;
}

export interface UiSubscribeResult {
  nodes: UiNode[];
  messages: UiMessage[];
  connections: UiConnection[];
  layout: UiLayout;
  notes: UiNote[];
  /** Desenhos por workspace. */
  drawings: Record<string, UiDrawing[]>;
  workspaces: UiWorkspace[];
  /** O workspace aberto. */
  active: string;
}

/** Notificações do daemon para a UI. */
export type UiNotification =
  | { method: 'node.added'; params: { node: UiNode } }
  | { method: 'node.state'; params: { node: UiNode } }
  | { method: 'node.removed'; params: { id: string } }
  /** Tela inteira serializada (ao assinar); bytes de `pty.data` seguem a partir dela, sem buraco nem repetição. */
  | { method: 'pty.snapshot'; params: { node: string; data: string; cols: number; rows: number } }
  | { method: 'pty.data'; params: { node: string; data: string } }
  | { method: 'pty.exit'; params: { node: string; exitCode: number } }
  | { method: 'message'; params: { message: UiMessage } }
  /** Lista inteira a cada mudança (são poucas). */
  | { method: 'connections'; params: { connections: UiConnection[] } }
  | { method: 'note'; params: { note: UiNote } }
  | { method: 'note.removed'; params: { id: string } }
  /** Lista inteira a cada mudança (criar, renomear, remover, abrir). */
  | { method: 'workspaces'; params: { workspaces: UiWorkspace[]; active: string } };

export type UiParamsOf<M extends UiMethod> = z.infer<(typeof UiParams)[M]>;

export function isUiMethod(method: string): method is UiMethod {
  return Object.hasOwn(UiParams, method);
}
