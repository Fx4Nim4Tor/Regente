/**
 * Skills no estilo da aba Extensões do VS Code (G2): uma barra lateral com busca e três seções
 * (Instaladas, Populares, No GitHub) e, ao clicar, a página da skill no centro (`SkillPage`).
 *
 * - Cada item: avatar do dono no GitHub, o nome que a skill tem lá, uma linha do que faz, o
 *   publicador, estrelas, instalações e "Instalar ▾" (escolhe o agente).
 * - Arrastar um item até um agente continua instalando só nele (com confirmação).
 * - A busca filtra o catálogo na hora e, parando de digitar, procura repositórios de skills no
 *   GitHub; abrir um resultado traz as skills dele como não verificadas.
 */
import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import type { UiNode, UiRepoHit, UiSkill } from '@regente/protocol';
import { Icon } from './Icon.tsx';
import { SkillPage } from './SkillPage.tsx';
import { session, useSession } from './session.ts';
import { CATEGORY, SKILL_MIME, compact, installSkill, loadCatalog, removeSkill, showSkill, skillAgents, toggleSkills, useAvatar, useSkills } from './skills-store.ts';

export function SkillIcon({ skill, size = 14 }: { skill: Pick<UiSkill, 'category' | 'verified' | 'name'> & { owner?: string | undefined }; size?: number }) {
  const avatar = useAvatar(skill.owner);
  if (avatar)
    return (
      <span className={`skill-icon avatar${skill.verified ? '' : ' unverified'}`} aria-hidden="true">
        <img src={avatar} alt="" width={size + 4} height={size + 4} />
      </span>
    );
  return (
    <span className={`skill-icon cat-${skill.category}${skill.verified ? '' : ' unverified'}`} aria-hidden="true">
      <Icon name={CATEGORY[skill.category]?.icon ?? 'code'} size={size} />
    </span>
  );
}

/** Avatar grande (item e página). */
export function OwnerAvatar({ owner, size, fallback }: { owner: string | undefined; size: number; fallback: UiSkill['category'] }) {
  const url = useAvatar(owner);
  return url ? (
    <img className="skill-avatar" src={url} alt="" width={size} height={size} />
  ) : (
    <span className={`skill-avatar skill-icon cat-${fallback}`} style={{ width: size, height: size }} aria-hidden="true">
      <Icon name={CATEGORY[fallback]?.icon ?? 'code'} size={Math.round(size / 2)} />
    </span>
  );
}

/** "Instalar ▾": escolhe em que agentes a skill fica (marcados = instalada). */
export function InstallMenu({ skill, compactButton = false }: { skill: UiSkill; compactButton?: boolean }) {
  const { nodes, active } = useSession('nodes', 'active');
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLSpanElement>(null);
  const agents = skillAgents(nodes, active);
  const using = nodes.filter((n) => n.skills?.includes(skill.id));
  useEffect(() => {
    if (!open) return undefined;
    const close = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    window.addEventListener('pointerdown', close, true);
    return () => window.removeEventListener('pointerdown', close, true);
  }, [open]);
  const toggle = (n: UiNode) => {
    setOpen(false);
    void (n.skills?.includes(skill.id) ? removeSkill(n, skill) : installSkill(n, skill));
  };
  const label = using.length ? `Instalada${using.length > 1 ? ` (${using.length})` : ''}` : 'Instalar';
  return (
    <span className="install-menu" ref={box} onClick={(e) => e.stopPropagation()}>
      <button
        type="button"
        className={`install-btn${using.length ? ' installed' : ''}${compactButton ? ' small' : ''}`}
        aria-haspopup="menu"
        aria-expanded={open}
        title={using.length ? `Em: ${using.map((n) => n.name).join(', ')}` : 'Instalar num agente'}
        onClick={() => setOpen(!open)}
      >
        {label} ▾
      </button>
      {open && (
        <span className="install-pop" role="menu">
          {agents.length === 0 && <span className="install-empty">Nenhum agente Claude Code neste workspace.</span>}
          {agents.map((n) => {
            const has = !!n.skills?.includes(skill.id);
            return (
              <button key={n.id} type="button" role="menuitemcheckbox" aria-checked={has} onClick={() => toggle(n)}>
                <span className="install-check">{has ? '✓' : ''}</span>
                {n.name}
                <span className="install-act">{has ? 'desinstalar' : 'instalar'}</span>
              </button>
            );
          })}
        </span>
      )}
    </span>
  );
}

