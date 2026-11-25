/** Dados de exemplo para testes (não exportado pelo pacote). */
import { createEnvelope, type NewEnvelopeInput, type NodeRef } from './envelope.ts';
import { newId } from './ids.ts';

export const WS = newId('workspace', 1_700_000_000_000);

export function nodeRef(name: string, at = 1_700_000_000_000): NodeRef {
  return { kind: 'node', node: newId('node', at), name, ws: WS };
}

export const LIDER = nodeRef('Líder', 1_700_000_000_001);
export const DEV = nodeRef('Dev', 1_700_000_000_002);
export const THREAD = newId('thread', 1_700_000_000_003);

export function ask(text: string, extra: Partial<NewEnvelopeInput> = {}) {
  return createEnvelope({ kind: 'ask', thread: THREAD, from: LIDER, to: DEV, text, ...extra });
}
