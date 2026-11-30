/**
 * Cofre do workspace no jeito do Obsidian (H33): abre ao lado do nome do workspace e mostra, à
 * esquerda, as pastas e páginas; no meio, a página no modo de leitura (com os `[[links]]`
 * clicáveis e as propriedades) ou de edição; à direita, quem menciona a página e para onde ela
 * aponta. "Grafo" mostra todas as páginas e as ligações entre elas.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent as ReactMouseEvent } from 'react';
import { resolveVaultLink, type VaultGraph, type VaultPage } from '@regente/protocol';
import { ask } from './Confirm.tsx';
import { Icon } from './Icon.tsx';
import { session, useSession } from './session.ts';
import { renderVaultMarkdown, splitFrontmatter } from './vault-markdown.ts';

const FOLDER_LABEL: Record<string, string> = { decisoes: 'decisões', memoria: 'memória', conversas: 'conversas', conhecimento: 'conhecimento' };
const PROP_LABEL: Record<string, string> = { title: 'título', summary: 'resumo', author: 'autor', updated: 'atualizado', tags: 'tags' };

interface Folder {
  name: string;
  path: string;
  folders: Folder[];
  pages: VaultPage[];
}

/** Árvore de pastas e páginas (pastas primeiro, por nome; páginas por título). */
function tree(pages: VaultPage[]): Folder {
  const root: Folder = { name: '', path: '', folders: [], pages: [] };
  for (const p of pages) {
    const parts = p.path.split('/');
    let f = root;
    for (const part of parts.slice(0, -1)) {
      const path = f.path ? `${f.path}/${part}` : part;
      let next = f.folders.find((x) => x.name === part);
      if (!next) {
        next = { name: part, path, folders: [], pages: [] };
        f.folders.push(next);
      }
      f = next;
    }
    f.pages.push(p);
  }
  const sort = (f: Folder) => {
    f.folders.sort((a, b) => a.name.localeCompare(b.name));
    f.pages.sort((a, b) => (a.path === 'index.md' ? -1 : b.path === 'index.md' ? 1 : a.title.localeCompare(b.title)));
    f.folders.forEach(sort);
  };
  sort(root);
  return root;
}

const pageName = (path: string) => path.split('/').pop()!.replace(/\.md$/, '');
const fmtDate = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
};

