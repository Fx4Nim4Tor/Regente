/**
 * MDs de um agente (H18): painel à direita com os arquivos de memória que o Claude dele carrega,
 * na ordem em que carrega, com o peso de cada um em tokens. Dá para ler e editar ali, criar MDs só
 * deste agente, importar um `.md` e tirar: o do agente é apagado; o global/do projeto sai só dele.
 *
 * Também o "Contexto": a partir de quantos % o agente compacta sozinho. Mudanças nos MDs (e no
 * limiar, para o Claude) valem ao "Aplicar", que reinicia o agente mantendo a conversa.
 */
import { useCallback, useEffect, useState } from 'react';
import type { NodeUsage } from '@regente/protocol';
import { Icon } from './Icon.tsx';
import { toggleMdPanel, useMdPanel } from './md-store.ts';
import { session, useSession } from './session.ts';
import { ask } from './Confirm.tsx';

type Scope = 'global' | 'global-rule' | 'project' | 'project-local' | 'project-rule' | 'agent' | 'import';
type Entry = { path: string; scope: Scope; excluded: boolean; lazy: boolean; bytes: number; tokens: number; remove: 'delete' | 'exclude' };
type Info = { entries: Entry[]; autoCompactPct: number | null; usage: NodeUsage | null };

const GROUPS: Array<{ title: string; scopes: Scope[] }> = [
  { title: 'Global (todos os seus projetos)', scopes: ['global', 'global-rule'] },
  { title: 'Projeto (pasta do agente e as de cima)', scopes: ['project', 'project-local', 'project-rule', 'import'] },
  { title: 'Só deste agente', scopes: ['agent'] },
];
const SCOPE_LABEL: Record<Scope, string> = {
  global: 'global',
  'global-rule': 'regra global',
  project: 'projeto',
  'project-local': 'só seu (local)',
  'project-rule': 'regra do projeto',
  agent: 'do agente',
  import: 'importado (@)',
};
const PCTS = [30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95];

