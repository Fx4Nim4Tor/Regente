import type { MessageStatus, NodeState, UiMessage, UiNode } from '@regente/protocol';

/**
 * Modelo da janela, sem DOM: rótulos, cores por estado, lista de mensagens e
 * layout da grade. O `renderer/app.ts` só desenha o que sai daqui.
 */

export interface StateLook {
  label: string;
  /** Cor do contorno e do ponto do painel. */
  color: string;
}

/** Cor por estado (PLANO 2.3): o que pede o humano chama atenção (âmbar/vermelho). */
export const STATE_LOOK: Readonly<Record<NodeState, StateLook>> = {
  starting: { label: 'iniciando', color: '#8b93a7' },
  idle: { label: 'ocioso', color: '#3fb950' },
  busy: { label: 'trabalhando', color: '#4c8dff' },
  waiting_input: { label: 'precisa de você', color: '#e3a008' },
  blocked: { label: 'bloqueado', color: '#f85149' },
  unknown: { label: 'incerto', color: '#b07cf7' },
  exited: { label: 'encerrado', color: '#545a66' },
};

export const STATUS_LABEL: Readonly<Record<MessageStatus, string>> = {
  queued: 'na fila',
  delivering: 'entregando',
  delivered: 'entregue',
  replied: 'respondida',
  expired: 'expirou',
  failed: 'falhou',
  cancelled: 'cancelada',
  rejected: 'recusada',
};

const KIND_LABEL: Readonly<Record<UiMessage['kind'], string>> = {
  ask: 'pergunta',
  reply: 'resposta',
  say: 'aviso',
  system: 'sistema',
};

/** Texto do estado de um nó, com motivo e rascunho quando houver. */
export function describeNode(n: Pick<UiNode, 'state' | 'reason' | 'humanDraft'> & { hibernated?: boolean | undefined }): string {
  // H47: dormindo para poupar memória; acorda sozinho com uma mensagem.
  if (n.hibernated) return 'dormindo (poupa memória) · acorda com uma mensagem ou um clique';
  const parts = [STATE_LOOK[n.state].label];
  if (n.reason) parts.push(n.reason);
  if (n.humanDraft) parts.push('rascunho seu no prompt');
  return parts.join(' · ');
}

/** Linhas × colunas para `n` painéis, o mais quadrado possível, mais largo que alto. */
export function gridShape(n: number): { cols: number; rows: number } {
  if (n <= 0) return { cols: 1, rows: 1 };
  const cols = Math.ceil(Math.sqrt(n));
  return { cols, rows: Math.ceil(n / cols) };
}

export interface MessageView {
  id: string;
  kind: UiMessage['kind'];
  /** Nomes de quem mandou e de quem recebe (o humano aparece pelo nome dele). */
  from: string;
  to: string;
  header: string;
  text: string;
  status: MessageStatus;
  /** Para resposta: começo da pergunta que ela responde (a correlação, visível). */
  answers: string | null;
  failed: boolean;
}

const FAILED: ReadonlySet<MessageStatus> = new Set(['failed', 'expired', 'rejected', 'cancelled']);

function clip(s: string, max: number): string {
  const one = s.replace(/\s+/g, ' ').trim();
  return one.length > max ? `${one.slice(0, max - 1)}…` : one;
}

function time(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toTimeString().slice(0, 8);
}

/**
 * Mensagens por id, na ordem de chegada. `upsert` aceita a mesma mensagem de
 * novo (mudança de status) sem duplicar.
 */
export class MessageLog {
  #byId = new Map<string, UiMessage>();
  readonly limit: number;

  constructor(limit = 1000) {
    this.limit = limit;
  }

  upsert(m: UiMessage): void {
    this.#byId.set(m.id, m);
    if (this.#byId.size > this.limit) {
      const first = this.#byId.keys().next().value;
      if (first !== undefined) this.#byId.delete(first);
    }
  }

  get size(): number {
    return this.#byId.size;
  }

  clear(): void {
    this.#byId.clear();
  }

  get(id: string): UiMessage | undefined {
    return this.#byId.get(id);
  }

  views(): MessageView[] {
    return [...this.#byId.values()].map((m) => this.view(m));
  }

  view(m: UiMessage): MessageView {
    const ask = m.corr ? this.#byId.get(m.corr) : undefined;
    let kind = KIND_LABEL[m.kind];
    if (m.kind === 'reply') {
      if (m.replyStatus && m.replyStatus !== 'ok') kind += ` (${m.replyStatus === 'error' ? 'erro' : 'parcial'})`;
      if (m.inferred) kind += ', inferida da tela';
    }
    const status = m.kind === 'reply' ? null : STATUS_LABEL[m.status];
    return {
      id: m.id,
      kind: m.kind,
      from: m.from,
      to: m.to,
      header: [`${m.from} → ${m.to}`, kind, status, time(m.at)].filter(Boolean).join(' · '),
      text: m.text,
      status: m.status,
      answers: m.kind === 'reply' ? (ask ? clip(ask.text, 60) : (m.corr ?? '')) : null,
      failed: FAILED.has(m.status),
    };
  }
}

// ───────────────────────────── conexões no canvas (L3)

/** Chave de um par sem direção (mesma regra do daemon: menor id primeiro). */
export function pairKey(a: string, b: string): string {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

/** Pergunta ainda em andamento: a ligação entre os dois aparece ativa no canvas. */
const OPEN_ASK: ReadonlySet<MessageStatus> = new Set(['queued', 'delivering', 'delivered']);

/**
 * Pares de nós (ids) com pergunta em andamento entre eles. As mensagens trazem nomes;
 * nomes que não são de um nó (o humano) não contam.
 */
export function activePairs(messages: readonly Pick<MessageView, 'kind' | 'from' | 'to' | 'status'>[], nodes: readonly Pick<UiNode, 'id' | 'name'>[]): Set<string> {
  const byName = new Map(nodes.map((n) => [n.name, n.id]));
  const out = new Set<string>();
  for (const m of messages) {
    if (m.kind !== 'ask' || !OPEN_ASK.has(m.status)) continue;
    const a = byName.get(m.from);
    const b = byName.get(m.to);
    if (a && b && a !== b) out.add(pairKey(a, b));
  }
  return out;
}

/** Mensagens trocadas entre dois nomes, nos dois sentidos. */
export function between<T extends Pick<MessageView, 'from' | 'to'>>(messages: readonly T[], a: string, b: string): T[] {
  return messages.filter((m) => (m.from === a && m.to === b) || (m.from === b && m.to === a));
}
