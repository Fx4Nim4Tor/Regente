import { z } from 'zod';
import { NOTE_MAX_CHARS, NodeId, NodeName, NoteTitle } from './ids.ts';

/**
 * Equipe proposta pelo Mestre (H32): os agentes, as ligações (com quem manda) e as notas que ele
 * quer criar no canvas. Nada é criado sem o humano aprovar no modal da janela.
 */

export const TEAM_MAX_AGENTS = 8;
export const TEAM_MAX_NOTES = 6;
export const TEAM_MAX_LINKS = 24;
/** Apps de criação (FilmCraft, PhotoCraft) por proposta (H39). */
export const TEAM_MAX_CRAFTS = 4;
/** Quantos agentes um Mestre pode ter criado ao mesmo tempo (somando as propostas). */
export const TEAM_MAX_PER_MASTER = 16;

/** Referência local da proposta: `a1`… para agentes, `n1`… para notas, `self` para o Mestre. */
const AgentRef = z.string().regex(/^a[0-9]{1,2}$/, 'agente: a1, a2…');
const NoteRef = z.string().regex(/^n[0-9]{1,2}$/, 'nota: n1, n2…');
const CraftRef = z.string().regex(/^c[0-9]{1,2}$/, 'app de criação: c1, c2…');
/**
 * H40: algo que JÁ está no canvas, pelo id (veja `regente team show`): agente (`n_…`), nota (`o_…`)
 * ou app de criação (`k_…`). Assim o Mestre aproveita o que existe em vez de recriar.
 */
const ExistingRef = z.string().regex(/^[nok]_[0-9A-Z]{26}$/, 'id de algo do canvas: n_…, o_… ou k_…');
const LinkEnd = z.union([AgentRef, z.literal('self'), ExistingRef]);
/** É um id de algo que já existe (e não uma ref da proposta)? */
export const isExistingRef = (r: string): boolean => /^[nok]_[0-9A-Z]{26}$/.test(r);

export const TEAM_PRESETS = ['claude-code', 'codex', 'shell'] as const;

export const TeamAgent = z.strictObject({
  ref: AgentRef,
  name: NodeName,
  preset: z.enum(TEAM_PRESETS).default('claude-code'),
  model: z.string().trim().min(1).max(128).optional(),
  /** Papel curto, que aparece para o humano e para os outros agentes (`regente list`). */
  role: z.string().trim().min(1).max(80),
  /** O que este agente faz: escopo, o que entrega, a quem responde. Vai para as instruções dele. */
  instructions: z.string().trim().min(1).max(4000),
  skills: z.array(z.string().min(1).max(200)).max(20).optional(),
});
export type TeamAgent = z.infer<typeof TeamAgent>;

export const TeamLink = z.strictObject({
  a: LinkEnd,
  b: LinkEnd,
  /** Quem manda na ligação (`null`: conversa livre). */
  lead: LinkEnd.nullable().default(null),
});
export type TeamLink = z.infer<typeof TeamLink>;

export const TeamNote = z.strictObject({
  ref: NoteRef,
  title: NoteTitle,
  text: z.string().max(NOTE_MAX_CHARS),
  /** Agentes ligados à nota (podem ler/escrever nela); `self` inclui o Mestre. */
  connect: z.array(LinkEnd).max(TEAM_MAX_AGENTS + 1).default([]),
});
export type TeamNote = z.infer<typeof TeamNote>;

/**
 * H39: um app de criação (FilmCraft para vídeo, PhotoCraft para imagem) no canvas, ligado aos
 * agentes que vão usá-lo (sem ninguém: o Mestre). Sem o app instalado, ele é instalado ao aprovar.
 */
export const TeamCraft = z.strictObject({
  ref: CraftRef,
  app: z.enum(['filmcraft', 'photocraft']),
  connect: z.array(LinkEnd).max(TEAM_MAX_AGENTS + 1).default([]),
});
export type TeamCraft = z.infer<typeof TeamCraft>;

