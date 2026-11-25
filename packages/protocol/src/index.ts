/**
 * @regente/protocol — fonte única dos tipos do protocolo do Regente.
 * O envelope, o RPC, os estados e os códigos de saída entram na tarefa 3 (ver ADR-001).
 */

/** Versão do envelope de mensagens (campo `v`). */
export const PROTOCOL_VERSION = 1 as const;

/** Versão do pacote, exibida por `regente --version`. */
export const REGENTE_VERSION = '0.0.0';
