import type { ResultOf, TeamDecision, TeamProposal, TeamSpec } from '@regente/protocol';

/**
 * Propostas de equipe do Mestre (H32): o pedido do agente vira um aviso para a janela, que mostra
 * o modal ao humano; a decisão volta por `team.decide`. Só uma proposta aberta por workspace.
 * Quem cria de fato é o `apply` (o daemon), e só com a proposta aprovada.
 */

export type TeamResult = ResultOf<'team.propose'>;
/** A janela: mostra a proposta; `gone` fecha o modal (decidida ou expirada). */
type Sink = { show: (p: TeamProposal) => void; gone: (req: string) => void };
type Apply = (p: TeamProposal, spec: TeamSpec) => Promise<Omit<TeamResult, 'decision'>>;

export class TeamError extends Error {
  readonly reason: 'busy' | 'no_window' | 'invalid';
  constructor(message: string, reason: 'busy' | 'no_window' | 'invalid') {
    super(message);
    this.reason = reason;
  }
}

export class TeamBroker {
  #sinks = new Set<Sink>();
  #pending = new Map<string, { p: TeamProposal; resolve: (r: TeamResult) => void; timer: NodeJS.Timeout }>();
  #seq = 0;
  readonly #apply: Apply;

  constructor(apply: Apply) {
    this.#apply = apply;
  }

  /** A janela conectada se inscreve; devolve a função que a desliga. */
  addSink(fn: Sink): () => void {
    this.#sinks.add(fn);
    return () => this.#sinks.delete(fn);
  }

  /** Propostas esperando o humano (a janela que reconecta mostra de novo). */
  pending(): TeamProposal[] {
    return [...this.#pending.values()].map((x) => x.p);
  }

  propose(input: Omit<TeamProposal, 'req'>, timeoutMs: number): Promise<TeamResult> {
    if (this.#sinks.size === 0) throw new TeamError('o app do Regente precisa estar aberto: a proposta aparece na janela para o humano aprovar', 'no_window');
    if ([...this.#pending.values()].some((x) => x.p.ws === input.ws)) throw new TeamError('já há uma proposta de equipe esperando o humano neste workspace', 'busy');
    const p: TeamProposal = { ...input, req: `t${++this.#seq}` };
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        if (!this.#pending.delete(p.req)) return;
        this.#gone(p.req);
        resolve({ decision: 'timeout', created: {}, notes: {}, removed: [], message: 'o humano não respondeu a tempo; nada foi criado' });
      }, timeoutMs);
      timer.unref?.();
      this.#pending.set(p.req, { p, resolve, timer });
      for (const s of this.#sinks) s.show(p);
    });
  }

  #gone(req: string): void {
    for (const s of this.#sinks) s.gone(req);
  }

  /**
   * Decisão do humano. `approved`/`edited` criam (com a proposta editada, se veio); falha ao criar
   * vira erro para o Mestre (o daemon já desfez o que criou). Devolve se a proposta existia.
   */
  async decide(req: string, decision: Exclude<TeamDecision, 'timeout'>, spec?: TeamSpec, message?: string): Promise<boolean> {
    const x = this.#pending.get(req);
    if (!x) return false;
    this.#pending.delete(req);
    clearTimeout(x.timer);
    this.#gone(req);
    if (decision === 'rejected') {
      x.resolve({ decision, created: {}, notes: {}, removed: [], message: message ?? 'o humano cancelou; nada foi criado' });
      return true;
    }
    try {
      const r = await this.#apply(x.p, spec ?? x.p.spec);
      x.resolve({ decision, ...r, ...(message !== undefined && { message }) });
    } catch (e) {
      x.resolve({ decision: 'rejected', created: {}, notes: {}, removed: [], message: `não consegui criar a equipe (nada ficou pela metade): ${(e as Error).message}` });
    }
    return true;
  }
}
