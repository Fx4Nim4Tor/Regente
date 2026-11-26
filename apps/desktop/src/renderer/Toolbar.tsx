import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Icon, type IconName } from './Icon.tsx';
import { session, useSession } from './session.ts';

const SOON = 'Em breve';

/** Barra flutuante do topo: ferramentas do canvas. Só "terminal" funciona na L1. */
export function Toolbar() {
  const [adding, setAdding] = useState(false);
  const tool = (icon: IconName, title: string, extra: { active?: boolean; onClick?: () => void; label?: string } = {}) => (
    <button
      className={`tool${extra.active ? ' active' : ''}`}
      title={extra.onClick ? title : `${title} (${SOON})`}
      aria-label={title}
      disabled={!extra.onClick && !extra.active}
      onClick={extra.onClick}
    >
      {extra.label ? <span className="tool-label">{extra.label}</span> : <Icon name={icon} />}
    </button>
  );
  return (
    <div className="toolbar-wrap no-drag">
      <div className="toolbar" role="toolbar" aria-label="Ferramentas">
        {tool('select', 'Selecionar', { active: true })}
        {tool('terminal', 'Novo terminal', { onClick: () => setAdding((v) => !v), active: adding })}
        {tool('note', 'Nova nota')}
        {tool('clip', 'Anexar')}
        {tool('select', 'Texto', { label: 'Aa' })}
        {tool('pencil', 'Desenhar')}
        {tool('globe', 'Novo portal')}
      </div>
      {adding && <AddPopover onClose={() => setAdding(false)} />}
    </div>
  );
}

function AddPopover({ onClose }: { onClose: () => void }) {
  const { presets, defaultCwd } = useSession();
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
  const dir = cwd || defaultCwd;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!current) return;
    const params: Record<string, string> = { preset: current.id, name: name.trim() };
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
