import type { AgentProfile, DialogRule } from '@regente/adapters';
import { parseHeader, renderCommand, renderDelivery, renderHeader, type Envelope, type HookEvent, type NodeState, type SelfStatus } from '@regente/protocol';
import { realClock, type Clock, type MessageBus } from '../bus/bus.ts';
import { checkScreen } from '../mirror/check.ts';
import type { PromptMatch } from '../mirror/screen-mirror.ts';
import type { PtySession } from '../pty/session.ts';
import { applyHumanInput, submitsPrompt } from './human-draft.ts';
import { nextState, type StateSignal } from './machine.ts';

/**
 * Um nó em execução: junta o PTY (tela, silêncio), o barramento (fila) e a
 * máquina de estados, e decide quando entregar (ADR-001, item 2):
 *
 *   entrega se `idle` e sem rascunho do humano e sem diálogo e ≥ 300 ms sem saída.
 *
 * A entrega cola o texto (bracketed paste se o TUI ligou o modo), espera
 * `enterDelayMs`, manda Enter e aguarda o ack: hook `UserPromptSubmit` com o
 * cabeçalho, ou (sem hooks) o cabeçalho enviado visível na tela. Sem ack em 5 s,
 * tenta Enter mais uma vez; sem ack de novo, a mensagem falha e o nó pede atenção.
 *
 * Tudo que depende de tempo acontece em `tick()`, chamado pelo daemon (~100 ms).
 */

export interface RuntimeTimings {
  /** Silêncio mínimo antes de colar uma mensagem. */
  deliverSilenceMs: number;
  /** Silêncio com prompt visível que conta como ocioso (sem hooks). */
  idleSilenceMs: number;
  /** Espera pelo ack depois do Enter (uma nova tentativa, depois falha). */
  ackTimeoutMs: number;
  /** Depois do fim do turno sem `reply`, gera a resposta inferida. */
  inferAfterMs: number;
  /** Sinais contraditórios por este tempo viram `unknown`. */
  unknownAfterMs: number;
  /** Com hooks, "iniciando" só vira ocioso pela tela depois deste tempo (o hook costuma chegar antes). */
  startSettleMs: number;
}

export const DEFAULT_TIMINGS: RuntimeTimings = {
  deliverSilenceMs: 300,
  idleSilenceMs: 1500,
  ackTimeoutMs: 5000,
  inferAfterMs: 10_000,
  unknownAfterMs: 30_000,
  startSettleMs: 10_000,
};

export interface NodeStatus {
  node: string;
  state: NodeState;
  /** Momento da última mudança de estado. */
  since: number;
  /** Por que o nó precisa de atenção (pedido de permissão, diálogo, entrega falhou…). */
  reason: string | null;
  humanDraft: boolean;
  /** Mensagem sendo colada agora. */
  delivering: string | null;
  exitCode: number | null;
  /**
   * H20: o que o agente declarou (`regente status done|blocked|review`) no turno atual ou no último;
   * vale até ele começar outro turno. `done` some no estado (vira ocioso), mas fica aqui.
   */
  declared: { status: SelfStatus; note: string | null; at: number } | null;
}

export interface RuntimeOptions {
  node: string;
  session: PtySession;
  bus: MessageBus;
  profile: AgentProfile;
  clock?: Clock;
  timings?: Partial<RuntimeTimings>;
  /** Segredos a remover da tela quando ela vira resposta inferida. */
  secrets?: () => readonly string[];
}

interface Pending {
  message: Envelope;
  /** Quando mandar o Enter; null depois de mandado. */
  enterAt: number | null;
  /** Quando o último Enter foi mandado. */
  sentAt: number;
  retried: boolean;
}

/** Linhas de histórico, além da tela, onde procurar o cabeçalho enviado (ack sem hooks). */
const SUBMIT_SCAN_LINES = 200;

interface ScreenRead {
  dialog: DialogRule | null;
  atCursor: PromptMatch | null;
  body: string;
}

interface Inference {
  askId: string;
  dueAt: number;
  /** `last_assistant_message` do Stop; sem ele, usa a tela. */
  text: string | null;
}

export class NodeRuntime {
  readonly node: string;
  readonly profile: AgentProfile;
  #session: PtySession;
  #bus: MessageBus;
  #clock: Clock;
  #t: RuntimeTimings;
  #secrets: () => readonly string[];