const fileName = (p: string) => p.split(/[\\/]/).pop() ?? p;
/** As duas últimas pastas do caminho (para diferenciar arquivos com o mesmo nome). */
const folderOf = (p: string) => p.split(/[\\/]/).slice(-3, -1).join('/');
const fmt = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(n >= 10_000 ? 0 : 1)}k` : String(n));

export function MdPanel() {
  const node = useMdPanel();
  const s = useSession();
  const agent = node ? s.nodes.find((n) => n.id === node) : undefined;
  const [info, setInfo] = useState<Info | null>(null);
  const [editing, setEditing] = useState<{ path: string; text: string; saved: string } | null>(null);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [naming, setNaming] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!node) return;
    try {
      setInfo((await session.request('node.md.list', { node })) as Info);
    } catch (e) {
      session.say(`não consegui ler os MDs: ${(e as Error).message}`);
    }
  }, [node]);

  useEffect(() => {
    setInfo(null);
    setEditing(null);
    setDirty(false);
    void load();
  }, [load]);

  // O agente saiu do canvas: fecha. (Ao "Aplicar", ele some por um instante e volta com o mesmo id.)
  useEffect(() => {
    if (!node || agent) return undefined;
    const t = setTimeout(() => toggleMdPanel(null), 5000);
    return () => clearTimeout(t);
  }, [node, agent]);

  if (!node || !agent) return <aside className={`md-panel no-drag${node ? ' open' : ''}`} aria-hidden="true" inert />;

  const run = async (fn: () => Promise<unknown>, changes = true) => {
    try {
      await fn();
      if (changes) setDirty(true);
      await load();
    } catch (e) {
      session.say((e as Error).message);
    }
  };
  const open = async (path: string) => {
    try {
      const { text } = (await session.request('node.md.read', { node, path })) as { text: string };
      setEditing({ path, text, saved: text });
    } catch (e) {
      session.say(`não consegui abrir: ${(e as Error).message}`);
    }
  };
  const save = () => {
    if (!editing) return;
    const { path, text } = editing;
    void run(async () => {
      await session.request('node.md.write', { node, path, text });
      setEditing((e) => (e ? { ...e, saved: text } : e));
    });
  };
  const create = async (name: string) => {
    setNaming(null);
    if (!name.trim()) return;
    await run(async () => {
      const { path } = (await session.request('node.md.add', { node, name: name.trim(), text: '' })) as { path: string };
      await open(path);
    });
  };
  const importMd = async () => {
    const files = (await window.regente.pickFiles()).filter((f) => f.toLowerCase().endsWith('.md'));
    for (const f of files) await run(() => session.request('node.md.add', { node, name: fileName(f), from: f }));
  };
  const remove = async (e: Entry) => {
    const msg =
      e.remove === 'delete'
        ? `Apagar "${fileName(e.path)}"? Ele é só deste agente.`
        : `Tirar "${fileName(e.path)}" só deste agente? O arquivo continua no disco e nos outros agentes.`;
    if (!(await ask(msg))) return;
    if (editing?.path === e.path) setEditing(null);
    await run(() => session.request('node.md.remove', { node, path: e.path }));
  };
  const apply = async () => {
    setBusy(true);
    try {
      await session.request('node.restart', { node });
      setDirty(false);
      await load();
    } catch (e) {
      session.say(`não consegui reiniciar: ${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  };

  const loaded = info?.entries.filter((e) => !e.excluded && !e.lazy) ?? [];
  const total = loaded.reduce((n, e) => n + e.tokens, 0);
  const usagePct = info?.usage ? Math.round((info.usage.context / info.usage.limit) * 100) : null;

  return (
    <aside className="md-panel no-drag open" aria-label={`MDs de ${agent.name}`}>
      <div className="md-head">
        <Icon name="doc" size={16} />
        <h2>
          MDs de <b>{agent.name}</b>
        </h2>
        <span className="md-total" title="Tokens que os MDs carregados ocupam em toda conversa deste agente (estimativa)">
          ≈{fmt(total)} tokens
        </span>
        <button type="button" className="icon-btn" title="Fechar" aria-label="Fechar os MDs" onClick={() => toggleMdPanel(null)}>
          <Icon name="close" size={14} />
        </button>
      </div>

      {editing ? (
        <div className="md-editor">
          <div className="md-editor-head">
            <button type="button" className="icon-btn" title="Voltar à lista" aria-label="Voltar" onClick={() => setEditing(null)}>
              <Icon name="back" size={14} />
            </button>
            <span className="md-editor-name" title={editing.path}>
              {fileName(editing.path)}
            </span>
            <button type="button" className="md-btn primary" disabled={editing.text === editing.saved} onClick={save}>
              Salvar
            </button>
          </div>
          <textarea
            className="md-text nowheel"
            aria-label={`Texto de ${fileName(editing.path)}`}
            spellCheck={false}
            value={editing.text}
            onChange={(e) => setEditing({ ...editing, text: e.target.value })}
            onKeyDown={(e) => {
              if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
                e.preventDefault();
                save();
              }
            }}
          />
        </div>
      ) : (
        <div className="md-scroll nowheel">
          {!info && <p className="md-empty">Lendo…</p>}
          {info &&
            GROUPS.map((g) => {
              const items = info.entries.filter((e) => g.scopes.includes(e.scope));
              return (
                <section key={g.title} className="md-group">
                  <h3>{g.title}</h3>
                  {items.length === 0 && <p className="md-empty">Nenhum.</p>}
                  {items.map((e) => (
                    <div key={e.path} className={`md-item${e.excluded ? ' excluded' : ''}`} data-md={fileName(e.path)} data-scope={e.scope}>
                      <button type="button" className="md-open" title={`${e.path}\nClique para ler e editar`} onClick={() => void open(e.path)}>
                        <span className="md-name">{fileName(e.path)}</span>
                        <span className="md-meta">
                          {SCOPE_LABEL[e.scope]} · …/{folderOf(e.path)}
                          {e.lazy ? ' · só ao mexer nos arquivos dela' : ''}
                          {e.excluded ? ' · tirado deste agente' : ''}
                        </span>
                      </button>
                      <span className="md-tokens" title="Tokens (estimativa)">
                        {fmt(e.tokens)}
                      </span>
                      {e.excluded ? (
                        <button type="button" className="icon-btn" title="Voltar a carregar neste agente" aria-label={`Incluir ${fileName(e.path)}`} onClick={() => void run(() => session.request('node.md.include', { node, path: e.path }))}>
                          <Icon name="plus" size={13} />
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="icon-btn"
                          title={e.remove === 'delete' ? 'Apagar este MD do agente' : 'Tirar só deste agente (o arquivo fica)'}
                          aria-label={`Remover ${fileName(e.path)}`}
                          onClick={() => void remove(e)}
                        >
                          <Icon name="close" size={13} />
                        </button>
                      )}
                    </div>
                  ))}
                </section>
              );
            })}
          <div className="md-actions">
            {naming !== null ? (
              <form
                className="md-new"
                onSubmit={(e) => {
                  e.preventDefault();
                  void create(naming);
                }}
              >
                <input autoFocus aria-label="Nome do MD novo" placeholder="nome do MD" value={naming} maxLength={80} onChange={(e) => setNaming(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && setNaming(null)} />
                <button type="submit" className="md-btn primary">
                  Criar
                </button>
              </form>
            ) : (
              <button type="button" className="md-btn" onClick={() => setNaming('')}>
                <Icon name="plus" size={13} /> Novo MD
              </button>
            )}
            <button type="button" className="md-btn" onClick={() => void importMd()}>
              <Icon name="clip" size={13} /> Importar .md
            </button>
          </div>

          <section className="md-group md-context">
            <h3>Contexto</h3>
            <label className="md-compact">
              Compactar sozinho quando o contexto chegar a
              <select
                aria-label="Compactar sozinho a partir de"
                value={info?.autoCompactPct ?? 'off'}
                onChange={(e) => {
                  const pct = e.target.value === 'off' ? null : Number(e.target.value);
                  void run(() => session.request('node.autocompact', { node, pct }));
                }}
              >
                {PCTS.map((p) => (
                  <option key={p} value={p}>
                    {p}%
                  </option>
                ))}
                <option value="off">Desligado</option>
              </select>
            </label>
            <p className="md-hint">
              {usagePct !== null && info?.usage ? `Agora: ${usagePct}% de ${fmt(info.usage.limit)} tokens. ` : ''}O Regente manda <code>/compact</code> quando o agente está parado, guardando decisões, tarefas abertas e
              combinados; o próprio Claude também compacta nesse ponto depois de aplicar.
            </p>
          </section>
        </div>
      )}

      {dirty && (
        <div className="md-apply" role="status">
          <span>As mudanças valem quando o agente reiniciar.</span>
          <button type="button" className="md-btn primary" disabled={busy} onClick={() => void apply()} title="Reinicia o agente mantendo a mesma conversa">
            {busy ? 'Aplicando…' : 'Aplicar'}
          </button>
        </div>
      )}
    </aside>
  );
}