/** H40: novo papel ou instruções para um agente que já está no canvas (reaproveitar). */
export const TeamUpdate = z.strictObject({
  id: NodeId,
  role: z.string().trim().min(1).max(80).optional(),
  instructions: z.string().trim().min(1).max(4000).optional(),
});
export type TeamUpdate = z.infer<typeof TeamUpdate>;

export const TeamSpec = z.strictObject({
  /** Uma ou duas frases: o que a equipe vai fazer e por que ela tem essa forma. */
  summary: z.string().trim().min(1).max(500),
  agents: z.array(TeamAgent).max(TEAM_MAX_AGENTS).default([]),
  connections: z.array(TeamLink).max(TEAM_MAX_LINKS).default([]),
  notes: z.array(TeamNote).max(TEAM_MAX_NOTES).default([]),
  crafts: z.array(TeamCraft).max(TEAM_MAX_CRAFTS).default([]),
  /** H40: agentes que já existem e ganham papel/instruções novos. */
  update: z.array(TeamUpdate).max(TEAM_MAX_PER_MASTER).default([]),
  /** Agentes que o próprio Mestre criou antes e que devem sair. */
  remove: z.array(NodeId).max(TEAM_MAX_PER_MASTER).default([]),
});
export type TeamSpec = z.infer<typeof TeamSpec>;
export type TeamSpecInput = z.input<typeof TeamSpec>;

export const TeamDecision = z.enum(['approved', 'edited', 'rejected', 'timeout']);
export type TeamDecision = z.infer<typeof TeamDecision>;

/**
 * Confere o que o zod não vê: referências que existem, nomes únicos (entre si e contra os nós
 * que já estão no workspace), ligação de alguém com ele mesmo e líder fora do par. Devolve os
 * problemas em português (vazio: a proposta está boa).
 */
export function checkTeamSpec(spec: TeamSpec, existingNames: readonly string[] = [], existingIds?: ReadonlySet<string>): string[] {
  const problems: string[] = [];
  const empty = spec.agents.length + spec.notes.length + spec.crafts.length + spec.remove.length + spec.update.length + spec.connections.length === 0;
  if (empty) problems.push('a proposta está vazia');
  const refs = new Set<string>();
  const names = new Set(existingNames.map((n) => n.toLowerCase()));
  for (const a of spec.agents) {
    if (refs.has(a.ref)) problems.push(`ref repetida: ${a.ref}`);
    refs.add(a.ref);
    const key = a.name.toLowerCase();
    if (names.has(key)) problems.push(`já existe um agente chamado ${a.name}`);
    names.add(key);
  }
  // Ids de coisas que já existem: valem se existem no workspace (sem a lista, só o formato).
  const has = (r: string) => r === 'self' || refs.has(r) || (isExistingRef(r) && (!existingIds || existingIds.has(r)));
  const pairs = new Set<string>();
  for (const l of spec.connections) {
    if (!has(l.a)) problems.push(`ligação com ref desconhecida: ${l.a}`);
    if (!has(l.b)) problems.push(`ligação com ref desconhecida: ${l.b}`);
    if (l.a === l.b) problems.push(`ligação de ${l.a} com ele mesmo`);
    if (l.lead !== null && l.lead !== l.a && l.lead !== l.b) problems.push(`o líder de ${l.a}–${l.b} tem de ser um dos dois`);
    if (l.lead !== null && /^[ok]_/.test(l.lead)) problems.push(`só agente manda: ${l.lead} é nota ou app`);
    const k = l.a < l.b ? `${l.a}|${l.b}` : `${l.b}|${l.a}`;
    if (pairs.has(k)) problems.push(`ligação repetida: ${l.a}–${l.b}`);
    pairs.add(k);
  }
  const noteRefs = new Set<string>();
  const titles = new Set<string>();
  for (const n of spec.notes) {
    if (noteRefs.has(n.ref)) problems.push(`ref repetida: ${n.ref}`);
    noteRefs.add(n.ref);
    if (titles.has(n.title.toLowerCase())) problems.push(`título de nota repetido: ${n.title}`);
    titles.add(n.title.toLowerCase());
    for (const c of n.connect) if (!has(c)) problems.push(`nota ${n.ref} ligada a ref desconhecida: ${c}`);
  }
  const craftRefs = new Set<string>();
  for (const c of spec.crafts) {
    if (craftRefs.has(c.ref)) problems.push(`ref repetida: ${c.ref}`);
    craftRefs.add(c.ref);
    for (const x of c.connect) if (!has(x)) problems.push(`app ${c.ref} ligado a ref desconhecida: ${x}`);
  }
  return problems;
}

