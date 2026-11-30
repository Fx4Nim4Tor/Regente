import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { dirname, join, posix, relative, sep } from 'node:path';
import { VAULT_PAGE_MAX, resolveVaultLink, vaultLinkTargets, type VaultGraph, type VaultHit, type VaultPage } from '@regente/protocol';
import { atomicWrite } from '@regente/storage';

/**
 * Cofre do workspace (H32): uma pasta de Markdown compatível com o Obsidian
 * (`~/.regente/workspaces/<ws>/vault/`), com a memória compartilhada dos agentes. Cada página tem
 * um cabeçalho (frontmatter) com título, autor, data e um resumo de uma linha; o `index.md` (feito
 * pelo daemon) lista tudo com esses resumos, para o agente abrir só a página certa em vez de reler
 * o projeto ou repetir perguntas.
 *
 *   index.md                  feito pelo daemon (só leitura para os agentes)
 *   projeto.md                escopo e visão
 *   decisoes/AAAA-MM-DD-x.md  decisões curtas
 *   memoria/<agente>.md       o que cada agente aprendeu (até 8 KB)
 *   conversas/AAAA-MM/*.md    resumos das conversas
 *   conhecimento/*.md         achados reutilizáveis
 */

export const VAULT_MEMORY_MAX = 8 * 1024;
/** Resumos de conversa mais velhos que isto viram uma linha no arquivo do ano. */
export const VAULT_CONVERSATION_DAYS = 90;
const INDEX = 'index.md';
const RECENT_CONVERSATIONS = 20;

export class VaultError extends Error {
  readonly reason: 'invalid' | 'not_found' | 'read_only' | 'too_long';
  constructor(message: string, reason: 'invalid' | 'not_found' | 'read_only' | 'too_long') {
    super(message);
    this.reason = reason;
  }
}

/** Nota do canvas que o índice aponta (ela continua em `notes/<id>.md`, fora do cofre). */
export interface VaultCanvasNote {
  id: string;
  title: string;
}

interface Parsed {
  meta: Record<string, string>;
  body: string;
}

/** Cabeçalho simples `chave: valor` entre `---`. */
export function parseFrontmatter(text: string): Parsed {
  const t = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(t);
  if (!m) return { meta: {}, body: t };
  const meta: Record<string, string> = {};
  for (const line of m[1]!.split(/\r?\n/)) {
    const kv = /^([A-Za-z_][\w-]*):\s*(.*)$/.exec(line);
    if (kv) meta[kv[1]!.toLowerCase()] = kv[2]!.trim().replace(/^"(.*)"$/, '$1');
  }
  return { meta, body: t.slice(m[0].length) };
}

