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
const LinkEnd = z.union([AgentRef, z.literal('self')]);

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

export const TeamSpec = z.strictObject({
  /** Uma ou duas frases: o que a equipe vai fazer e por que ela tem essa forma. */
  summary: z.string().trim().min(1).max(500),
  agents: z.array(TeamAgent).max(TEAM_MAX_AGENTS).default([]),
  connections: z.array(TeamLink).max(TEAM_MAX_LINKS).default([]),
  notes: z.array(TeamNote).max(TEAM_MAX_NOTES).default([]),
  crafts: z.array(TeamCraft).max(TEAM_MAX_CRAFTS).default([]),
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
export function checkTeamSpec(spec: TeamSpec, existingNames: readonly string[] = []): string[] {
  const problems: string[] = [];
  if (spec.agents.length === 0 && spec.notes.length === 0 && spec.crafts.length === 0 && spec.remove.length === 0) problems.push('a proposta está vazia');
  const refs = new Set<string>();
  const names = new Set(existingNames.map((n) => n.toLowerCase()));
  for (const a of spec.agents) {
    if (refs.has(a.ref)) problems.push(`ref repetida: ${a.ref}`);
    refs.add(a.ref);
    const key = a.name.toLowerCase();
    if (names.has(key)) problems.push(`já existe um agente chamado ${a.name}`);
    names.add(key);
  }
  const has = (r: string) => r === 'self' || refs.has(r);
  const pairs = new Set<string>();
  for (const l of spec.connections) {
    if (!has(l.a)) problems.push(`ligação com ref desconhecida: ${l.a}`);
    if (!has(l.b)) problems.push(`ligação com ref desconhecida: ${l.b}`);
    if (l.a === l.b) problems.push(`ligação de ${l.a} com ele mesmo`);
    if (l.lead !== null && l.lead !== l.a && l.lead !== l.b) problems.push(`o líder de ${l.a}–${l.b} tem de ser um dos dois`);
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
  return { ...spec, agents, notes, connections, crafts };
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
