/**
 * Gera `packages/skills/src/catalog.generated.ts` (G2): as skills de `scripts/skill-sources.json`
 * (a lista revisada: repositório, pasta, commit fixo, categoria, licença conferida) com os dados do
 * GitHub de agora: estrelas, dono (avatar), descrição do SKILL.md, arquivos, tamanho e se traz
 * scripts. A ordem é por estrelas do repositório (empate: instalações).
 *
 * O commit não muda aqui: trocar o commit de uma skill exige revisar de novo o que ela faz (edite
 * `skill-sources.json` depois de ler). Uso: `node scripts/update-skill-catalog.ts`
 * (GITHUB_TOKEN, se houver, sobe o limite de 60 pedidos por hora).
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = fileURLToPath(new URL('../', import.meta.url));
const SOURCES = join(REPO_ROOT, 'scripts', 'skill-sources.json');
const OUT = join(REPO_ROOT, 'packages', 'skills', 'src', 'catalog.generated.ts');
const CODE = /\.(py|js|mjs|cjs|ts|sh|bash|ps1|bat|cmd|rb|go|pl|php|exe|dll|so)$/i;

interface Source {
  id: string;
  repo: string;
  path: string;
  name: string;
  sha: string;
  license: string;
  publisher: string;
  category: string;
  installs: number | null;
}

const headers: Record<string, string> = { accept: 'application/vnd.github+json', 'user-agent': 'regente-skill-catalog' };
if (process.env['GITHUB_TOKEN']) headers['authorization'] = `Bearer ${process.env['GITHUB_TOKEN']}`;

async function json<T>(url: string): Promise<T> {
  const r = await fetch(url, { headers });
  if (!r.ok) throw new Error(`${url} → ${r.status}`);
  return (await r.json()) as T;
}

function frontmatter(md: string): Record<string, string> {
  const fm = md.match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1] ?? '';
  const out: Record<string, string> = {};
  let key: string | null = null;
  for (const line of fm.split(/\r?\n/)) {
    const m = line.match(/^([\w-]+):\s*(.*)$/);
    if (m) {
      key = m[1]!;
      out[key] = m[2]!.trim().replace(/^(['"])(.*)\1$/, '$2');
    } else if (key && /^\s+\S/.test(line)) {
      // Valor em várias linhas (`description: >` ou continuação).
      out[key] = `${out[key] && !/^[>|]-?$/.test(out[key]!) ? `${out[key]} ` : ''}${line.trim()}`;
    }
  }
  return out;
}

const sources = JSON.parse(readFileSync(SOURCES, 'utf8')) as { skills: Source[] };
const repos = new Map<string, { stars: number; owner: string }>();
const trees = new Map<string, Array<{ path: string; size: number }>>();
const collected = new Date().toISOString().slice(0, 10);
const out = [];

for (const s of sources.skills) {
  if (!/^[0-9a-f]{40}$/.test(s.sha)) throw new Error(`${s.id}: commit inválido`);
  if (!repos.has(s.repo)) {
    const r = await json<{ stargazers_count: number; owner: { login: string } }>(`https://api.github.com/repos/${s.repo}`);
    repos.set(s.repo, { stars: r.stargazers_count, owner: r.owner.login });
  }
  const key = `${s.repo}@${s.sha}`;
  if (!trees.has(key)) {
    const t = await json<{ tree: Array<{ path: string; type: string; size?: number }> }>(`https://api.github.com/repos/${s.repo}/git/trees/${s.sha}?recursive=1`);
    trees.set(
      key,
      t.tree.filter((e) => e.type === 'blob').map((e) => ({ path: e.path, size: e.size ?? 0 })),
    );
  }
  const prefix = s.path && s.path !== '.' ? `${s.path}/` : '';
  const files = trees.get(key)!.filter((f) => f.path.startsWith(prefix));
  if (!files.some((f) => f.path === `${prefix}SKILL.md`)) throw new Error(`${s.id}: sem SKILL.md em ${s.repo}/${s.path}@${s.sha.slice(0, 7)}`);
  const md = await (await fetch(`https://raw.githubusercontent.com/${s.repo}/${s.sha}/${prefix}SKILL.md`, { headers: { 'user-agent': headers['user-agent']! } })).text();
  const fm = frontmatter(md);
  if (fm['name'] && fm['name'] !== s.name) console.warn(`${s.id}: o SKILL.md diz name=${fm['name']}`);
  const repo = repos.get(s.repo)!;
  out.push({
    id: s.id,
    name: s.name,
    repo: s.repo,
    path: s.path === '.' ? '' : s.path,
    sha: s.sha,
    license: s.license,
    publisher: s.publisher,
    owner: repo.owner,
    category: s.category,
    stars: repo.stars,
    installs: s.installs,
    description: (fm['description'] ?? '').slice(0, 400),
    files: files.length,
    bytes: files.reduce((a, f) => a + f.size, 0),
    code: files.some((f) => CODE.test(f.path)),
    collected,
  });
  console.warn(`${s.id}: ★${repo.stars} ${files.length} arquivos`);
}

out.sort((a, b) => b.stars - a.stars || (b.installs ?? 0) - (a.installs ?? 0));
const ranked = out.map((s, i) => ({ ...s, rank: i + 1 }));
writeFileSync(
  OUT,
  `/**
 * GERADO por \`node scripts/update-skill-catalog.ts\` em ${collected}: não edite à mão.
 * A lista e os commits revisados ficam em \`scripts/skill-sources.json\`.
 */
import type { CatalogSkill } from './catalog.ts';

export type GeneratedSkill = Omit<CatalogSkill, 'title' | 'summary' | 'when' | 'verified'> & { stars: number; owner: string; description: string; rank: number };

export const GENERATED: readonly GeneratedSkill[] = ${JSON.stringify(ranked, null, 2)};
`,
);
console.warn(`${ranked.length} skills → ${OUT}`);
