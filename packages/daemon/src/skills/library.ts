/**
 * Biblioteca de skills (F2): baixa do GitHub, guarda e instala por agente.
 *
 * - Cada skill vem de um commit fixo (`sha`): o que se lê no detalhe é o que se instala. Os arquivos
 *   ficam em `<raiz>/skills/cache/<dono>__<repo>/<sha>/<pasta>/`, com um manifesto (tamanho e SHA-256
 *   de cada arquivo); a cópia é conferida antes de instalar.
 * - Nada roda na instalação: só arquivos copiados. A interface avisa quando a skill traz scripts.
 * - Por agente: `<raiz>/agents/<nó>/.claude/skills/<nome>/`, passada ao Claude Code com `--add-dir`
 *   (só aquele agente vê). Numa sessão já aberta, o daemon manda `/reload-skills` quando o agente
 *   fica ocioso: a skill entra sem reiniciar nem perder a conversa.
 * - Skills adicionadas por URL ficam em `<raiz>/skills/custom.json` (marcadas como não verificadas).
 *
 * Só fala com `api.github.com` (lista de arquivos, commit) e `raw.githubusercontent.com` (arquivos),
 * sem token e sem mandar nada do usuário.
 */
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { CATALOG, validSkillName, type CatalogSkill } from '@regente/skills';

export interface SkillFile {
  path: string;
  size: number;
  sha256: string;
}

interface Manifest {
  v: 1;
  id: string;
  repo: string;
  sha: string;
  path: string;
  files: SkillFile[];
  hash: string;
}

export interface SkillDetail {
  skill: CatalogSkill;
  files: Array<{ path: string; size: number }>;
  /** O `SKILL.md` inteiro (para mostrar como a skill funciona). */
  markdown: string;
  bytes: number;
  hash: string;
}

export interface GitHubEndpoints {
  api: string;
  raw: string;
  /** Avatares (`<web>/<dono>.png`). */
  web?: string;
}

const GITHUB: GitHubEndpoints = { api: 'https://api.github.com', raw: 'https://raw.githubusercontent.com', web: 'https://github.com' };

/** Um repositório achado na busca ao vivo (G2). */
export interface RepoHit {
  repo: string;
  owner: string;
  description: string;
  stars: number;
  license: string | null;
}

/** Busca guardada por este tempo (a busca do GitHub sem conta aceita 10 pedidos por minuto). */
const SEARCH_TTL_MS = 10 * 60_000;
const AVATAR_TTL_MS = 7 * 24 * 60 * 60_000;
const AVATAR_MAX = 256 * 1024;
/** Limites de uma skill (as do catálogo têm até ~1,2 MB). */
const MAX_FILES = 400;
const MAX_BYTES = 25 * 1024 * 1024;
const CODE = /\.(py|js|mjs|cjs|ts|sh|bash|ps1|bat|cmd|rb|go|pl|php|exe|dll|so)$/i;

const safeRel = (p: string) => p.length > 0 && !p.startsWith('/') && !p.includes('\\') && p.split('/').every((s) => s !== '' && s !== '.' && s !== '..');
const sha256 = (b: Buffer | string) => createHash('sha256').update(b).digest('hex');

export class SkillLibrary {
  readonly root: string;
  readonly #gh: GitHubEndpoints;
  readonly #fetch: typeof fetch;
  #custom: CatalogSkill[] | null = null;
  /** Downloads em andamento (dois pedidos da mesma skill esperam o mesmo). */
  #pending = new Map<string, Promise<Manifest>>();

  constructor(root: string, opts: { github?: GitHubEndpoints; fetch?: typeof fetch } = {}) {
    this.root = root;
    this.#gh = opts.github ?? GITHUB;
    this.#fetch = opts.fetch ?? fetch;
  }

  // ------------------------------------------------------------------------------------- catálogo

