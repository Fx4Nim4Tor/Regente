import { PROTOCOL_VERSION, REGENTE_VERSION } from '@regente/protocol';

/** Texto de `regente --version`. Os demais comandos entram na tarefa 8. */
export function versionText(): string {
  return `regente ${REGENTE_VERSION} (protocolo v${PROTOCOL_VERSION})`;
}
