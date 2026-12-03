import { z } from 'zod';
import { MessageKind, MessageStatus, ReplyStatus } from './envelope.ts';
import { AttachmentId, AutomationId, CraftId, FolderId, MessageId, NodeId, NodeName, NoteId, NoteText, NoteTitle, PortalId, ThreadId, WorkspaceId } from './ids.ts';
import { VAULT_PAGE_MAX, VaultPath, type PortalCommand } from './rpc.ts';
import { TeamSpec, type TeamProposal } from './team.ts';
import { ShareRole, type PresenceView, type ShareStatus } from './share.ts';
import { NodeState } from './states.ts';

/** H34: esforço de raciocínio do agente (o `--effort` do Claude Code). */
export const AgentEffort = z.enum(['low', 'medium', 'high', 'xhigh', 'max']);
export type AgentEffort = z.infer<typeof AgentEffort>;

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
  /** Não dá para criar ainda: o que falta (ex.: instalar o Codex). O formulário mostra e não deixa criar. */
  missing: z.string().optional(),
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
  /** Workspace de outra pessoa em que você entrou com um convite (C6); nunca é gravado. */
  remote: z
    .strictObject({ host: z.string().max(80), role: ShareRole, grants: z.array(NodeId).max(1000) })
    .optional(),
});
export type UiWorkspace = z.infer<typeof UiWorkspace>;

/** Imagem dentro de uma nota (D4): arquivo em `workspaces/<ws>/attachments/<id>/<nome>`. */
export interface NoteImage {
  id: string;
  name: string;
}

/** Contexto e tokens de um agente Claude Code (D3), do registro da conversa dele. */
export interface NodeUsage {
  /** Tamanho da última chamada ao modelo: o que a conversa ocupa agora. */
  context: number;
  /** Janela de contexto do modelo (200 mil, ou 1 milhão). */
  limit: number;
  /** Soma de todas as chamadas desde o início (entrada + caches + saída). */
  total: number;
  input: number;
  cacheRead: number;
  cacheWrite: number;
  output: number;
  calls: number;
  model: string | null;
}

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
  /** Imagens coladas ou arrastadas para a nota (D4). */
  images: NoteImage[];
}

/**
 * Aparelhos do portal (C4): tamanho da tela em px CSS e user agent. `desktop` ocupa o nó todo.
 */
export const PORTAL_DEVICES = {
  desktop: { label: 'Computador', width: 0, height: 0, mobile: false, ua: '' },
  iphone: {
    label: 'iPhone',
    width: 393,
    height: 852,
    mobile: true,
    ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
  },
  pixel: {
    label: 'Android',
    width: 412,
    height: 915,
    mobile: true,
    ua: 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36',
  },
  ipad: {
    label: 'iPad',
    width: 820,
    height: 1180,
    mobile: true,
    ua: 'Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
  },
  /** D5: não é navegador; é o emulador do Android SDK (aparelho em `avd`). */
  android: { label: 'Android (emulador)', width: 0, height: 0, mobile: false, ua: '' },
} as const;
export type PortalDevice = keyof typeof PORTAL_DEVICES;
export const PortalDeviceId = z.enum(['desktop', 'iphone', 'pixel', 'ipad', 'android']);

/** Nome de um aparelho virtual (AVD) do Android SDK. */
export const AvdName = z.string().regex(/^[\w.-]{1,100}$/);