const oneLine = (s: string, n: number) => {
  const t = s.replace(/\s+/g, ' ').trim();
  return t.length > n ? `${t.slice(0, n - 1)}…` : t;
};
const quote = (s: string) => (/[:#"'[\]{}]|^\s|\s$/.test(s) ? JSON.stringify(s) : s);

/** Título: o do cabeçalho, o primeiro `# ` ou o nome do arquivo. */
function titleOf(meta: Record<string, string>, body: string, path: string): string {
  if (meta['title']) return meta['title'];
  const h = /^#\s+(.+)$/m.exec(body);
  if (h) return oneLine(h[1]!, 120);
  return posix.basename(path, '.md');
}

/** Resumo: o do cabeçalho ou a primeira linha de texto que não é título. */
function summaryOf(meta: Record<string, string>, body: string): string {
  if (meta['summary']) return oneLine(meta['summary'], 200);
  for (const line of body.split(/\r?\n/)) {
    const l = line.trim();
    if (!l || l.startsWith('#') || l === '---') continue;
    return oneLine(plain(l.replace(/^[-*>]\s*/, '')), 200);
  }
  return '';
}

/** Texto sem a marcação: `[[pág|texto]]` → texto, `[texto](x)` → texto, sem `**`/`` ` ``. */
function plain(s: string): string {
  return s
    .replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, '$2')
    .replace(/\[\[([^\]]+)\]\]/g, '$1')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[*_`]+/g, '');
}

export class VaultStore {
  readonly dir: string;
  readonly #notes: () => VaultCanvasNote[];
  readonly #now: () => Date;
  readonly #onChange: () => void;

  /** `notes`: as notas do canvas, para o índice apontar para elas; `onChange`: uma página mudou. */
  constructor(dir: string, opts: { notes?: () => VaultCanvasNote[]; now?: () => Date; onChange?: () => void } = {}) {
    this.dir = dir;
    this.#notes = opts.notes ?? (() => []);
    this.#now = opts.now ?? (() => new Date());
    this.#onChange = opts.onChange ?? (() => {});
  }

  /** Cria a pasta (com `.obsidian/`, para o Obsidian abrir como cofre) e o índice. */
  ensure(): void {
    if (existsSync(join(this.dir, INDEX))) return;
    mkdirSync(join(this.dir, '.obsidian'), { recursive: true });
    this.reindex();
  }

  /** Caminho seguro dentro do cofre; só `.md`, sem `..` nem pastas escondidas. */
  resolve(path: string): { rel: string; abs: string } {
    const rel = posix.normalize(path.trim().replace(/\\/g, '/').replace(/^\.?\//, ''));
    if (!rel.endsWith('.md')) throw new VaultError(`só páginas .md: ${path}`, 'invalid');
    if (rel.startsWith('/') || rel.includes(':') || rel.split('/').some((s) => s === '..' || s === '' || s.startsWith('.'))) throw new VaultError(`caminho fora do cofre: ${path}`, 'invalid');
    return { rel, abs: join(this.dir, ...rel.split('/')) };
  }

  #page(rel: string, abs: string, text?: string): VaultPage {
    const t = text ?? readFileSync(abs, 'utf8');
    const { meta, body } = parseFrontmatter(t);
    let updated = meta['updated'] ?? '';
    if (!updated) {
      try {
        updated = statSync(abs).mtime.toISOString();
      } catch {
        updated = '';
      }
    }
    return { path: rel, title: titleOf(meta, body, rel), summary: summaryOf(meta, body), updated, author: meta['author'] ?? null, bytes: Buffer.byteLength(t) };
  }

  /** Todas as páginas (ou as de uma pasta), da mais nova para a mais velha. */
  list(dir?: string): VaultPage[] {
    this.ensure();
    const out: VaultPage[] = [];
    const prefix = dir ? posix.normalize(dir.replace(/\\/g, '/')).replace(/\/$/, '') : '';
    if (prefix.split('/').some((s) => s === '..' || s.startsWith('.'))) throw new VaultError(`pasta fora do cofre: ${dir}`, 'invalid');
    const walk = (abs: string) => {
      let names: string[];
      try {
        names = readdirSync(abs);
      } catch {
        return;
      }
      for (const n of names) {
        if (n.startsWith('.')) continue;
        const p = join(abs, n);
        let st;
        try {
          st = statSync(p);
        } catch {
          continue;
        }
        if (st.isDirectory()) walk(p);
        else if (n.endsWith('.md')) {
          const rel = relative(this.dir, p).split(sep).join('/');
          if (!prefix || rel === prefix || rel.startsWith(`${prefix}/`)) {
            try {
              out.push(this.#page(rel, p));
            } catch {
              // ilegível: fica de fora
            }
          }
        }
      }
    };
    walk(this.dir);
    return out.sort((a, b) => b.updated.localeCompare(a.updated) || a.path.localeCompare(b.path));
  }

  read(path: string): { page: VaultPage; text: string } {
    this.ensure();
    const { rel, abs } = this.resolve(path);
    let text: string;
    try {
      text = readFileSync(abs, 'utf8');
    } catch {
      throw new VaultError(`página inexistente: ${rel} (veja regente vault list)`, 'not_found');
    }
    return { page: this.#page(rel, abs, text), text };
  }

  /**
   * Grava (ou acrescenta) uma página. O cabeçalho é mantido/criado com o autor e a data; o
   * índice é refeito. Passou do limite: erro pedindo para resumir.
   */
  write(path: string, text: string, opts: { mode?: 'replace' | 'append'; author?: string | null } = {}): VaultPage {
    this.ensure();
    const { rel, abs } = this.resolve(path);
    if (rel === INDEX) throw new VaultError('o index.md é feito pelo Regente; escreva em outra página', 'read_only');
    let old = '';
    try {
      old = readFileSync(abs, 'utf8');
    } catch {
      // página nova
    }
    const prev = parseFrontmatter(old);
    const next = parseFrontmatter(text);
    const body = opts.mode === 'append' && old ? `${prev.body.replace(/\s+$/, '')}\n${next.body.replace(/^\s+/, '')}` : next.body;
    const meta: Record<string, string> = { ...prev.meta, ...next.meta };
    // Página reescrita sem título no cabeçalho: o título vem do novo `# ` (não fica o antigo).
    if (opts.mode !== 'append' && !next.meta['title']) delete meta['title'];
    meta['title'] = titleOf(meta, body, rel);
    if (!next.meta['summary'] && !(opts.mode === 'append' && prev.meta['summary'])) meta['summary'] = summaryOf({}, body);
    if (opts.author) meta['author'] = opts.author;
    meta['updated'] = this.#now().toISOString();
    const order = ['title', 'summary', 'author', 'updated', 'tags'];
    const keys = [...order.filter((k) => meta[k] !== undefined && meta[k] !== ''), ...Object.keys(meta).filter((k) => !order.includes(k))];
    const full = `---\n${keys.map((k) => `${k}: ${quote(meta[k]!)}`).join('\n')}\n---\n${body.replace(/^\n+/, '')}${body.endsWith('\n') ? '' : '\n'}`;
    const max = rel.startsWith('memoria/') ? VAULT_MEMORY_MAX : VAULT_PAGE_MAX;
    if (Buffer.byteLength(full) > max) throw new VaultError(`a página passaria de ${Math.round(max / 1024)} KB: resuma (regente vault write ${rel} com o texto enxuto)`, 'too_long');
    mkdirSync(dirname(abs), { recursive: true });
    atomicWrite(abs, full);
    this.reindex();
    this.#onChange();
    return this.#page(rel, abs, full);
  }

  remove(path: string): void {
    const { rel, abs } = this.resolve(path);
    if (rel === INDEX) throw new VaultError('o index.md é feito pelo Regente', 'read_only');
    rmSync(abs, { force: true });
    this.reindex();
    this.#onChange();
  }

  /**
   * Muda o nome ou a pasta de uma página e atualiza os `[[links]]` das outras páginas que
   * apontavam para ela (como o Obsidian faz).
   */
  rename(path: string, to: string): VaultPage {
    const from = this.resolve(path);
    const dest = this.resolve(to);
    if (from.rel === INDEX || dest.rel === INDEX) throw new VaultError('o index.md é feito pelo Regente', 'read_only');
    if (from.rel === dest.rel) return this.read(from.rel).page;
    if (existsSync(dest.abs)) throw new VaultError(`já existe ${dest.rel}`, 'invalid');
    let text: string;
    try {
      text = readFileSync(from.abs, 'utf8');
    } catch {
      throw new VaultError(`página inexistente: ${from.rel}`, 'not_found');
    }
    const paths = this.list0().map((p) => p.path);
    const newName = dest.rel.replace(/\.md$/, '');
    mkdirSync(dirname(dest.abs), { recursive: true });
    atomicWrite(dest.abs, text);
    rmSync(from.abs, { force: true });
    // Quem citava a página antiga passa a citar a nova (pelo caminho, que não fica ambíguo).
    for (const p of paths) {
      if (p === INDEX || p === from.rel) continue;
      const abs = this.resolve(p).abs;
      let t: string;
      try {
        t = readFileSync(abs, 'utf8');
      } catch {
        continue;
      }
      const next = t.replace(/\[\[([^\]|#\n]+)((?:#[^\]|\n]*)?(?:\|[^\]\n]*)?)\]\]/g, (all, target: string, rest: string) =>
        resolveVaultLink(target, paths, p) === from.rel ? `[[${newName}${rest}]]` : all,
      );
      if (next !== t) atomicWrite(abs, next);
    }
    this.reindex();
    this.#onChange();
    return this.#page(dest.rel, dest.abs);
  }

  /** Páginas e links entre elas (o grafo e o "mencionado em" da janela). */
  graph(): VaultGraph {
    const pages = this.list0().filter((p) => p.path !== INDEX);
    const paths = pages.map((p) => p.path);
    const links: VaultGraph['links'] = [];
    const missing: VaultGraph['missing'] = [];
    const seen = new Set<string>();
    for (const p of pages) {
      let body: string;
      try {
        body = parseFrontmatter(readFileSync(this.resolve(p.path).abs, 'utf8')).body;
      } catch {
        continue;
      }
      for (const target of vaultLinkTargets(body)) {
        const to = resolveVaultLink(target, paths, p.path);
        if (!to) missing.push({ from: p.path, target });
        else if (to !== p.path && !seen.has(`${p.path}>${to}`)) {
          seen.add(`${p.path}>${to}`);
          links.push({ from: p.path, to });
        }
      }
    }
    return { pages: pages.map((p) => ({ path: p.path, title: p.title })), links, missing };
  }

  /** Busca por palavras (sem IA): título vale mais que resumo, que vale mais que o texto. */
  search(query: string, limit = 10): VaultHit[] {
    const words = query
      .toLowerCase()
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
      .split(/[^\p{L}\p{N}_-]+/u)
      .filter((w) => w.length > 1);
    if (!words.length) return [];
    const fold = (s: string) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
    const hits: VaultHit[] = [];
    for (const p of this.list()) {
      if (p.path === INDEX) continue;
      let text: string;
      try {
        text = readFileSync(this.resolve(p.path).abs, 'utf8');
      } catch {
        continue;
      }
      const body = parseFrontmatter(text).body;
      const t = fold(p.title);
      const s = fold(p.summary);
      const b = fold(body);
      let score = 0;
      for (const w of words) {
        if (t.includes(w)) score += 5;
        if (s.includes(w)) score += 3;
        if (fold(p.path).includes(w)) score += 2;
        let i = b.indexOf(w);
        let n = 0;
        while (i >= 0 && n < 5) {
          n++;
          i = b.indexOf(w, i + w.length);
        }
        score += n;
      }
      if (!score) continue;
      const line = body.split(/\r?\n/).find((l) => words.some((w) => fold(l).includes(w))) ?? p.summary;
      hits.push({ path: p.path, title: p.title, summary: p.summary, line: oneLine(line, 200), score });
    }
    return hits.sort((a, b) => b.score - a.score || a.path.localeCompare(b.path)).slice(0, limit);
  }

  /** Refaz o `index.md`: cada página com o resumo, por pasta; só as conversas mais recentes. */
  reindex(): void {
    mkdirSync(this.dir, { recursive: true });
    const pages = this.list0();
    const groups = new Map<string, VaultPage[]>();
    for (const p of pages) {
      if (p.path === INDEX) continue;
      const g = p.path.includes('/') ? p.path.split('/')[0]! : '';
      if (!groups.has(g)) groups.set(g, []);
      groups.get(g)!.push(p);
    }
    const label: Record<string, string> = { '': 'Geral', decisoes: 'Decisões', memoria: 'Memória dos agentes', conversas: 'Conversas recentes', conhecimento: 'Conhecimento' };
    const order = ['', 'decisoes', 'conhecimento', 'memoria', 'conversas'];
    const names = [...order.filter((g) => groups.has(g)), ...[...groups.keys()].filter((g) => !order.includes(g)).sort()];
    const link = (p: VaultPage) => `- [[${p.path.replace(/\.md$/, '')}|${p.title}]]${p.summary ? ` — ${p.summary}` : ''}`;
    const lines = [
      '---',
      'title: Índice do cofre',
      'summary: Mapa das páginas do cofre deste workspace (feito pelo Regente).',
      `updated: ${this.#now().toISOString()}`,
      '---',
      '# Índice do cofre',
      '',
      'Leia só a página que precisa (`regente vault read <página>`); procure com `regente vault search <palavras>`.',
    ];
    for (const g of names) {
      let list = groups.get(g)!;
      if (g === 'conversas') list = list.filter((p) => !/arquivo-\d{4}\.md$/.test(p.path)).slice(0, RECENT_CONVERSATIONS);
      if (!list.length) continue;
      lines.push('', `## ${label[g] ?? g}`, ...list.map(link));
    }
    const notes = this.#notes();
    if (notes.length) lines.push('', '## Notas do canvas', ...notes.map((n) => `- [${n.title}](../notes/${n.id}.md)`));
    atomicWrite(join(this.dir, INDEX), `${lines.join('\n')}\n`);
  }

  /** `list` sem criar o índice (usado pelo próprio `reindex`). */
  private list0(): VaultPage[] {
    if (!existsSync(this.dir)) return [];
    const saved = existsSync(join(this.dir, INDEX));
    if (!saved) mkdirSync(join(this.dir, '.obsidian'), { recursive: true });
    const out: VaultPage[] = [];
    const walk = (abs: string) => {
      for (const n of readdirSync(abs)) {
        if (n.startsWith('.')) continue;
        const p = join(abs, n);
        const st = statSync(p);
        if (st.isDirectory()) walk(p);
        else if (n.endsWith('.md')) {
          try {
            out.push(this.#page(relative(this.dir, p).split(sep).join('/'), p));
          } catch {
            // ilegível
          }
        }
      }
    };
    walk(this.dir);
    return out.sort((a, b) => b.updated.localeCompare(a.updated) || a.path.localeCompare(b.path));
  }

  /**
   * Para injetar no começo de um agente: o topo do índice (títulos e resumos) e a memória dele,
   * cortados para caber em ~3 KB. Vazio: nada a injetar.
   */
  digest(agent: string, maxBytes = 3000): string {
    const pages = this.list0().filter((p) => p.path !== INDEX && !p.path.startsWith('conversas/'));
    const mem = `memoria/${slug(agent)}.md`;
    let memory = '';
    try {
      memory = parseFrontmatter(readFileSync(this.resolve(mem).abs, 'utf8')).body.trim();
    } catch {
      // sem memória ainda
    }
    if (!pages.length && !memory) return '';
    const parts = ['# Cofre do workspace (memória compartilhada)', '', `Páginas (leia só a que precisar com \`regente vault read <página>\`; procure com \`regente vault search\`):`];
    for (const p of pages.slice(0, 30)) parts.push(`- ${p.path}${p.summary ? ` — ${p.summary}` : ''}`);
    if (memory) parts.push('', `## Sua memória (${mem})`, memory.length > 1500 ? `…${memory.slice(-1500)}` : memory);
    let out = parts.join('\n');
    while (Buffer.byteLength(out) > maxBytes && out.includes('\n')) out = out.slice(0, out.lastIndexOf('\n'));
    return `${out}\n`;
  }

  /** Resumo de uma conversa (`conversas/AAAA-MM/<conversa>.md`); `text` é o corpo já pronto. */
  saveConversation(thread: string, at: Date, title: string, text: string): VaultPage {
    const month = at.toISOString().slice(0, 7);
    return this.write(`conversas/${month}/${slug(thread)}.md`, `---\ntitle: ${quote(title)}\n---\n${text}`, { author: 'Regente' });
  }

  /**
   * Resumos com mais de 90 dias viram uma linha em `conversas/arquivo-AAAA.md` (o índice e a busca
   * ficam leves). Devolve quantos foram arquivados.
   */
  prune(days = VAULT_CONVERSATION_DAYS): number {
    const limit = this.#now().getTime() - days * 86_400_000;
    const old = this.list('conversas').filter((p) => !/arquivo-\d{4}\.md$/.test(p.path) && Date.parse(p.updated) < limit);
    if (!old.length) return 0;
    const byYear = new Map<string, string[]>();
    for (const p of old) {
      const y = (p.updated || '').slice(0, 4) || 'antigo';
      if (!byYear.has(y)) byYear.set(y, []);
      byYear.get(y)!.push(`- ${p.updated.slice(0, 10)} ${p.title}${p.summary ? ` — ${p.summary}` : ''}`);
    }
    for (const [y, lines] of byYear) {
      const path = `conversas/arquivo-${y}.md`;
      let body: string;
      try {
        body = parseFrontmatter(readFileSync(this.resolve(path).abs, 'utf8')).body.trim();
      } catch {
        body = `# Conversas arquivadas de ${y}`;
      }
      const all = `${body}\n${lines.join('\n')}`;
      // O arquivo do ano também tem limite: guarda as linhas mais novas.
      const trimmed = Buffer.byteLength(all) > VAULT_PAGE_MAX - 512 ? all.slice(-(VAULT_PAGE_MAX - 1024)) : all;
      this.write(path, `---\ntitle: ${quote(`Conversas arquivadas de ${y}`)}\nsummary: ${quote('Uma linha por conversa antiga.')}\n---\n${trimmed}\n`, { author: 'Regente' });
    }
    for (const p of old) rmSync(this.resolve(p.path).abs, { force: true });
    this.reindex();
    this.#onChange();
    return old.length;
  }
}

/** Nome de arquivo seguro a partir de um nome de agente ou id. */
export function slug(s: string): string {
  return (
    s
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'sem-nome'
  );
}