/**
 * Tira agentes e notas da proposta (o humano desmarcou no modal) junto com as ligações deles.
 * Usado pela janela antes de devolver uma proposta editada.
 */
export function pruneTeamSpec(spec: TeamSpec, drop: ReadonlySet<string>): TeamSpec {
  const agents = spec.agents.filter((a) => !drop.has(a.ref));
  const notes = spec.notes.filter((n) => !drop.has(n.ref)).map((n) => ({ ...n, connect: n.connect.filter((c) => !drop.has(c)) }));
  const connections = spec.connections.filter((l) => !drop.has(l.a) && !drop.has(l.b));
  const crafts = spec.crafts.filter((c) => !drop.has(c.ref)).map((c) => ({ ...c, connect: c.connect.filter((x) => !drop.has(x)) }));
  // H40: tirar uma remoção = manter o agente; tirar uma atualização = deixar o papel como está.
  const remove = spec.remove.filter((id) => !drop.has(id));
  const update = spec.update.filter((u) => !drop.has(`update:${u.id}`));
  return { ...spec, agents, notes, connections, crafts, remove, update };
}

/** Proposta esperando o humano (aviso `team.proposal` para a janela). */
export interface TeamProposal {
  req: string;
  ws: string;
  /** O Mestre que propôs. */
  master: string;
  masterName: string;
  spec: TeamSpec;
}

/** Tamanhos dos blocos que a equipe cria (os mesmos dos blocos novos do canvas). */
export const TEAM_LAYOUT = {
  agent: { w: 560, h: 360 },
  note: { w: 280, h: 240 },
  craft: { w: 1282, h: 756 },
  gap: 40,
} as const;

export interface TeamRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

const overlaps = (a: TeamRect, b: TeamRect) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/**
 * Onde nasce cada item novo da equipe: agentes numa grade à direita do Mestre (até 3 por linha),
 * as notas embaixo e os apps de criação embaixo delas. H40: se esse lugar já tiver algo do canvas
 * (`taken`), o grupo todo desce para baixo de tudo o que existe, sem cobrir nada. Usado pelo
 * daemon (cria) e pela janela (prévia), para os dois darem o mesmo resultado.
 */
export function placeTeam(base: TeamRect, count: { agents: number; notes: number; crafts: number }, taken: readonly TeamRect[] = []): { agents: TeamRect[]; notes: TeamRect[]; crafts: TeamRect[] } {
  const { agent, note, craft, gap } = TEAM_LAYOUT;
  const x0 = base.x + base.w + gap;
  const cols = Math.min(3, Math.max(1, count.agents));
  const rows = Math.ceil(count.agents / cols);
  let y0 = base.y;
  const build = () => {
    const agents = Array.from({ length: count.agents }, (_, i) => ({ x: x0 + (i % cols) * (agent.w + gap), y: y0 + Math.floor(i / cols) * (agent.h + gap), w: agent.w, h: agent.h }));
    const noteY = y0 + rows * (agent.h + gap);
    const notes = Array.from({ length: count.notes }, (_, i) => ({ x: x0 + i * (note.w + gap), y: noteY, w: note.w, h: note.h }));
    const craftY = noteY + (count.notes ? note.h + gap : 0);
    const crafts = Array.from({ length: count.crafts }, (_, i) => ({ x: x0 + i * (craft.w + gap), y: craftY, w: craft.w, h: craft.h }));
    return { agents, notes, crafts };
  };
  let out = build();
  const all = () => [...out.agents, ...out.notes, ...out.crafts];
  if (all().some((r) => taken.some((t) => overlaps(r, t)))) {
    y0 = Math.max(...taken.map((t) => t.y + t.h)) + gap;
    out = build();
  }
  return out;
}
