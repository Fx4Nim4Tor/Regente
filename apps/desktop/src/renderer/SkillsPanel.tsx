/**
 * Biblioteca de skills (F2): painel que desliza da direita, como o das conversas.
 *
 * - Cartões por categoria, com busca. Clicar abre o detalhe: o que faz, quando o agente usa, a
 *   origem (repositório e commit fixo), a licença, os arquivos (cada um pode ser lido) e o SKILL.md.
 * - Arrastar um cartão até um agente instala a skill só nele (com confirmação). No detalhe, também
 *   dá para escolher o agente numa lista.
 * - "Adicionar do GitHub": as skills de um repositório entram como não verificadas.
 */
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import type { UiSkill } from '@regente/protocol';
import { Icon } from './Icon.tsx';
import { session, useSession } from './session.ts';
import { CATEGORY, SKILL_MIME, acceptsSkills, installSkill, loadCatalog, removeSkill, showSkill, toggleSkills, useSkills } from './skills-store.ts';

interface Detail {
  skill: UiSkill;
  files: Array<{ path: string; size: number }>;
  markdown: string;
  bytes: number;
  hash: string;
}

const kb = (n: number) => (n < 1024 ? `${n} B` : n < 1048576 ? `${Math.round(n / 1024)} KB` : `${(n / 1048576).toFixed(1)} MB`);

export function SkillIcon({ skill, size = 14 }: { skill: Pick<UiSkill, 'category' | 'verified' | 'name'>; size?: number }) {
  return (
    <span className={`skill-icon cat-${skill.category}${skill.verified ? '' : ' unverified'}`} aria-hidden="true">
      <Icon name={CATEGORY[skill.category].icon} size={size} />
    </span>
  );
}

export function SkillsPanel() {
  const { open, selected, catalog } = useSkills();
  const [query, setQuery] = useState('');
  const [cat, setCat] = useState<UiSkill['category'] | 'all'>('all');
  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (catalog ?? []).filter((s) => (cat === 'all' || s.category === cat) && (!q || `${s.title} ${s.name} ${s.summary} ${s.publisher}`.toLowerCase().includes(q)));
  }, [catalog, query, cat]);
  const current = selected ? catalog?.find((s) => s.id === selected) : undefined;

  return (
    <aside className={`skills-panel no-drag${open ? ' open' : ''}`} aria-hidden={!open} inert={!open} aria-label="Biblioteca de skills">
      <div className="skills-head">
        {current ? (
          <button type="button" className="icon-btn" title="Voltar à biblioteca" aria-label="Voltar à biblioteca" onClick={() => showSkill(null)}>
            <Icon name="back" size={15} />
          </button>
        ) : (
          <Icon name="skills" size={15} />
        )}
        <h2>{current ? current.title : 'Skills'}</h2>
        <button type="button" className="icon-btn" title="Fechar" aria-label="Fechar a biblioteca" onClick={() => toggleSkills(false)}>
          <Icon name="close" size={14} />
        </button>
      </div>
      {current ? (
        <SkillDetail skill={current} />
      ) : (
        <>
          <p className="skills-hint">Arraste uma skill até um agente para instalar só nele. Clique para ver como funciona.</p>
          <label className="skills-search">
            <Icon name="search" size={14} />
            <input placeholder="Buscar skills" aria-label="Buscar skills" value={query} onChange={(e) => setQuery(e.target.value)} />
          </label>
          <div className="skills-cats" role="tablist" aria-label="Categorias">
            {(['all', ...Object.keys(CATEGORY)] as Array<UiSkill['category'] | 'all'>).map((c) => (
              <button key={c} type="button" role="tab" aria-selected={cat === c} className={cat === c ? 'on' : ''} onClick={() => setCat(c)}>
                {c === 'all' ? 'Todas' : CATEGORY[c].label}
              </button>
            ))}
          </div>
          <ul className="skills-list">
            {catalog === null && <li className="skills-empty">Carregando…</li>}
            {catalog && list.length === 0 && <li className="skills-empty">Nenhuma skill com esse filtro.</li>}
            {list.map((s) => (
              <li key={s.id}>
                <button
                  type="button"
                  className="skill-card"
                  data-skill={s.id}
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.setData(SKILL_MIME, s.id);
                    e.dataTransfer.effectAllowed = 'copy';
                  }}
                  onClick={() => showSkill(s.id)}
                >
                  <SkillIcon skill={s} size={16} />
                  <span className="skill-card-text">
                    <span className="skill-card-title">
                      {s.title}
                      {!s.verified && <span className="badge warn">não verificada</span>}
                      {s.code && <span className="badge">scripts</span>}
                    </span>
                    <span className="skill-card-summary">{s.summary}</span>
                    <span className="skill-card-meta">
                      {s.publisher} · {s.license}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <AddFromGitHub />
        </>
      )}
    </aside>
  );
}