/** Endereço que um portal pode abrir: só web (http/https) ou a página em branco. */
export const PortalUrl = z
  .string()
  .trim()
  .max(4096)
  .refine((u) => u === 'about:blank' || /^https?:\/\//i.test(u), 'o portal só abre endereços http:// ou https://');

/**
 * Endereço digitado → URL: "exemplo.com" vira https://; "localhost:3000" (e 127.x, [::1]) vira
 * http://, porque servidores locais quase nunca têm https. Outros esquemas (file:, javascript:…): nulo.
 */
export function normalizeWebUrl(input: string): string | null {
  const t = input.trim();
  if (!t) return null;
  if (/^https?:\/\//i.test(t)) return t;
  if (/^(localhost|127\.\d+\.\d+\.\d+|\[::1\])(:\d+)?(\/|$)/i.test(t)) return `http://${t}`;
  if (/^[a-z][a-z0-9+.-]*:(?!\d)/i.test(t)) return null;
  return `https://${t}`;
}

/** Portal (navegador) no canvas, como a UI o vê. */
export const UiPortal = z.strictObject({
  id: PortalId,
  ws: WorkspaceId,
  title: z.string().max(200),
  url: PortalUrl,
  device: PortalDeviceId,
  landscape: z.boolean(),
  /** D5: aparelho virtual do simulador Android (só com `device: 'android'`). */
  avd: AvdName.optional(),
});
export type UiPortal = z.infer<typeof UiPortal>;

/** Anexo (C5): um arquivo copiado para o workspace, mostrado no canvas e legível pelos agentes ligados. */
export const ATTACHMENT_MAX_BYTES = 50 * 1024 * 1024;
export const AttachmentKind = z.enum(['image', 'pdf', 'text', 'other']);
export type AttachmentKind = z.infer<typeof AttachmentKind>;
export const UiAttachment = z.strictObject({
  id: AttachmentId,
  ws: WorkspaceId,
  /** Nome do arquivo (sem pasta). */
  name: z.string().min(1).max(200),
  kind: AttachmentKind,
  size: z.number().int().nonnegative(),
});
export type UiAttachment = z.infer<typeof UiAttachment>;

/**
 * Pasta de downloads de um navegador (H8): uma pasta do computador, escolhida no primeiro download
 * daquele navegador. Fica no canvas mostrando os arquivos e pode ser ligada a agentes.
 */
export const UiFolder = z.strictObject({
  id: FolderId,
  ws: WorkspaceId,
  /** Caminho absoluto da pasta no computador. */
  path: z.string().min(1).max(4096),
  /** Navegador que baixa nela. */
  portal: PortalId.optional(),
});
export type UiFolder = z.infer<typeof UiFolder>;

/** Apps de criação do ArtCraft (H25), instalados pelo Regente a partir do GitHub. */
export const CraftApp = z.enum(['filmcraft', 'photocraft']);
export type CraftApp = z.infer<typeof CraftApp>;

/**
 * App de criação no canvas (H25): um FilmCraft ou PhotoCraft aberto na janela dele, com o canal de
 * controle. Os agentes ligados ao item usam o app pelas ferramentas MCP do Regente.
 */
export const UiCraft = z.strictObject({
  id: CraftId,
  ws: WorkspaceId,
  app: CraftApp,
  /** Arquivo de projeto aberto junto (ou `null`: o app abre vazio). */
  project: z.string().max(4096).nullable(),
  /** Aberto agora (com o canal de controle pronto). */
  running: z.boolean(),
  /** Abrindo. */
  starting: z.boolean(),
  /** Por que não abriu ou fechou sozinho. */
  error: z.string().nullable(),
  /** Processo do app aberto (H27: a janela do Regente acha a janela dele e mostra dentro do bloco). */
  pid: z.number().int().nullable(),
});
export type UiCraft = z.infer<typeof UiCraft>;

/** Um app do catálogo "Criação" (H25): o que está instalado e o que há de novo no GitHub. */
export interface UiCraftCatalogEntry {
  app: CraftApp;
  title: string;
  about: string;
  repo: string;
  /** Versão instalada. */
  installed: string | null;
  /** Mais nova no GitHub (`null`: ainda não conferida ou sem internet). */
  latest: string | null;
  /** Baixando: bytes e total (0: desconhecido). */
  progress: { done: number; total: number } | null;
  error: string | null;
}

/**
 * Automação (H21): um bloco do canvas ligado a agentes. Quando o gatilho acontece, manda um texto a
 * um agente ligado a ele. Repete (loop) até a resposta ter um texto de parada ou acabar as rodadas.
 */
export const AutomationTrigger = z.discriminatedUnion('kind', [
  /** Um agente ligado terminou uma resposta (`from` null: qualquer um ligado, menos o destino). */
  z.strictObject({ kind: z.literal('turn-end'), from: NodeId.nullable(), contains: z.string().max(200).optional() }),
  /** De tantos em tantos minutos. */
  z.strictObject({ kind: z.literal('every'), minutes: z.number().int().min(1).max(24 * 60) }),
  /** Só quando você clica em Executar. */
  z.strictObject({ kind: z.literal('manual') }),
]);
export type AutomationTrigger = z.infer<typeof AutomationTrigger>;

export const AutomationConfig = z.strictObject({
  name: NodeName,
  enabled: z.boolean(),
  trigger: AutomationTrigger,
  /** Quem recebe; `null` enquanto não foi escolhido. */
  to: NodeId.nullable(),
  /** O texto mandado; `{resposta}`, `{agente}` e `{rodada}` são trocados na hora. */
  text: z.string().max(8000),
  /** Pergunta (espera a resposta) ou aviso. */
  ask: z.boolean(),
  /** Para de repetir quando a resposta de quem disparou tem este texto (ex.: APROVADO). */
  stopWhen: z.string().max(200).optional(),
  maxRounds: z.number().int().min(1).max(100),
  /** Intervalo mínimo entre dois disparos, em segundos. */
  cooldownSec: z.number().int().min(0).max(3600),
});
export type AutomationConfig = z.infer<typeof AutomationConfig>;

/** Uma execução, para mostrar no bloco. */
export interface AutomationRun {
  at: number;
  /** Quem disparou (nome) ou `null` (relógio, botão). */
  from: string | null;
  to: string | null;
  ok: boolean;
  note: string;
}

export interface UiAutomation extends AutomationConfig {
  id: string;
  ws: string;
  /** Rodadas desde que foi ligada (ou reiniciada). */
  rounds: number;
  /** Por que parou sozinha (rodadas, texto de parada, erros); `null` se não parou. */
  stopped: string | null;
  /** Próximo disparo do relógio (gatilho `every`). */
  nextAt: number | null;
  runs: AutomationRun[];
}

const LayoutTarget = z.union([NodeId, NoteId, PortalId, AttachmentId, FolderId, AutomationId, CraftId]);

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
    effort: AgentEffort.optional(),
  }),
  'node.stop': z.strictObject({ node: NodeId }),
  /** H34: troca o modelo e o esforço do agente (reinicia mantendo a conversa); nulo: o padrão. */
  'node.model': z.strictObject({ node: NodeId, model: z.string().trim().max(128).nullable(), effort: AgentEffort.nullable() }),
  /** "Destravar" (G0): o agente está parado; o nó volta a ocioso e a fila anda. */
  'node.unstick': z.strictObject({ node: NodeId }),
  /** Skills de um agente (F2): a lista inteira (instala as novas, tira as que saíram). */
  'node.skills': z.strictObject({ node: NodeId, skills: z.array(z.string().min(1).max(200)).max(100) }),
  /** MDs do agente (H18): os que o Claude dele carrega, o limiar de compactar e o uso. */
  'node.md.list': z.strictObject({ node: NodeId }),
  'node.md.read': z.strictObject({ node: NodeId, path: z.string().min(1).max(4096) }),
  'node.md.write': z.strictObject({ node: NodeId, path: z.string().min(1).max(4096), text: z.string().max(200 * 1024) }),
  /** MD novo só deste agente: em branco, com texto, ou copiado de um `.md` do computador. */
  'node.md.add': z.strictObject({ node: NodeId, name: z.string().trim().min(1).max(80), text: z.string().max(200 * 1024).optional(), from: z.string().max(4096).optional() }),
  /** O dele é apagado; os outros (global, projeto) saem só deste agente. */
  'node.md.remove': z.strictObject({ node: NodeId, path: z.string().min(1).max(4096) }),
  'node.md.include': z.strictObject({ node: NodeId, path: z.string().min(1).max(4096) }),
  /** Reinicia o agente mantendo a conversa (relê os MDs). */
  'node.restart': z.strictObject({ node: NodeId }),
  /** Compactar sozinho a partir deste % do contexto (30–95), ou nulo para desligar. */
  'node.autocompact': z.strictObject({ node: NodeId, pct: z.number().int().min(30).max(95).nullable() }),
  /** Biblioteca de skills (F2). */
  'skills.catalog': z.strictObject({}),
  /** Como a skill funciona: SKILL.md e arquivos (baixa do GitHub, no commit fixo, se preciso). */
  'skills.detail': z.strictObject({ id: z.string().min(1).max(200) }),
  /** Um arquivo da skill como texto (ler um script antes de instalar). */
  'skills.file': z.strictObject({ id: z.string().min(1).max(200), path: z.string().min(1).max(1000) }),
  /** Acrescenta à biblioteca as skills de um repositório do GitHub (marcadas como não verificadas). */
  'skills.add': z.strictObject({ url: z.string().min(1).max(1000) }),
  /** Busca ao vivo de repositórios de skills no GitHub (G2). */
  'skills.search': z.strictObject({ query: z.string().max(200) }),
  /** Avatar do dono no GitHub, como `data:` URL (G2). */
  'skills.avatar': z.strictObject({ owner: z.string().min(1).max(39) }),
  /** Encerra (se vivo) e tira o nó do canvas; as conversas ficam no disco. */
  'node.remove': z.strictObject({ node: NodeId }),
  /** Tipos de agente de agora (um CLI instalado depois de abrir o app já aparece). */
  'presets.list': z.strictObject({}),
  /** Liga/desliga dois nós (sem direção). Com conexões obrigatórias, só ligados conversam. */
  'connection.add': z.strictObject({ a: LayoutTarget, b: LayoutTarget }),
  'connection.remove': z.strictObject({ a: LayoutTarget, b: LayoutTarget }),
  /** H20: modo da ligação entre dois agentes. `lead`: quem manda (um dos dois); `null`: conversa livre. */
  'connection.mode': z.strictObject({ a: NodeId, b: NodeId, lead: NodeId.nullable() }),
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
  /** Portal novo (C4) no retângulo dado. */
  'portal.add': z.strictObject({
    ws: WorkspaceId.optional(),
    x: z.number().finite(),
    y: z.number().finite(),
    w: z.number().finite().positive(),
    h: z.number().finite().positive(),
    url: PortalUrl.optional(),
    device: PortalDeviceId.optional(),
    avd: AvdName.optional(),
  }),
  'portal.update': z.strictObject({
    portal: PortalId,
    url: PortalUrl.optional(),
    title: z.string().max(200).optional(),
    device: PortalDeviceId.optional(),
    landscape: z.boolean().optional(),
    avd: AvdName.optional(),
  }),
  'portal.remove': z.strictObject({ portal: PortalId }),
  /** Anexa (copia) um arquivo do computador ao workspace (C5), no ponto dado. */
  'attachment.add': z.strictObject({
    ws: WorkspaceId.optional(),
    path: z.string().min(1).max(4096),
    x: z.number().finite(),
    y: z.number().finite(),
  }),
  'attachment.remove': z.strictObject({ attachment: AttachmentId }),
  /** Pasta de downloads de um navegador (H8), no ponto dado; a pasta já existe no computador. */
  'folder.add': z.strictObject({
    portal: PortalId,
    path: z.string().min(1).max(4096),
    x: z.number().finite(),
    y: z.number().finite(),
  }),
  /** Tira a pasta do canvas (os arquivos ficam no disco). */
  'folder.remove': z.strictObject({ folder: FolderId }),
  /** H21: automação nova no ponto dado (desligada, a configurar). */
  'automation.add': z.strictObject({ ws: WorkspaceId.optional(), x: z.number().finite(), y: z.number().finite() }),
  'automation.update': z.strictObject({ automation: AutomationId, patch: AutomationConfig.partial() }),
  'automation.remove': z.strictObject({ automation: AutomationId }),
  /** Executa agora (o botão; vale para qualquer gatilho). */
  'automation.run': z.strictObject({ automation: AutomationId }),
  /** Zera as rodadas e tira o "parou". */
  'automation.reset': z.strictObject({ automation: AutomationId }),
  /** H25: catálogo "Criação" (`refresh`: confere de novo as versões no GitHub). */
  'craft.catalog': z.strictObject({ refresh: z.boolean().optional() }),
  /** Baixa do GitHub e instala (ou atualiza) um app; o progresso chega por `craft.catalog`. */
  'craft.install': z.strictObject({ app: CraftApp }),
  /** App instalado no canvas, no ponto dado. */
  'craft.add': z.strictObject({ ws: WorkspaceId.optional(), app: CraftApp, x: z.number().finite(), y: z.number().finite(), w: z.number().finite().positive().optional(), h: z.number().finite().positive().optional() }),
  'craft.update': z.strictObject({ craft: CraftId, patch: z.strictObject({ project: z.string().max(4096).nullable().optional() }) }),
  'craft.remove': z.strictObject({ craft: CraftId }),
  'craft.open': z.strictObject({ craft: CraftId }),
  'craft.close': z.strictObject({ craft: CraftId }),
  /** H29: a imagem do app ficou em branco; o daemon reabre num modo de desenho mais simples. */
  'craft.blank': z.strictObject({ craft: CraftId }),
  /** Página do app (H27): README e notas da versão, do GitHub. */
  'craft.details': z.strictObject({ app: CraftApp }),
  /** Tira o app do computador (nenhum bloco dele pode estar aberto). */
  'craft.uninstall': z.strictObject({ app: CraftApp }),
  /** H32: decisão do humano sobre a proposta de equipe do Mestre (`spec`: a proposta editada). */
  'team.decide': z.strictObject({ req: z.string().min(1).max(40), decision: z.enum(['approved', 'edited', 'rejected']), spec: TeamSpec.optional() }),
  /** Propostas abertas (a janela que reconecta mostra de novo). */
  'team.pending': z.strictObject({}),
  /** H32: o cofre de um workspace (páginas, ler, gravar). */
  'vault.list': z.strictObject({ ws: WorkspaceId.optional() }),
  'vault.read': z.strictObject({ ws: WorkspaceId.optional(), path: VaultPath }),
  'vault.write': z.strictObject({ ws: WorkspaceId.optional(), path: VaultPath, text: z.string().max(VAULT_PAGE_MAX) }),
  /** H33: páginas e links entre elas (grafo e "mencionado em"). */
  'vault.graph': z.strictObject({ ws: WorkspaceId.optional() }),
  'vault.remove': z.strictObject({ ws: WorkspaceId.optional(), path: VaultPath }),
  /** Muda o nome/pasta de uma página (os links para ela são atualizados). */
  'vault.rename': z.strictObject({ ws: WorkspaceId.optional(), path: VaultPath, to: VaultPath }),
  /** Desfazer (H17): volta itens apagados pela UI (agente, nota, navegador, anexo, pasta). */
  'trash.restore': z.strictObject({ ids: z.array(LayoutTarget).min(1).max(200) }),
  /** Compartilhar (C6): convite novo para o workspace (abre o servidor na primeira vez). */
  'share.invite': z.strictObject({ ws: WorkspaceId, role: ShareRole }),
  /** Para de compartilhar: fecha a porta e derruba todos os convidados. */
  'share.stop': z.strictObject({ ws: WorkspaceId }),
  'share.kick': z.strictObject({ ws: WorkspaceId, guest: z.string().max(40) }),
  /** Libera (ou tira) a digitação dos editores num terminal seu. */
  'share.grant': z.strictObject({ node: NodeId, enabled: z.boolean() }),
  /** Entra no workspace de outra pessoa com o convite que ela mandou. */
  'share.join': z.strictObject({ invite: z.string().min(10).max(4096), name: z.string().trim().min(1).max(40) }),
  'share.leave': z.strictObject({ ws: WorkspaceId }),
  /** Seu cursor no canvas de um workspace compartilhado (nulo: saiu do canvas). */
  presence: z.strictObject({ ws: WorkspaceId, x: z.number().finite(), y: z.number().finite() }),
  /** Imagem nova numa nota (D4): de um arquivo do computador (`path`) ou colada (`data` em base64). */
  'note.image.add': z.strictObject({
    note: NoteId,
    path: z.string().min(1).max(4096).optional(),
    data: z.string().max(28 * 1024 * 1024).optional(),
    name: z.string().min(1).max(200).optional(),
  }),
  'note.image.remove': z.strictObject({ note: NoteId, image: AttachmentId }),
  /** Imagem colada num terminal (D4): vira arquivo, e a janela cola o caminho no terminal. */
  'image.save': z.strictObject({ data: z.string().min(1).max(28 * 1024 * 1024), name: z.string().min(1).max(200) }),
  /** Resposta da janela a um `portal.command` (o navegador vive na janela). */
  'portal.result': z.strictObject({
    req: z.string().max(40),
    ok: z.boolean(),
    output: z.string().max(8 * 1024 * 1024),
  }),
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
  /** Claude de um convidado (C6): roda no computador dessa pessoa; aqui não há tela. */
  owner: z.string().nullable().optional(),
  /** Seu agente num workspace de outra pessoa (C6): roda neste computador, com tela e teclado seus. */
  local: z.boolean().optional(),
  /** Contexto e tokens (só Claude Code, quando já houve resposta). */
  usage: z.custom<NodeUsage>().optional(),
  /** Skills da biblioteca instaladas neste agente (F2): ids. */
  skills: z.array(z.string()).optional(),
  /** Quando foi compactado sozinho por último (H18), em ms desde 1970. */
  compactedAt: z.number().optional(),
  /** H34: modelo e esforço pedidos (ausentes: os padrões da CLI). */
  model: z.string().optional(),
  effort: AgentEffort.optional(),
  /** H47: dormindo para poupar memória (acorda ao receber mensagem ou com um clique). */
  hibernated: z.boolean().optional(),
});
export type UiNode = z.infer<typeof UiNode>;

