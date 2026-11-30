/**
 * Biblioteca de skills na janela (F2): o catálogo (vem do daemon), o painel aberto e a skill
 * escolhida, e instalar/tirar uma skill de um agente (com confirmação).
 */
import { useSyncExternalStore } from 'react';
import type { UiNode, UiSkill } from '@regente/protocol';
import { ask } from './Confirm.tsx';
import type { IconName } from './Icon.tsx';
import { session } from './session.ts';

export const CATEGORY: Record<UiSkill['category'], { label: string; icon: IconName }> = {
  dev: { label: 'Desenvolvimento', icon: 'code' },
  test: { label: 'Testes', icon: 'flask' },
  docs: { label: 'Documentos', icon: 'doc' },
  frontend: { label: 'Frontend', icon: 'palette' },
  git: { label: 'Git', icon: 'branch' },
  plan: { label: 'Planejamento', icon: 'list' },
  design: { label: 'Design', icon: 'sparkle' },
  marketing: { label: 'Marketing', icon: 'megaphone' },
  media: { label: 'Vídeo e mídia', icon: 'film' },
  security: { label: 'Segurança', icon: 'shield' },
};

/** 334512 → "334k"; 1620392 → "1,6 mi" (como as contagens do VS Code). */
export function compact(n: number | null | undefined): string {
  if (n === null || n === undefined) return '–';
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace('.', ',').replace(/,0$/, '')} mi`;
  if (n >= 1000) return `${Math.round(n / 1000)}k`;
  return String(n);
}

/** Avatares dos donos no GitHub (G2), pedidos ao daemon uma vez por dono. */
const avatars = new Map<string, string | null>();
const avatarWait = new Map<string, Promise<string | null>>();
const avatarListeners = new Set<() => void>();

export function avatarOf(owner: string | undefined): string | null | undefined {
  if (!owner) return null;
  if (avatars.has(owner)) return avatars.get(owner);
  if (!avatarWait.has(owner)) {
    avatarWait.set(
      owner,
      session
        .request('skills.avatar', { owner })
        .then((r) => (r as { url: string | null }).url)
        .catch(() => null)
        .then((url) => {
          avatars.set(owner, url);
          for (const l of avatarListeners) l();
          return url;
        }),
    );
  }
  return undefined;
}

export function useAvatar(owner: string | undefined): string | null | undefined {
  return useSyncExternalStore(
    (l) => {
      avatarListeners.add(l);
      return () => avatarListeners.delete(l);
    },
    () => avatarOf(owner),
  );
}

/** Agentes de um workspace que podem receber skills. */
export const skillAgents = (nodes: readonly UiNode[], ws: string | null) => nodes.filter((n) => (!ws || n.ws === ws) && acceptsSkills(n));

/** Tipo do arrasto de um cartão da biblioteca (não se confunde com arquivo ou URL soltos no canvas). */
export const SKILL_MIME = 'application/x-regente-skill';

interface State {
  open: boolean;
  selected: string | null;
  catalog: UiSkill[] | null;
}

let state: State = { open: false, selected: null, catalog: null };
const listeners = new Set<() => void>();
const set = (patch: Partial<State>) => {
  state = { ...state, ...patch };
  for (const l of listeners) l();
};

export function useSkills(): State {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
  );
}

let loading: Promise<void> | null = null;
export function loadCatalog(force = false): Promise<void> {
  if (loading && !force) return loading;
  loading = session
    .request('skills.catalog', {})
    .then((r) => set({ catalog: (r as { skills: UiSkill[] }).skills }))
    .catch((e: Error) => {
      loading = null;
      session.say(`não consegui carregar a biblioteca de skills: ${e.message}`);
    });
  return loading;
}

export function toggleSkills(open = !state.open): void {
  set({ open });
  if (open) void loadCatalog();
}

export function showSkill(id: string | null): void {
  set({ open: true, selected: id });
  void loadCatalog();
}

export function skillById(id: string): UiSkill | undefined {
  return state.catalog?.find((s) => s.id === id);
}

/** Só agentes Claude Code recebem skills (por enquanto). */
export const acceptsSkills = (n: UiNode) => (n.preset === 'claude-code' || n.preset === 'mestre') && n.terminal && !n.owner;

/** Instala `skill` no agente, depois de confirmar (com aviso de scripts e de origem não verificada). */
export async function installSkill(node: UiNode, skill: UiSkill): Promise<void> {
  if (!acceptsSkills(node)) {
    session.say(`${node.name} não aceita skills (só agentes Claude Code, por enquanto)`);
    return;
  }
  const current = node.skills ?? [];
  if (current.includes(skill.id)) {
    session.say(`${node.name} já tem a skill "${skill.title}"`);
    return;
  }
  const warn = [
    skill.code ? 'Ela traz scripts que o agente poderá rodar (leia os arquivos no detalhe antes, se quiser).' : '',
    skill.verified ? '' : 'Ela NÃO é da lista curada da Colmeia: veio de um repositório que você adicionou.',
  ]
    .filter(Boolean)
    .join(' ');
  const ok = await ask(`Instalar a skill "${skill.title}" no agente ${node.name}? ${warn} O agente passa a usá-la na hora, sem reiniciar.`, {
    ok: 'Instalar',
    danger: !skill.verified,
  });
  if (!ok) return;
  session.say(`instalando "${skill.title}" em ${node.name}…`);
  await session
    .request('node.skills', { node: node.id, skills: [...current, skill.id] })
    .then(() => session.say(`skill "${skill.title}" instalada em ${node.name}`))
    .catch((e: Error) => session.say(`não consegui instalar: ${e.message}`));
}

export async function removeSkill(node: UiNode, skill: UiSkill | { id: string; title: string }): Promise<void> {
  if (!(await ask(`Tirar a skill "${skill.title}" do agente ${node.name}?`, { ok: 'Tirar' }))) return;
  await session
    .request('node.skills', { node: node.id, skills: (node.skills ?? []).filter((s) => s !== skill.id) })
    .catch((e: Error) => session.say(`não consegui tirar a skill: ${e.message}`));
}
