import { parseHeader } from '@regente/protocol';
import { InputParser, type InputEvent } from './input.ts';
import type { Scenario } from './scenarios.ts';

/**
 * Núcleo do fakeagent, sem dependência de processo: entrada por `feed()`,
 * saída e efeitos por `AgentIO`. O `main.ts` liga isto a stdin/stdout num PTY;
 * os testes ligam a funções falsas.
 */

export type AgentState = 'starting' | 'idle' | 'busy' | 'permission' | 'exited';

export interface CliResult {
  code: number;
  stdout: string;
  stderr: string;
}

export interface AgentIO {
  write(s: string): void;
  exit(code: number): void;
  /** Roda `$REGENTE_CLI <args>`; `stdin` é o payload dos hooks. */
  runCli(args: string[], stdin?: string): Promise<CliResult>;
  sleep(ms: number): Promise<void>;
  log?(event: Record<string, unknown>): void;
}

export interface AgentOptions {
  sessionId: string;
  cwd: string;
}

const ASK_HINT = /[ \n]\(answer with: regente reply (m_[0-9A-Z]{26}) "<result>"\)$/;
const POINTER = /Read it with: regente inbox read (m_[0-9A-Z]{26})/;
const SPINNER = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'];

const ESC = '\x1b';
const CSI = `${ESC}[`;
const RESET = `${CSI}0m`;

export class FakeAgent {
  readonly scenario: Scenario;
  #io: AgentIO;
  #opts: AgentOptions;
  #parser = new InputParser();
  #state: AgentState = 'starting';
  #draft = '';
  #queue: string[] = [];
  #abort = false;
  #pendingCtrlC = false;
  #permission: ((allowed: boolean) => void) | null = null;
  #idleWaiters: Array<() => void> = [];
  #received: string[] = [];
  #lastAssistant = '';

  constructor(scenario: Scenario, io: AgentIO, opts: AgentOptions) {
    this.scenario = scenario;
    this.#io = io;
    this.#opts = opts;
  }

  get state(): AgentState {
    return this.#state;
  }
  get draft(): string {
    return this.#draft;
  }
  /** Prompts enviados, exatamente como o agente os recebeu. */
  get received(): readonly string[] {
    return this.#received;
  }
  get lastAssistantMessage(): string {
    return this.#lastAssistant;
  }

  async start(): Promise<void> {
    const sc = this.scenario;
    if (sc.bracketedPaste) this.#io.write(`${CSI}?2004h`);
    if (sc.ansi === 'heavy') {
      this.#io.write(`${CSI}?1049h${ESC}]0;fakeagent — ${sc.name}\x07${CSI}2J${CSI}H`);
      this.#io.write(
        `${CSI}38;5;208m╭──────────────────────────────╮${RESET}\r\n` +
          `${CSI}38;5;208m│${RESET} ${CSI}1mfakeagent${RESET} 🎻 指揮者 ${CSI}2m(${sc.name})${RESET}`.padEnd(40) +
          `\r\n${CSI}38;5;208m╰──────────────────────────────╯${RESET}\r\n`,
      );
    }
    this.#io.write(`fakeagent (${sc.name}) starting…\r\n`);
    if (sc.startupMs > 0) await this.#io.sleep(sc.startupMs);
    if (this.#state === 'exited') return;
    await this.#hook('SessionStart', { source: 'startup' });
    this.#io.log?.({ ev: 'start', scenario: sc.name });
    this.#io.write('ready\r\n');
    this.#toIdle();
    this.#pump();
  }