/** Uma skill da biblioteca como a UI a mostra (F2; o catálogo vem do daemon). */
export interface UiSkill {
  id: string;
  name: string;
  title: string;
  repo: string;
  path: string;
  sha: string;
  license: string;
  publisher: string;
  category: 'dev' | 'test' | 'docs' | 'frontend' | 'git' | 'plan' | 'design' | 'marketing' | 'media' | 'security';
  summary: string;
  when: string;
  code: boolean;
  verified: boolean;
  /** G2: estrelas do repositório, instalações (skills.sh), dono (avatar), descrição original, posição. */
  stars?: number;
  installs?: number | null;
  owner?: string;
  description?: string;
  rank?: number;
  files?: number;
  bytes?: number;
  collected?: string;
  /** Do catálogo antigo: vale para quem já instalou, fora de Populares. */
  legacy?: boolean;
}

/** Repositório achado na busca ao vivo do GitHub (G2). */
export interface UiRepoHit {
  repo: string;
  owner: string;
  description: string;
  stars: number;
  license: string | null;
}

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
  /** H20: "um manda e o outro obedece"; o id de quem manda. Sem ele: conversa livre. */
  lead?: string;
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
  portals: UiPortal[];
  attachments: UiAttachment[];
  folders: UiFolder[];
  /** H21; daemons antigos não mandam. */
  automations?: UiAutomation[];
  /** H25: apps de criação no canvas e o catálogo. */
  crafts?: UiCraft[];
  craftCatalog?: UiCraftCatalogEntry[];
  /** Desenhos por workspace. */
  drawings: Record<string, UiDrawing[]>;
  workspaces: UiWorkspace[];
  /** O workspace aberto. */
  active: string;
  /** Workspaces seus sendo compartilhados agora (C6). */
  shares?: ShareStatus[];
  /** Cursores de quem está nos workspaces remotos. */
  presence?: PresenceView[];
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
  | { method: 'portal'; params: { portal: UiPortal } }
  | { method: 'portal.removed'; params: { id: string } }
  | { method: 'attachment'; params: { attachment: UiAttachment } }
  | { method: 'attachment.removed'; params: { id: string } }
  | { method: 'folder'; params: { folder: UiFolder } }
  | { method: 'folder.removed'; params: { id: string } }
  | { method: 'automation'; params: { automation: UiAutomation } }
  | { method: 'automation.removed'; params: { id: string } }
  | { method: 'craft'; params: { craft: UiCraft } }
  | { method: 'craft.removed'; params: { id: string } }
  | { method: 'craft.catalog'; params: { entry: UiCraftCatalogEntry } }
  /**
   * Pedido de um agente para um portal: a janela executa e responde com `portal.result`.
   * `screenshot` responde com o PNG em base64.
   */
  | { method: 'portal.command'; params: { req: string; portal: string; command: PortalCommand } }
  /** Lista inteira a cada mudança (criar, renomear, remover, abrir). */
  | { method: 'workspaces'; params: { workspaces: UiWorkspace[]; active: string } }
  /** Posição/tamanho mudados por outra pessoa (C6) ou por outra janela; só os que mudaram. */
  | { method: 'layout'; params: { nodes: Record<string, UiRect> } }
  /** Desenhos de um workspace mudados por outra pessoa (lista inteira). */
  | { method: 'drawings'; params: { ws: string; drawings: UiDrawing[] } }
  /** Estado do compartilhamento de um workspace seu (convidados, convites, liberações). */
  | { method: 'share.status'; params: { status: ShareStatus } }
  /** Cursor de alguém (nulo em `x`: saiu). */
  | { method: 'presence'; params: PresenceView }
  /** O workspace remoto saiu (você saiu, o anfitrião parou ou expulsou, a conexão caiu). */
  | { method: 'share.left'; params: { ws: string; reason: string } }
  /** H32: o Mestre propôs uma equipe; a janela mostra o modal. */
  | { method: 'team.proposal'; params: { proposal: TeamProposal } }
  /** A proposta saiu (decidida ou expirada): o modal fecha. */
  | { method: 'team.gone'; params: { req: string } }
  /** Uma página do cofre mudou. */
  | { method: 'vault.changed'; params: { ws: string } };

export type UiParamsOf<M extends UiMethod> = z.infer<(typeof UiParams)[M]>;

export function isUiMethod(method: string): method is UiMethod {
  return Object.hasOwn(UiParams, method);
}
