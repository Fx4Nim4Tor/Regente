/**
 * Regras do compositor que não dependem do DOM (testáveis no Node): o `@` sendo digitado
 * e a lista de agentes que ele oferece.
 */

/** O `@nome` incompleto logo antes do cursor, ou nulo. Só conta no começo ou depois de espaço. */
export function mentionQuery(before: string): { query: string; start: number } | null {
  const m = /(^|\s)@([\p{L}\p{N}_.-]{0,64})$/u.exec(before);
  if (!m) return null;
  return { query: m[2]!, start: before.length - m[2]!.length - 1 };
}

export interface MentionCandidate {
  id: string;
  name: string;
  /** Já ligado ao agente do compositor (senão, enviar liga os dois). */
  connected: boolean;
}

/**
 * Agentes que o `@` oferece: os outros, vivos; os ligados primeiro, depois por nome; filtro
 * pelo começo do nome, sem diferenciar maiúsculas nem acentos.
 */
export function mentionCandidates(
  self: string,
  query: string,
  nodes: ReadonlyArray<{ id: string; name: string; state: string }>,
  connections: ReadonlyArray<{ a: string; b: string }>,
): MentionCandidate[] {
  const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const q = fold(query);
  const linked = new Set(connections.flatMap((c) => (c.a === self ? [c.b] : c.b === self ? [c.a] : [])));
  return nodes
    .filter((n) => n.id !== self && n.state !== 'exited' && fold(n.name).startsWith(q))
    .map((n) => ({ id: n.id, name: n.name, connected: linked.has(n.id) }))
    .sort((a, b) => Number(b.connected) - Number(a.connected) || a.name.localeCompare(b.name));
}
