/**
 * Apps de criação no canvas (H25): os itens (um FilmCraft ou PhotoCraft cada), o catálogo
 * (instalado e mais novo no GitHub), a instalação e a abertura. Os agentes ligados ao item usam o
 * app pelo MCP do Regente (`regente mcp`), que pede ao daemon o `CraftInfo` de cada um.
 */
import { spawn } from 'node:child_process';
import { closeSync, mkdirSync, openSync } from 'node:fs';
import { join } from 'node:path';
import { newId, type CraftInfo, type UiCraft, type UiCraftCatalogEntry } from '@regente/protocol';
import { CRAFT, CRAFT_APPS, type CraftApp, type GraphicsMode } from './catalog.ts';
import { CraftInstaller } from './install.ts';
import { CraftRunner } from './runner.ts';

export type CraftEvent = { type: 'craft'; craft: UiCraft } | { type: 'removed'; id: string } | { type: 'catalog'; entry: UiCraftCatalogEntry };

export interface CraftItem {
  id: string;
  ws: string;
  app: CraftApp;
  project: string | null;
}

/** Como rodar um executável instalado (testes: um app falso em Node). */
export type CraftCommand = (exe: string) => { command: string; args: string[] };

export interface CraftStoreOptions {
  /** Raiz do Regente. */
  root: string;
  /** A pasta que o app pode ler e gravar: a do workspace. */
  folderOf: (ws: string) => string;
  installer?: CraftInstaller;
  runner?: CraftRunner;
  command?: CraftCommand;
}

export class CraftError extends Error {}

const direct: CraftCommand = (exe) => ({ command: exe, args: [] });

/** Queda causada pela placa de vídeo (o desenho do app: egui-wgpu, wgpu, DirectX). */
export const GPU_CRASH = /staging buffer|egui.wgpu|wgpu|device (was )?lost|DXGI|D3D12|surface/i;

/**
 * H41: queda depois de o app já estar rodando bem (o driver "perdeu" a placa, 0x887A0005: comum em
 * Intel UHD com driver antigo). Não quer dizer que a placa não serve: reabre no mesmo modo. Só desce
 * para um modo mais lento se cair logo ao abrir ou várias vezes seguidas.
 */
export const GPU_CRASH_RULE = { earlyMs: 90_000, count: 3, windowMs: 30 * 60_000 };

export class CraftStore {
  readonly #items = new Map<string, CraftItem>();
  readonly #errors = new Map<string, string | null>();
  /** Blocos fechados para reabrir num modo de desenho mais simples (tela em branco). */
  readonly #reopen = new Set<string>();
  /** H41: desde quando cada bloco está aberto e as quedas pela placa recentes de cada app. */
  readonly #runningSince = new Map<string, number>();
  readonly #gpuCrashes = new Map<CraftApp, number[]>();
  readonly #catalog = new Map<CraftApp, { latest: string | null; progress: { done: number; total: number } | null; error: string | null }>();
  readonly #installing = new Map<CraftApp, Promise<void>>();
  readonly #listeners = new Set<(e: CraftEvent) => void>();
  readonly #o: CraftStoreOptions;
  readonly installer: CraftInstaller;
  readonly runner: CraftRunner;
  readonly #command: CraftCommand;

