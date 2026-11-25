import { z } from 'zod';

/**
 * `~/.regente/run/daemon.json`: como a CLI do humano acha o daemon e se
 * autentica. Escrito pelo daemon ao subir, apagado ao sair; fica no perfil do
 * usuário (no Windows, a ACL herdada só dá acesso ao usuário, SYSTEM e Administradores).
 */
export const DaemonInfo = z.strictObject({
  v: z.literal(1),
  pid: z.number().int().positive(),
  /** Named pipe ou socket Unix. */
  sock: z.string().min(1),
  /** Token do humano local (64 hex). */
  token: z.string().regex(/^[0-9a-f]{64}$/),
  version: z.string(),
  started_at: z.iso.datetime(),
});
export type DaemonInfo = z.infer<typeof DaemonInfo>;
