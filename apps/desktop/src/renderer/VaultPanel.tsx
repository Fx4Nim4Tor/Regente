/**
 * Cofre do workspace (H32): as páginas de Markdown que os agentes usam como memória compartilhada
 * (decisões, memória de cada um, resumos das conversas). Ler, editar, procurar e abrir no Obsidian.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { VaultPage } from '@regente/protocol';
import { Icon } from './Icon.tsx';
import { session, useSession } from './session.ts';

const GROUP_LABEL: Record<string, string> = {
  '': 'Geral',
  decisoes: 'Decisões',
  conhecimento: 'Conhecimento',
  memoria: 'Memória dos agentes',
  conversas: 'Conversas',
};
const ORDER = ['', 'decisoes', 'conhecimento', 'memoria', 'conversas'];
const groupOf = (p: VaultPage) => (p.path.includes('/') ? p.path.split('/')[0]! : '');

export function VaultPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { active, vaultRev } = useSession('active', 'vaultRev');
  const [pages, setPages] = useState<VaultPage[] | null>(null);
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<{ path: string; text: string; saved: string } | null>(null);

  const load = useCallback(async () => {
    if (!active) return;
    try {
      const r = (await session.request('vault.list', { ws: active })) as { pages: VaultPage[] };
      setPages(r.pages);
    } catch (e) {
      session.say(`não consegui ler o cofre: ${(e as Error).message}`);
    }
  }, [active]);

  useEffect(() => {
    if (open) void load();
  }, [open, load, vaultRev]);
  useEffect(() => setEditing(null), [active]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = (pages ?? []).filter((p) => p.path !== 'index.md' && (!q || `${p.title} ${p.summary} ${p.path}`.toLowerCase().includes(q)));
    const groups = new Map<string, VaultPage[]>();
    for (const p of list) {
      const g = groupOf(p);
      if (!groups.has(g)) groups.set(g, []);
      groups.get(g)!.push(p);
    }
    return [...ORDER.filter((g) => groups.has(g)), ...[...groups.keys()].filter((g) => !ORDER.includes(g)).sort()].map((g) => ({ g, items: groups.get(g)! }));
  }, [pages, query]);

  if (!open) return null;

  const read = async (path: string) => {
    try {
      const r = (await session.request('vault.read', { ws: active, path })) as { text: string };
      setEditing({ path, text: r.text, saved: r.text });
    } catch (e) {
      session.say(`não consegui abrir ${path}: ${(e as Error).message}`);
    }
  };
  const save = async () => {
    if (!editing || editing.text === editing.saved) return;
    try {
      await session.request('vault.write', { ws: active, path: editing.path, text: editing.text });
      setEditing({ ...editing, saved: editing.text });
    } catch (e) {
      session.say(`não consegui salvar: ${(e as Error).message}`);
    }
  };
  const newPage = async () => {
    const path = `conhecimento/nota-${new Date().toISOString().slice(0, 10)}.md`;
    setEditing({ path, text: '# Nova página\n\n', saved: '' });
  };
  const openOut = async (how: 'obsidian' | 'folder') => {
    if (!active) return;
    const err = await window.regente.vaultOpen(active, how);
    if (err) session.say(err);
  };

  return (
    <aside className="md-panel vault-panel no-drag open" aria-label="Cofre do workspace">
      <div className="md-head">
        <Icon name="vault" size={16} />
        <h2>Cofre do workspace</h2>
        <button type="button" className="icon-btn" title="Fechar" aria-label="Fechar o cofre" onClick={onClose}>
          <Icon name="close" size={14} />
        </button>
      </div>

      {editing ? (
        <div className="md-editor">
          <div className="md-editor-head">
            <button type="button" className="icon-btn" title="Voltar à lista" aria-label="Voltar" onClick={() => setEditing(null)}>
              <Icon name="back" size={14} />
            </button>
            <input
              className="md-editor-name vault-path"
              aria-label="Caminho da página"
              value={editing.path}
              disabled={editing.saved !== ''}
              onChange={(e) => setEditing({ ...editing, path: e.target.value })}
            />
            <button type="button" className="md-btn primary" disabled={editing.text === editing.saved} onClick={() => void save()}>
              Salvar
            </button>
          </div>
          <textarea
            className="md-text nowheel"
            aria-label={`Texto de ${editing.path}`}
            spellCheck={false}
            value={editing.text}
            onChange={(e) => setEditing({ ...editing, text: e.target.value })}
            onKeyDown={(e) => {
              if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
                e.preventDefault();
                void save();
              }
            }}
          />
        </div>
      ) : (
        <>
          <div className="vault-tools">
            <input className="vault-search" type="search" placeholder="Procurar no cofre" aria-label="Procurar no cofre" value={query} onChange={(e) => setQuery(e.target.value)} />
            <button type="button" className="md-btn" onClick={() => void newPage()}>
              Nova página
            </button>
          </div>
          <div className="md-scroll nowheel">
            {!pages && <p className="md-empty">Lendo…</p>}
            {pages && shown.length === 0 && (
              <p className="md-empty">
                {query ? 'Nada encontrado.' : 'Vazio por enquanto. Os agentes guardam aqui decisões, o que aprenderam e o resumo das conversas.'}
              </p>
            )}
            {shown.map(({ g, items }) => (
              <section key={g} className="md-group">
                <h3>{GROUP_LABEL[g] ?? g}</h3>
                {items.map((p) => (
                  <div key={p.path} className="md-item" data-vault={p.path}>
                    <button type="button" className="md-open" title={`${p.path}\nClique para ler e editar`} onClick={() => void read(p.path)}>
                      <span className="md-name">{p.title}</span>
                      <span className="md-meta">
                        {p.summary || p.path}
                        {p.author ? ` · ${p.author}` : ''}
                      </span>
                    </button>
                  </div>
                ))}
              </section>
            ))}
          </div>
          <div className="vault-foot">
            <button type="button" className="md-btn" onClick={() => void openOut('obsidian')} title="Abre a pasta do cofre no Obsidian (se estiver instalado)">
              Abrir no Obsidian
            </button>
            <button type="button" className="md-btn" onClick={() => void openOut('folder')}>
              Mostrar pasta
            </button>
          </div>
        </>
      )}
    </aside>
  );
}
