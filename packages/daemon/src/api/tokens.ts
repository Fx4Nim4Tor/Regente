import { randomBytes, timingSafeEqual } from 'node:crypto';
import type { Auth } from '@regente/protocol';

/** Quem está chamando o daemon. */
export type Principal = { kind: 'human' } | { kind: 'node'; node: string };

export function newToken(): string {
  return randomBytes(32).toString('hex');
}

function same(a: string, b: string): boolean {
  const x = Buffer.from(a, 'utf8');
  const y = Buffer.from(b, 'utf8');
  return x.length === y.length && timingSafeEqual(x, y);
}

/**
 * Tokens válidos nesta execução do daemon (ADR-001, item 7): um do humano local
 * e um por nó vivo. Nada é persistido; reiniciar o daemon ou o nó troca o token.
 */
export class TokenRegistry {
  readonly humanToken: string;
  #nodes = new Map<string, string>();

  constructor(humanToken = newToken()) {
    this.humanToken = humanToken;
  }

  issue(nodeId: string): string {
    const t = newToken();
    this.#nodes.set(nodeId, t);
    return t;
  }

  revoke(nodeId: string): void {
    this.#nodes.delete(nodeId);
  }

  /** Todos os tokens de nó (para `check` removê-los da tela). */
  nodeTokens(): string[] {
    return [...this.#nodes.values()];
  }

  verify(auth: Auth | undefined): Principal | null {
    if (!auth) return null;
    if (auth.node === undefined) return same(auth.token, this.humanToken) ? { kind: 'human' } : null;
    const expected = this.#nodes.get(auth.node);
    return expected !== undefined && same(auth.token, expected) ? { kind: 'node', node: auth.node } : null;
  }
}
