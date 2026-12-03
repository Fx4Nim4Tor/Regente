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
export { claudeLoggedIn, codexLoggedIn, findNode, registryPath, searchDirs } from './locate.ts';
export { GENERIC_PROFILE, SHELL_PROFILE, type AgentProfile, type DialogRule } from './profile.ts';
export { McpClient, McpError, REGENTE_MCP_ENV_VARS, claudeMcpConfig, regenteMcpServer, stillStarting, type McpCallResult, type McpClientOptions, type McpTool } from './mcp-client.ts';