export function VaultPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { active, vaultRev, workspaces } = useSession('active', 'vaultRev', 'workspaces');
  const wsName = workspaces.find((w) => w.id === active)?.name ?? '';
  const [pages, setPages] = useState<VaultPage[] | null>(null);
  const [graph, setGraph] = useState<VaultGraph | null>(null);
  const [current, setCurrent] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [saved, setSaved] = useState('');
  const [mode, setMode] = useState<'read' | 'edit'>('read');
  const [view, setView] = useState<'page' | 'graph'>('page');
  const [query, setQuery] = useState('');
  const [closed, setClosed] = useState<Set<string>>(new Set(['conversas']));
  const [naming, setNaming] = useState<string | null>(null);
  const dirty = text !== saved;

  const load = useCallback(async () => {
    if (!active) return;
    try {
      const [l, g] = await Promise.all([session.request('vault.list', { ws: active }), session.request('vault.graph', { ws: active })]);
      setPages((l as { pages: VaultPage[] }).pages);
      setGraph(g as VaultGraph);
    } catch (e) {
      session.say(`não consegui ler o cofre: ${(e as Error).message}`);
    }
  }, [active]);

  useEffect(() => {
    if (open) void load();
  }, [open, load, vaultRev]);

  const openPage = useCallback(
    async (path: string, edit = false) => {
      if (!active) return;
      if (dirty && !(await ask('Há mudanças não salvas nesta página. Sair sem salvar?', { ok: 'Sair sem salvar' }))) return;
      try {
        const r = (await session.request('vault.read', { ws: active, path })) as { text: string };
        setCurrent(path);
        setText(r.text);
        setSaved(r.text);
        setMode(edit ? 'edit' : 'read');
        setView('page');
      } catch (e) {
        session.say(`não consegui abrir ${path}: ${(e as Error).message}`);
      }
    },
    [active, dirty],
  );

  // Ao abrir o cofre (ou trocar de workspace): a página inicial é o índice.
  useEffect(() => {
    setCurrent(null);
    setText('');
    setSaved('');
  }, [active]);
  useEffect(() => {
    if (open && pages && current === null && pages.some((p) => p.path === 'index.md')) void openPage('index.md');
  }, [open, pages, current, openPage]);
  // Outra pessoa (um agente) mudou a página aberta e você não está editando: relê.
  useEffect(() => {
    if (!open || !current || dirty || !active) return;
    void session
      .request('vault.read', { ws: active, path: current })
      .then((r) => {
        const t = (r as { text: string }).text;
        setText(t);
        setSaved(t);
      })
      .catch(() => {});
  }, [vaultRev]);

  const save = async () => {
    if (!active || !current || !dirty) return;
    try {
      await session.request('vault.write', { ws: active, path: current, text });
      setSaved(text);
    } catch (e) {
      session.say(`não consegui salvar: ${(e as Error).message}`);
    }
  };

  const create = async (raw: string) => {
    setNaming(null);
    const name = raw.trim().replace(/\\/g, '/').replace(/\.md$/i, '');
    if (!name || !active) return;
    const path = `${name}.md`;
    if (pages?.some((p) => p.path.toLowerCase() === path.toLowerCase())) return openPage(path);
    try {
      await session.request('vault.write', { ws: active, path, text: `# ${pageName(path)}\n\n` });
      await load();
      await openPage(path, true);
    } catch (e) {
      session.say(`não consegui criar: ${(e as Error).message}`);
    }
  };

  const remove = async () => {
    if (!active || !current || current === 'index.md') return;
    if (!(await ask(`Apagar a página "${pageName(current)}" do cofre? Não dá para desfazer.`, { ok: 'Apagar' }))) return;
    try {
      await session.request('vault.remove', { ws: active, path: current });
      setCurrent(null);
      setSaved('');
      setText('');
      await load();
    } catch (e) {
      session.say(`não consegui apagar: ${(e as Error).message}`);
    }
  };

  const rename = async (to: string) => {
    if (!active || !current) return;
    const dest = `${to.trim().replace(/\\/g, '/').replace(/\.md$/i, '')}.md`;
    if (dest === current || dest === '.md') return;
    try {
      const r = (await session.request('vault.rename', { ws: active, path: current, to: dest })) as { page: VaultPage };
      setCurrent(r.page.path);
      await load();
    } catch (e) {
      session.say(`não consegui renomear: ${(e as Error).message}`);
    }
  };

  const paths = useMemo(() => (pages ?? []).map((p) => p.path), [pages]);
  // Clique num [[link]]: abre a página; se ela ainda não existe, cria (como o Obsidian).
  const onLink = (e: ReactMouseEvent) => {
    const a = (e.target as Element).closest?.('a.wikilink');
    if (!a) return;
    e.preventDefault();
    const target = a.getAttribute('data-target') ?? '';
    const to = resolveVaultLink(target, paths, current ?? undefined);
    if (to) void openPage(to);
    else void create(target);
  };

  const { props, body } = useMemo(() => splitFrontmatter(text), [text]);
  const html = useMemo(() => (mode === 'read' ? renderVaultMarkdown(body) : ''), [mode, body]);
  const backlinks = useMemo(() => (graph && current ? graph.links.filter((l) => l.to === current).map((l) => l.from) : []), [graph, current]);
  const outgoing = useMemo(() => (graph && current ? graph.links.filter((l) => l.from === current).map((l) => l.to) : []), [graph, current]);
  const titleOf = (path: string) => pages?.find((p) => p.path === path)?.title ?? pageName(path);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return pages ?? [];
    return (pages ?? []).filter((p) => `${p.title} ${p.summary} ${p.path}`.toLowerCase().includes(q));
  }, [pages, query]);
  const root = useMemo(() => tree(filtered), [filtered]);

  if (!open) return null;

  const toggle = (path: string) =>
    setClosed((c) => {
      const next = new Set(c);
      if (!next.delete(path)) next.add(path);
      return next;
    });
  const renderFolder = (f: Folder, depth: number): React.ReactNode => (
    <>
      {f.folders.map((sub) => {
        const shut = closed.has(sub.path) && !query;
        return (
          <div key={sub.path} className="vt-folder">
            <button type="button" className="vt-row vt-dir" style={{ paddingLeft: 8 + depth * 14 }} onClick={() => toggle(sub.path)} aria-expanded={!shut}>
              <span className={`vt-caret${shut ? '' : ' open'}`}>▸</span>
              {FOLDER_LABEL[sub.name] ?? sub.name}
            </button>
            {!shut && renderFolder(sub, depth + 1)}
          </div>
        );
      })}
      {f.pages.map((p) => (
        <button
          type="button"
          key={p.path}
          data-vault={p.path}
          className={`vt-row vt-page${p.path === current && view === 'page' ? ' active' : ''}`}
          style={{ paddingLeft: 22 + depth * 14 }}
          title={p.summary || p.path}
          onClick={() => void openPage(p.path)}
        >
          {p.path === 'index.md' ? 'Índice' : pageName(p.path)}
        </button>
      ))}
    </>
  );

  return (
    <div className="vault-app no-drag" role="dialog" aria-label={`Cofre de ${wsName}`}>
      <aside className="vault-side">
        <div className="vault-side-head">
          <span className="vault-title">
            <Icon name="vault" size={14} /> {wsName}
          </span>
          <button type="button" className="icon-btn" title="Nova página" aria-label="Nova página" onClick={() => setNaming('')}>
            <Icon name="plus" size={14} />
          </button>
          <button type="button" className={`icon-btn${view === 'graph' ? ' active' : ''}`} title="Grafo das páginas" aria-label="Grafo" onClick={() => setView(view === 'graph' ? 'page' : 'graph')}>
            <Icon name="graph" size={14} />
          </button>
        </div>
        <input className="vault-search" type="search" placeholder="Procurar…" aria-label="Procurar no cofre" value={query} onChange={(e) => setQuery(e.target.value)} />
        {naming !== null && (
          <input
            className="vault-search vault-new"
            autoFocus
            placeholder="nome da página (pasta/nome)"
            aria-label="Nome da nova página"
            value={naming}
            onChange={(e) => setNaming(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void create(naming);
              if (e.key === 'Escape') setNaming(null);
            }}
            onBlur={() => setNaming(null)}
          />
        )}
        <nav className="vault-tree nowheel" aria-label="Páginas do cofre">
          {!pages && <p className="md-empty">Lendo…</p>}
          {pages && filtered.length === 0 && <p className="md-empty">{query ? 'Nada encontrado.' : 'Vazio.'}</p>}
          {renderFolder(root, 0)}
        </nav>
        <div className="vault-side-foot">
          <button type="button" className="md-btn" onClick={() => active && void window.regente.vaultOpen(active, 'obsidian').then((m) => m && session.say(m))} title="Abre esta pasta no Obsidian (se estiver instalado)">
            Abrir no Obsidian
          </button>
          <button type="button" className="icon-btn" title="Mostrar a pasta" aria-label="Mostrar pasta" onClick={() => active && void window.regente.vaultOpen(active, 'folder').then((m) => m && session.say(m))}>
            <Icon name="folder" size={14} />
          </button>
        </div>
      </aside>

      <main className="vault-main">
        {view === 'graph' ? (
          <VaultGraphView graph={graph} current={current} onOpen={(p) => void openPage(p)} />
        ) : current ? (
          <>
            <div className="vault-bar">
              <input
                key={current}
                className="vault-crumb"
                aria-label="Nome da página"
                defaultValue={current.replace(/\.md$/, '')}
                disabled={current === 'index.md'}
                onBlur={(e) => void rename(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
              />
              {dirty && <span className="vault-dirty" title="Não salvo">●</span>}
              <div className="vault-modes" role="group" aria-label="Modo">
                <button type="button" className={mode === 'read' ? 'active' : ''} onClick={() => setMode('read')} disabled={current === 'index.md' && false}>
                  Ler
                </button>
                <button type="button" className={mode === 'edit' ? 'active' : ''} onClick={() => setMode('edit')} disabled={current === 'index.md'}>
                  Editar
                </button>
              </div>
              {mode === 'edit' && (
                <button type="button" className="md-btn primary" disabled={!dirty} onClick={() => void save()}>
                  Salvar
                </button>
              )}
              {current !== 'index.md' && (
                <button type="button" className="icon-btn" title="Apagar a página" aria-label="Apagar a página" onClick={() => void remove()}>
                  <Icon name="trash" size={14} />
                </button>
              )}
              <button type="button" className="icon-btn" title="Fechar o cofre" aria-label="Fechar o cofre" onClick={onClose}>
                <Icon name="close" size={14} />
              </button>
            </div>
            {mode === 'read' ? (
              <article className="vault-read nowheel" onClick={onLink}>
                {props.length > 0 && (
                  <dl className="vault-props">
                    {props.map(([k, v]) => (
                      <div key={k}>
                        <dt>{PROP_LABEL[k] ?? k}</dt>
                        <dd>{k === 'updated' ? fmtDate(v) : v}</dd>
                      </div>
                    ))}
                  </dl>
                )}
                <div className="vault-md" dangerouslySetInnerHTML={{ __html: html }} />
              </article>
            ) : (
              <textarea
                className="vault-edit nowheel"
                aria-label={`Texto de ${current}`}
                spellCheck={false}
                value={text}
                autoFocus
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
                    e.preventDefault();
                    void save();
                  }
                }}
              />
            )}
          </>
        ) : (
          <div className="vault-empty">
            <p>O cofre guarda a memória compartilhada dos agentes deste workspace: decisões, o que cada um aprendeu e o resumo das conversas.</p>
            <button type="button" className="icon-btn vault-empty-close" title="Fechar o cofre" aria-label="Fechar o cofre" onClick={onClose}>
              <Icon name="close" size={14} />
            </button>
          </div>
        )}
      </main>

      {view === 'page' && current && (
        <aside className="vault-links nowheel" aria-label="Links da página">
          <h4>Mencionado em</h4>
          {backlinks.length === 0 && <p className="md-empty">Nenhuma página cita esta.</p>}
          {backlinks.map((p) => (
            <button type="button" key={p} className="vt-row vt-page" onClick={() => void openPage(p)} title={p}>
              {titleOf(p)}
            </button>
          ))}
          <h4>Links desta página</h4>
          {outgoing.length === 0 && <p className="md-empty">Nenhum.</p>}
          {outgoing.map((p) => (
            <button type="button" key={p} className="vt-row vt-page" onClick={() => void openPage(p)} title={p}>
              {titleOf(p)}
            </button>
          ))}
          {graph && graph.missing.some((m) => m.from === current) && (
            <>
              <h4>Ainda não existem</h4>
              {graph.missing
                .filter((m) => m.from === current)
                .map((m) => (
                  <button type="button" key={m.target} className="vt-row vt-page vt-missing" onClick={() => void create(m.target)} title="Criar esta página">
                    {m.target}
                  </button>
                ))}
            </>
          )}
        </aside>
      )}
    </div>
  );
}