  #status: NodeStatus;
  #listeners = new Set<(s: NodeStatus) => void>();
  #pending: Pending | null = null;
  #held: string[] = [];
  #lastAssistant: string | null = null;
  #inference: Inference | null = null;
  #dialog: { prev: NodeState } | null = null;
  #streakStart: number | null = null;
  /**
   * Corpo da tela (até a linha do cursor) e quando mudou (G0). Com hooks, o que vale é ele, não a
   * saída bruta: o Claude Code redesenha a linha de status parado, e isso não é trabalho.
   */
  #body: string | null = null;
  #bodyChangedAt: number;
  #bodyStreakStart: number | null = null;
  #lastHumanInputAt = Number.NEGATIVE_INFINITY;
  /** Comandos do próprio Regente para o agente (ex.: `/reload-skills`), na fila. */
  #commands: string[] = [];
  /** Comando digitado, esperando o Enter. */
  #commandEnterAt: number | null = null;
  /**
   * O que o tick lê da tela, na versão `#screenVersion` do espelho. Tela sem saída nova (o caso
   * de quase todo tick de um agente parado) não é relida: só os relógios andam.
   */
  #screen: ScreenRead | null = null;
  #screenVersion = -1;

  constructor(opts: RuntimeOptions) {
    this.node = opts.node;
    this.profile = opts.profile;
    this.#session = opts.session;
    this.#bus = opts.bus;
    this.#clock = opts.clock ?? realClock;
    this.#t = { ...DEFAULT_TIMINGS, ...opts.timings };
    this.#secrets = opts.secrets ?? (() => []);
    this.#bodyChangedAt = this.#clock.now();
    this.#status = {
      node: opts.node,
      state: 'starting',
      since: this.#clock.now(),
      reason: null,
      humanDraft: false,
      delivering: null,
      exitCode: null,
      declared: null,
    };
    void this.#session.whenExited().then((e) => this.#onExit(e.exitCode));
  }

  get status(): NodeStatus {
    return { ...this.#status };
  }

  onChange(listener: (s: NodeStatus) => void): () => void {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  /**
   * H21: o agente terminou uma resposta (ocupado → ocioso). `text`: a última resposta dele (hook
   * `Stop`) ou, sem hooks, o fim da tela.
   */
  onTurnEnd(listener: (text: string | null) => void): () => void {
    this.#turnListeners.add(listener);
    return () => this.#turnListeners.delete(listener);
  }
  #turnListeners = new Set<(text: string | null) => void>();

  // ───────────────────────────── sinais de fora

  /** `regente hook <evento>` chegou do agente. */
  hook(event: HookEvent, payload: Record<string, unknown>): void {
    if (this.#status.state === 'exited') return;
    if (event === 'UserPromptSubmit' && this.#pending) {
      const prompt = typeof payload['prompt'] === 'string' ? payload['prompt'] : '';
      if (matchesDelivery(prompt, this.#pending.message)) this.#confirm();
    }
    if (event === 'Stop') {
      const last = payload['last_assistant_message'];
      this.#lastAssistant = typeof last === 'string' && last.trim() ? last : null;
    }
    const notificationType = typeof payload['notification_type'] === 'string' ? payload['notification_type'] : undefined;
    const message = typeof payload['message'] === 'string' ? payload['message'] : null;
    this.#apply({ kind: 'hook', event, notificationType }, event === 'Notification' ? message : null);
  }

  /** `regente status <s> [nota]` declarado pelo agente. */
  selfStatus(status: SelfStatus, note?: string): void {
    this.#update({ declared: { status, note: note ?? null, at: this.#clock.now() } });
    this.#apply({ kind: 'self', status }, note ?? null);
  }

  /**
   * Teclado do humano vindo da UI. Vai para o PTY, salvo no instante entre
   * colar uma mensagem e mandar o Enter dela: aí fica retido para não se misturar.
   */
  humanInput(data: string): void {
    if (this.#status.state === 'exited') return;
    if ((this.#pending && this.#pending.enterAt !== null) || this.#commandEnterAt !== null) {
      this.#held.push(data);
      return;
    }
    this.#session.write(data);
    this.#afterHumanInput(data);
  }

  /**
   * "Destravar" (G0): o humano diz que o agente está parado. Tira o nó de incerto, iniciando,
   * ocupado ou aguardando e o deixa ocioso, para a fila andar. `blocked` é do agente e fica.
   */
  unstick(): void {
    const s = this.#status.state;
    if (s === 'exited' || s === 'blocked' || s === 'idle') return;
    this.#dialog = null;
    this.#setState('idle', null);
  }

  /**
   * Comando do Regente para o agente (F2: `/reload-skills` depois de instalar uma skill). Entra
   * como uma mensagem entraria (ocioso, sem rascunho do humano, sem diálogo, sem entrega em curso),
   * mas não abre um turno nem espera confirmação. O mesmo comando já na fila não se repete.
   */
  command(text: string): void {
    if (this.#status.state === 'exited' || this.#commands.includes(text)) return;
    this.#commands.push(text);
  }

  #progressCommand(now: number, silence: number): boolean {
    if (this.#commandEnterAt !== null) {
      if (now < this.#commandEnterAt) return true;
      this.#session.write('\r');
      this.#commandEnterAt = null;
      for (const data of this.#held.splice(0)) {
        this.#session.write(data);
        this.#afterHumanInput(data);
      }
      return true;
    }
    const s = this.#status;
    if (!this.#commands.length || s.state !== 'idle' || s.humanDraft || this.#pending || this.#dialog || silence < this.#t.deliverSilenceMs) return false;
    this.#session.write(this.#commands.shift()!);
    this.#commandEnterAt = now + this.profile.enterDelayMs;
    return true;
  }

  // ───────────────────────────── relógio

  async tick(): Promise<void> {
    if (this.#isExited()) return;
    await this.#session.mirror.flush();
    if (this.#isExited()) return;
    const now = this.#clock.now();
    const silence = now - this.#session.lastOutputAt;
    if (silence >= this.#t.idleSilenceMs) this.#streakStart = null;
    else this.#streakStart ??= now;

    this.#progressDelivery(now);
    const { dialog, atCursor, body } = this.#readScreen();
    this.#checkDialogs(dialog);

    // A tela só desfaz o rascunho se já mostra o efeito da última tecla do humano
    // (mudou depois dela e teve tempo de assentar); senão um tick logo após a
    // tecla, antes do eco, veria o prompt vazio e colaria por cima do humano.
    const screenCaughtUp =
      this.#session.lastOutputAt > this.#lastHumanInputAt && now - this.#lastHumanInputAt >= this.#t.deliverSilenceMs;
    if (this.#status.humanDraft && atCursor && atCursor.draft === '' && !this.#pending && screenCaughtUp) {
      this.#setDraft(false);
    }

    if (body !== this.#body) {
      this.#body = body;
      // A mudança veio com a última saída (o tick pode chegar bem depois dela).
      const at = this.#session.lastOutputAt;
      this.#bodyChangedAt = Number.isFinite(at) && at <= now ? at : now;
    }
    const bodyQuiet = now - this.#bodyChangedAt;
    if (bodyQuiet >= this.#t.idleSilenceMs) this.#bodyStreakStart = null;
    else this.#bodyStreakStart ??= now;

    if (!this.profile.hooks && !this.#dialog) {
      if (atCursor && silence >= this.#t.idleSilenceMs) this.#apply({ kind: 'screen_idle' });
      else if (!atCursor && silence < this.#t.idleSilenceMs) this.#apply({ kind: 'screen_busy' });
    }
    if (this.profile.hooks && !this.#dialog && !this.#pending && atCursor && atCursor.draft === '' && !this.#status.humanDraft && bodyQuiet >= this.#t.idleSilenceMs) {
      const s = this.#status;
      if (s.state === 'unknown') this.#apply({ kind: 'screen_settled' }, null);
      else if (s.state === 'starting' && now - s.since >= this.#t.startSettleMs) this.#apply({ kind: 'screen_settled' }, null);
    }

    this.#checkConflicts(now, this.profile.hooks ? bodyQuiet : silence, atCursor !== null);
    this.#checkInference(now);
    if (this.#progressCommand(now, silence)) return;
    this.#maybeDeliver(now, silence);
  }

  // ───────────────────────────── entrega

  #maybeDeliver(now: number, silence: number): void {
    const s = this.#status;
    if (s.state !== 'idle' || s.humanDraft || this.#pending || this.#dialog) return;
    if (silence < this.#t.deliverSilenceMs) return;
    if (this.#bus.deliveringOf(this.node) || !this.#bus.peek(this.node)) return;

    const m = this.#bus.beginDelivery(this.node);
    if (!m) return;
    const multiline = this.profile.multilinePaste && this.#session.mirror.bracketedPaste;
    try {
      // H48: terminal comum recebe só o comando (o cabeçalho virava um comando com erro).
      this.#session.paste(this.profile.plainDelivery ? renderCommand(m, { multiline: false }) : renderDelivery(m, { multiline }).text);
    } catch {
      this.#bus.abortDelivery(m.id, false);
      return;
    }
    this.#pending = { message: m, enterAt: now + this.profile.enterDelayMs, sentAt: now, retried: false };
    this.#update({ delivering: m.id });
  }

  #progressDelivery(now: number): void {
    const p = this.#pending;
    if (!p) return;
    if (this.#bus.get(p.message.id)?.status !== 'delivering') {
      // Respondida antes do ack, expirada ou falhou: nada mais a fazer aqui.
      this.#clearPending();
      return;
    }
    if (p.enterAt !== null) {
      if (now < p.enterAt) return;
      this.#session.write('\r');
      p.enterAt = null;
      p.sentAt = now;
      this.#apply({ kind: 'submitted' });
      for (const data of this.#held.splice(0)) {
        this.#session.write(data);
        this.#afterHumanInput(data);
      }
      return;
    }
    if (!this.profile.hooks && this.#screenShowsSubmitted(p.message)) {
      this.#confirm();
      return;
    }
    if (now - p.sentAt < this.#t.ackTimeoutMs) return;
    if (!p.retried) {
      this.#session.write('\r');
      p.retried = true;
      p.sentAt = now;
      return;
    }
    this.#bus.abortDelivery(p.message.id, false);
    this.#clearPending();
    this.#update({ reason: `entrega de ${p.message.id} sem confirmação` });
  }

  /**
   * Sem hooks: o cabeçalho está na tela numa linha acima da linha lógica do
   * cursor, ou seja, o TUI já passou dela (enviou). Enquanto é rascunho, o
   * cabeçalho está na própria linha do cursor.
   */
  #screenShowsSubmitted(m: Envelope): boolean {
    const mirror = this.#session.mirror;
    // O cabeçalho enviado fica logo acima do prompt: basta olhar a tela e um pouco do histórico.
    // H48: no terminal comum não há cabeçalho: procura o começo do comando colado.
    const needle = this.profile.plainDelivery ? renderCommand(m, { multiline: false }).slice(0, 40) : renderHeader(m);
    const row = mirror.findLastRow(needle, mirror.rows + SUBMIT_SCAN_LINES);
    return row !== null && row < mirror.logicalStart(mirror.cursorRow);
  }

  #confirm(): void {
    const p = this.#pending;
    if (!p) return;
    if (this.#bus.get(p.message.id)?.status === 'delivering') this.#bus.confirmDelivery(p.message.id);
    this.#clearPending();
  }

  #clearPending(): void {
    this.#pending = null;
    for (const data of this.#held.splice(0)) {
      this.#session.write(data);
      this.#afterHumanInput(data);
    }
    this.#update({ delivering: null });
  }

  // ───────────────────────────── tela, conflitos, resposta inferida

  /** Diálogo, prompt na linha do cursor e corpo da tela; relidos só quando a tela muda. */
  #readScreen(): ScreenRead {
    const mirror = this.#session.mirror;
    if (this.#screen && this.#screenVersion === mirror.version && mirror.settled) return this.#screen;
    const screen = mirror.text();
    const dialog = this.profile.dialogs.find((d) => d.pattern.test(screen)) ?? null;
    // Prompt na linha lógica do cursor (um rascunho longo quebra em várias linhas).
    const lookback = mirror.cursorRow - mirror.logicalStart(mirror.cursorRow);
    const atCursor = mirror.findPrompt(this.profile.prompt, { lookback });
    this.#screen = { dialog, atCursor, body: mirror.bodyText() };
    this.#screenVersion = mirror.settled ? mirror.version : -1;
    return this.#screen;
  }

  #checkDialogs(rule: DialogRule | null): void {
    if (rule && !this.#dialog) {
      this.#dialog = { prev: this.#status.state };
      this.#apply({ kind: 'dialog' }, rule.reason);
    } else if (!rule && this.#dialog) {
      const { prev } = this.#dialog;
      this.#dialog = null;
      if (this.#status.state === 'waiting_input') this.#setState(prev, null);
    }
  }

  /** `quiet`: tempo sem mudança (com hooks, no corpo da tela; sem hooks, na saída bruta). */
  #checkConflicts(now: number, quiet: number, promptVisible: boolean): void {
    const s = this.#status;
    const long = this.#t.unknownAfterMs;
    const streak = this.profile.hooks ? this.#bodyStreakStart : this.#streakStart;
    if (this.#dialog || s.state === 'unknown') return;
    if (s.state === 'busy' && quiet >= long) {
      this.#apply({ kind: 'conflict' }, promptVisible ? 'ocupado sem fim de turno, com o prompt visível' : 'ocupado sem saída');
    } else if (s.state === 'idle' && !s.humanDraft && streak !== null && now - streak >= long) {
      this.#apply({ kind: 'conflict' }, 'saída contínua com o nó ocioso');
    } else if (s.state === 'starting' && this.profile.hooks && now - s.since >= long) {
      this.#apply({ kind: 'conflict' }, 'o agente não confirmou o início (SessionStart)');
    }
  }

  #checkInference(now: number): void {
    const inf = this.#inference;
    if (!inf || now < inf.dueAt) return;
    this.#inference = null;
    const ask = this.#bus.get(inf.askId);
    if (!ask || ask.status !== 'delivered' || ask.to.kind !== 'node' || this.#bus.replyTo(ask.id)) return;
    const text = inf.text ?? checkScreen(this.#session.mirror, { lines: 20, secrets: this.#secrets() });
    try {
      this.#bus.reply({ from: ask.to, corr: ask.id, text: text || '(sem texto)', inferred: true });
    } catch {
      // A mensagem fechou (expirou, nó saiu) entre a checagem e o reply.
    }
  }

  // ───────────────────────────── estado

  #afterHumanInput(data: string): void {
    this.#lastHumanInputAt = this.#clock.now();
    this.#setDraft(applyHumanInput(this.#status.humanDraft, data));
    this.#apply({ kind: 'human_key' });
    if (submitsPrompt(data)) this.#apply({ kind: 'submitted' });
  }

  #apply(signal: StateSignal, reason: string | null = null): void {
    const to = nextState(this.#status.state, signal, this.profile.hooks);
    if (to) this.#setState(to, reason);
  }

  #setState(to: NodeState, reason: string | null): void {
    const from = this.#status.state;
    if (from === to) return;
    const now = this.#clock.now();
    if (to === 'idle') this.#onTurnEnd(now, from);
    if (to !== 'waiting_input' && this.#dialog) this.#dialog = null;
    // Turno novo: o que ele tinha declarado (pronto, bloqueado) era do anterior.
    const fresh = to === 'busy' && from !== 'waiting_input' ? { declared: null } : {};
    this.#update({ state: to, since: now, reason, ...fresh });
  }

  /** Fim de turno: zera o contexto de `hops` e agenda a resposta inferida se faltar `reply`. */
  #onTurnEnd(now: number, from: NodeState): void {
    if (from === 'busy' && this.#turnListeners.size) {
      const text = this.#lastAssistant ?? checkScreen(this.#session.mirror, { lines: 20, secrets: this.#secrets() });
      for (const l of this.#turnListeners) {
        try {
          l(text || null);
        } catch {
          // quem escuta não derruba o agente
        }
      }
    }
    const processing = this.#bus.processingOf(this.node);
    this.#bus.nodeIdle(this.node);
    if (processing?.kind === 'ask' && !this.#bus.replyTo(processing.id)) {
      this.#inference = { askId: processing.id, dueAt: now + this.#t.inferAfterMs, text: this.#lastAssistant };
    }
    this.#lastAssistant = null;
  }

  #onExit(code: number): void {
    if (this.#status.state === 'exited') return;
    this.#pending = null;
    this.#held = [];
    this.#inference = null;
    this.#bus.nodeGone(this.node);
    this.#update({ state: 'exited', since: this.#clock.now(), exitCode: code, delivering: null, reason: null });
  }

  #isExited(): boolean {
    return this.#status.state === 'exited';
  }

  #setDraft(draft: boolean): void {
    if (draft !== this.#status.humanDraft) this.#update({ humanDraft: draft });
  }

  #update(patch: Partial<NodeStatus>): void {
    this.#status = { ...this.#status, ...patch };
    const snapshot = this.status;
    for (const l of this.#listeners) l(snapshot);
  }
}

/** O prompt recebido pelo agente é a mensagem que o daemon colou? */
export function matchesDelivery(prompt: string, m: Envelope): boolean {
  const h = parseHeader(prompt.trimStart());
  if (!h) return false;
  if (m.kind === 'reply') return h.kind === 'reply' && h.to === m.corr;
  if (m.kind === 'system') return h.kind === 'system' && h.id === m.id;
  return h.kind === 'msg' && h.id === m.id;
}
