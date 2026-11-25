/**
 * Ambiente de cada nó (ADR-001, item 7). O daemon é o único que conhece os
 * tokens; cada PTY recebe só o seu. Variáveis `REGENTE_*` herdadas são removidas
 * para que um nó nunca herde a identidade de outro (ou do próprio daemon).
 */

export interface NodeIdentity {
  nodeId: string;
  token: string;
  /** Endereço do daemon (named pipe no Windows, socket Unix nos demais). */
  sock: string;
  /** Caminho da CLI `regente` que o agente deve chamar. */
  cli: string;
}

export type Env = Record<string, string | undefined>;

const REGENTE_PREFIX = /^REGENTE_/i;

/**
 * Monta o env final: base (sem `REGENTE_*`) + extras do adaptador + identidade
 * do nó. No Windows os nomes não diferenciam maiúsculas; uma chave nova
 * substitui a antiga mesmo com grafia diferente (`Path` x `PATH`).
 */
export function buildNodeEnv(base: Env, extra: Env = {}, identity?: NodeIdentity): Record<string, string> {
  const out = new Map<string, [string, string]>();
  const caseInsensitive = process.platform === 'win32';
  const key = (k: string) => (caseInsensitive ? k.toUpperCase() : k);
  const set = (k: string, v: string | undefined) => {
    if (v === undefined) out.delete(key(k));
    else out.set(key(k), [k, v]);
  };

  for (const [k, v] of Object.entries(base)) if (!REGENTE_PREFIX.test(k)) set(k, v);
  for (const [k, v] of Object.entries(extra)) {
    if (REGENTE_PREFIX.test(k)) throw new Error(`variável reservada ao daemon: ${k}`);
    set(k, v);
  }
  if (identity) {
    set('REGENTE_NODE_ID', identity.nodeId);
    set('REGENTE_TOKEN', identity.token);
    set('REGENTE_SOCK', identity.sock);
    set('REGENTE_CLI', identity.cli);
  }
  return Object.fromEntries([...out.values()]);
}
