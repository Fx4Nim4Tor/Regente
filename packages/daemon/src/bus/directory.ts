import type { NodeRef, Sender } from '@regente/protocol';

/** O que o barramento precisa saber de um nó. */
export interface DirectoryNode {
  ref: NodeRef;
  /** O processo do nó está vivo (falso depois de `exited` ou dispensa). */
  alive: boolean;
}

export type Resolution =
  | { ok: true; node: DirectoryNode }
  | { ok: false; reason: 'not_found' | 'ambiguous' | 'not_connected' };

/** Resolve endereços escritos pelos agentes. O workspace real implementa isto (tarefa 9/10). */
export interface NodeDirectory {
  get(nodeId: string): DirectoryNode | undefined;
  /** Nós que `from` pode alcançar (o humano vê todos). */
  reachable(from: Sender): DirectoryNode[];
  /** `target`: id `n_…`, `Nome` (no workspace do remetente) ou `Nome@w_…`. */
  resolve(from: Sender, target: string): Resolution;
  /** Há ligação entre os dois (nós ou nó e nota)? */
  connected(a: string, b: string): boolean;
  /** Ligação "um manda e o outro obedece" (H20): o líder do par, ou `null` (conversa livre). */
  lead?(a: string, b: string): string | null;
}

export interface StaticDirectoryOptions {
  /** Só deixa nós conversarem se houver conexão entre eles (o humano fala com todos). */
  requireConnections?: boolean;
}

/** Diretório em memória: suficiente para testes e para o daemon até o workspace existir. */
export class StaticDirectory implements NodeDirectory {
  #nodes = new Map<string, DirectoryNode>();
  #connections = new Set<string>();
  /** Líder de cada par em modo "um manda e o outro obedece" (H20). */
  #leads = new Map<string, string>();
  #requireConnections: boolean;

  constructor(opts: StaticDirectoryOptions = {}) {
    this.#requireConnections = opts.requireConnections ?? false;
  }

  add(ref: NodeRef, alive = true): this {
    this.#nodes.set(ref.node, { ref, alive });
    return this;
  }

  setAlive(nodeId: string, alive: boolean): void {
    const n = this.#nodes.get(nodeId);
    if (n) n.alive = alive;
  }

  get requireConnections(): boolean {
    return this.#requireConnections;
  }

  connect(a: string, b: string): this {
    this.#connections.add(pairKey(a, b));
    return this;
  }

  /** Devolve se havia a conexão. */
  disconnect(a: string, b: string): boolean {
    this.#leads.delete(pairKey(a, b));
    return this.#connections.delete(pairKey(a, b));
  }

  /** Define o líder do par (`null`: conversa livre). Devolve se mudou. */
  setLead(a: string, b: string, lead: string | null): boolean {
    const k = pairKey(a, b);
    if (!this.#connections.has(k)) return false;
    if (lead !== null && lead !== a && lead !== b) throw new Error('o líder tem de ser um dos dois');
    const before = this.#leads.get(k) ?? null;
    if (before === lead) return false;
    if (lead === null) this.#leads.delete(k);
    else this.#leads.set(k, lead);
    return true;
  }

  lead(a: string, b: string): string | null {
    return this.#leads.get(pairKey(a, b)) ?? null;
  }

  connected(a: string, b: string): boolean {
    return this.#connections.has(pairKey(a, b));
  }

  /** Pares sem direção, cada um com o menor id primeiro. */
  connections(): Array<[string, string]> {
    return [...this.#connections].map((k) => k.split('|') as [string, string]);
  }

  /** Pares com o modo: `lead` só nos de "um manda e o outro obedece". */
  links(): Array<{ a: string; b: string; lead?: string }> {
    return [...this.#connections].map((k) => {
      const [a, b] = k.split('|') as [string, string];
      const lead = this.#leads.get(k);
      return lead ? { a, b, lead } : { a, b };
    });
  }

  get(nodeId: string): DirectoryNode | undefined {
    return this.#nodes.get(nodeId);
  }

  reachable(from: Sender): DirectoryNode[] {
    return [...this.#nodes.values()].filter((n) => {
      if (from.kind === 'human') return true;
      if (n.ref.node === from.node) return false;
      return !this.#requireConnections || this.#connections.has(pairKey(from.node, n.ref.node));
    });
  }

  resolve(from: Sender, target: string): Resolution {
    const t = target.trim();
    let candidates: DirectoryNode[];
    if (/^n_/.test(t)) {
      const n = this.#nodes.get(t);
      candidates = n ? [n] : [];
    } else {
      const at = t.lastIndexOf('@');
      const name = (at > 0 ? t.slice(0, at) : t).toLowerCase();
      const ws = at > 0 ? t.slice(at + 1) : from.kind === 'node' ? from.ws : null;
      candidates = [...this.#nodes.values()].filter(
        (n) => n.ref.name.toLowerCase() === name && (ws === null || n.ref.ws === ws),
      );
    }
    if (candidates.length === 0) return { ok: false, reason: 'not_found' };
    if (candidates.length > 1) return { ok: false, reason: 'ambiguous' };
    const node = candidates[0]!;
    if (this.#requireConnections && from.kind === 'node' && !this.#connections.has(pairKey(from.node, node.ref.node))) {
      return { ok: false, reason: 'not_connected' };
    }
    return { ok: true, node };
  }
}

export function pairKey(a: string, b: string): string {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}
