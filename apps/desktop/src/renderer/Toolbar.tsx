import { useEffect, useRef, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import type { UiPreset } from '@regente/protocol';
import { Icon, type IconName } from './Icon.tsx';
import { expectTerminal, setTerminalPlacement, useTerminalPlacement, type TerminalPlacement } from './placement-store.ts';
import { session, useSession } from './session.ts';
import { isDrawTool, setTool, useTool } from './tool-store.ts';
import { CraftPanel } from './CraftNode.tsx';
import { CLAUDE_MODELS, EFFORTS } from './AgentModel.tsx';

const SOON = 'Em breve';

/** Barra flutuante do topo: ferramentas do canvas. Anexo e portal ainda não existem. */
export function Toolbar() {
  const current = useTool();
  const placing = useTerminalPlacement();
  const drawing = isDrawTool(current);
  const [crafting, setCrafting] = useState(false);
  const { workspaces, active } = useSession('workspaces', 'active');
  // No workspace de outra pessoa em que você só vê, só "selecionar" (C6).
  const readOnly = workspaces.find((w) => w.id === active)?.remote?.role === 'view';

  // Esc volta a "selecionar" (fora de campos de texto, onde Esc tem outro uso).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !(e.target as Element).closest?.('input, textarea, [contenteditable="true"], .xterm')) setTool('select');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Terminal e nota: primeiro escolher o lugar no canvas (C2); o formulário do terminal abre ali.
  const toggle = (t: 'place-terminal' | 'place-note' | 'place-portal' | 'place-attachment' | 'place-android' | 'place-automation') => {
    setTerminalPlacement(null);
    setTool(current === t ? 'select' : t);
  };

  const tool = (icon: IconName, title: string, extra: { active?: boolean; onClick?: () => void; label?: string } = {}) => (
    <button
      className={`tool${extra.active ? ' active' : ''}`}
      title={readOnly && (icon !== 'select' || extra.label) ? `${title} (você entrou só para ver)` : extra.onClick ? title : `${title} (${SOON})`}
      aria-label={title}
      aria-pressed={extra.onClick ? !!extra.active : undefined}
      disabled={!extra.onClick || (readOnly && icon !== 'select') || (readOnly && !!extra.label)}
      onClick={extra.onClick}
    >
      {extra.label ? <span className="tool-label">{extra.label}</span> : <Icon name={icon} />}
    </button>
  );
  return (
    <div className="toolbar-wrap no-drag">
      <div className="toolbar" role="toolbar" aria-label="Ferramentas">
        {tool('select', 'Selecionar', { active: current === 'select', onClick: () => setTool('select') })}
        {tool('terminal', 'Novo terminal', { onClick: () => toggle('place-terminal'), active: current === 'place-terminal' || !!placing })}
        {tool('note', 'Nova nota', { onClick: () => toggle('place-note'), active: current === 'place-note' })}
        {tool('clip', 'Anexar arquivo', { onClick: () => toggle('place-attachment'), active: current === 'place-attachment' })}
        {tool('select', 'Texto', { label: 'Aa', active: current === 'text', onClick: () => setTool('text') })}
        {tool('pencil', 'Desenhar', { active: drawing, onClick: () => setTool(drawing ? 'select' : 'pen') })}
        {tool('globe', 'Novo navegador (portal)', { onClick: () => toggle('place-portal'), active: current === 'place-portal' })}
        {tool('phone', 'Celular Android (simulador)', { onClick: () => toggle('place-android'), active: current === 'place-android' })}
        {tool('bolt', 'Nova automação (loop, um agente de olho no outro)', { onClick: () => toggle('place-automation'), active: current === 'place-automation' })}
        {tool('film', 'Criação: apps de vídeo e imagem (FilmCraft, PhotoCraft)', { onClick: () => setCrafting((v) => !v), active: crafting || current === 'place-craft' })}
        {tool('camera', 'Print de um item', { onClick: () => setTool(current === 'shot' ? 'select' : 'shot'), active: current === 'shot' })}
      </div>
      {drawing && (
        <div className="subtools" role="toolbar" aria-label="Forma">
          {(
            [
              ['pen', 'Livre'],
              ['arrow', 'Seta'],
              ['rect', 'Retângulo'],
            ] as const
          ).map(([t, label]) => (
            <button key={t} className={`subtool${current === t ? ' active' : ''}`} aria-pressed={current === t} onClick={() => setTool(t)}>
              {label}
            </button>
          ))}
        </div>
      )}
      {/* Fora da barra (que tem transform): a posição é a da tela. */}
      {crafting && createPortal(<CraftPanel onClose={() => setCrafting(false)} />, document.body)}
      {placing && createPortal(<AddPopover placement={placing} onClose={() => setTerminalPlacement(null)} />, document.body)}
    </div>
  );
}

function AddPopover({ placement, onClose }: { placement: TerminalPlacement; onClose: () => void }) {
  const { presets, defaultCwd, workspaces, active } = useSession('presets', 'defaultCwd', 'workspaces', 'active');
  // Pasta sugerida: a do projeto do workspace aberto (num andar, o worktree dele).
  const wsFolder = workspaces.find((w) => w.id === active)?.folder;
  const remoteHost = workspaces.find((w) => w.id === active)?.remote?.host;
  const [name, setName] = useState('');
  const [preset, setPreset] = useState('');
  const [cwd, setCwd] = useState('');
  const [model, setModel] = useState('');
  const [effort, setEffort] = useState('');
  const [busy, setBusy] = useState(false);
  // H38: o erro fica no formulário (a barra de baixo passava despercebida).
  const [addError, setAddError] = useState('');
  const nameRef = useRef<HTMLInputElement>(null);

  useEffect(() => nameRef.current?.focus(), []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  // A lista de agora: um CLI instalado com o app aberto (ex.: o Codex) já aparece.
  const [fresh, setFresh] = useState<UiPreset[] | null>(null);
  const [loadError, setLoadError] = useState('');
  const [tries, setTries] = useState(0);
  useEffect(() => {
    setLoadError('');
    session
      .request('presets.list', {})
      .then((r) => setFresh((r as { presets: UiPreset[] }).presets))
      .catch((e: Error) => setLoadError(e.message));
  }, [tries]);
  // H36: lista vazia nunca: a de agora, senão a da conexão, senão pelo menos o terminal comum.
  const list = fresh?.length ? fresh : presets.length ? presets : [{ id: 'shell', label: 'Terminal', needsCwd: false }];
  const partial = !fresh?.length && !presets.length;
  const current = list.find((p) => p.id === (preset || list[0]?.id));
  const dir = cwd || wsFolder || defaultCwd;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!current || current.missing) return;
    const params: Record<string, string> = { preset: current.id, name: name.trim() };
    if (active) params['ws'] = active;
    if (current.needsCwd && dir.trim()) params['cwd'] = dir.trim();
    if ((current.id === 'claude-code' || current.id === 'mestre') && model) params['model'] = model;
    if ((current.id === 'claude-code' || current.id === 'mestre' || current.id === 'codex') && effort) params['effort'] = effort;
    setBusy(true);
    setAddError('');
    // O nó nasce no retângulo escolhido (o canvas o pega quando o daemon anunciar o nó).
    const forget = active ? expectTerminal(active, params['name']!, placement.rect) : () => {};
    session
      .request('node.add', params)
      .then(() => {
        session.say('');
        onClose();
      })
      .catch((err: Error) => {
        forget();
        setAddError(err.message);
        session.say(`não consegui adicionar: ${err.message}`);
      })
      .finally(() => setBusy(false));
  };

  // Abre onde o terminal vai ficar, sem sair da janela.
  const style = {
    left: Math.max(12, Math.min(placement.screen.x, window.innerWidth - 352)),
    top: Math.max(56, Math.min(placement.screen.y, window.innerHeight - 380)),
  };
  return (
    <form id="add" className="popover placed" style={style} autoComplete="off" onSubmit={submit}>
      {remoteHost && <span className="ws-label">Este agente roda no seu computador e aparece no canvas de {remoteHost}.</span>}
      <label>
        Nome
        <input id="add-name" ref={nameRef} placeholder="ex.: Líder" required maxLength={64} value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <label>
        Tipo de agente
        <select id="add-preset" value={current?.id ?? ''} onChange={(e) => setPreset(e.target.value)}>
          {list.map((p) => (
            <option key={p.id} value={p.id}>
              {p.label}
            </option>
          ))}
        </select>
      </label>
      {current?.missing && (
        <p id="add-missing" className="add-missing" role="note">
          {current.missing}
        </p>
      )}
      {partial && (
        <p id="add-missing" className="add-missing" role="note">
          Não consegui carregar os tipos de agente{loadError ? ` (${loadError})` : ''}.{' '}
          <button type="button" className="link-btn" onClick={() => setTries((n) => n + 1)}>
            Tentar de novo
          </button>
        </p>
      )}
      {current?.needsCwd && !current.missing && (
        <label>
          Pasta de trabalho
          <span className="row">
            <input id="add-cwd" value={dir} onChange={(e) => setCwd(e.target.value)} />
            <button
              type="button"
              id="add-cwd-pick"
              title="Escolher pasta"
              onClick={() => void window.regente.pickFolder().then((d) => d && setCwd(d))}
            >
              …
            </button>
          </span>
        </label>
      )}
      {(current?.id === 'claude-code' || current?.id === 'mestre') && (
        <label>
          Modelo
          <select id="add-model" value={model} onChange={(e) => setModel(e.target.value)}>
            <option value="">modelo padrão</option>
            {CLAUDE_MODELS.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label} — {m.hint}
              </option>
            ))}
          </select>
        </label>
      )}
      {(current?.id === 'claude-code' || current?.id === 'mestre' || current?.id === 'codex') && !current.missing && (
        <label>
          Esforço
          <select id="add-effort" value={effort} onChange={(e) => setEffort(e.target.value)}>
            <option value="">esforço padrão</option>
            {(current.id === 'codex' ? EFFORTS.slice(0, 3) : EFFORTS).map((x) => (
              <option key={x.id} value={x.id}>
                {x.label}
              </option>
            ))}
          </select>
        </label>
      )}
      {addError && (
        <p id="add-error" className="add-missing" role="alert">
          Não consegui adicionar: {addError}
        </p>
      )}
      <div className="row end">
        <button type="button" onClick={onClose}>
          Cancelar
        </button>
        <button type="submit" id="add-submit" className="primary" disabled={busy || !current || !!current.missing}>
          {busy ? 'Adicionando…' : 'Adicionar'}
        </button>
      </div>
    </form>
  );
}
