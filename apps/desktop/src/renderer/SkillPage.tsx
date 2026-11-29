/**
 * Página de uma skill (G2), como a aba de detalhes de uma extensão no VS Code: cabeçalho com avatar,
 * nome, publicador, estrelas, licença, commit e "Instalar ▾", e três abas:
 *
 * - Detalhes: o `SKILL.md` renderizado como Markdown. HTML cru da skill nunca vira HTML (é mostrado
 *   como texto), links não navegam (o endereço aparece ao passar o mouse) e imagens de fora não são
 *   carregadas (aparece o texto alternativo).
 * - Arquivos: a lista, cada um abre para leitura; aviso quando há scripts.
 * - Agentes: onde está instalada, com instalar/tirar por agente.
 */
import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import type { UiSkill } from '@regente/protocol';
import { Icon } from './Icon.tsx';
import { InstallMenu, OwnerAvatar } from './SkillsSidebar.tsx';
import { renderSkillMarkdown } from './skill-markdown.ts';
import { session, useSession } from './session.ts';
import { CATEGORY, SKILL_MIME, compact, installSkill, removeSkill, showSkill, skillAgents } from './skills-store.ts';

interface Detail {
  skill: UiSkill;
  files: Array<{ path: string; size: number }>;
  markdown: string;
  bytes: number;
  hash: string;
}

const kb = (n: number) => (n < 1024 ? `${n} B` : n < 1048576 ? `${Math.round(n / 1024)} KB` : `${(n / 1048576).toFixed(1)} MB`);
const CODE = /\.(py|js|mjs|cjs|ts|sh|bash|ps1|bat|cmd|rb|go|pl|php|exe|dll|so)$/i;

type Tab = 'details' | 'files' | 'agents';

export function SkillPage({ skill }: { skill: UiSkill }) {
  const { nodes, active } = useSession('nodes', 'active');
  const [tab, setTab] = useState<Tab>('details');
  const [detail, setDetail] = useState<Detail | null>(null);
  const [error, setError] = useState('');
  const [file, setFile] = useState<{ path: string; text: string } | null>(null);

  useEffect(() => {
    let alive = true;
    setDetail(null);
    setError('');
    setTab('details');
    session
      .request('skills.detail', { id: skill.id })
      .then((d) => alive && setDetail(d as Detail))
      .catch((e: Error) => alive && setError(e.message));
    return () => {
      alive = false;
    };
  }, [skill.id]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === 'Escape' && !file && showSkill(null);
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [file]);

  const html = useMemo(() => (detail ? renderSkillMarkdown(detail.markdown) : ''), [detail]);
  const openFile = (path: string) =>
    void session
      .request('skills.file', { id: skill.id, path })
      .then((r) => setFile({ path, text: (r as { text: string }).text }))
      .catch((e: Error) => session.say(`não consegui abrir ${path}: ${e.message}`));
  const agents = skillAgents(nodes, active);
  const using = nodes.filter((n) => n.skills?.includes(skill.id));
  const scripts = detail?.files.filter((f) => CODE.test(f.path)) ?? [];

  return (
    <div className="skill-page no-drag" role="dialog" aria-label={`Skill ${skill.name}`} data-skill={skill.id}>
      <div className="skill-page-head" draggable onDragStart={(e) => e.dataTransfer.setData(SKILL_MIME, skill.id)}>
        <OwnerAvatar owner={skill.owner} size={72} fallback={skill.category} />
        <div className="skill-page-title">
          <h1>
            {skill.name}
            {!skill.verified && <span className="badge warn">não verificada</span>}
            {skill.legacy && <span className="badge">catálogo antigo</span>}
          </h1>
          <div className="skill-page-pub">
            <strong>{skill.publisher}</strong>
            {skill.stars !== undefined && (
              <span title="Estrelas do repositório no GitHub">
                <Icon name="star" size={13} /> {compact(skill.stars)}
              </span>
            )}
            {skill.installs ? (
              <span title="Instalações (skills.sh)">
                <Icon name="download" size={13} /> {compact(skill.installs)}
              </span>
            ) : null}
            <span>{CATEGORY[skill.category]?.label}</span>
            <span>{skill.license}</span>
          </div>
          <p className="skill-page-summary">{skill.summary || skill.description}</p>
          <div className="skill-page-actions">
            <InstallMenu skill={skill} />
            <span className="skill-page-src" title={skill.sha}>
              github.com/{skill.repo}
              {skill.path ? `/${skill.path}` : ''} @ <code>{skill.sha.slice(0, 7)}</code>
            </span>
          </div>
        </div>
        <button type="button" className="icon-btn skill-page-close" title="Fechar (Esc)" aria-label="Fechar a página da skill" onClick={() => showSkill(null)}>
          <Icon name="close" size={16} />
        </button>
      </div>
      <div className="skill-tabs" role="tablist">
        {(
          [
            ['details', 'Detalhes'],
            ['files', `Arquivos${detail ? ` (${detail.files.length})` : ''}`],
            ['agents', `Agentes${using.length ? ` (${using.length})` : ''}`],
          ] as Array<[Tab, string]>
        ).map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>
            {label}
          </button>
        ))}
      </div>
      <div className="skill-page-body">
        {error && <p className="android-msg error">{error}</p>}
        {!detail && !error && tab !== 'agents' && <p className="skills-empty">Baixando do GitHub (commit fixo)…</p>}
        {tab === 'details' && detail && (
          <>
            {skill.when && (
              <p className="skill-when">
                <strong>Quando o agente usa:</strong> {skill.when}
              </p>
            )}
            {/* Markdown já sem HTML cru: o renderizador escapa tudo que veio como HTML. */}
            <article className="skill-md-render" dangerouslySetInnerHTML={{ __html: html }} />
          </>
        )}
        {tab === 'files' && detail && (
          <>
            {scripts.length > 0 && (
              <p className="skill-warn">
                <Icon name="warn" size={14} /> Traz {scripts.length} script(s) que o agente pode rodar no seu computador. Nada roda ao instalar; leia antes, se quiser.
              </p>
            )}
            <p className="skill-files-total">
              {detail.files.length} arquivos, {kb(detail.bytes)}. Conferidos por SHA-256 antes de instalar.
            </p>
            <ul className="skill-files">
              {detail.files.map((f) => (
                <li key={f.path} className={CODE.test(f.path) ? 'script' : ''}>
                  <button type="button" onClick={() => openFile(f.path)} title="Ler o arquivo">
                    {f.path}
                  </button>
                  <span>{kb(f.size)}</span>
                </li>
              ))}
            </ul>
          </>
        )}
        {tab === 'agents' && (
          <ul className="skill-agents">
            {agents.length === 0 && <li className="skills-empty">Nenhum agente Claude Code neste workspace.</li>}
            {agents.map((n) => {
              const has = !!n.skills?.includes(skill.id);
              return (
                <li key={n.id}>
                  <span>{n.name}</span>
                  <span className={`skill-agent-state${has ? ' on' : ''}`}>{has ? 'instalada' : '—'}</span>
                  <button type="button" className={has ? '' : 'primary'} onClick={() => void (has ? removeSkill(n, skill) : installSkill(n, skill))}>
                    {has ? 'Desinstalar' : 'Instalar'}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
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
