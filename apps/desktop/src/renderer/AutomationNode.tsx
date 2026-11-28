/**
 * Bloco de automação no canvas (H21). Ligado a agentes por fios, como uma nota. Na frente mostra a
 * regra em uma frase ("Quando Dev terminar → Revisor"), o estado (rodada, parou, próxima vez) e as
 * últimas execuções; o lápis abre o formulário. Quem decide e dispara é o daemon.
 */
import { useEffect, useState } from 'react';
import { NodeResizer, type Node, type NodeProps } from '@xyflow/react';
import type { AutomationConfig, AutomationTrigger, UiAutomation } from '@regente/protocol';
import { Icon } from './Icon.tsx';
import { ConnHandles } from './Links.tsx';
import { session } from './session.ts';
import { ask } from './Confirm.tsx';

export type AutomationData = { automation: UiAutomation; agents: Array<{ id: string; name: string }> };
export type AutomationFlowNode = Node<AutomationData, 'automation'>;

export const AUTOMATION_W = 320;
export const AUTOMATION_H = 230;

const save = (id: string, patch: Partial<AutomationConfig>) =>
  session.request('automation.update', { automation: id, patch }).catch((e: Error) => session.say(`não consegui salvar a automação: ${e.message}`));

const clock = (t: number) => new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

/** A regra em uma frase. */
export function describeAutomation(a: UiAutomation, name: (id: string | null) => string): string {
  const to = a.to ? name(a.to) : '(escolha quem recebe)';
  const t = a.trigger;
  const when =
    t.kind === 'turn-end'
      ? `Quando ${t.from ? name(t.from) : 'um agente ligado'} terminar${t.contains?.trim() ? ` dizendo "${t.contains.trim()}"` : ''}`
      : t.kind === 'every'
        ? `A cada ${t.minutes} min`
        : 'Ao clicar em Executar';
  return `${when} → ${a.ask ? 'pergunta a' : 'avisa'} ${to}`;
}

export function AutomationNode({ data, selected }: NodeProps<AutomationFlowNode>) {
  const a = data.automation;
  const agents = data.agents;
  const [editing, setEditing] = useState(false);
  const name = (id: string | null) => (id ? (agents.find((x) => x.id === id)?.name ?? '(não ligado)') : '');

  const run = () => session.request('automation.run', { automation: a.id }).catch((e: Error) => session.say(`não consegui executar: ${e.message}`));
  const reset = () => session.request('automation.reset', { automation: a.id }).catch((e: Error) => session.say(e.message));
  const remove = async () => {
    if (!(await ask(`Apagar a automação "${a.name}"?`))) return;
    session.request('automation.remove', { automation: a.id }).catch((e: Error) => session.say(`não consegui apagar: ${e.message}`));
  };

  const status = a.stopped
    ? a.stopped
    : a.enabled
      ? a.trigger.kind === 'every' && a.nextAt
        ? `Ligada · próxima às ${clock(a.nextAt)} · rodada ${a.rounds} de ${a.maxRounds}`
        : `Ligada · rodada ${a.rounds} de ${a.maxRounds}`
      : 'Desligada';

  return (
    <>
      <NodeResizer isVisible={!!selected} minWidth={260} minHeight={160} handleClassName="resize-handle" lineClassName="resize-line" />
      <div className={`automation${a.enabled && !a.stopped ? ' on' : ''}${a.stopped ? ' stopped' : ''}`} data-automation={a.id}>
        <div className="automation-head">
          <Icon name="bolt" size={14} />
          <span className="automation-name" title={a.name}>
            {a.name}
          </span>
          <label className="automation-switch nodrag" title={a.enabled ? 'Desligar' : 'Ligar'}>
            <input type="checkbox" aria-label={`Ligar a automação ${a.name}`} checked={a.enabled} onChange={(e) => void save(a.id, { enabled: e.target.checked })} />
            <span />
          </label>
          <button className="icon-btn nodrag" title="Executar agora" aria-label={`Executar ${a.name}`} onClick={() => void run()}>
            <Icon name="play" size={13} />
          </button>
          <button className={`icon-btn nodrag${editing ? ' active' : ''}`} title="Configurar" aria-label={`Configurar ${a.name}`} aria-pressed={editing} onClick={() => setEditing((v) => !v)}>
            <Icon name="pencil" size={13} />
          </button>
          <button className="icon-btn nodrag" title="Apagar a automação" aria-label={`Apagar ${a.name}`} onClick={() => void remove()}>
            <Icon name="close" size={13} />
          </button>
        </div>
        {editing ? (
          <AutomationForm a={a} agents={agents} />
        ) : (
          <div className="automation-body nowheel">
            <p className="automation-rule">{describeAutomation(a, name)}</p>
            {a.stopWhen?.trim() && <p className="automation-meta">Para quando a resposta tiver "{a.stopWhen.trim()}"</p>}
            <p className="automation-status" role="status">
              {status}
              {a.stopped && (
                <button type="button" className="automation-link nodrag" onClick={() => void reset()}>
                  Reiniciar
                </button>
              )}
            </p>
            {agents.length === 0 && <p className="automation-meta">Ligue este bloco aos agentes: arraste da bolinha até eles.</p>}
            {a.runs.length > 0 && (
              <ol className="automation-runs">
                {[...a.runs].reverse().map((r, i) => (
                  <li key={`${r.at}-${i}`} className={r.ok ? '' : 'fail'} title={new Date(r.at).toLocaleString('pt-BR')}>
                    <span>{clock(r.at)}</span> {r.from ? `${r.from} → ` : ''}
                    {r.to ?? ''}: {r.note}
                  </li>
                ))}
              </ol>
            )}
          </div>
        )}
        <ConnHandles hint="Arraste até um agente para ligá-los" />
      </div>
    </>
  );
}