function SkillItem({ skill, selected }: { skill: UiSkill; selected: boolean }) {
  const { nodes } = useSession('nodes');
  const using = nodes.filter((n) => n.skills?.includes(skill.id));
  return (
    <li>
      <div
        role="button"
        tabIndex={0}
        className={`skill-item${selected ? ' on' : ''}`}
        data-skill={skill.id}
        draggable
        onDragStart={(e) => {
          e.dataTransfer.setData(SKILL_MIME, skill.id);
          e.dataTransfer.effectAllowed = 'copy';
        }}
        onClick={() => showSkill(skill.id)}
        onKeyDown={(e) => e.key === 'Enter' && showSkill(skill.id)}
      >
        <OwnerAvatar owner={skill.owner} size={36} fallback={skill.category} />
        <span className="skill-item-text">
          <span className="skill-item-title">
            <span className="skill-item-name">{skill.name}</span>
            {!skill.verified && <span className="badge warn">não verificada</span>}
            {skill.code && <span className="badge">scripts</span>}
          </span>
          <span className="skill-item-summary">{skill.summary || skill.description}</span>
          <span className="skill-item-meta">
            <span className="skill-item-pub">{skill.publisher}</span>
            {skill.stars !== undefined && (
              <span title={`${skill.stars.toLocaleString('pt-BR')} estrelas no GitHub`}>
                <Icon name="star" size={11} /> {compact(skill.stars)}
              </span>
            )}
            {skill.installs ? (
              <span title={`${skill.installs.toLocaleString('pt-BR')} instalações (skills.sh)`}>
                <Icon name="download" size={11} /> {compact(skill.installs)}
              </span>
            ) : null}
            {using.length > 0 && <span className="skill-item-agents">{using.map((n) => n.name).join(', ')}</span>}
          </span>
        </span>
        <InstallMenu skill={skill} compactButton />
      </div>
    </li>
  );
}

function Section({ title, count, children, initiallyOpen = true }: { title: string; count?: number | undefined; children: ReactNode; initiallyOpen?: boolean }) {
  const [open, setOpen] = useState(initiallyOpen);
  return (
    <section className="skills-section">
      <button type="button" className="skills-section-head" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className={`chev${open ? ' open' : ''}`}>›</span>
        {title}
        {count !== undefined && <span className="skills-count">{count}</span>}
      </button>
      {open && <ul className="skills-list">{children}</ul>}
    </section>
  );
}

function RepoItem({ hit }: { hit: UiRepoHit }) {
  const [busy, setBusy] = useState(false);
  const open = () => {
    setBusy(true);
    session
      .request('skills.add', { url: `https://github.com/${hit.repo}` })
      .then(async (r) => {
        const added = (r as { skills: UiSkill[] }).skills;
        await loadCatalog(true);
        session.say(`${added.length} skill(s) de ${hit.repo} na biblioteca (não verificadas)`);
        if (added[0]) showSkill(added[0].id);
      })
      .catch((e: Error) => session.say(`não consegui abrir ${hit.repo}: ${e.message}`))
      .finally(() => setBusy(false));
  };
  return (
    <li>
      <div className="skill-item repo" data-repo={hit.repo}>
        <OwnerAvatar owner={hit.owner} size={36} fallback="dev" />
        <span className="skill-item-text">
          <span className="skill-item-title">
            <span className="skill-item-name">{hit.repo}</span>
          </span>
          <span className="skill-item-summary">{hit.description || 'sem descrição'}</span>
          <span className="skill-item-meta">
            <span>
              <Icon name="star" size={11} /> {compact(hit.stars)}
            </span>
            <span>{hit.license ?? 'sem licença'}</span>
          </span>
        </span>
        <button type="button" className="install-btn small" disabled={busy} onClick={open} title="Ver as skills deste repositório (entram como não verificadas)">
          {busy ? '…' : 'Ver skills'}
        </button>
      </div>
    </li>
  );
}