function SkillDetail({ skill }: { skill: UiSkill }) {
  const { nodes, active } = useSession();
  const [detail, setDetail] = useState<Detail | null>(null);
  const [error, setError] = useState('');
  const [file, setFile] = useState<{ path: string; text: string } | null>(null);
  const agents = nodes.filter((n) => n.ws === active && acceptsSkills(n));
  const [target, setTarget] = useState('');
  const using = nodes.filter((n) => n.skills?.includes(skill.id));

  useEffect(() => {
    let alive = true;
    setDetail(null);
    setError('');
    session
      .request('skills.detail', { id: skill.id })
      .then((d) => alive && setDetail(d as Detail))
      .catch((e: Error) => alive && setError(e.message));
    return () => {
      alive = false;
    };
  }, [skill.id]);

  const openFile = (path: string) =>
    void session
      .request('skills.file', { id: skill.id, path })
      .then((r) => setFile({ path, text: (r as { text: string }).text }))
      .catch((e: Error) => session.say(`não consegui abrir ${path}: ${e.message}`));
  const install = () => {
    const n = agents.find((a) => a.id === (target || agents[0]?.id));
    if (n) void installSkill(n, skill);
  };

  return (
    <div className="skill-detail" data-skill={skill.id}>
      <div className="skill-detail-top" draggable onDragStart={(e) => e.dataTransfer.setData(SKILL_MIME, skill.id)}>
        <SkillIcon skill={skill} size={20} />
        <div>
          <div className="skill-detail-name">
            {skill.name}
            {!skill.verified && <span className="badge warn">não verificada</span>}
            {skill.code && <span className="badge">scripts</span>}
          </div>
          <div className="skill-card-meta">
            {skill.publisher} · {CATEGORY[skill.category].label} · {skill.license}
          </div>
        </div>
      </div>
      <p className="skill-summary">{skill.summary}</p>
      {skill.when && (
        <p className="skill-when">
          <strong>Quando o agente usa:</strong> {skill.when}
        </p>
      )}
      {skill.code && (
        <p className="skill-warn">
          <Icon name="warn" size={14} /> Traz scripts que o agente pode rodar no seu computador. Nada roda ao instalar; leia os arquivos abaixo se quiser.
        </p>
      )}
      <div className="skill-install">
        {agents.length === 0 ? (
          <span className="skills-empty">Nenhum agente Claude Code neste workspace para instalar.</span>
        ) : (
          <>
            <select aria-label="Agente" value={target || agents[0]!.id} onChange={(e) => setTarget(e.target.value)}>
              {agents.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
            <button type="button" className="primary" onClick={install}>
              Instalar no agente
            </button>
          </>
        )}
      </div>
      {using.length > 0 && (
        <div className="skill-using">
          Instalada em:{' '}
          {using.map((n) => (
            <button key={n.id} type="button" className="chip" title={`Tirar de ${n.name}`} onClick={() => void removeSkill(n, skill)}>
              {n.name} <Icon name="close" size={11} />
            </button>
          ))}
        </div>
      )}
      <div className="skill-source">
        Origem: <code>github.com/{skill.repo}/{skill.path}</code> @ <code title={skill.sha}>{skill.sha.slice(0, 7)}</code> (commit fixo: atualizações do
        repositório não entram sozinhas)
      </div>
      {error && <p className="android-msg error">{error}</p>}
      {!detail && !error && <p className="skills-empty">Baixando do GitHub…</p>}
      {detail && (
        <>
          <h3>
            Arquivos ({detail.files.length}, {kb(detail.bytes)})
          </h3>
          <ul className="skill-files">
            {detail.files.map((f) => (
              <li key={f.path}>
                <button type="button" onClick={() => openFile(f.path)} title="Ler o arquivo">
                  {f.path}
                </button>
                <span>{kb(f.size)}</span>
              </li>
            ))}
          </ul>
          <h3>Como funciona (SKILL.md)</h3>
          <pre className="skill-md">{detail.markdown}</pre>
        </>
      )}
      {file &&
        createPortal(
          <div className="confirm-backdrop no-drag" onPointerDown={(e) => e.target === e.currentTarget && setFile(null)}>
            <div className="skill-file-view" role="dialog" aria-label={file.path}>
              <div className="skills-head">
                <h2>{file.path}</h2>
                <button type="button" className="icon-btn" aria-label="Fechar o arquivo" onClick={() => setFile(null)}>
                  <Icon name="close" size={14} />
                </button>
              </div>
              <pre>{file.text}</pre>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}

function AddFromGitHub() {
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!url.trim()) return;
    setBusy(true);
    session
      .request('skills.add', { url: url.trim() })
      .then(async (r) => {
        const added = (r as { skills: UiSkill[] }).skills;
        await loadCatalog(true);
        setUrl('');
        session.say(`${added.length} skill(s) adicionada(s) à biblioteca (não verificadas)`);
        if (added.length === 1) showSkill(added[0]!.id);
      })
      .catch((err: Error) => session.say(`não consegui adicionar: ${err.message}`))
      .finally(() => setBusy(false));
  };
  return (
    <form className="skills-add" onSubmit={submit}>
      <label>
        Adicionar do GitHub
        <span className="row">
          <input placeholder="https://github.com/dono/repo" aria-label="Endereço do repositório no GitHub" value={url} onChange={(e) => setUrl(e.target.value)} />
          <button type="submit" disabled={busy || !url.trim()}>
            {busy ? '…' : 'Adicionar'}
          </button>
        </span>
      </label>
    </form>
  );
}
