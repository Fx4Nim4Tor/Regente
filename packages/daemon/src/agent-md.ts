/**
 * MDs de um agente Claude (H18): os arquivos de memória que o Claude dele carrega, na ordem em
 * que carrega, para o painel do agente mostrar, editar, acrescentar e tirar.
 *
 * Conferido com o `claude` 2.1 de verdade:
 * - global: `<config>/CLAUDE.md` e `<config>/rules/**.md` (config = `CLAUDE_CONFIG_DIR` ou `~/.claude`);
 * - projeto: `CLAUDE.md`, `.claude/CLAUDE.md` e `CLAUDE.local.md` da pasta do agente e das de cima
 *   (só em pastas confiáveis; o Regente confia na pasta do agente), e `.claude/rules/**.md` dela;
 * - do agente: `agents/<nó>/.claude/rules/*.md`, pela pasta do `--add-dir` com
 *   `CLAUDE_CODE_ADDITIONAL_DIRECTORIES_CLAUDE_MD=1`;
 * - `@arquivo` dentro deles (até 4 níveis);
 * - `claudeMdExcludes` no `--settings` (caminho absoluto com `/`) tira um arquivo só deste agente;
 * - um agente reiniciado com `--resume` relê tudo (a conversa continua).
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { basename, dirname, isAbsolute, join, parse, relative, resolve } from 'node:path';

export type MdScope = 'global' | 'global-rule' | 'project' | 'project-local' | 'project-rule' | 'agent' | 'import';

export interface MdEntry {
  path: string;
  scope: MdScope;
  /** Tirado só deste agente (`claudeMdExcludes`). */
  excluded: boolean;
  /** Regra com `paths:`: só entra quando o agente mexe nos arquivos dela. */
  lazy: boolean;
  bytes: number;
  /** Estimativa (≈ 4 caracteres por token): quanto o arquivo pesa em toda conversa. */
  tokens: number;
  /** O que o "remover" faz: apagar (MD do agente) ou tirar só deste agente. */
  remove: 'delete' | 'exclude';
}

export interface MdPlace {
  cwd: string;
  configDir: string;
  agentDir: string;
  /** Caminhos tirados deste agente. */
  excludes: readonly string[];
}

/** Tamanho máximo de um MD lido ou gravado pelo painel. */
export const MD_MAX_BYTES = 200 * 1024;

/** Chave de comparação e forma do `claudeMdExcludes`: absoluto, com `/`. */
export const mdKey = (p: string) => resolve(p).replace(/\\/g, '/');
const same = (a: string, b: string) => mdKey(a).toLowerCase() === mdKey(b).toLowerCase();

export const agentRulesDir = (agentDir: string) => join(agentDir, '.claude', 'rules');

function isFile(p: string): boolean {
  try {
    return statSync(p).isFile();
  } catch {
    return false;
  }
}

/** `.md` de uma pasta de regras, em subpastas também, em ordem alfabética. */
function rulesIn(dir: string): string[] {
  const out: string[] = [];
  const walk = (d: string, depth: number) => {
    let names: string[];
    try {
      names = readdirSync(d).sort();
    } catch {
      return;
    }
    for (const n of names) {
      const p = join(d, n);
      let st;
      try {
        st = statSync(p);
      } catch {
        continue;
      }
      if (st.isDirectory() && depth < 6) walk(p, depth + 1);
      else if (st.isFile() && n.toLowerCase().endsWith('.md')) out.push(p);
    }
  };
  walk(dir, 0);
  return out;
}

/** A regra tem `paths:` no cabeçalho (só carrega quando mexe nesses arquivos)? */
function isLazyRule(text: string): boolean {
  const m = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text);
  return !!m && /^paths\s*:/m.test(m[1]!);
}