  /** Bytes que chegaram do terminal. */
  feed(chunk: string): void {
    for (const ev of this.#parser.push(chunk)) this.#onInput(ev);
  }

  /** Resolve quando o agente está ocioso e sem fila. */
  whenIdle(): Promise<void> {
    if (this.#isQuiet()) return Promise.resolve();
    return new Promise((resolve) => this.#idleWaiters.push(resolve));
  }

  #isQuiet(): boolean {
    return (this.#state === 'idle' || this.#state === 'exited') && this.#queue.length === 0;
  }

  #onInput(ev: InputEvent): void {
    if (this.#state === 'exited') return;
    if (ev.type !== 'ctrl-c') this.#pendingCtrlC = false;

    if (this.#state === 'permission') {
      if (ev.type === 'chars' && /^[yn]/i.test(ev.text)) this.#answerPermission(/^y/i.test(ev.text));
      else if (ev.type === 'ctrl-c') this.#answerPermission(false);
      return;
    }

    switch (ev.type) {
      case 'chars':
        this.#type(ev.text);
        break;
      case 'paste':
        if (this.scenario.pasteNewlines === 'keep') {
          this.#type(ev.text);
        } else {
          const parts = ev.text.split('\n');
          parts.forEach((part, i) => {
            this.#type(part);
            if (i < parts.length - 1) this.#submit();
          });
        }
        break;
      case 'enter':
        this.#submit();
        break;
      case 'backspace':
        if (this.#draft) {
          this.#draft = [...this.#draft].slice(0, -1).join('');
          if (this.#state === 'idle') this.#io.write('\b \b');
        }
        break;
      case 'ctrl-c':
        this.#ctrlC();
        break;
      case 'ctrl-d':
        if (this.#state === 'idle' && !this.#draft) void this.#quit(0);
        break;
      case 'key':
        break;
    }
  }

  #type(text: string): void {
    this.#draft += text;
    // Ocupado, o rascunho fica guardado e reaparece no próximo prompt.
    if (this.#state === 'idle') this.#io.write(text.replace(/\n/g, '\r\n  '));
  }

  #submit(): void {
    const text = this.#draft;
    this.#draft = '';
    if (!text.trim()) {
      if (this.#state === 'idle') this.#io.write('\r\n> ');
      return;
    }
    this.#queue.push(text);
    this.#pump();
  }

  #ctrlC(): void {
    if (this.#state === 'busy') {
      this.#abort = true;
      return;
    }
    if (this.#draft) {
      this.#draft = '';
      this.#renderPrompt();
      return;
    }
    if (this.#pendingCtrlC) {
      void this.#quit(0);
      return;
    }
    this.#pendingCtrlC = true;
    this.#io.write('\r\n(press Ctrl-C again to exit)\r\n> ');
  }

  #pump(): void {
    if (this.#state !== 'idle' || this.#queue.length === 0) return;
    const text = this.#queue.shift()!;
    this.#state = 'busy';
    void this.#process(text).then(
      () => {
        if (this.#state === 'busy') this.#toIdle();
        this.#pump();
      },
      (err: unknown) => {
        this.#io.write(`\r\nfakeagent internal error: ${String(err)}\r\n`);
        void this.#quit(70);
      },
    );
  }

  async #process(text: string): Promise<void> {
    this.#received.push(text);
    this.#io.log?.({ ev: 'prompt', text });
    this.#io.write('\r\n');
    await this.#hook('UserPromptSubmit', { prompt: text });

    const header = parseHeader(text);
    const askId = header?.kind === 'msg' ? (ASK_HINT.exec(text)?.[1] ?? null) : null;

    if (askId && this.scenario.onAsk === 'crash') {
      this.#io.write(`${CSI}31mpanic: simulated crash while handling ${askId}${RESET}\r\n`);
      this.#io.log?.({ ev: 'exit', code: this.scenario.crashExitCode, crashed: true });
      this.#exitNow(this.scenario.crashExitCode);
      return;
    }

    if (!(await this.#think())) {
      this.#io.write(`${CSI}33m⎿ Interrupted by user${RESET}\r\n`);
      return;
    }

    let answer: string;
    if (header?.kind === 'msg') {
      const body = await this.#bodyOf(text, header.id);
      if (askId) answer = await this.#handleAsk(askId, body);
      else answer = `Noted message ${header.id} from ${header.from}: ${body}`;
    } else if (header?.kind === 'reply') {
      answer = `Got ${header.status} reply to ${header.to} from ${header.from}.`;
    } else if (header?.kind === 'system') {
      answer = `Acknowledged system message ${header.id}.`;
    } else {
      answer = this.#render(text);
    }

    if (this.#state === 'exited') return;
    this.#lastAssistant = answer;
    this.#io.write(`${CSI}1m●${RESET} ${answer.replace(/\n/g, '\r\n  ')}\r\n`);
    await this.#hook('Stop', { last_assistant_message: answer, stop_hook_active: false });
  }

  async #handleAsk(id: string, body: string): Promise<string> {
    const answer = this.#render(body);
    switch (this.scenario.onAsk) {
      case 'forget':
        return answer;
      case 'permission': {
        const allowed = await this.#askPermission(id);
        if (!allowed) return `Permission denied; not replying to ${id}.`;
        return this.#reply(id, answer, 'ok');
      }
      case 'error':
        return this.#reply(id, `could not do it: ${body}`, 'error');
      default:
        return this.#reply(id, answer, 'ok');
    }
  }

  async #reply(id: string, text: string, status: 'ok' | 'error'): Promise<string> {
    const args = ['reply', id, text];
    if (status !== 'ok') args.push('--status', status);
    const r = await this.#cli(args);
    return r.code === 0 ? `Replied to ${id}: ${text}` : `Reply to ${id} failed (exit ${r.code}): ${r.stderr.trim()}`;
  }

  async #bodyOf(text: string, id: string): Promise<string> {
    const ptr = POINTER.exec(text);
    if (ptr?.[1] === id) {
      const r = await this.#cli(['inbox', 'read', id]);
      return r.code === 0 ? r.stdout.replace(/\r?\n$/, '') : `<inbox read failed: exit ${r.code}>`;
    }
    const afterHeader = text.replace(/^\[[^\]]*\] ?/, '');
    return afterHeader.replace(ASK_HINT, '');
  }

  #render(body: string): string {
    return this.scenario.replyTemplate.replaceAll('{len}', String(body.length)).replaceAll('{body}', body);
  }