  #customFile(): string {
    return join(this.root, 'skills', 'custom.json');
  }

  #customList(): CatalogSkill[] {
    if (this.#custom) return this.#custom;
    try {
      const raw = JSON.parse(readFileSync(this.#customFile(), 'utf8')) as { skills?: CatalogSkill[] };
      this.#custom = (raw.skills ?? []).filter((s) => typeof s.id === 'string' && /^[0-9a-f]{40}$/.test(s.sha) && validSkillName(s.name));
    } catch {
      this.#custom = [];
    }
    return this.#custom;
  }

  catalog(): CatalogSkill[] {
    const ids = new Set(CATALOG.map((s) => s.id));
    return [...CATALOG, ...this.#customList().filter((s) => !ids.has(s.id))];
  }

  get(id: string): CatalogSkill | undefined {
    return this.catalog().find((s) => s.id === id);
  }

  // ------------------------------------------------------------------------------------- download

  #cacheDir(s: CatalogSkill): string {
    return join(this.root, 'skills', 'cache', s.repo.replace('/', '__'), s.sha, ...s.path.split('/').filter(Boolean));
  }

  async #json<T>(url: string): Promise<T> {
    const r = await this.#fetch(url, { headers: { accept: 'application/vnd.github+json', 'user-agent': 'regente-skills' } });
    if (r.status === 403 || r.status === 429) throw new Error('o GitHub limitou os pedidos agora (limite sem conta: 60 por hora); tente daqui a pouco');
    if (!r.ok) throw new Error(`GitHub respondeu ${r.status} para ${url.replace(this.#gh.api, '')}`);
    return (await r.json()) as T;
  }

  /** Lista de arquivos do repositório no commit (guardada: o commit não muda). */
  async #tree(repo: string, sha: string): Promise<Array<{ path: string; size: number }>> {
    const file = join(this.root, 'skills', 'cache', repo.replace('/', '__'), `${sha}.tree.json`);
    try {
      return JSON.parse(readFileSync(file, 'utf8')) as Array<{ path: string; size: number }>;
    } catch {
      // ainda não baixada
    }
    const t = await this.#json<{ tree?: Array<{ path: string; type: string; size?: number }>; truncated?: boolean }>(`${this.#gh.api}/repos/${repo}/git/trees/${sha}?recursive=1`);
    if (!t.tree) throw new Error(`não achei o commit ${sha.slice(0, 7)} em ${repo}`);
    const list = t.tree.filter((e) => e.type === 'blob').map((e) => ({ path: e.path, size: e.size ?? 0 }));
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, JSON.stringify(list));
    return list;
  }

  #readManifest(s: CatalogSkill): Manifest | null {
    try {
      const m = JSON.parse(readFileSync(join(this.#cacheDir(s), '.regente-skill.json'), 'utf8')) as Manifest;
      return m.sha === s.sha && m.repo === s.repo && m.path === s.path ? m : null;
    } catch {
      return null;
    }
  }

  /** A cópia guardada bate com o manifesto (nada foi trocado no disco)? */
  #verify(s: CatalogSkill, m: Manifest): boolean {
    const dir = this.#cacheDir(s);
    for (const f of m.files) {
      try {
        if (sha256(readFileSync(join(dir, ...f.path.split('/')))) !== f.sha256) return false;
      } catch {
        return false;
      }
    }
    return true;
  }

  /** Baixa a skill (se ainda não estiver guardada e conferida) e devolve o manifesto. */
  ensure(id: string): Promise<Manifest> {
    const s = this.get(id);
    if (!s) return Promise.reject(new Error(`skill desconhecida: ${id}`));
    const have = this.#readManifest(s);
    if (have && this.#verify(s, have)) return Promise.resolve(have);
    let p = this.#pending.get(id);
    if (!p) {
      p = this.#download(s).finally(() => this.#pending.delete(id));
      this.#pending.set(id, p);
    }
    return p;
  }

  async #download(s: CatalogSkill): Promise<Manifest> {
    const prefix = s.path ? `${s.path}/` : '';
    const files = (await this.#tree(s.repo, s.sha)).filter((f) => f.path.startsWith(prefix)).map((f) => ({ ...f, rel: f.path.slice(prefix.length) }));
    if (!files.some((f) => f.rel === 'SKILL.md')) throw new Error(`${s.repo}/${s.path} não tem SKILL.md nesse commit`);
    if (files.length > MAX_FILES) throw new Error(`skill grande demais (${files.length} arquivos)`);
    const total = files.reduce((a, f) => a + f.size, 0);
    if (total > MAX_BYTES) throw new Error(`skill grande demais (${Math.round(total / 1048576)} MB)`);
    for (const f of files) if (!safeRel(f.rel)) throw new Error(`caminho inválido na skill: ${f.rel}`);
    // Baixa numa pasta temporária e troca de uma vez (uma queda no meio não deixa meia skill).
    const dir = this.#cacheDir(s);
    const tmp = `${dir}.part-${process.pid}-${Date.now()}`;
    rmSync(tmp, { recursive: true, force: true });
    const out: SkillFile[] = [];
    try {
      const queue = [...files];
      const worker = async () => {
        for (let f = queue.shift(); f; f = queue.shift()) {
          const url = `${this.#gh.raw}/${s.repo}/${s.sha}/${f.path.split('/').map(encodeURIComponent).join('/')}`;
          const r = await this.#fetch(url, { headers: { 'user-agent': 'regente-skills' } });
          if (!r.ok) throw new Error(`não consegui baixar ${f.rel} (${r.status})`);
          const buf = Buffer.from(await r.arrayBuffer());
          const target = join(tmp, ...f.rel.split('/'));
          mkdirSync(dirname(target), { recursive: true });
          writeFileSync(target, buf);
          out.push({ path: f.rel, size: buf.length, sha256: sha256(buf) });
        }
      };
      await Promise.all(Array.from({ length: 6 }, worker));
      // Ordem por código (a mesma em qualquer máquina): o hash da skill depende dela.
      out.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
      const manifest: Manifest = { v: 1, id: s.id, repo: s.repo, sha: s.sha, path: s.path, files: out, hash: sha256(out.map((f) => `${f.path}:${f.sha256}`).join('\n')) };
      writeFileSync(join(tmp, '.regente-skill.json'), JSON.stringify(manifest, null, 2));
      rmSync(dir, { recursive: true, force: true });
      mkdirSync(dirname(dir), { recursive: true });
      renameSync(tmp, dir);
      return manifest;
    } catch (e) {
      rmSync(tmp, { recursive: true, force: true });
      throw e;
    }
  }

  /** Como a skill funciona: o SKILL.md e a lista de arquivos (baixa se preciso). */
  async detail(id: string): Promise<SkillDetail> {
    const m = await this.ensure(id);
    const s = this.get(id)!;
    return {
      skill: s,
      files: m.files.map((f) => ({ path: f.path, size: f.size })),
      markdown: readFileSync(join(this.#cacheDir(s), 'SKILL.md'), 'utf8'),
      bytes: m.files.reduce((a, f) => a + f.size, 0),
      hash: m.hash,
    };
  }

  /** Um arquivo da skill, como texto (para ler um script antes de instalar). */
  async file(id: string, path: string): Promise<string> {
    const m = await this.ensure(id);
    if (!m.files.some((f) => f.path === path)) throw new Error(`arquivo não está na skill: ${path}`);
    const buf = readFileSync(join(this.#cacheDir(this.get(id)!), ...path.split('/')));
    if (buf.includes(0)) return `(arquivo binário, ${buf.length} bytes)`;
    const text = buf.toString('utf8');
    return text.length > 200_000 ? `${text.slice(0, 200_000)}\n…(cortado)` : text;
  }

  // --------------------------------------------------------------------------- adicionar por URL

  /**
   * Skills de um repositório do GitHub (`https://github.com/<dono>/<repo>[/tree/<ref>/<pasta>]`):
   * fixa o commit atual, acha os `SKILL.md` na pasta e guarda cada uma no catálogo como não verificada.
   */
  async addFromGitHub(url: string): Promise<CatalogSkill[]> {
    const m = url.trim().match(/^(?:https?:\/\/)?github\.com\/([\w.-]+)\/([\w.-]+?)(?:\.git)?(?:\/(?:tree|blob)\/([^/]+)(?:\/(.*?))?)?\/?$/i);
    if (!m) throw new Error('use um endereço do GitHub: https://github.com/<dono>/<repositório>[/tree/<branch>/<pasta>]');
    const repo = `${m[1]}/${m[2]}`;
    const ref = m[3] ?? 'HEAD';
    const base = (m[4] ?? '').replace(/\/?SKILL\.md$/i, '').replace(/\/+$/, '');
    const commit = await this.#json<{ sha?: string }>(`${this.#gh.api}/repos/${repo}/commits/${encodeURIComponent(ref)}`);
    if (!commit.sha || !/^[0-9a-f]{40}$/.test(commit.sha)) throw new Error(`não achei ${ref} em ${repo}`);
    const info = await this.#json<{ license?: { spdx_id?: string } | null }>(`${this.#gh.api}/repos/${repo}`).catch(() => ({ license: null }));
    const tree = await this.#tree(repo, commit.sha);
    const dirs = tree
      .map((f) => f.path)
      .filter((p) => /(^|\/)SKILL\.md$/.test(p) && (!base || p === `${base}/SKILL.md` || p.startsWith(`${base}/`)))
      .map((p) => p.replace(/\/?SKILL\.md$/, ''));
    if (dirs.length === 0) throw new Error(`nenhum SKILL.md em ${repo}${base ? `/${base}` : ''}`);
    const found: CatalogSkill[] = [];
    for (const dir of dirs.slice(0, 50)) {
      const r = await this.#fetch(`${this.#gh.raw}/${repo}/${commit.sha}/${dir ? `${dir}/` : ''}SKILL.md`, { headers: { 'user-agent': 'regente-skills' } });
      if (!r.ok) continue;
      const fm = parseFrontmatter(await r.text());
      const folder = dir.split('/').pop() || m[2]!;
      const name = [fm['name'], folder].map((n) => (n ?? '').toLowerCase()).find(validSkillName);
      if (!name) continue;
      const inDir = tree.filter((f) => f.path.startsWith(dir ? `${dir}/` : ''));
      found.push({
        id: `${repo}/${dir || name}`.toLowerCase(),
        name,
        title: name,
        repo,
        path: dir,
        sha: commit.sha,
        license: fm['license'] && !/LICENSE/i.test(fm['license']) ? fm['license'] : (info.license?.spdx_id ?? 'desconhecida'),
        publisher: m[1]!,
        category: 'dev',
        summary: (fm['description'] ?? '').slice(0, 400),
        when: '',
        code: inDir.some((f) => CODE.test(f.path)),
        verified: false,
      });
    }
    if (found.length === 0) throw new Error('os SKILL.md achados não têm um nome válido');
    const list = this.#customList().filter((s) => !found.some((f) => f.id === s.id));
    this.#custom = [...list, ...found];
    mkdirSync(dirname(this.#customFile()), { recursive: true });
    writeFileSync(this.#customFile(), JSON.stringify({ v: 1, skills: this.#custom }, null, 2));
    return found;
  }

  // ------------------------------------------------------------------------- busca e avatares (G2)

  #searches = new Map<string, { at: number; hits: RepoHit[] }>();

  /**
   * Repositórios de skills no GitHub (G2): os com o tópico `agent-skills` ou `claude-skills` que
   * casam com o texto, por estrelas. `dono/repo` vai direto ao repositório. Abrir um resultado é o
   * `addFromGitHub` (as skills entram como não verificadas).
   */
  async search(query: string): Promise<RepoHit[]> {
    const q = query.trim().replace(/\s+/g, ' ').slice(0, 100);
    if (q.length < 2) return [];
    const key = q.toLowerCase();
    const cached = this.#searches.get(key);
    if (cached && Date.now() - cached.at < SEARCH_TTL_MS) return cached.hits;
    type Repo = { full_name: string; owner: { login: string }; description: string | null; stargazers_count: number; license: { spdx_id?: string } | null; archived?: boolean };
    const toHit = (r: Repo): RepoHit => ({ repo: r.full_name, owner: r.owner.login, description: (r.description ?? '').slice(0, 300), stars: r.stargazers_count, license: r.license?.spdx_id && r.license.spdx_id !== 'NOASSERTION' ? r.license.spdx_id : null });
    const direct = q.match(/^(?:https?:\/\/github\.com\/)?([\w.-]+)\/([\w.-]+?)\/?$/i);
    let hits: RepoHit[];
    if (direct) {
      hits = [toHit(await this.#json<Repo>(`${this.#gh.api}/repos/${direct[1]}/${direct[2]}`))];
    } else {
      const found = new Map<string, RepoHit>();
      for (const topic of ['agent-skills', 'claude-skills']) {
        const r = await this.#json<{ items?: Repo[] }>(`${this.#gh.api}/search/repositories?q=${encodeURIComponent(`${q} topic:${topic}`)}&sort=stars&order=desc&per_page=15`);
        for (const item of r.items ?? []) if (!item.archived && !found.has(item.full_name)) found.set(item.full_name, toHit(item));
      }
      hits = [...found.values()].sort((a, b) => b.stars - a.stars).slice(0, 20);
    }
    this.#searches.set(key, { at: Date.now(), hits });
    return hits;
  }

  /**
   * Avatar do dono no GitHub (G2), como `data:` URL (a janela não carrega imagens de fora). Guardado
   * em `<raiz>/skills/avatars/` por uma semana. Sem avatar: `null`.
   */
  async avatar(owner: string): Promise<string | null> {
    if (!/^[\w.-]{1,39}$/.test(owner)) return null;
    const file = join(this.root, 'skills', 'avatars', `${owner.toLowerCase()}.png`);
    try {
      const st = statSync(file);
      if (Date.now() - st.mtimeMs < AVATAR_TTL_MS) return `data:image/png;base64,${readFileSync(file).toString('base64')}`;
    } catch {
      // ainda não baixado
    }
    try {
      const r = await this.#fetch(`${this.#gh.web ?? GITHUB.web}/${owner}.png?size=64`, { headers: { 'user-agent': 'regente-skills' } });
      if (!r.ok || !/^image\//.test(r.headers.get('content-type') ?? '')) return null;
      const buf = Buffer.from(await r.arrayBuffer());
      if (buf.length === 0 || buf.length > AVATAR_MAX) return null;
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, buf);
      return `data:${r.headers.get('content-type')!.split(';')[0]};base64,${buf.toString('base64')}`;
    } catch {
      return null;
    }
  }

  // ------------------------------------------------------------------------------------ por agente

  /** Pasta passada ao agente com `--add-dir` (as skills ficam em `.claude/skills/` dentro dela). */
  agentDir(node: string): string {
    return join(this.root, 'agents', node);
  }

  /**
   * Deixa em `<pasta do agente>/.claude/skills/` exatamente as skills pedidas (copia as guardadas e
   * conferidas, tira as que saíram). Devolve as que ainda não estão guardadas (baixe e chame de novo).
   */
  installFor(node: string, ids: readonly string[]): { missing: string[] } {
    const skillsDir = join(this.agentDir(node), '.claude', 'skills');
    mkdirSync(skillsDir, { recursive: true });
    const want = new Map<string, CatalogSkill>();
    const missing: string[] = [];
    for (const id of ids) {
      const s = this.get(id);
      if (!s) continue;
      const m = this.#readManifest(s);
      if (!m || !this.#verify(s, m)) missing.push(id);
      else want.set(s.name, s);
    }
    for (const name of readdirSync(skillsDir)) {
      const keep = want.get(name);
      const marker = join(skillsDir, name, '.regente-skill.json');
      // Pasta de outra versão (ou outra skill com o mesmo nome): troca.
      let current: string | null;
      try {
        current = (JSON.parse(readFileSync(marker, 'utf8')) as Manifest).hash;
      } catch {
        current = null;
      }
      if (!keep || current !== this.#readManifest(keep)?.hash) rmSync(join(skillsDir, name), { recursive: true, force: true });
    }
    for (const [name, s] of want) {
      const target = join(skillsDir, name);
      if (existsSync(target)) continue;
      cpSync(this.#cacheDir(s), target, { recursive: true });
    }
    return { missing };
  }

  removeAgent(node: string): void {
    rmSync(this.agentDir(node), { recursive: true, force: true });
  }
}

/** `chave: valor` do frontmatter YAML (só o primeiro nível, que é o que importa aqui). */
export function parseFrontmatter(md: string): Record<string, string> {
  const fm = md.match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1] ?? '';
  const out: Record<string, string> = {};
  for (const line of fm.split(/\r?\n/)) {
    const m = line.match(/^([\w-]+):\s*(.*)$/);
    if (m) out[m[1]!] = m[2]!.trim().replace(/^(['"])(.*)\1$/, '$2');
  }
  return out;
}
