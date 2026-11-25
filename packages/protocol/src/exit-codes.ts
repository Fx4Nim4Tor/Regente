/**
 * Códigos de saída da CLI `regente` (PLANO 5.2). Contrato público: agentes
 * decidem o que fazer a partir deles, então números nunca mudam de sentido.
 */
export const ExitCode = {
  OK: 0,
  /** Uso inválido: argumentos, flags ou parâmetros. */
  USAGE: 1,
  /** O daemon não respondeu (não está rodando, pipe errado, elevação diferente). */
  DAEMON_UNREACHABLE: 2,
  /** O prazo do chamador acabou; a mensagem continua viva e o id vai no stderr. */
  TIMEOUT: 3,
  /** Alvo inexistente, não conectado ou ambíguo. */
  TARGET_NOT_FOUND: 4,
  /** Sem token válido ou sem a capacidade necessária. */
  PERMISSION_DENIED: 5,
  /** O alvo encerrou ou foi dispensado. */
  TARGET_GONE: 6,
  /** Recusado: fila cheia, max_hops, limite de taxa. */
  REJECTED: 7,
  /** O alvo respondeu com status de erro. */
  REMOTE_ERROR: 8,
  /** Erro interno do daemon. */
  INTERNAL: 9,
} as const;

export type ExitCode = (typeof ExitCode)[keyof typeof ExitCode];