function AutomationForm({ a, agents }: { a: UiAutomation; agents: Array<{ id: string; name: string }> }) {
  const [name, setName] = useState(a.name);
  const [text, setText] = useState(a.text);
  const [contains, setContains] = useState(a.trigger.kind === 'turn-end' ? (a.trigger.contains ?? '') : '');
  const [stopWhen, setStopWhen] = useState(a.stopWhen ?? '');
  useEffect(() => setName(a.name), [a.name]);
  useEffect(() => setText(a.text), [a.text]);

  const trigger = (t: AutomationTrigger) => void save(a.id, { trigger: t });
  const kind = a.trigger.kind;
  const from = a.trigger.kind === 'turn-end' ? a.trigger.from : null;
  const num = (v: string, min: number, max: number) => Math.min(max, Math.max(min, Math.round(Number(v) || min)));

  return (
    <div className="automation-form nodrag nowheel">
      <label>
        Nome
        <input aria-label="Nome da automação" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} onBlur={() => name.trim() && name.trim() !== a.name && void save(a.id, { name: name.trim() })} />
      </label>
      <label>
        Quando
        <select
          aria-label="Gatilho"
          value={kind}
          onChange={(e) => trigger(e.target.value === 'every' ? { kind: 'every', minutes: 30 } : e.target.value === 'manual' ? { kind: 'manual' } : { kind: 'turn-end', from: null })}
        >
          <option value="turn-end">um agente terminar uma resposta</option>
          <option value="every">a cada tantos minutos</option>
          <option value="manual">só quando eu clicar em Executar</option>
        </select>
      </label>
      {a.trigger.kind === 'turn-end' && (
        <>
          <label>
            Quem
            <select aria-label="Quem dispara" value={from ?? ''} onChange={(e) => trigger({ kind: 'turn-end', from: e.target.value || null, ...(contains.trim() && { contains: contains.trim() }) })}>
              <option value="">qualquer agente ligado</option>
              {agents
                .filter((x) => x.id !== a.to)
                .map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name}
                  </option>
                ))}
            </select>
          </label>
          <label>
            Só se a resposta tiver
            <input
              aria-label="Só se a resposta tiver"
              placeholder="(qualquer resposta)"
              value={contains}
              maxLength={200}
              onChange={(e) => setContains(e.target.value)}
              onBlur={() => trigger({ kind: 'turn-end', from, ...(contains.trim() && { contains: contains.trim() }) })}
            />
          </label>
        </>
      )}
      {a.trigger.kind === 'every' && (
        <label>
          Minutos
          <input aria-label="Minutos" type="number" min={1} max={1440} defaultValue={a.trigger.minutes} onBlur={(e) => trigger({ kind: 'every', minutes: num(e.target.value, 1, 1440) })} />
        </label>
      )}
      <label>
        Mandar para
        <select aria-label="Quem recebe" value={a.to ?? ''} onChange={(e) => void save(a.id, { to: e.target.value || null })}>
          <option value="">(escolha)</option>
          {agents
            .filter((x) => x.id !== from)
            .map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
        </select>
      </label>
      <label className="automation-text">
        Texto <small>{'{resposta}'} · {'{agente}'} · {'{rodada}'}</small>
        <textarea aria-label="Texto mandado" value={text} maxLength={8000} onChange={(e) => setText(e.target.value)} onBlur={() => text !== a.text && void save(a.id, { text })} />
      </label>
      <label className="automation-check">
        <input type="checkbox" checked={a.ask} onChange={(e) => void save(a.id, { ask: e.target.checked })} />
        Esperar a resposta (pergunta)
      </label>
      <label>
        Parar quando a resposta tiver
        <input aria-label="Parar quando a resposta tiver" placeholder="ex.: APROVADO" value={stopWhen} maxLength={200} onChange={(e) => setStopWhen(e.target.value)} onBlur={() => (stopWhen.trim() || undefined) !== (a.stopWhen?.trim() || undefined) && void save(a.id, { stopWhen: stopWhen.trim() })} />
      </label>
      <div className="automation-row">
        <label>
          Máx. rodadas
          <input aria-label="Máximo de rodadas" type="number" min={1} max={100} defaultValue={a.maxRounds} onBlur={(e) => void save(a.id, { maxRounds: num(e.target.value, 1, 100) })} />
        </label>
        <label>
          Intervalo (s)
          <input aria-label="Intervalo mínimo em segundos" type="number" min={0} max={3600} defaultValue={a.cooldownSec} onBlur={(e) => void save(a.id, { cooldownSec: num(e.target.value, 0, 3600) })} />
        </label>
      </div>
    </div>
  );
}