/**
 * Grafo das páginas (como o do Obsidian): cada página é um ponto, cada link uma linha; quem tem
 * mais ligações fica maior. Posições por uma simulação simples de forças, calculada uma vez.
 */
function VaultGraphView({ graph, current, onOpen }: { graph: VaultGraph | null; current: string | null; onOpen: (p: string) => void }) {
  const [hover, setHover] = useState<string | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const layout = useMemo(() => {
    if (!graph) return null;
    const n = graph.pages.length;
    const pos = new Map<string, { x: number; y: number; vx: number; vy: number }>();
    graph.pages.forEach((p, i) => {
      const a = (i / Math.max(1, n)) * Math.PI * 2;
      const r = 120 + (i % 7) * 18;
      pos.set(p.path, { x: Math.cos(a) * r, y: Math.sin(a) * r, vx: 0, vy: 0 });
    });
    const nodes = [...pos.values()];
    const keys = [...pos.keys()];
    for (let step = 0; step < 220; step++) {
      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const a = nodes[i]!;
          const b = nodes[j]!;
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const d2 = Math.max(dx * dx + dy * dy, 25);
          const f = 1800 / d2;
          const d = Math.sqrt(d2);
          a.vx += (dx / d) * f;
          a.vy += (dy / d) * f;
          b.vx -= (dx / d) * f;
          b.vy -= (dy / d) * f;
        }
      }
      for (const l of graph.links) {
        const a = pos.get(l.from);
        const b = pos.get(l.to);
        if (!a || !b) continue;
        // Mola com tamanho próprio: páginas ligadas ficam perto, mas sem encostar.
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.max(1, Math.sqrt(dx * dx + dy * dy));
        const f = (d - 160) * 0.04;
        a.vx += (dx / d) * f;
        a.vy += (dy / d) * f;
        b.vx -= (dx / d) * f;
        b.vy -= (dy / d) * f;
      }
      for (const p of nodes) {
        p.vx -= p.x * 0.01;
        p.vy -= p.y * 0.01;
        p.x += p.vx * 0.5;
        p.y += p.vy * 0.5;
        p.vx *= 0.6;
        p.vy *= 0.6;
      }
    }
    const xs = nodes.map((p) => p.x);
    const ys = nodes.map((p) => p.y);
    // Área mínima: com poucas páginas o grafo não vira um zoom gigante.
    const pad = 60;
    const cx = n ? (Math.min(...xs) + Math.max(...xs)) / 2 : 0;
    const cy = n ? (Math.min(...ys) + Math.max(...ys)) / 2 : 0;
    const w = Math.max(900, n ? Math.max(...xs) - Math.min(...xs) + pad * 2 : 0);
    const h = Math.max(560, n ? Math.max(...ys) - Math.min(...ys) + pad * 2 : 0);
    const view = `${cx - w / 2} ${cy - h / 2} ${w} ${h}`;
    const degree = new Map<string, number>();
    for (const l of graph.links) {
      degree.set(l.from, (degree.get(l.from) ?? 0) + 1);
      degree.set(l.to, (degree.get(l.to) ?? 0) + 1);
    }
    return { pos, keys, view, degree };
  }, [graph]);

  if (!graph || !layout) return <p className="md-empty">Lendo…</p>;
  if (!graph.pages.length) return <p className="md-empty vault-empty">Sem páginas ainda.</p>;
  const near = (p: string) => !hover || p === hover || graph.links.some((l) => (l.from === hover && l.to === p) || (l.to === hover && l.from === p));
  return (
    <div className="vault-graph" ref={box}>
      <svg viewBox={layout.view} preserveAspectRatio="xMidYMid meet" role="img" aria-label="Grafo das páginas do cofre">
        {graph.links.map((l, i) => {
          const a = layout.pos.get(l.from);
          const b = layout.pos.get(l.to);
          if (!a || !b) return null;
          const on = hover && (l.from === hover || l.to === hover);
          return <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} className={`vg-edge${on ? ' on' : ''}`} />;
        })}
        {graph.pages.map((p) => {
          const q = layout.pos.get(p.path)!;
          const r = 5 + Math.min(10, (layout.degree.get(p.path) ?? 0) * 1.5);
          return (
            <g
              key={p.path}
              className={`vg-node${p.path === current ? ' current' : ''}${near(p.path) ? '' : ' dim'}`}
              transform={`translate(${q.x} ${q.y})`}
              onMouseEnter={() => setHover(p.path)}
              onMouseLeave={() => setHover(null)}
              onClick={() => onOpen(p.path)}
              data-vault-node={p.path}
            >
              <circle r={r} />
              <text y={r + 13}>{p.title.length > 28 ? `${p.title.slice(0, 27)}…` : p.title}</text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
