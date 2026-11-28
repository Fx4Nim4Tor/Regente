import { newId, type AutomationConfig, type AutomationRun, type UiAutomation } from '@regente/protocol';
import type { SavedAutomation } from '@regente/storage';

/**
 * Automações (H21): blocos do canvas ligados a agentes. Quando o gatilho acontece (um agente ligado
 * terminou uma resposta, o relógio, o botão), mandam um texto a um agente ligado. Repetem (loop) até
 * a resposta de quem disparou ter o texto de parada, ou acabarem as rodadas; com intervalo mínimo
 * entre disparos e desligando sozinhas depois de erros seguidos.
 *
 * Este módulo só decide; quem entrega é o daemon (`send`, pelo barramento como o humano, com o nome
 * da automação no cabeçalho).
 */

export type AutomationEvent = { type: 'automation'; automation: UiAutomation } | { type: 'removed'; id: string };

export interface AutomationDeps {
  now(): number;
  /** Agentes ligados ao bloco (ids `n_…`). */
  linked(automation: string): string[];
  nodeName(node: string): string | null;
  /** O agente existe e o processo está vivo. */
  alive(node: string): boolean;
  /** Entrega; lança erro legível se não der (fila cheia, agente encerrado…). */
  send(a: UiAutomation, to: string, text: string, ask: boolean): void;
}

/** Quantas execuções o bloco mostra. */
const RUNS_MAX = 8;
/** Erros seguidos que desligam a automação. */
const MAX_ERRORS = 3;
/** O texto mandado é cortado aqui (o barramento ainda manda corpos longos como ponteiro). */
const TEXT_MAX = 7000;

export const AUTOMATION_DEFAULTS: AutomationConfig = {
  name: 'Automação',
  enabled: false,
  trigger: { kind: 'turn-end', from: null },
  to: null,
  text: 'Revise o que {agente} acabou de fazer e diga APROVADO ou o que falta:\n\n{resposta}',
  ask: true,
  maxRounds: 5,
  cooldownSec: 10,
};

const has = (text: string, want: string) => text.toLowerCase().includes(want.trim().toLowerCase());

export class AutomationStore {
  #items = new Map<string, UiAutomation>();
  #listeners = new Set<(e: AutomationEvent) => void>();
  /** Último disparo de cada uma (intervalo mínimo). */
  #firedAt = new Map<string, number>();
  #errors = new Map<string, number>();
  /** Última resposta de cada agente, para `{resposta}` num disparo pelo botão ou relógio. */
  #lastText = new Map<string, string>();
  readonly #d: AutomationDeps;

  constructor(deps: AutomationDeps) {
    this.#d = deps;
  }