export function SkillsSidebar() {
  const { open, selected, catalog } = useSkills();
  const { nodes } = useSession('nodes');
  const [query, setQuery] = useState('');
  const [hits, setHits] = useState<UiRepoHit[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [searchErr, setSearchErr] = useState('');

  const q = query.trim().toLowerCase();
  const match = (s: UiSkill) => !q || `${s.name} ${s.summary} ${s.description ?? ''} ${s.publisher} ${s.repo} ${CATEGORY[s.category]?.label ?? ''}`.toLowerCase().includes(q);
  const installedIds = useMemo(() => new Set(nodes.flatMap((n) => n.skills ?? [])), [nodes]);
  const all = catalog ?? [];
  const installed = all.filter((s) => installedIds.has(s.id) && match(s));
  const popular = all.filter((s) => s.verified && !s.legacy && match(s)).sort((a, b) => (a.rank ?? 999) - (b.rank ?? 999));
  const added = all.filter((s) => !s.verified && match(s));

  // Busca ao vivo no GitHub quando você para de digitar.
  useEffect(() => {
    setSearchErr('');
    if (q.length < 3) {
      setHits(null);
      return undefined;
    }
    const t = setTimeout(() => {
      setSearching(true);
      session
        .request('skills.search', { query: q })
        .then((r) => setHits((r as { repos: UiRepoHit[] }).repos))
        .catch((e: Error) => setSearchErr(e.message))
        .finally(() => setSearching(false));
    }, 700);
    return () => clearTimeout(t);
  }, [q]);

  const current = selected ? all.find((s) => s.id === selected) : undefined;

  return (
    <>
      <aside className={`skills-panel no-drag${open ? ' open' : ''}`} aria-hidden={!open} inert={!open} aria-label="Skills">
        <div className="skills-head">
          <Icon name="skills" size={15} />
          <h2>Skills</h2>
          <button type="button" className="icon-btn" title="Fechar" aria-label="Fechar a biblioteca" onClick={() => toggleSkills(false)}>
            <Icon name="close" size={14} />
          </button>
        </div>
        <label className="skills-search">
          <Icon name="search" size={14} />
          <input placeholder="Buscar skills (aqui e no GitHub)" aria-label="Buscar skills" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
        <div className="skills-scroll">
          {catalog === null && <p className="skills-empty">Carregando…</p>}
          {installed.length > 0 && (
            <Section title="Instaladas" count={installed.length}>
              {installed.map((s) => (
                <SkillItem key={s.id} skill={s} selected={s.id === selected} />
              ))}
            </Section>
          )}
          <Section title="Populares" count={popular.length}>
            {catalog && popular.length === 0 && <li className="skills-empty">Nenhuma popular com esse nome.</li>}
            {popular.map((s) => (
              <SkillItem key={s.id} skill={s} selected={s.id === selected} />
            ))}
          </Section>
          {added.length > 0 && (
            <Section title="Adicionadas por você" count={added.length}>
              {added.map((s) => (
                <SkillItem key={s.id} skill={s} selected={s.id === selected} />
              ))}
            </Section>
          )}
          {q.length >= 3 && (
            <Section title="No GitHub" count={hits?.length}>
              {searching && <li className="skills-empty">Procurando no GitHub…</li>}
              {searchErr && <li className="skills-empty error">{searchErr}</li>}
              {!searching && hits?.length === 0 && <li className="skills-empty">Nenhum repositório de skills com esse nome.</li>}
              {hits?.map((h) => (
                <RepoItem key={h.repo} hit={h} />
              ))}
            </Section>
          )}
        </div>
        <AddFromGitHub />
      </aside>
      {open && current && <SkillPage skill={current} />}
    </>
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
