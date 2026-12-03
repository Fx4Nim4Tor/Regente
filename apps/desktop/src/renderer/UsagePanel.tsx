/**
 * H47: o uso do workspace (orientação da Anthropic: medir antes de otimizar). Por agente: se está
 * acordado ou dormindo (H47), o contexto ocupado, o total de tokens e quanto deles veio do cache
 * de prompt (o reaproveitado custa bem menos); no topo, os totais do workspace.
 */
import { useEffect } from 'react';
import type { UiNode } from '@regente/protocol';
import { Icon } from './Icon.tsx';
import { useSession } from './session.ts';

const fmt = (n: number) => (n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1)} mi` : n >= 1000 ? `${Math.round(n / 1000)} mil` : String(Math.round(n)));
const pct = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0);

/** Quanto da entrada veio do cache (lido) em vez de ser processado de novo. */
export function cacheRate(u: { input: number; cacheRead: number; cacheWrite: number }): number {
  return pct(u.cacheRead, u.input + u.cacheRead + u.cacheWrite);
}

function stateOf(n: UiNode): { label: string; kind: 'awake' | 'asleep' | 'off' } {
  if (n.hibernated) return { label: 'dormindo', kind: 'asleep' };
  if (n.state === 'exited') return { label: 'parado', kind: 'off' };
  if (n.state === 'busy') return { label: 'trabalhando', kind: 'awake' };
  return { label: 'acordado', kind: 'awake' };
}

export function UsagePanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { nodes, active } = useSession('nodes', 'active');
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  const agents = nodes.filter((n) => n.ws === active && n.terminal && !n.owner);
  const tot = agents.reduce(
    (a, n) => {
      const u = n.usage;
      if (u) {
        a.total += u.total;
        a.input += u.input;
        a.cacheRead += u.cacheRead;
        a.cacheWrite += u.cacheWrite;
        a.output += u.output;
      }
      const s = stateOf(n).kind;
      if (s === 'awake') a.awake++;
      else if (s === 'asleep') a.asleep++;
      return a;
    },
    { total: 0, input: 0, cacheRead: 0, cacheWrite: 0, output: 0, awake: 0, asleep: 0 },
  );
  const sorted = [...agents].sort((a, b) => (b.usage?.total ?? 0) - (a.usage?.total ?? 0));
  return (
    <div id="usage-panel" className="popover usage-panel no-drag" role="dialog" aria-label="Uso do workspace">
      <div className="usage-head">
        <strong>Uso deste workspace</strong>
        <button type="button" className="icon-btn" aria-label="Fechar" onClick={onClose}>
          <Icon name="close" size={14} />
        </button>
      </div>
      <div className="usage-cards">
        <div className="usage-card" data-k="awake">
          <span>Acordados</span>
          <b>{tot.awake}</b>
        </div>
        <div className="usage-card" data-k="asleep">
          <span>Dormindo</span>
          <b>{tot.asleep}</b>
        </div>
        <div className="usage-card" data-k="tokens">
          <span>Tokens no total</span>
          <b>{fmt(tot.total)}</b>
        </div>
        <div className="usage-card" data-k="cache">
          <span>Vindos do cache</span>
          <b>{cacheRate(tot)}%</b>
        </div>
      </div>
      {sorted.length === 0 ? (
        <p className="usage-empty">Nenhum agente neste workspace ainda.</p>
      ) : (
        <table className="usage-table">
          <thead>
            <tr>
              <th>Agente</th>
              <th>Estado</th>
              <th>Contexto</th>
              <th>Tokens</th>
              <th>Cache</th>
            </tr>
          </thead>
          <tbody>
            {sorted.map((n) => {
              const s = stateOf(n);
              const u = n.usage;
              return (
                <tr key={n.id} data-node={n.id} data-kind={s.kind}>
                  <td>{n.name}</td>
                  <td>
                    <span className={`usage-dot ${s.kind}`} />
                    {s.label}
                  </td>
                  <td>{u ? `${pct(u.context, u.limit)}%` : '–'}</td>
                  <td>{u ? fmt(u.total) : '–'}</td>
                  <td>{u ? `${cacheRate(u)}%` : '–'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      <p className="usage-hint">
        Agente parado há 15 minutos dorme para poupar memória e acorda sozinho com uma mensagem. Quanto mais tokens vêm do cache, mais barato: evite trocar papel ou modelo no meio da tarefa.
      </p>
    </div>
  );
}