/** `@caminho` fora de blocos de código. */
function importsOf(text: string, from: string): string[] {
  const out: string[] = [];
  let fence = false;
  for (const line of text.split(/\r?\n/)) {
    if (/^\s*(```|~~~)/.test(line)) {
      fence = !fence;
      continue;
    }
    if (fence) continue;
    const bare = line.replace(/`[^`]*`/g, '');
    for (const m of bare.matchAll(/(?:^|\s)@((?:~[\\/]|[A-Za-z]:[\\/]|\.{0,2}[\\/]?)[^\s`'"<>]+)/g)) {
      const raw = m[1]!.replace(/[),.;:]+$/, '');
      const p = raw.startsWith('~') ? join(process.env['USERPROFILE'] ?? process.env['HOME'] ?? '', raw.slice(2)) : isAbsolute(raw) ? raw : resolve(dirname(from), raw);
      out.push(p);
    }
  }
  return out;
}

/** Pastas da raiz do disco até a pasta do agente (o Claude lê de cima para baixo). */
function ancestors(cwd: string): string[] {
  const chain: string[] = [];
  let d = resolve(cwd);
  for (;;) {
    chain.unshift(d);
    const up = dirname(d);
    if (up === d) break;
    d = up;
  }
  return chain;
}

/** Os MDs que o Claude deste agente carrega, na ordem. */
export function listAgentMd(place: MdPlace): MdEntry[] {
  const seen = new Set<string>();
  const out: MdEntry[] = [];
  const add = (path: string, scope: MdScope, remove: MdEntry['remove']) => {
    const k = mdKey(path).toLowerCase();
    if (seen.has(k) || !isFile(path)) return;
    seen.add(k);
    let text: string;
    try {
      text = readFileSync(path, 'utf8');
    } catch {
      return;
    }
    const bytes = Buffer.byteLength(text);
    out.push({
      path: resolve(path),
      scope,
      excluded: place.excludes.some((x) => same(x, path)),
      lazy: (scope === 'global-rule' || scope === 'project-rule') && isLazyRule(text),
      bytes,
      tokens: Math.ceil(text.length / 4),
      remove,
    });
  };
  add(join(place.configDir, 'CLAUDE.md'), 'global', 'exclude');
  for (const r of rulesIn(join(place.configDir, 'rules'))) add(r, 'global-rule', 'exclude');
  const chain = ancestors(place.cwd);
  let project = false;
  for (const d of chain) {
    // A pasta de configuração não é projeto (o CLAUDE.md dela é o global).
    if (same(d, place.configDir)) continue;
    for (const [f, scope] of [
      ['CLAUDE.md', 'project'],
      [join('.claude', 'CLAUDE.md'), 'project'],
      ['CLAUDE.local.md', 'project-local'],
    ] as const) {
      const before = out.length;
      add(join(d, f), scope, 'exclude');
      if (out.length > before) project = true;
    }
  }
  // Sem nenhum CLAUDE.md de projeto, o Claude lê o AGENTS.md.
  if (!project) for (const d of chain) add(join(d, 'AGENTS.md'), 'project', 'exclude');
  for (const r of rulesIn(join(place.cwd, '.claude', 'rules'))) add(r, 'project-rule', 'exclude');
  for (const f of ['CLAUDE.md', join('.claude', 'CLAUDE.md'), 'CLAUDE.local.md']) add(join(place.agentDir, f), 'agent', 'delete');
  for (const r of rulesIn(agentRulesDir(place.agentDir))) add(r, 'agent', 'delete');
  // Imports `@arquivo` dos carregados (até 4 níveis).
  let wave = out.filter((e) => !e.excluded);
  for (let depth = 0; depth < 4 && wave.length; depth++) {
    const next: MdEntry[] = [];
    for (const e of wave) {
      let text: string;
      try {
        text = readFileSync(e.path, 'utf8');
      } catch {
        continue;
      }
      for (const p of importsOf(text, e.path)) {
        const before = out.length;
        add(p, 'import', 'exclude');
        if (out.length > before) next.push(out[out.length - 1]!);
      }
    }
    wave = next.filter((e) => !e.excluded);
  }
  return out;
}

/** O painel só lê e grava arquivos da lista (ou MDs novos na pasta do agente). */
export function mdAllowed(place: MdPlace, path: string): boolean {
  if (!path.toLowerCase().endsWith('.md')) return false;
  const rel = relative(agentRulesDir(place.agentDir), resolve(path));
  if (rel && !rel.startsWith('..') && !isAbsolute(rel)) return true;
  return listAgentMd(place).some((e) => same(e.path, path));
}

/** Nome de arquivo seguro para um MD novo do agente: `minhas-regras.md`. */
export function mdFileName(name: string): string {
  const stem = parse(basename(name.trim())).name || name.trim();
  const clean = stem
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^A-Za-z0-9._ -]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .slice(0, 60);
  return `${clean || 'instrucoes'}.md`;
}

/** Caminho livre para um MD novo do agente (não sobrescreve). */
export function newAgentMdPath(agentDir: string, name: string): string {
  const dir = agentRulesDir(agentDir);
  mkdirSync(dir, { recursive: true });
  const file = mdFileName(name);
  const { name: stem } = parse(file);
  for (let i = 0; ; i++) {
    const p = join(dir, i ? `${stem}-${i + 1}.md` : file);
    if (!existsSync(p)) return p;
  }
}