  constructor(o: CraftStoreOptions) {
    this.#o = o;
    this.installer = o.installer ?? new CraftInstaller({ root: o.root });
    this.#command = o.command ?? direct;
    this.runner =
      o.runner ??
      new CraftRunner(join(o.root, 'run'), {
        spawn: (exe, args, so) => {
          const c = this.#command(exe);
          // A saída do app vai para um arquivo (um "pânico" do app aparece lá; o bloco mostra a causa).
          let out: number | 'ignore' = 'ignore';
          try {
            if (so.log) out = openSync(so.log, 'a');
          } catch {
            // sem registro
          }
          try {
            return spawn(c.command, [...c.args, ...args], { cwd: so.cwd, env: so.env, stdio: ['ignore', out, out], windowsHide: false });
          } finally {
            if (typeof out === 'number') closeSync(out);
          }
        },
      });
    for (const app of CRAFT_APPS) this.#catalog.set(app, { latest: null, progress: null, error: null });
    this.runner.onChange((e) => {
      if (!this.#items.has(e.id)) return;
      // Caiu sozinho: reabre (até 3 vezes em 10 minutos; o app tem o diário de recuperação). Se foi
      // a placa de vídeo, passa a desenhar sem ela daqui em diante (desenho seguro).
      const item = this.#items.get(e.id)!;
      // Tela em branco (H29): fechou para reabrir no degrau de baixo.
      if (e.state === 'stopped' && this.#reopen.delete(e.id)) {
        this.#errors.set(e.id, null);
        void this.open(e.id).catch(() => {});
        return;
      }
      if (e.state === 'running') this.#runningSince.set(e.id, Date.now());
      if (e.crashed && GPU_CRASH.test(e.error ?? '')) this.#gpuCrash(e.id, item.app, e.error ?? '');
      if (e.crashed && this.#mayRestart(e.id)) {
        this.#errors.set(e.id, null);
        // H42: reaberto depois de cair: recupera o que não estava salvo, sem perguntar.
        void this.open(e.id, { recover: true }).catch(() => {});
        return;
      }
      this.#errors.set(e.id, e.error);
      this.#emit({ type: 'craft', craft: this.ui(e.id)! });
    });
  }

  onChange(fn: (e: CraftEvent) => void): () => void {
    this.#listeners.add(fn);
    return () => this.#listeners.delete(fn);
  }

  #emit(e: CraftEvent): void {
    for (const l of this.#listeners) l(e);
  }

  // Catálogo ------------------------------------------------------------------

  entry(app: CraftApp): UiCraftCatalogEntry {
    const def = CRAFT[app];
    const c = this.#catalog.get(app)!;
    return { app, title: def.title, about: def.about, repo: def.repo, installed: this.installer.installed(app)?.version ?? null, latest: c.latest, progress: c.progress, error: c.error };
  }

  catalog(): UiCraftCatalogEntry[] {
    return CRAFT_APPS.map((a) => this.entry(a));
  }

  /** Confere as versões no GitHub (sem a API, sem limite). */
  async refreshCatalog(): Promise<UiCraftCatalogEntry[]> {
    await Promise.all(
      CRAFT_APPS.map(async (app) => {
        const latest = await this.installer.latest(app);
        const c = this.#catalog.get(app)!;
        if (latest) c.latest = latest;
        this.#emit({ type: 'catalog', entry: this.entry(app) });
      }),
    );
    return this.catalog();
  }

  /** Baixa e instala (ou atualiza); volta logo, o progresso chega por eventos. */
  install(app: CraftApp): UiCraftCatalogEntry {
    if (!this.#installing.has(app)) {
      const c = this.#catalog.get(app)!;
      c.error = null;
      c.progress = { done: 0, total: 0 };
      this.#emit({ type: 'catalog', entry: this.entry(app) });
      const p = this.installer
        .install(app, (done, total) => {
          c.progress = { done, total };
          this.#emit({ type: 'catalog', entry: this.entry(app) });
        }, c.latest ?? undefined)
        .then((inst) => {
          c.latest = inst.version;
        })
        .catch((e: Error) => {
          c.error = e.message;
        })
        .finally(() => {
          c.progress = null;
          this.#installing.delete(app);
          this.#emit({ type: 'catalog', entry: this.entry(app) });
        });
      this.#installing.set(app, p);
    }
    return this.entry(app);
  }

  readonly #details = new Map<string, { readme: string; notes: string }>();

  /** Página do app (H27): README e notas da versão instalada (ou da mais nova), guardados por versão. */
  async details(app: CraftApp): Promise<{ version: string; readme: string; notes: string }> {
    let version = this.installer.installed(app)?.version ?? this.#catalog.get(app)!.latest;
    if (!version) {
      version = await this.installer.latest(app);
      if (version) this.#catalog.get(app)!.latest = version;
    }
    if (!version) throw new CraftError('sem internet para ver a página do app no GitHub');
    const key = `${app}@${version}`;
    let d = this.#details.get(key);
    if (!d) {
      d = await this.installer.details(app, version);
      this.#details.set(key, d);
    }
    return { version, ...d };
  }

  /** Tira o app do computador; recusa se um bloco dele estiver aberto. */
  uninstall(app: CraftApp): UiCraftCatalogEntry {
    if (this.all().some((c) => c.app === app && (this.runner.session(c.id) || this.runner.starting(c.id)))) {
      throw new CraftError(`feche o ${CRAFT[app].title} antes de desinstalar`);
    }
    if (this.#installing.has(app)) throw new CraftError(`o ${CRAFT[app].title} está sendo instalado`);
    this.installer.uninstall(app);
    this.#emit({ type: 'catalog', entry: this.entry(app) });
    return this.entry(app);
  }

  /** Testes: espera a instalação em andamento. */
  installing(app: CraftApp): Promise<void> {
    return this.#installing.get(app) ?? Promise.resolve();
  }

  // Itens ---------------------------------------------------------------------

  all(): CraftItem[] {
    return [...this.#items.values()];
  }

  of(ws: string): CraftItem[] {
    return this.all().filter((c) => c.ws === ws);
  }

  get(id: string): CraftItem | undefined {
    return this.#items.get(id);
  }

  has(id: string): boolean {
    return this.#items.has(id);
  }

  ui(id: string): UiCraft | null {
    const c = this.#items.get(id);
    if (!c) return null;
    const running = !!this.runner.session(id);
    return { ...c, running, starting: !running && this.runner.starting(id), error: this.#errors.get(id) ?? null, pid: this.runner.session(id)?.pid ?? null } as UiCraft;
  }

  uis(): UiCraft[] {
    return this.all().map((c) => this.ui(c.id)!);
  }

  add(input: { ws: string; app: CraftApp; project?: string | null }): UiCraft {
    if (!this.installer.installed(input.app)) throw new CraftError(`instale o ${CRAFT[input.app].title} antes (botão Criação na barra)`);
    const c: CraftItem = { id: newId('craft'), ws: input.ws, app: input.app, project: input.project ?? null };
    this.#items.set(c.id, c);
    this.#emit({ type: 'craft', craft: this.ui(c.id)! });
    return this.ui(c.id)!;
  }

  /** Volta do canvas gravado ou da lixeira (desfazer). */
  restore(c: CraftItem): void {
    this.#items.set(c.id, { id: c.id, ws: c.ws, app: c.app, project: c.project ?? null });
    this.#emit({ type: 'craft', craft: this.ui(c.id)! });
  }

  update(id: string, patch: { project?: string | null | undefined }): UiCraft {
    const c = this.#items.get(id);
    if (!c) throw new CraftError(`app inexistente: ${id}`);
    if (patch.project !== undefined) c.project = patch.project?.trim() || null;
    this.#emit({ type: 'craft', craft: this.ui(id)! });
    return this.ui(id)!;
  }

  remove(id: string): boolean {
    if (!this.#items.has(id)) return false;
    this.runner.close(id);
    this.#items.delete(id);
    this.#errors.delete(id);
    this.#emit({ type: 'removed', id });
    return true;
  }

  /** Abre o app (ou devolve o já aberto) e espera o canal de controle. */
  readonly #restarts = new Map<string, number[]>();

  #mayRestart(id: string): boolean {
    const now = Date.now();
    const recent = (this.#restarts.get(id) ?? []).filter((t) => now - t < 10 * 60_000);
    if (recent.length >= 3) return false;
    recent.push(now);
    this.#restarts.set(id, recent);
    return true;
  }

  async open(id: string, how: { recover?: boolean } = {}): Promise<UiCraft> {
    const c = this.#items.get(id);
    if (!c) throw new CraftError(`app inexistente: ${id}`);
    const inst = this.installer.installed(c.app);
    if (!inst) throw new CraftError(`o ${CRAFT[c.app].title} não está instalado (botão Criação na barra)`);
    const root = this.#o.folderOf(c.ws);
    mkdirSync(root, { recursive: true });
    // Fechou ao abrir num modo de desenho que não é o último: desce um degrau e tenta de novo.
    for (;;) {
      const mode = this.graphicsMode(c.app);
      try {
        await this.runner.open(id, c.app, { dir: inst.dir, root, files: c.project ? [c.project] : [], extraArgs: mode.args, extraEnv: mode.env, ...(how.recover && { recover: true }) });
        return this.ui(id)!;
      } catch (e) {
        const msg = (e as Error).message;
        if (!/fechou ao abrir/.test(msg) || !this.#stepDown(c.app, `${msg} (modo ${mode.name})`)) throw e;
      }
    }
  }

  /**
   * O modo de desenho da instalação (H28): o salvo; sem nenhum, o primeiro. Quem estava no
   * desenho seguro antigo (H27, `safeGraphics`) volta a tentar o primeiro, já que agora a escada
   * desce sozinha se ele cair.
   */
  graphicsMode(app: CraftApp): GraphicsMode {
    const modes = CRAFT[app].graphics;
    const s = this.installer.settings(app);
    // H41: quem foi rebaixado ao último modo (o lento) por uma queda no meio do uso volta ao de
    // antes, uma vez: a regra nova só rebaixa se a queda se repetir.
    if ((s.graphicsRev ?? 1) < 2 && modes.length > 1 && s.graphics === modes[modes.length - 1]!.name && GPU_CRASH.test(s.reason ?? '')) {
      const back = modes[modes.length - 2]!;
      try {
        this.installer.saveSettings(app, { graphics: back.name, graphicsRev: 2, reason: `voltou ao modo ${back.name} (H41): ${s.reason ?? ''}`.slice(0, 300) });
      } catch {
        // sem gravar: tenta de novo na próxima
      }
      return back;
    }
    return modes.find((m) => m.name === s.graphics) ?? modes[0]!;
  }

  /**
   * A tela do app ficou em branco (H29): o driver da placa às vezes aceita um modo e não desenha
   * nada nele (o OpenGL da Intel UHD fez isso). Desce um degrau e reabre; `false` se já está no
   * último modo (aí não há o que tentar).
   */
  blank(id: string): boolean {
    const c = this.#items.get(id);
    if (!c || !this.runner.session(id)) return false;
    const mode = this.graphicsMode(c.app);
    if (!this.#stepDown(c.app, `a tela do ${CRAFT[c.app].title} ficou em branco no modo ${mode.name}`)) return false;
    this.#reopen.add(id);
    if (!this.runner.close(id)) {
      this.#reopen.delete(id);
      return false;
    }
    return true;
  }

  /** H41: queda pela placa. Desce de modo só se foi logo ao abrir ou se repete; senão, reabre igual. */
  #gpuCrash(id: string, app: CraftApp, error: string): void {
    const now = Date.now();
    const up = now - (this.#runningSince.get(id) ?? now);
    const recent = (this.#gpuCrashes.get(app) ?? []).filter((t) => now - t < GPU_CRASH_RULE.windowMs);
    recent.push(now);
    this.#gpuCrashes.set(app, recent);
    if (up < GPU_CRASH_RULE.earlyMs || recent.length >= GPU_CRASH_RULE.count) {
      this.#stepDown(app, error);
      this.#gpuCrashes.set(app, []);
    }
  }

  /** Desce um degrau na escada de modos; `false` se já está no último. */
  #stepDown(app: CraftApp, reason: string): boolean {
    const modes = CRAFT[app].graphics;
    const i = modes.indexOf(this.graphicsMode(app));
    const next = modes[i + 1];
    if (!next) return false;
    try {
      this.installer.saveSettings(app, { graphics: next.name, graphicsRev: 2, reason: reason.slice(0, 300) });
    } catch {
      return false;
    }
    return true;
  }

  close(id: string): boolean {
    return this.runner.close(id);
  }

  /** Para o agente (`regente mcp`): como listar e como falar com o app. */
  info(id: string, label: string): CraftInfo {
    const c = this.#items.get(id)!;
    const def = CRAFT[c.app];
    const inst = this.installer.installed(c.app);
    const s = this.runner.session(id);
    const cli = inst ? this.#command(join(inst.dir, def.cli)) : null;
    return {
      id,
      app: c.app,
      title: def.title,
      label,
      version: inst?.version ?? null,
      list: cli ? { command: cli.command, args: [...cli.args, 'mcp'] } : null,
      project: c.project,
      root: this.#o.folderOf(c.ws),
      running: !!s,
      bridge: s && cli ? { command: cli.command, args: [...cli.args, ...def.mcpArgs({ port: s.port, tokenFile: s.tokenFile })], env: def.env(s.token) } : null,
    };
  }

  shutdown(): void {
    this.runner.shutdown();
  }
}
