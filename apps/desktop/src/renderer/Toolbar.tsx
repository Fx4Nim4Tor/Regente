import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useReactFlow } from '@xyflow/react';
import { Icon, type IconName } from './Icon.tsx';
import { session, useSession } from './session.ts';
import { isDrawTool, setTool, useTool } from './tool-store.ts';

const SOON = 'Em breve';

/** Barra flutuante do topo: ferramentas do canvas. Anexo e portal ainda não existem. */
export function Toolbar() {
  const [adding, setAdding] = useState(false);
  const current = useTool();
  const rf = useReactFlow();
  const drawing = isDrawTool(current);

  // Esc volta a "selecionar" (fora de campos de texto, onde Esc tem outro uso).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !(e.target as Element).closest?.('input, textarea, [contenteditable="true"], .xterm')) setTool('select');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const addNote = () => {
    setTool('select');
    const c = rf.screenToFlowPosition({ x: window.innerWidth / 2, y: window.innerHeight / 2 });
    const ws = session.getState().active;
    session.request('note.add', { ...(ws && { ws }), x: Math.round(c.x - 140), y: Math.round(c.y - 120) }).catch((e: Error) => session.say(`não consegui criar a nota: ${e.message}`));
  };

  const tool = (icon: IconName, title: string, extra: { active?: boolean; onClick?: () => void; label?: string } = {}) => (
    <button
      className={`tool${extra.active ? ' active' : ''}`}
      title={extra.onClick ? title : `${title} (${SOON})`}
      aria-label={title}
      aria-pressed={extra.onClick ? !!extra.active : undefined}
      disabled={!extra.onClick}
      onClick={extra.onClick}
    >
      {extra.label ? <span className="tool-label">{extra.label}</span> : <Icon name={icon} />}
    </button>
  );
  return (
    <div className="toolbar-wrap no-drag">
      <div className="toolbar" role="toolbar" aria-label="Ferramentas">
        {tool('select', 'Selecionar', { active: current === 'select', onClick: () => setTool('select') })}
        {tool('terminal', 'Novo terminal', { onClick: () => setAdding((v) => !v), active: adding })}
        {tool('note', 'Nova nota', { onClick: addNote })}
        {tool('clip', 'Anexar')}
        {tool('select', 'Texto', { label: 'Aa', active: current === 'text', onClick: () => setTool('text') })}
        {tool('pencil', 'Desenhar', { active: drawing, onClick: () => setTool(drawing ? 'select' : 'pen') })}
        {tool('globe', 'Novo portal')}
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
      {adding && <AddPopover onClose={() => setAdding(false)} />}
    </div>
  );
}

function AddPopover({ onClose }: { onClose: () => void }) {
  const { presets, defaultCwd, workspaces, active } = useSession();
  // Pasta sugerida: a do projeto do workspace aberto (num andar, o worktree dele).
  const wsFolder = workspaces.find((w) => w.id === active)?.folder;
  const [name, setName] = useState('');
  const [preset, setPreset] = useState('');
  const [cwd, setCwd] = useState('');
  const [model, setModel] = useState('');
  const [busy, setBusy] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);

  useEffect(() => nameRef.current?.focus(), []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const current = presets.find((p) => p.id === (preset || presets[0]?.id));
  const dir = cwd || wsFolder || defaultCwd;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!current) return;
    const params: Record<string, string> = { preset: current.id, name: name.trim() };
    if (active) params['ws'] = active;
    if (current.needsCwd && dir.trim()) params['cwd'] = dir.trim();
    if (current.id === 'claude-code' && model) params['model'] = model;
    setBusy(true);
    session
      .request('node.add', params)
      .then(() => {
        session.say('');
        onClose();
      })
      .catch((err: Error) => session.say(`não consegui adicionar: ${err.message}`))
      .finally(() => setBusy(false));
  };

  return (
    <form id="add" className="popover" autoComplete="off" onSubmit={submit}>
      <label>
        Nome
        <input id="add-name" ref={nameRef} placeholder="ex.: Líder" required maxLength={64} value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <label>
        Tipo de agente
        <select id="add-preset" value={current?.id ?? ''} onChange={(e) => setPreset(e.target.value)}>
          {presets.map((p) => (
            <option key={p.id} value={p.id}>
              {p.label}
            </option>
          ))}
        </select>
      </label>
      {current?.needsCwd && (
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
      {current?.id === 'claude-code' && (
        <label>
          Modelo
          <select id="add-model" value={model} onChange={(e) => setModel(e.target.value)}>
            <option value="">modelo padrão</option>
            <option value="haiku">haiku</option>
            <option value="sonnet">sonnet</option>
            <option value="opus">opus</option>
          </select>
        </label>
      )}
      <div className="row end">
        <button type="button" onClick={onClose}>
          Cancelar
        </button>
        <button type="submit" id="add-submit" className="primary" disabled={busy || !current}>
          Adicionar
        </button>
      </div>
    </form>
  );
}
