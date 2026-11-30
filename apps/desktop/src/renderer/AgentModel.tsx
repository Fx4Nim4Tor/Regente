/**
 * Modelo e esforço do agente (H34): o botão no cabeçalho mostra o que ele usa ("Opus 5.5 · Alto")
 * e abre a escolha. Aplicar reinicia o agente mantendo a conversa (`--resume`).
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { AgentEffort, UiNode } from '@regente/protocol';
import { ask } from './Confirm.tsx';
import { session } from './session.ts';

/** Modelos do Claude Code (apelidos: a CLI usa sempre a versão mais nova de cada um). */
export const CLAUDE_MODELS: Array<{ id: string; label: string; hint: string }> = [
  { id: 'fable', label: 'Fable 5.2', hint: 'o mais capaz' },
  { id: 'opus', label: 'Opus 5.5', hint: 'forte e equilibrado' },
  { id: 'sonnet', label: 'Sonnet 5.5', hint: 'rápido, bom custo' },
  { id: 'haiku', label: 'Haiku 5.5', hint: 'o mais barato' },
];

export const EFFORTS: Array<{ id: AgentEffort; label: string }> = [
  { id: 'low', label: 'Baixo' },
  { id: 'medium', label: 'Médio' },
  { id: 'high', label: 'Alto' },
  { id: 'xhigh', label: 'Muito alto' },
  { id: 'max', label: 'Máximo' },
];
/** O Codex vai até "alto". */
const CODEX_EFFORTS = EFFORTS.slice(0, 3);

const modelLabel = (m?: string) => (m ? (CLAUDE_MODELS.find((x) => x.id === m.toLowerCase())?.label ?? m) : 'Padrão');
const effortLabel = (e?: string) => EFFORTS.find((x) => x.id === e)?.label;

/** Só agentes que escolhem modelo (Claude Code, Mestre e Codex), deste computador. */
export const choosesModel = (n: UiNode) => (n.preset === 'claude-code' || n.preset === 'mestre' || n.preset === 'codex') && n.terminal && !n.owner;

export function AgentModelButton({ node }: { node: UiNode }) {
  const [open, setOpen] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const effort = effortLabel(node.effort);
  const text = `${modelLabel(node.model)}${effort ? ` · ${effort}` : ''}`;
  return (
    <>
      <button
        ref={btn}
        type="button"
        className={`panel-model nodrag${open ? ' open' : ''}`}
        title={`Modelo e esforço de ${node.name} (clique para trocar)`}
        aria-label={`Modelo de ${node.name}: ${text}`}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        {text}
      </button>
      {open && btn.current && <ModelPicker node={node} anchor={btn.current} onClose={() => setOpen(false)} />}
    </>
  );
}

function ModelPicker({ node, anchor, onClose }: { node: UiNode; anchor: HTMLElement; onClose: () => void }) {
  const codex = node.preset === 'codex';
  const [model, setModel] = useState<string>(node.model ?? '');
  const [effort, setEffort] = useState<AgentEffort | ''>(node.effort ?? '');
  const [busy, setBusy] = useState(false);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const box = useRef<HTMLDivElement>(null);

  // Embaixo do botão, sem sair da janela (fica por cima do terminal, que é outra camada).
  useLayoutEffect(() => {
    const r = anchor.getBoundingClientRect();
    const w = box.current?.offsetWidth ?? 300;
    const h = box.current?.offsetHeight ?? 360;
    setPos({ x: Math.max(8, Math.min(r.left, innerWidth - w - 8)), y: r.bottom + 6 + h > innerHeight ? Math.max(8, r.top - h - 6) : r.bottom + 6 });
  }, [anchor]);
  useEffect(() => {
    const down = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node) && !anchor.contains(e.target as Node) && !(e.target as Element).closest?.('.confirm-backdrop')) onClose();
    };
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('pointerdown', down, true);
    window.addEventListener('keydown', key, true);
    return () => {
      window.removeEventListener('pointerdown', down, true);
      window.removeEventListener('keydown', key, true);
    };
  }, [anchor, onClose]);

  const changed = model !== (node.model ?? '') || effort !== (node.effort ?? '');
  const apply = async () => {
    if (!changed || busy) return;
    if (node.state === 'busy' && !(await ask(`${node.name} está trabalhando agora. Trocar reinicia o agente e interrompe o que ele está fazendo (a conversa continua). Trocar mesmo assim?`, { ok: 'Trocar' }))) return;
    setBusy(true);
    try {
      await session.request('node.model', { node: node.id, model: model || null, effort: effort || null });
      onClose();
    } catch (e) {
      session.say(`não consegui trocar o modelo: ${(e as Error).message}`);
      setBusy(false);
    }
  };

  return createPortal(
    <div ref={box} className="model-picker no-drag" role="dialog" aria-label={`Modelo de ${node.name}`} style={{ left: pos.x, top: pos.y }}>
      {!codex && (
        <section>
          <h4>Modelo</h4>
          <div className="mp-list">
            <button type="button" className={`mp-opt${model === '' ? ' on' : ''}`} onClick={() => setModel('')}>
              <span>Padrão</span>
              <small>o da sua conta</small>
            </button>
            {CLAUDE_MODELS.map((m) => (
              <button type="button" key={m.id} className={`mp-opt${model === m.id ? ' on' : ''}`} data-model={m.id} onClick={() => setModel(m.id)}>
                <span>{m.label}</span>
                <small>{m.hint}</small>
              </button>
            ))}
          </div>
        </section>
      )}
      <section>
        <h4>Esforço</h4>
        <div className="mp-seg" role="group" aria-label="Esforço">
          <button type="button" className={effort === '' ? 'on' : ''} onClick={() => setEffort('')}>
            Padrão
          </button>
          {(codex ? CODEX_EFFORTS : EFFORTS).map((e) => (
            <button type="button" key={e.id} className={effort === e.id ? 'on' : ''} data-effort={e.id} onClick={() => setEffort(e.id)}>
              {e.label}
            </button>
          ))}
        </div>
        <p className="mp-hint">Mais esforço pensa mais antes de responder: melhor em tarefas difíceis, mais lento e gasta mais.</p>
      </section>
      <div className="row end">
        <button type="button" onClick={onClose}>
          Cancelar
        </button>
        <button type="button" className="primary mp-apply" disabled={!changed || busy} onClick={() => void apply()}>
          {busy ? 'Trocando…' : 'Aplicar'}
        </button>
      </div>
      <p className="mp-hint">Aplicar reinicia {node.name} mantendo a conversa.</p>
    </div>,
    document.body,
  );
}
