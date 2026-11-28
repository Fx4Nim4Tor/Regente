import { newId, type PortalCommand, type PortalDevice, type UiPortal } from '@regente/protocol';

/**
 * Portais (C4): navegadores no canvas. O daemon guarda o que é do canvas (endereço, aparelho,
 * lugar) e é o ponto de passagem dos comandos dos agentes; quem navega de fato é a janela
 * (o `<webview>` vive nela). Por isso `PortalBroker` manda o pedido à janela e espera a resposta.
 */

export type PortalEvent = { type: 'portal'; portal: UiPortal } | { type: 'removed'; id: string };

export class PortalStore {
  #portals = new Map<string, UiPortal>();
  #listeners = new Set<(e: PortalEvent) => void>();
  readonly #defaultWs: () => string;

  constructor(defaultWs: () => string) {
    this.#defaultWs = defaultWs;
  }

  all(): UiPortal[] {
    return [...this.#portals.values()];
  }

  of(ws: string): UiPortal[] {
    return this.all().filter((p) => p.ws === ws);
  }

  get(id: string): UiPortal | undefined {
    return this.#portals.get(id);
  }

  has(id: string): boolean {
    return this.#portals.has(id);
  }

  /** Por id `p_…` ou título (sem diferenciar maiúsculas; o primeiro com aquele título). */
  find(ref: string, among: readonly UiPortal[] = this.all()): UiPortal | undefined {
    const r = ref.trim();
    const byId = among.find((p) => p.id === r);
    if (byId) return byId;
    const lower = r.toLowerCase();
    return among.find((p) => p.title.toLowerCase() === lower);
  }

  add(input: { ws?: string; url?: string; device?: PortalDevice; title?: string; avd?: string }): UiPortal {
    const url = input.url ?? 'about:blank';
    const portal: UiPortal = {
      id: newId('portal'),
      ws: input.ws ?? this.#defaultWs(),
      title: input.title ?? titleFor(url),
      url,
      device: input.device ?? 'desktop',
      landscape: false,
      ...(input.avd && { avd: input.avd }),
    };
    if (portal.device === 'android') portal.title = input.title ?? `Android${input.avd ? ` · ${input.avd.replace(/_/g, ' ')}` : ''}`;
    this.#portals.set(portal.id, portal);
    this.#emit({ type: 'portal', portal });
    return portal;
  }

  /** Volta um portal tirado (desfazer, H17), avisando a UI. */
  revive(portal: UiPortal): void {
    this.#portals.set(portal.id, portal);
    this.#emit({ type: 'portal', portal });
  }

  /** Recria um portal salvo (sem avisar: o daemon está subindo). */
  restore(portal: UiPortal): void {
    this.#portals.set(portal.id, portal);
  }

  update(id: string, patch: Partial<Pick<UiPortal, 'url' | 'title' | 'device' | 'landscape' | 'avd'>>): UiPortal {
    const old = this.#portals.get(id);
    if (!old) throw new Error(`portal inexistente: ${id}`);
    const next: UiPortal = { ...old, ...Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined)) };
    if (patch.url !== undefined && patch.title === undefined && old.title === titleFor(old.url)) next.title = titleFor(patch.url);
    if (JSON.stringify(next) === JSON.stringify(old)) return old;
    this.#portals.set(id, next);
    this.#emit({ type: 'portal', portal: next });
    return next;
  }

  remove(id: string): boolean {
    if (!this.#portals.delete(id)) return false;
    this.#emit({ type: 'removed', id });
    return true;
  }

  onChange(fn: (e: PortalEvent) => void): () => void {
    this.#listeners.add(fn);
    return () => this.#listeners.delete(fn);
  }

  #emit(e: PortalEvent): void {
    for (const fn of this.#listeners) fn(e);
  }
}

/** Título enquanto a página não diz o dela: o domínio. */
export function titleFor(url: string): string {
  try {
    const u = new URL(url);
    return u.protocol.startsWith('http') ? u.hostname.replace(/^www\./, '') : 'Portal';
  } catch {
    return 'Portal';
  }
}

export interface PortalReply {
  ok: boolean;
  output: string;
}

type Sink = (req: string, portal: string, command: PortalCommand) => void;

/** Leva o comando de um agente até a janela e traz a resposta (ou desiste depois do prazo). */
export class PortalBroker {
  #sinks = new Set<Sink>();
  #pending = new Map<string, { resolve: (r: PortalReply) => void; timer: NodeJS.Timeout }>();
  #seq = 0;

  /** A janela conectada se inscreve; devolve a função que a desliga. */
  addSink(fn: Sink): () => void {
    this.#sinks.add(fn);
    return () => this.#sinks.delete(fn);
  }

  request(portal: string, command: PortalCommand, timeoutMs = 30_000): Promise<PortalReply> {
    if (this.#sinks.size === 0) {
      return Promise.resolve({ ok: false, output: 'o app do Regente precisa estar aberto: o navegador do portal vive na janela' });
    }
    const req = `r${++this.#seq}`;
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        this.#pending.delete(req);
        resolve({ ok: false, output: `o portal não respondeu em ${Math.round(timeoutMs / 1000)} s` });
      }, timeoutMs);
      this.#pending.set(req, { resolve, timer });
      for (const sink of this.#sinks) sink(req, portal, command);
    });
  }

  /** Resposta da janela. A primeira vale (com duas janelas, a outra é ignorada). */
  result(req: string, reply: PortalReply): boolean {
    const p = this.#pending.get(req);
    if (!p) return false;
    this.#pending.delete(req);
    clearTimeout(p.timer);
    p.resolve(reply);
    return true;
  }
}
