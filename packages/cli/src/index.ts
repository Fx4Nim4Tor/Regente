import { PROTOCOL_VERSION, REGENTE_VERSION } from '@regente/protocol';

/** Texto de `regente --version`. */
export function versionText(): string {
  return `regente ${REGENTE_VERSION} (protocolo v${PROTOCOL_VERSION})`;
}

export { CliError, RpcClient, resolveIdentity, type Env, type Identity } from './client.ts';
export { USAGE, parseDuration, run, type CliIO } from './commands.ts';
