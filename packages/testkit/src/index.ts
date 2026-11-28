/**
 * @regente/testkit — agente simulado (fakeagent), CLI de mentira e harness de PTY.
 */
export { FakeAgent, type AgentIO, type AgentOptions, type AgentState, type CliResult } from './fakeagent/agent.ts';
export { InputParser, type InputEvent } from './fakeagent/input.ts';
export {
  DEFAULT_SCENARIO,
  SCENARIOS,
  isScenarioName,
  resolveScenario,
  type AskAction,
  type Scenario,
  type ScenarioName,
} from './fakeagent/scenarios.ts';
export {
  FAKEAGENT_MAIN,
  PtyHarness,
  STUB_CLI,
  spawnFakeAgent,
  spawnPty,
  stripAnsi,
  type PtyExit,
  type SpawnFakeAgentOptions,
  type SpawnPtyOptions,
} from './pty.ts';
export { FAKE_CRAFT, FAKE_CRAFT_WINDOW } from './fake-craft.ts';
