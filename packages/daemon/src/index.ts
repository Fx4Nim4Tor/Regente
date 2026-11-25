/**
 * @regente/daemon — regented: PTYs, espelho de tela e (próximas tarefas)
 * barramento, máquina de estados e permissões.
 */
export { CHECK_DEFAULT_LINES, CHECK_MAX_LINES, REDACTED, checkScreen, redactSecrets, type CheckOptions } from './mirror/check.ts';
export {
  ScreenMirror,
  type Cell,
  type FindPromptOptions,
  type MirrorOptions,
  type PromptMatch,
  type ScreenSnapshot,
  type TextOptions,
} from './mirror/screen-mirror.ts';
export { buildNodeEnv, type Env, type NodeIdentity } from './pty/env.ts';
export {
  PtyManager,
  nodePtySpawner,
  type PtyManagerOptions,
  type PtySpawner,
  type SpawnSpec,
  type SpawnerOptions,
} from './pty/manager.ts';
export { NodePtyProcess, spawnNodePty } from './pty/node-pty.ts';
export { PtyGoneError, PtySession, type PtyExitInfo, type PtyProcess } from './pty/session.ts';
