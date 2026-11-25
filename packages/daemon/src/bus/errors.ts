import { RpcErrorCode } from '@regente/protocol';

/** Motivos de recusa do barramento; cada um vira um código RPC e, na CLI, um código de saída. */
export type BusErrorReason =
  | 'not_found'
  | 'ambiguous'
  | 'not_connected'
  | 'thread_not_found'
  | 'gone'
  | 'forbidden'
  | 'self'
  | 'queue_full'
  | 'max_hops'
  | 'rate_limit'
  | 'not_an_ask'
  | 'already_replied'
  | 'closed'
  | 'not_cancellable'
  | 'invalid_state';

const CODE: Record<BusErrorReason, number> = {
  not_found: RpcErrorCode.NOT_FOUND,
  ambiguous: RpcErrorCode.NOT_FOUND,
  not_connected: RpcErrorCode.NOT_FOUND,
  thread_not_found: RpcErrorCode.NOT_FOUND,
  gone: RpcErrorCode.GONE,
  forbidden: RpcErrorCode.FORBIDDEN,
  self: RpcErrorCode.REJECTED,
  queue_full: RpcErrorCode.REJECTED,
  max_hops: RpcErrorCode.REJECTED,
  rate_limit: RpcErrorCode.REJECTED,
  not_an_ask: RpcErrorCode.REJECTED,
  already_replied: RpcErrorCode.REJECTED,
  closed: RpcErrorCode.REJECTED,
  not_cancellable: RpcErrorCode.REJECTED,
  // Uso errado da API de entrega pelo próprio daemon: bug, não erro do agente.
  invalid_state: RpcErrorCode.INTERNAL,
};

export class BusError extends Error {
  readonly reason: BusErrorReason;
  readonly code: number;
  readonly data: Record<string, unknown>;

  constructor(reason: BusErrorReason, message: string, data: Record<string, unknown> = {}) {
    super(message);
    this.name = 'BusError';
    this.reason = reason;
    this.code = CODE[reason];
    this.data = { reason, ...data };
  }
}
