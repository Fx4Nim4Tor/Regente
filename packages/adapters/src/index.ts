/**
 * @regente/adapters — perfis de agente (Claude Code, shell genérico…).
 */
export {
  CLAUDE_CODE_PROFILE,
  CLAUDE_HOOK_EVENTS,
  claudeArgs,
  claudeEnv,
  claudeSettings,
  claudeProjectKey,
  cliCommand,
  findClaude,
  trustClaudeFolder,
  type ClaudeArgsOptions,
  type ClaudeSettingsOptions,
} from './claude-code.ts';
export {
  CODEX_MODELS,
  CODEX_PROFILE,
  codexArgs,
  codexEnv,
  codexNotify,
  codexNotifyPayload,
  findCodex,
  tomlString,
  type CodexArgsOptions,
  type CodexCommand,
} from './codex.ts';
export { GENERIC_PROFILE, type AgentProfile, type DialogRule } from './profile.ts';
