/**
 * H46: atalhos do app (fixado na barra de tarefas, Menu Iniciar, Área de Trabalho) com a
 * identidade antiga ("Regente"). O Windows só junta a janela aberta ao ícone fixado quando as
 * duas têm a mesma identidade (AppUserModelID); com a identidade nova ("Colmeia"), a janela abria
 * num ícone separado. Ao abrir, o app atualiza os atalhos que apontam para ele.
 */
import { readdirSync } from 'node:fs';
import { join } from 'node:path';

export interface ShortcutInfo {
  target: string;
  appUserModelId?: string;
}

export interface ShortcutIo {
  read(path: string): ShortcutInfo;
  update(path: string, fields: { target: string; appUserModelId: string; icon: string; iconIndex: number; description: string }): boolean;
}

/** Pastas onde ficam atalhos do usuário que podem apontar para o app (Windows). */
export function shortcutDirs(env: Record<string, string | undefined>): string[] {
  const roaming = env['APPDATA'];
  const profile = env['USERPROFILE'];
  const out: string[] = [];
  if (roaming) {
    const pinned = join(roaming, 'Microsoft', 'Internet Explorer', 'Quick Launch', 'User Pinned');
    out.push(join(pinned, 'TaskBar'), join(pinned, 'ImplicitAppShortcuts'), join(roaming, 'Microsoft', 'Windows', 'Start Menu', 'Programs'));
  }
  if (profile) out.push(join(profile, 'Desktop'));
  return out;
}

/** Os .lnk até `depth` pastas abaixo (sem seguir atalhos de pasta). */
function links(dir: string, depth: number, out: string[]): void {
  let entries;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const e of entries) {
    const full = join(dir, e.name);
    if (e.isFile() && e.name.toLowerCase().endsWith('.lnk')) out.push(full);
    else if (e.isDirectory() && depth > 0) links(full, depth - 1, out);
  }
}

/**
 * Atualiza os atalhos que abrem `exe` e ainda têm outra identidade: a nova, o ícone atual e a
 * descrição. Devolve os atalhos mudados.
 */
export function fixAppShortcuts(o: { exe: string; appId: string; icon: string; description: string; dirs: string[]; io: ShortcutIo }): string[] {
  const exe = o.exe.toLowerCase();
  const found: string[] = [];
  for (const d of o.dirs) links(d, 3, found);
  const changed: string[] = [];
  for (const path of found) {
    let info: ShortcutInfo;
    try {
      info = o.io.read(path);
    } catch {
      continue;
    }
    if ((info.target ?? '').toLowerCase() !== exe || info.appUserModelId === o.appId) continue;
    try {
      if (o.io.update(path, { target: info.target, appUserModelId: o.appId, icon: o.icon, iconIndex: 0, description: o.description })) changed.push(path);
    } catch {
      // atalho só de leitura ou em uso: fica como está
    }
  }
  return changed;
}