  /** Spinner por `thinkMs`. Devolve false se interrompido com Ctrl-C. */
  async #think(): Promise<boolean> {
    const sc = this.scenario;
    const heavy = sc.ansi === 'heavy';
    if (heavy) this.#io.write(`${CSI}?25l`);
    let frame = 0;
    for (let elapsed = 0; elapsed < sc.thinkMs; elapsed += sc.spinnerMs) {
      if (this.#abort || this.#state === 'exited') break;
      const glyph = SPINNER[frame % SPINNER.length]!;
      const secs = (elapsed / 1000).toFixed(1);
      if (heavy) {
        this.#io.write(`\r${CSI}2K${CSI}38;2;255;120;0m${glyph} thinking… ${CSI}2m(${secs}s · esc to interrupt)${RESET}`);
        if (frame % 5 === 4) this.#io.write(`\r${CSI}2K${burst(frame)}`);
      } else {
        this.#io.write(`\r${glyph} thinking… (${secs}s)`);
      }
      frame++;
      await this.#io.sleep(sc.spinnerMs);
    }
    this.#io.write(`\r${CSI}2K`);
    if (heavy) this.#io.write(`${CSI}?25h`);
    const ok = !this.#abort;
    this.#abort = false;
    return ok;
  }

  async #askPermission(id: string): Promise<boolean> {
    this.#state = 'permission';
    this.#io.write(
      `${CSI}1;33mAllow command?${RESET} regente reply ${id} …\r\n` + `  ${CSI}1m[y]${RESET} yes   ${CSI}1m[n]${RESET} no  `,
    );
    const decision = new Promise<boolean>((resolve) => (this.#permission = resolve));
    await this.#hook('Notification', {
      message: 'fakeagent needs your permission to use Bash',
      notification_type: 'permission_prompt',
    });
    const allowed = await decision;
    this.#io.write(allowed ? 'y\r\n' : 'n\r\n');
    if (this.#state === 'permission') this.#state = 'busy';
    return allowed;
  }

  #answerPermission(allowed: boolean): void {
    const resolve = this.#permission;
    this.#permission = null;
    resolve?.(allowed);
  }

  async #hook(event: string, extra: Record<string, unknown>): Promise<void> {
    if (!this.scenario.hooks) return;
    const payload = {
      session_id: this.#opts.sessionId,
      cwd: this.#opts.cwd,
      hook_event_name: event,
      ...extra,
    };
    await this.#cli(['hook', event], JSON.stringify(payload));
  }

  async #cli(args: string[], stdin?: string): Promise<CliResult> {
    const r = await this.#io.runCli(args, stdin);
    this.#io.log?.({ ev: 'cli', args, code: r.code });
    return r;
  }

  #toIdle(): void {
    this.#state = 'idle';
    this.#renderPrompt();
    if (this.#queue.length === 0) {
      const waiters = this.#idleWaiters;
      this.#idleWaiters = [];
      for (const w of waiters) w();
    }
  }

  #renderPrompt(): void {
    const prompt = this.scenario.ansi === 'heavy' ? `${CSI}38;5;244m>${RESET} ` : '> ';
    this.#io.write(`\r${CSI}2K${prompt}${this.#draft.replace(/\n/g, '\r\n  ')}`);
  }

  async #quit(code: number): Promise<void> {
    if (this.#state === 'exited') return;
    this.#state = 'exited';
    await this.#hook('SessionEnd', { reason: 'prompt_input_exit' });
    if (this.scenario.bracketedPaste) this.#io.write(`${CSI}?2004l`);
    if (this.scenario.ansi === 'heavy') this.#io.write(`${CSI}?1049l`);
    this.#io.write('\r\nbye\r\n');
    this.#io.log?.({ ev: 'exit', code });
    this.#exitNow(code);
  }

  #exitNow(code: number): void {
    this.#state = 'exited';
    const waiters = this.#idleWaiters;
    this.#idleWaiters = [];
    for (const w of waiters) w();
    this.#io.exit(code);
  }
}

/** Rajada de saída colorida (diff falso com largura variável), para o roteiro ANSI. */
function burst(seed: number): string {
  const lines: string[] = [];
  for (let i = 0; i < 6; i++) {
    const n = (seed * 7 + i * 13) % 97;
    const sign = i % 2 === 0 ? `${CSI}32m+` : `${CSI}31m-`;
    lines.push(`${sign} ${CSI}48;5;236mline ${n} 漢字 ✓ ${'·'.repeat(n % 20)}${RESET}`);
  }
  return `${ESC}7${lines.join('\r\n')}\r\n${ESC}8`;
}