  all(): UiAutomation[] {
    return [...this.#items.values()];
  }

  of(ws: string): UiAutomation[] {
    return this.all().filter((a) => a.ws === ws);
  }

  get(id: string): UiAutomation | undefined {
    return this.#items.get(id);
  }

  has(id: string): boolean {
    return this.#items.has(id);
  }

  onChange(fn: (e: AutomationEvent) => void): () => void {
    this.#listeners.add(fn);
    return () => this.#listeners.delete(fn);
  }

  add(ws: string, config: Partial<AutomationConfig> = {}): UiAutomation {
    const a = this.#fresh({ id: newId('automation'), ws, ...AUTOMATION_DEFAULTS, ...config });
    this.#items.set(a.id, a);
    this.#emit(a);
    return a;
  }

  /** Volta do arquivo do canvas (sem avisar: a UI ainda não assinou). */
  restore(saved: SavedAutomation, ws: string): void {
    const { layout: _layout, ...config } = saved;
    this.#items.set(saved.id, this.#fresh({ ...config, ws }));
  }

  /** Volta uma apagada (desfazer, H17). */
  revive(a: UiAutomation): void {
    this.#items.set(a.id, a);
    this.#emit(a);
  }

  /** O que vai para o arquivo: só a configuração. */
  saved(a: UiAutomation): Omit<SavedAutomation, 'layout'> {
    const { ws: _ws, rounds: _r, stopped: _s, nextAt: _n, runs: _runs, ...config } = a;
    return config;
  }

  update(id: string, input: { [K in keyof AutomationConfig]?: AutomationConfig[K] | undefined }): UiAutomation {
    const patch = Object.fromEntries(Object.entries(input).filter(([, v]) => v !== undefined)) as Partial<AutomationConfig>;
    const old = this.#must(id);
    const next: UiAutomation = { ...old, ...patch };
    if (next.trigger.kind === 'turn-end' && next.to !== null && next.trigger.from === next.to) throw new Error('quem recebe não pode ser quem dispara');
    // Ligar de novo começa do zero.
    if (patch.enabled === true && !old.enabled) Object.assign(next, { rounds: 0, stopped: null });
    if (patch.enabled === true) this.#errors.delete(id);
    next.nextAt = this.#nextAt(next, patch.trigger !== undefined || patch.enabled !== undefined ? null : old.nextAt);
    this.#items.set(id, next);
    this.#emit(next);
    return next;
  }

  /** Zera as rodadas e tira o "parou". */
  reset(id: string): UiAutomation {
    const a = { ...this.#must(id), rounds: 0, stopped: null };
    this.#errors.delete(id);
    a.nextAt = this.#nextAt(a, null);
    this.#items.set(id, a);
    this.#emit(a);
    return a;
  }

  remove(id: string): boolean {
    if (!this.#items.delete(id)) return false;
    this.#firedAt.delete(id);
    this.#errors.delete(id);
    for (const l of this.#listeners) l({ type: 'removed', id });
    return true;
  }

  // ───────────────────────────── gatilhos

  /** Um agente terminou uma resposta (`text`: o que ele respondeu, se deu para saber). */
  turnEnded(node: string, text: string | null): void {
    if (text) {
      // Reinsere no fim: a ordem do mapa é a das respostas.
      this.#lastText.delete(node);
      this.#lastText.set(node, text);
    }
    for (const a of this.all()) {
      if (!a.enabled || a.stopped || a.trigger.kind !== 'turn-end') continue;
      if (node === a.to || !this.#d.linked(a.id).includes(node)) continue;
      if (a.trigger.from !== null && a.trigger.from !== node) continue;
      const answer = text ?? '';
      if (a.stopWhen?.trim() && has(answer, a.stopWhen)) {
        this.#stop(a, `parou: a resposta de ${this.#name(node)} tem "${a.stopWhen.trim()}"`, node);
        continue;
      }
      if (a.trigger.contains?.trim() && !has(answer, a.trigger.contains)) continue;
      this.#fire(a, node, answer, false);
    }
  }

  /** Relógio (gatilho "a cada N minutos"); chamado pelo tick do daemon. */
  tick(): void {
    const now = this.#d.now();
    for (const a of this.all()) {
      if (!a.enabled || a.stopped || a.trigger.kind !== 'every' || a.nextAt === null || now < a.nextAt) continue;
      const next = { ...a, nextAt: now + a.trigger.minutes * 60_000 };
      this.#items.set(a.id, next);
      this.#fire(next, null, null, false);
    }
  }

  /** O botão Executar: dispara agora, mesmo desligada ou parada (conta a rodada). */
  run(id: string): UiAutomation {
    const a = this.#must(id);
    const from = a.trigger.kind === 'turn-end' ? a.trigger.from : null;
    this.#fire(a, from, null, true);
    return this.#must(id);
  }

  // ───────────────────────────── por dentro

  #fire(a: UiAutomation, from: string | null, answer: string | null, manual: boolean): void {
    const now = this.#d.now();
    if (!manual) {
      if (a.rounds >= a.maxRounds) return this.#stop(a, `parou depois de ${a.maxRounds} ${a.maxRounds === 1 ? 'rodada' : 'rodadas'}`, from);
      const last = this.#firedAt.get(a.id);
      if (last !== undefined && now - last < a.cooldownSec * 1000) return;
    }
    const fail = (note: string) => {
      const errors = (this.#errors.get(a.id) ?? 0) + 1;
      this.#errors.set(a.id, errors);
      const off = errors >= MAX_ERRORS && !manual;
      this.#save(a, {
        ...(off && { enabled: false, stopped: `desligada: ${MAX_ERRORS} erros seguidos` }),
        runs: this.#log(a, { at: now, from: from && this.#name(from), to: a.to && this.#name(a.to), ok: false, note }),
      });
    };
    if (!a.to) return fail('escolha quem recebe');
    if (!this.#d.linked(a.id).includes(a.to)) return fail(`${this.#name(a.to)} não está ligado ao bloco`);
    if (!this.#d.alive(a.to)) return fail(`${this.#name(a.to)} não está rodando`);
    const round = a.rounds + 1;
    const reply = answer ?? (from ? this.#lastText.get(from) : this.#latest(a)) ?? '';
    const text = a.text
      .replaceAll('{resposta}', reply.trim() || '(sem resposta registrada)')
      .replaceAll('{agente}', from ? this.#name(from) : 'o agente')
      .replaceAll('{rodada}', String(round))
      .slice(0, TEXT_MAX);
    if (!text.trim()) return fail('o texto está vazio');
    try {
      this.#d.send(a, a.to, text, a.ask);
    } catch (e) {
      return fail((e as Error).message);
    }
    this.#firedAt.set(a.id, now);
    this.#errors.delete(a.id);
    this.#save(a, {
      rounds: round,
      runs: this.#log(a, { at: now, from: from && this.#name(from), to: this.#name(a.to), ok: true, note: `rodada ${round}${manual ? ' (pelo botão)' : ''}` }),
    });
  }

  #stop(a: UiAutomation, why: string, from: string | null): void {
    this.#save(a, { stopped: why, runs: this.#log(a, { at: this.#d.now(), from: from && this.#name(from), to: a.to && this.#name(a.to), ok: true, note: why }) });
  }

  /** A resposta mais recente entre os agentes ligados (para o botão sem "quem dispara"). */
  #latest(a: UiAutomation): string | undefined {
    const linked = this.#d.linked(a.id).filter((n) => n !== a.to);
    for (const [node, text] of [...this.#lastText].reverse()) if (linked.includes(node)) return text;
    return undefined;
  }

  #save(a: UiAutomation, patch: Partial<UiAutomation>): void {
    const cur = this.#items.get(a.id);
    if (!cur) return;
    const next = { ...cur, ...patch };
    this.#items.set(a.id, next);
    this.#emit(next);
  }

  #log(a: UiAutomation, run: AutomationRun): AutomationRun[] {
    return [...(this.#items.get(a.id)?.runs ?? []), run].slice(-RUNS_MAX);
  }

  #name(node: string): string {
    return this.#d.nodeName(node) ?? node;
  }

  #nextAt(a: UiAutomation, keep: number | null): number | null {
    if (a.trigger.kind !== 'every' || !a.enabled) return null;
    return keep ?? this.#d.now() + a.trigger.minutes * 60_000;
  }

  #fresh(a: Omit<UiAutomation, 'rounds' | 'stopped' | 'nextAt' | 'runs'>): UiAutomation {
    const out: UiAutomation = { ...a, rounds: 0, stopped: null, nextAt: null, runs: [] };
    out.nextAt = this.#nextAt(out, null);
    return out;
  }

  #must(id: string): UiAutomation {
    const a = this.#items.get(id);
    if (!a) throw new Error(`automação inexistente: ${id}`);
    return a;
  }

  #emit(a: UiAutomation): void {
    for (const l of this.#listeners) l({ type: 'automation', automation: a });
  }
}
