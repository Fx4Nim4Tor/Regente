/**
 * Simulador Android no canvas (D5): o emulador de verdade do Android SDK, sem janela própria, e a
 * tela dele dentro de um nó. Como o Android Studio faz com o emulador embutido:
 *
 * - liga `emulator -avd <aparelho> -no-window -grpc <porta>` (uma vez por aparelho; vários nós do
 *   mesmo aparelho veem a mesma tela), ou se conecta a um que já está ligado (E1);
 * - a tela vem por gRPC (`streamScreenshot`, só quando muda), já no tamanho do nó, em RGB;
 * - toque, teclas e texto vão pelo mesmo gRPC; o que precisa do sistema (abrir um endereço, ler
 *   os textos da tela) vai pelo `adb` do SDK.
 *
 * Os aparelhos em uso são desligados ao fechar o Regente, e os que nenhum nó usa depois de 2 min,
 * pelo console do emulador (`kill`, que guarda o estado para o próximo boot rápido).
 */
import { spawn, type ChildProcess } from 'node:child_process';
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { join } from 'node:path';
import * as grpc from '@grpc/grpc-js';
import * as loader from '@grpc/proto-loader';
import { nativeImage } from 'electron';
import { Adb } from './android/adb.ts';
import { DeviceAgent, type UiDump } from './android/agent.ts';
import { DeviceSession, runScript, type Device } from './android/commands.ts';
import { alive, consoleCommand, killTree, listAvds, parseIni, runningEmulators, sdkDir } from './android/emulator.ts';
import { REGENTE_PHONE, WARM_MARK, createPhone, phoneExists } from './android/avd-create.ts';
import { acceptLicense, fetchImageInfo, imageInstalled, installImage, licenseAccepted, type ImageInfo, type InstallProgress } from './android/sdk-images.ts';
import { RAM_CHOICES, CORE_CHOICES, gpuInUse, isSoftwareGpu, loadPerf, perfArgs, perfLimits, quickBoot, savePerf, type AndroidPerf, type PerfLimits } from './android/perf.ts';

export { sdkDir };
export type { AndroidPerf };

const BOOT_TIMEOUT_MS = 300_000;
/** Tela ao vivo: no máximo ~30 quadros por segundo para a janela (G3). */
const FRAME_MS = 33;
/** Aquecimento do primeiro boot: espera a carga do aparelho baixar, por até este tempo. */
const WARMUP_MAX_MS = 12 * 60_000;

/** Um aparelho na lista, com a versão do Android (G3). */
export interface AvdEntry {
  name: string;
  /** Nível da API (34 = Android 14), se der para ler do `config.ini`. */
  api: number | null;
  /** O aparelho do Regente (Android 14 com Play Store). */
  recommended: boolean;
  /** Aviso de compatibilidade (Android novo demais para muitos apps). */
  warning: string | null;
}

/** Nome comercial da versão do Android pela API. */
export function androidVersion(api: number | null): string {
  const names: Record<number, string> = { 29: '10', 30: '11', 31: '12', 32: '12L', 33: '13', 34: '14', 35: '15', 36: '16', 37: '17' };
  return api === null ? '?' : (names[api] ?? `API ${api}`);
}

/** Situação do Android 14 do Regente: imagem instalada, aparelho criado, licença. */
export interface PhoneSetup {
  sdk: boolean;
  installed: boolean;
  exists: boolean;
  /** Tamanho do download (MB), se a imagem falta. */
  sizeMb: number | null;
  license: { id: string; text: string; accepted: boolean } | null;
  /** Instalação em curso agora. */
  installing: InstallProgress | null;
}
const EXE = process.platform === 'win32' ? '.exe' : '';
/** Sem nó no canvas por este tempo, o aparelho é desligado (salvando o estado). */
const IDLE_SHUTDOWN_MS = 120_000;

export type BootKind = 'running' | 'ready' | 'none' | 'changed';

/** O que o menu "Desempenho" do nó mostra (F1). */
export interface PerfInfo {
  perf: AndroidPerf;
  /** Ainda não escolhido: é o padrão sugerido. */
  saved: boolean;
  limits: PerfLimits;
  ram: readonly number[];
  cores: readonly number[];
  /** Modo de vídeo em uso agora (`host`, `lavapipe`...), se ligado. */
  gpuNow: string | null;
  software: boolean;
  /** Por que caiu no vídeo por software, se caiu. */
  fallback: string | null;
}

export interface AndroidFrame {
  view: string;
  width: number;
  height: number;
  /** RGB, 3 bytes por pixel. */
  data: Uint8Array;
}

export type AndroidInput =
  | { kind: 'mouse'; x: number; y: number; buttons: number }
  | { kind: 'key'; key: string }
  | { kind: 'text'; text: string }
  | { kind: 'wheel'; dy: number };

type Client = grpc.Client & Record<string, (...a: unknown[]) => unknown>;

class Emulator {
  readonly avd: string;
  readonly port: number;
  readonly grpcPort: number;
  readonly client: Client;
  readonly proc: ChildProcess | null;
  readonly #meta = new grpc.Metadata();
  /** Tamanho da tela do aparelho (px), para converter o toque. */
  lcd = { width: 1080, height: 2400 };
  ready: Promise<void>;
  exited = false;

  constructor(avd: string, port: number, grpcPort: number, proc: ChildProcess | null, Ctor: grpc.ServiceClientConstructor, token: string | null = null) {
    this.avd = avd;
    this.port = port;
    this.grpcPort = grpcPort;
    this.proc = proc;
    if (token) this.#meta.set('authorization', `Bearer ${token}`);
    this.client = new Ctor(`127.0.0.1:${grpcPort}`, grpc.credentials.createInsecure(), { 'grpc.max_receive_message_length': 64 * 1024 * 1024 }) as Client;
    proc?.once('exit', () => (this.exited = true));
    this.ready = this.#boot();
  }

  get serial(): string {
    return `emulator-${this.port}`;
  }

  /** Processo do emulador (o `qemu`), pelo arquivo que ele anuncia; o `proc` é só o lançador. */
  get pid(): number | null {
    return runningEmulators().find((r) => r.port === this.port)?.pid ?? null;
  }

  call<T = unknown>(method: string, arg: unknown, timeoutMs = 10_000): Promise<T> {
    return new Promise((resolve, reject) => {
      const fn = this.client[method] as (a: unknown, m: grpc.Metadata, o: grpc.CallOptions, cb: (e: Error | null, r: T) => void) => void;
      fn.call(this.client, arg, this.#meta, { deadline: Date.now() + timeoutMs }, (e, r) => (e ? reject(e) : resolve(r)));
    });
  }

  #input: grpc.ClientWritableStream<unknown> | null = null;

  /**
   * Toque, teclas e roda por um fluxo só, aberto uma vez (E2): sem uma chamada com prazo por
   * movimento do dedo. Se o fluxo cair, o próximo evento abre outro.
   */
  send(event: unknown): void {
    if (!this.#input) {
      const s = (this.client['streamInputEvent'] as (m: grpc.Metadata, cb: (e: Error | null) => void) => grpc.ClientWritableStream<unknown>).call(this.client, this.#meta, () => {
        if (this.#input === s) this.#input = null;
      });
      s.on('error', () => {
        if (this.#input === s) this.#input = null;
      });
      this.#input = s;
    }
    this.#input.write(event);
  }

  closeInput(): void {
    this.#input?.end();
    this.#input = null;
  }

  /** Fluxo do servidor (tela), com o token quando há. */
  serverStream<T>(method: string, arg: unknown): grpc.ClientReadableStream<T> {
    return (this.client[method] as (a: unknown, m: grpc.Metadata) => grpc.ClientReadableStream<T>).call(this.client, arg, this.#meta);
  }

  async #boot(): Promise<void> {
    const t0 = Date.now();
    for (;;) {
      if (this.exited) throw new Error(`o emulador ${this.avd} fechou ao iniciar (o aparelho está aberto em outro lugar, ou falta memória?)`);
      if (Date.now() - t0 > BOOT_TIMEOUT_MS) throw new Error(`o Android não terminou de iniciar em ${BOOT_TIMEOUT_MS / 1000} s`);
      try {
        const st = await this.call<{ booted: boolean; hardwareConfig?: { entry?: Array<{ key: string; value: string }> } }>('getStatus', {}, 3000);
        if (st.booted) {
          const hw = Object.fromEntries((st.hardwareConfig?.entry ?? []).map((e) => [e.key, e.value]));
          const w = Number(hw['hw.lcd.width']);
          const h = Number(hw['hw.lcd.height']);
          if (w > 0 && h > 0) this.lcd = { width: w, height: h };
          return;
        }
      } catch {
        // gRPC ainda não abriu
      }
      await new Promise((r) => setTimeout(r, 300));
    }
  }
}

/** Dedo único (id 0): `down` com pressão; soltar é pressão zero. */
function touch(x: number, y: number, down: boolean): unknown {
  return { touch_event: { touches: [{ x, y, identifier: 0, pressure: down ? 1024 : 0, touch_major: down ? 8 : 0, expiration: down ? 'NEVER_EXPIRE' : 'EVENT_EXPIRATION_UNSPECIFIED' }] } };
}

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const s = createServer();
    s.once('error', reject);
    s.listen(0, '127.0.0.1', () => {
      const a = s.address();
      s.close(() => resolve(typeof a === 'object' && a ? a.port : 0));
    });
  });
}

function portFree(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const s = createServer();
    s.once('error', () => resolve(false));
    s.listen(port, '127.0.0.1', () => s.close(() => resolve(true)));
  });
}

export class AndroidManager {
  #sdk: string | null = sdkDir();
  /** O `.dex` do ajudante que roda dentro do aparelho (E3). */
  readonly #dexPath: string;
  #adbTcp: Adb | null = null;
  #agents = new Map<string, DeviceAgent>();
  /** Última tela lida por aparelho (para `tap 3` e "screen unchanged"). */
  #sessions = new Map<string, DeviceSession>();

  readonly #log: (line: string) => void;
  /** Onde ficam a escolha de desempenho de cada aparelho (`<aparelho>.json`) e o registro do emulador. */
  readonly #dataDir: string | null;

  constructor(dexPath: string, log: (line: string) => void = () => {}, dataDir: string | null = null) {
    this.#dexPath = dexPath;
    this.#log = log;
    this.#dataDir = dataDir;
  }

  #ctor: grpc.ServiceClientConstructor | null = null;
  #emus = new Map<string, Emulator>();
  #streams = new Map<string, grpc.ClientReadableStream<unknown>>();
  /** O que cada vista pediu em `stream`, para voltar a mandar a tela depois de uma pausa. */
  #wanted = new Map<string, { avd: string; width: number; height: number; send: (f: AndroidFrame) => void }>();
  /** Janela minimizada ou escondida: nenhum fluxo de tela fica aberto. */
  #paused = false;
  /** Aparelhos que caíram no vídeo por software neste boot, e por quê (F1). */
  #fallback = new Map<string, string>();
  /** Aparelhos que algum nó do canvas usa; os outros desligam depois de um tempo. */
  #idle = new Map<string, ReturnType<typeof setTimeout>>();

  #avdDir(avd: string): string | null {
    return listAvds().find((x) => x.name === avd)?.dir ?? null;
  }

  /** RAM, núcleos e vídeo deste aparelho: o que o usuário escolheu, ou o padrão sugerido. */
  #perf(avd: string): { perf: AndroidPerf; saved: boolean } {
    const dir = this.#avdDir(avd);
    if (!this.#dataDir || !dir) return loadPerf('', avd, dir ?? '');
    return loadPerf(this.#dataDir, avd, dir);
  }

  perfInfo(avd: string): PerfInfo {
    const { perf, saved } = this.#perf(avd);
    const dir = this.#avdDir(avd);
    const on = this.#emus.get(avd);
    const gpuNow = on && !on.exited && dir ? gpuInUse(dir) : null;
    return { perf, saved, limits: perfLimits(), ram: RAM_CHOICES, cores: CORE_CHOICES, gpuNow, software: isSoftwareGpu(gpuNow), fallback: this.#fallback.get(avd) ?? null };
  }

  /**
   * Grava RAM, núcleos e vídeo do aparelho. Se ele estiver ligado com outra configuração, reinicia
   * (o estado salvo não serve com outra RAM: o boot é frio, 1 a 2 min).
   */
  async setPerf(avd: string, p: AndroidPerf): Promise<{ restarted: boolean }> {
    if (!this.#dataDir) throw new Error('sem pasta para guardar a configuração');
    const before = this.#perf(avd).perf;
    savePerf(this.#dataDir, avd, p);
    const now = this.#perf(avd).perf;
    this.#fallback.delete(avd);
    const on = this.#emus.get(avd);
    const changed = now.ramMb !== before.ramMb || now.cores !== before.cores || now.gpu !== before.gpu;
    this.#log(`${avd}: desempenho ${now.ramMb} MB, ${now.cores} núcleos, vídeo ${now.gpu}`);
    if (on && !on.exited && (changed || this.perfInfo(avd).software)) {
      await this.restart(avd);
      return { restarted: true };
    }
    return { restarted: false };
  }

  /** Últimas linhas do registro do emulador (para explicar uma falha no boot). */
  #emuLogTail(avd: string): string {
    if (!this.#dataDir) return '';
    try {
      const text = readFileSync(join(this.#dataDir, `${avd}.emulator.log`), 'utf8');
      return text.split(/\r?\n/).filter((l) => /error|fail|fatal|cannot|unable|lock|vulkan|gpu|opengl|another/i.test(l)).slice(-4).join(' | ');
    } catch {
      return '';
    }
  }

  /**
   * Espera o aparelho ser liberado depois de matar o emulador: o `hardware-qemu.ini.lock` some
   * quando ele sai direito, mas um `taskkill /F` pode deixá-lo para trás, e aí o próximo emulador
   * não abre o aparelho (era isso que fazia o Reiniciar cair no vídeo por software).
   */
  async #waitUnlocked(avd: string, ms = 10_000): Promise<void> {
    const dir = this.#avdDir(avd);
    if (!dir) return;
    const lock = join(dir, 'hardware-qemu.ini.lock');
    const until = Date.now() + ms;
    while (existsSync(lock) && Date.now() < until) await new Promise((r) => setTimeout(r, 250));
    if (existsSync(lock) && !runningEmulators().some((r) => r.avd === avd)) {
      try {
        rmSync(lock, { recursive: true, force: true });
        this.#log(`${avd}: trava antiga do aparelho removida`);
      } catch {
        // o próximo boot avisa
      }
    }
  }

  get available(): boolean {
    return this.#sdk !== null;
  }

  /**
   * Aparelhos virtuais (AVDs), lidos dos arquivos (instantâneo). O Regente Phone vem primeiro; os de
   * Android novo demais (API 35+) levam um aviso de compatibilidade.
   */
  list(): { sdk: string | null; avds: string[]; devices: AvdEntry[] } {
    if (!this.#sdk) return { sdk: null, avds: [], devices: [] };
    const devices = listAvds().map((a): AvdEntry => {
      let api: number | null = null;
      try {
        const cfg = parseIni(readFileSync(join(a.dir, 'config.ini'), 'utf8'));
        const m = (cfg['target'] ?? cfg['image.sysdir.1'] ?? '').match(/android-(\d+)/);
        api = m ? Number(m[1]) : null;
      } catch {
        // sem versão
      }
      const recommended = a.name === REGENTE_PHONE;
      const warning = api !== null && api >= 35 ? `Android ${androidVersion(api)} é novo demais: muitos apps ainda não são compatíveis. Use o Regente Phone (Android 14) para testar apps.` : null;
      return { name: a.name, api, recommended, warning };
    });
    devices.sort((x, y) => Number(y.recommended) - Number(x.recommended) || x.name.localeCompare(y.name));
    return { sdk: this.#sdk, avds: devices.map((d) => d.name), devices };
  }

  #image: ImageInfo | null = null;
  #installing: InstallProgress | null = null;
  #installJob: Promise<string> | null = null;

  /** Situação do Android 14 (G3). Consulta o índice do Google só quando a imagem falta. */
  async phoneSetup(): Promise<PhoneSetup> {
    const sdk = this.#sdk;
    if (!sdk) return { sdk: false, installed: false, exists: false, sizeMb: null, license: null, installing: null };
    const installed = imageInstalled(sdk);
    const exists = phoneExists();
    if (installed) return { sdk: true, installed, exists, sizeMb: null, license: null, installing: this.#installing };
    this.#image ??= await fetchImageInfo();
    const img = this.#image;
    return {
      sdk: true,
      installed,
      exists,
      sizeMb: Math.round(img.size / 1048576),
      license: { id: img.licenseId, text: img.licenseText, accepted: licenseAccepted(sdk, img.licenseId, img.licenseText) },
      installing: this.#installing,
    };
  }

  /**
   * Instala o Android 14 e cria o Regente Phone (G3). `accept`: você aceitou a licença agora na
   * tela (sem isso, só segue se ela já estava aceita no SDK). Devolve o nome do aparelho.
   */
  installPhone(accept: boolean, onProgress: (p: InstallProgress) => void): Promise<string> {
    if (this.#installJob) return this.#installJob;
    const sdk = this.#sdk;
    if (!sdk) return Promise.reject(new Error('Android SDK não encontrado (instale o Android Studio)'));
    this.#installJob = (async () => {
      try {
        if (!imageInstalled(sdk)) {
          this.#image ??= await fetchImageInfo();
          const img = this.#image;
          if (accept) acceptLicense(sdk, img.licenseId, img.licenseText);
          if (!licenseAccepted(sdk, img.licenseId, img.licenseText)) throw new Error('aceite a licença do Android SDK para baixar o Android 14');
          this.#log(`instalando Android 14 (${Math.round(img.size / 1048576)} MB) de ${img.url}`);
          await installImage(sdk, img, (p) => {
            this.#installing = p;
            onProgress(p);
          });
        }
        createPhone();
        this.#log(`${REGENTE_PHONE}: aparelho criado`);
        onProgress({ phase: 'done', done: 1, total: 1 });
        return REGENTE_PHONE;
      } finally {
        this.#installing = null;
        this.#installJob = null;
      }
    })();
    return this.#installJob;
  }

  /** Aparelhos no primeiro boot (aquecimento em curso), para o nó avisar. */
  #warming = new Set<string>();

  warming(avd: string): boolean {
    return this.#warming.has(avd);
  }

  /**
   * Primeiro boot do Regente Phone (G3): o Play Services se atualiza e o Android compila apps em
   * segundo plano por minutos, e é aí que aparecem os "não está respondendo". O aparelho já fica
   * usável; o nó avisa "preparando" até a carga baixar, e as animações ficam em 0,5 (continua
   * parecendo um celular e alivia o vídeo).
   */
  async #warmup(avd: string, dir: string): Promise<void> {
    if (this.#warming.has(avd)) return;
    this.#warming.add(avd);
    const t0 = Date.now();
    try {
      await this.shell(avd, 'settings put global window_animation_scale 0.5; settings put global transition_animation_scale 0.5; settings put global animator_duration_scale 0.5', 20_000);
      // "Calmo": carga de 1 min abaixo de 60% dos núcleos em 3 leituras seguidas. Com a tela ao vivo
      // no nó a carga fica em ~1,5 a 2 mesmo parado (medido), então um limite fixo baixo nunca chegava.
      const limit = Math.max(1.5, this.#perf(avd).perf.cores * 0.6);
      let calm = 0;
      while (Date.now() - t0 < WARMUP_MAX_MS && this.#emus.get(avd) && calm < 3) {
        await new Promise((r) => setTimeout(r, 10_000));
        const load = Number((await this.shell(avd, 'cat /proc/loadavg', 10_000).catch(() => '9')).split(/\s+/)[0]);
        calm = load < limit ? calm + 1 : 0;
      }
      if (!this.#emus.get(avd)) return;
      const anr = await this.shell(avd, 'logcat -d -b events -s am_anr 2>/dev/null | grep -c am_anr', 15_000).catch(() => '?');
      writeFileSync(join(dir, WARM_MARK), `${new Date().toISOString()} ${Math.round((Date.now() - t0) / 1000)} s, ANRs no boot: ${anr.trim()}\n`);
      this.#log(`${avd}: aquecimento do primeiro boot terminou em ${Math.round((Date.now() - t0) / 1000)} s (ANRs: ${anr.trim()})`);
    } catch (e) {
      this.#log(`${avd}: aquecimento interrompido: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      this.#warming.delete(avd);
    }
  }

  /**
   * Como vai ser o boot (para o nó avisar quando vai demorar) e a última tela salva do aparelho
   * (PNG em base64, mostrada esmaecida enquanto liga).
   */
  info(avd: string): { boot: BootKind; poster: string | null } {
    const emu = this.#emus.get(avd);
    if ((emu && !emu.exited) || runningEmulators().some((r) => r.avd === avd)) return { boot: 'running', poster: null };
    const a = listAvds().find((x) => x.name === avd);
    if (!a) return { boot: 'none', poster: null };
    let poster: string | null = null;
    try {
      poster = readFileSync(join(a.dir, 'snapshots', 'default_boot', 'screenshot.png')).toString('base64');
    } catch {
      // sem estado salvo
    }
    return { boot: quickBoot(a.dir, this.#perf(avd).perf), poster };
  }

  /**
   * Os aparelhos que os nós do canvas usam agora. Um aparelho ligado que sai da lista desliga depois
   * de {@link IDLE_SHUTDOWN_MS} (salvando o estado); se voltar antes, continua ligado.
   */
  keep(avds: string[]): void {
    const want = new Set(avds);
    for (const avd of want) {
      clearTimeout(this.#idle.get(avd));
      this.#idle.delete(avd);
    }
    for (const avd of this.#emus.keys()) {
      if (want.has(avd) || this.#idle.has(avd)) continue;
      this.#idle.set(
        avd,
        setTimeout(() => {
          this.#idle.delete(avd);
          void this.stop(avd);
        }, IDLE_SHUTDOWN_MS),
      );
    }
  }

  #client(): grpc.ServiceClientConstructor {
    if (this.#ctor) return this.#ctor;
    const lib = join(this.#sdk!, 'emulator', 'lib');
    const def = loader.loadSync(join(lib, 'emulator_controller.proto'), { keepCase: true, enums: String, longs: Number, defaults: true, includeDirs: [lib] });
    const pkg = grpc.loadPackageDefinition(def) as unknown as { android: { emulation: { control: { EmulatorController: grpc.ServiceClientConstructor } } } };
    this.#ctor = pkg.android.emulation.control.EmulatorController;
    return this.#ctor;
  }

  /** Liga o aparelho (ou reaproveita o já ligado) e espera o Android terminar de iniciar. */
  /**
   * Reinicia o aparelho do zero, sem o estado salvo: para quando o Android travou (por exemplo, a
   * leitura da tela não responde porque o estado salvo ficou ruim). Mata o emulador sem salvar e
   * liga com `-no-snapshot-load` (leva 1 a 2 min; ao fechar, o estado novo é salvo).
   */
  async restart(avd: string): Promise<{ width: number; height: number }> {
    if (!/^[\w.-]{1,100}$/.test(avd)) throw new Error('nome de aparelho inválido');
    const emu = this.#emus.get(avd);
    const pid = emu?.pid ?? runningEmulators().find((r) => r.avd === avd)?.pid ?? null;
    if (emu) {
      this.#emus.delete(avd);
      this.#dropStreams(avd);
      emu.closeInput();
      emu.client.close();
      this.#agents.get(emu.serial)?.close();
      this.#agents.delete(emu.serial);
    }
    this.#sessions.delete(avd);
    if (pid) {
      killTree(pid);
      const until = Date.now() + 20_000;
      while (alive(pid) && Date.now() < until) await new Promise((r) => setTimeout(r, 300));
    }
    await this.#waitUnlocked(avd);
    this.#fallback.delete(avd);
    this.#log(`${avd}: reiniciando do zero (sem o estado salvo)`);
    return this.start(avd, true);
  }

  /**
   * Liga o aparelho (ou reaproveita o já ligado) e espera o Android terminar de iniciar. Com RAM,
   * núcleos e vídeo do aparelho (F1). Se o emulador fechar ao iniciar com a placa de vídeo, tenta de
   * novo uma vez (o aparelho podia ainda estar travado pelo emulador anterior) e só então cai no
   * vídeo por software, neste aparelho e neste boot, avisando no nó.
   */
  async start(avd: string, cold = false, attempt = 0): Promise<{ width: number; height: number }> {
    if (!this.#sdk) throw new Error('Android SDK não encontrado (instale o Android Studio e crie um aparelho virtual)');
    if (!/^[\w.-]{1,100}$/.test(avd)) throw new Error('nome de aparelho inválido');
    clearTimeout(this.#idle.get(avd));
    this.#idle.delete(avd);
    let emu = this.#emus.get(avd);
    if (!emu || emu.exited) {
      // Já ligado (sobrou de uma queda do app, ou outro programa ligou): só conecta.
      const on = runningEmulators().find((r) => r.avd === avd && r.grpcPort);
      if (on?.grpcPort) {
        emu = new Emulator(avd, on.port, on.grpcPort, null, this.#client(), on.grpcToken);
        this.#emus.set(avd, emu);
      }
    }
    if (!emu || emu.exited) {
      let port = 0;
      for (let p = 5560; p < 5680; p += 2) {
        if ((await portFree(p)) && (await portFree(p + 1))) {
          port = p;
          break;
        }
      }
      if (!port) throw new Error('sem porta livre para o emulador');
      const grpcPort = await freePort();
      const perf = { ...this.#perf(avd).perf, ...(this.#fallback.has(avd) && { gpu: 'auto' as const }) };
      // A saída do emulador vai para um arquivo (e não para um pipe): o emulador continua de pé se
      // o Regente cair, e o motivo de uma falha no boot fica registrado.
      let out: number | 'ignore' = 'ignore';
      if (this.#dataDir) {
        try {
          mkdirSync(this.#dataDir, { recursive: true });
          out = openSync(join(this.#dataDir, `${avd}.emulator.log`), 'w');
        } catch {
          out = 'ignore';
        }
      }
      const proc = spawn(
        join(this.#sdk, 'emulator', `emulator${EXE}`),
        ['-avd', avd, '-port', String(port), '-grpc', String(grpcPort), '-no-window', '-no-audio', '-no-boot-anim', ...perfArgs(perf), ...(cold ? ['-no-snapshot-load'] : [])],
        // Pasta do SDK: herdando a do app, o emulador (que segue ligado um tempo) travava a pasta do Regente.
        { stdio: ['ignore', out, out], windowsHide: true, cwd: this.#sdk },
      );
      if (typeof out === 'number') closeSync(out);
      this.#log(`${avd}: ligando com ${perf.ramMb} MB, ${perf.cores} núcleos, vídeo ${perf.gpu}${cold ? ', do zero' : ''}`);
      emu = new Emulator(avd, port, grpcPort, proc, this.#client());
      this.#emus.set(avd, emu);
    }
    try {
      await emu.ready;
    } catch (e) {
      this.#emus.delete(avd);
      const pid = emu.pid;
      if (pid) killTree(pid);
      else emu.proc?.kill();
      if (emu.proc && emu.exited) {
        const why = this.#emuLogTail(avd) || (e instanceof Error ? e.message : String(e));
        this.#log(`${avd}: o emulador fechou ao iniciar: ${why}`);
        await this.#waitUnlocked(avd);
        if (attempt === 0) return this.start(avd, cold, 1);
        if (attempt === 1 && this.#perf(avd).perf.gpu === 'host' && !this.#fallback.has(avd)) {
          this.#fallback.set(avd, why.slice(0, 300));
          this.#log(`${avd}: a placa de vídeo não funcionou; ligando com vídeo por software (lento)`);
          return this.start(avd, cold, 2);
        }
      }
      throw e;
    }
    // Já sobe o ajudante no aparelho (leva alguns segundos logo depois do boot), para a primeira
    // leitura de um agente não esperar por ele.
    if (!this.#agents.has(emu.serial)) {
      const dir = this.#avdDir(avd);
      const mode = dir ? gpuInUse(dir) : null;
      this.#log(`${avd} pronto (${emu.proc ? 'boot' : 'já estava ligado'}, vídeo ${mode ?? '?'}${isSoftwareGpu(mode) ? ' = por software, lento' : ''}) em ${emu.serial}`);
      // A tela pode ter apagado por inatividade (e o estado salvo volta assim): acorda, tira a tela
      // de bloqueio e mantém acesa enquanto está "na tomada" (o emulador sempre está).
      void this.shell(avd, 'input keyevent KEYCODE_WAKEUP; wm dismiss-keyguard; svc power stayon true', 15_000).catch((e: unknown) => this.#log(`não consegui acordar a tela: ${e instanceof Error ? e.message : String(e)}`));
      void this.#retryOffline(emu, () => this.#agent(emu).dump(0)).catch((e: unknown) => this.#log(`primeira leitura falhou: ${e instanceof Error ? e.message : String(e)}`));
      // Primeiro boot do aparelho do Regente: aquecimento (G3).
      if (avd === REGENTE_PHONE && dir && !existsSync(join(dir, WARM_MARK))) void this.#warmup(avd, dir);
    }
    return emu.lcd;
  }

  /**
   * Desliga um aparelho salvando o estado (o próximo boot é rápido): pelo console do emulador; se
   * ele não responder, mata o processo (aí o estado não é salvo). Não espera o emulador terminar de
   * salvar, só que ele aceite o pedido.
   */
  async stop(avd: string): Promise<void> {
    const emu = this.#emus.get(avd);
    if (!emu) return;
    this.#emus.delete(avd);
    this.#dropStreams(avd);
    emu.closeInput();
    this.#agents.get(emu.serial)?.close();
    this.#agents.delete(emu.serial);
    this.#sessions.delete(avd);
    emu.client.close();
    if (emu.exited) return;
    const pid = emu.pid;
    try {
      await consoleCommand(emu.port, 'kill', 4000);
    } catch {
      if (pid) killTree(pid);
      else emu.proc?.kill();
      return;
    }
    // Se em 60 s ainda estiver vivo (travou ao salvar), mata.
    if (pid) {
      const t = setTimeout(() => alive(pid) && killTree(pid), 60_000);
      t.unref();
    }
  }

  /** Começa a mandar a tela do aparelho no tamanho pedido para `send` (troca o fluxo anterior da mesma vista). */
  stream(view: string, avd: string, width: number, height: number, send: (f: AndroidFrame) => void): void {
    this.unstream(view);
    if (!this.#emus.has(avd)) throw new Error(`o aparelho ${avd} não está ligado`);
    this.#wanted.set(view, { avd, width, height, send });
    if (!this.#paused) this.#open(view);
  }

  /**
   * Pausa (ou volta a mandar) todas as telas: com a janela minimizada ou escondida na bandeja, nenhum
   * quadro RGBA é pedido ao emulador. Ao voltar, cada vista reabre o fluxo no tamanho que pediu.
   */
  setPaused(paused: boolean): void {
    if (this.#paused === paused) return;
    this.#paused = paused;
    if (paused) {
      for (const s of this.#streams.values()) s.cancel();
      this.#streams.clear();
    } else for (const view of this.#wanted.keys()) this.#open(view);
  }

  /** Fecha as telas de um aparelho que desligou (as vistas pedem de novo quando ele voltar). */
  #dropStreams(avd: string): void {
    for (const [view, w] of this.#wanted) if (w.avd === avd) this.#wanted.delete(view);
    for (const [view, s] of this.#streams) {
      if ((s as unknown as { avd?: string }).avd === avd) {
        s.cancel();
        this.#streams.delete(view);
      }
    }
  }

  #open(view: string): void {
    const want = this.#wanted.get(view);
    const emu = want && this.#emus.get(want.avd);
    if (!want || !emu || this.#streams.has(view)) return;
    const { avd, width, height, send } = want;
    const s = emu.serverStream<{ format: { width: number; height: number }; image: Buffer }>('streamScreenshot', {
      // RGBA: a janela desenha o quadro direto, sem converter pixel a pixel (E2).
      format: 'RGBA8888',
      width: Math.max(64, Math.round(width)),
      height: Math.max(64, Math.round(height)),
    });
    // No máximo um quadro a cada FRAME_MS (G3): os do meio são trocados pelo mais novo, e o último
    // sempre chega (a tela parada não fica com um quadro velho).
    let last = 0;
    let pending: AndroidFrame | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const flush = () => {
      timer = null;
      if (!pending) return;
      last = Date.now();
      const f = pending;
      pending = null;
      send(f);
    };
    s.on('data', (img) => {
      pending = { view, width: img.format.width, height: img.format.height, data: new Uint8Array(img.image.buffer, img.image.byteOffset, img.image.byteLength) };
      const wait = FRAME_MS - (Date.now() - last);
      if (wait <= 0) flush();
      else timer ??= setTimeout(flush, wait);
    });
    s.on('close', () => timer && clearTimeout(timer));
    s.on('error', () => {});
    Object.assign(s, { avd });
    this.#streams.set(view, s as grpc.ClientReadableStream<unknown>);
  }

  unstream(view: string): void {
    this.#streams.get(view)?.cancel();
    this.#streams.delete(view);
    this.#wanted.delete(view);
  }

  /**
   * Toque, teclas e roda, pelo fluxo de entrada (sem esperar resposta). `x`/`y` do toque de 0 a 1
   * (fração da tela); `buttons` 1 = dedo na tela, 0 = soltou.
   */
  input(avd: string, ev: AndroidInput): void {
    const emu = this.#need(avd);
    switch (ev.kind) {
      case 'mouse':
        emu.send(touch(Math.round(ev.x * emu.lcd.width), Math.round(ev.y * emu.lcd.height), ev.buttons !== 0));
        return;
      case 'key':
        emu.send({ key_event: { eventType: 'keypress', key: ev.key } });
        return;
      case 'text':
        emu.send({ key_event: { eventType: 'keypress', text: ev.text } });
        return;
      case 'wheel':
        // O `wheel_event` não chega aos apps nos aparelhos sem mouse virtual (testado no API 37):
        // a roda vira um arrasto curto no meio da tela, pelo fluxo.
        void this.#drag(emu, ev.dy > 0 ? 0.62 : 0.38, ev.dy > 0 ? 0.38 : 0.62);
        return;
    }
  }

  /** Arrasto vertical de `from` a `to` (frações da altura) no meio da tela, em ~100 ms. */
  async #drag(emu: Emulator, from: number, to: number): Promise<void> {
    const x = Math.round(emu.lcd.width / 2);
    const steps = 8;
    for (let i = 0; i <= steps; i++) {
      emu.send(touch(x, Math.round(emu.lcd.height * (from + ((to - from) * i) / steps)), true));
      await new Promise((r) => setTimeout(r, 12));
    }
    emu.send(touch(x, Math.round(emu.lcd.height * to), false));
  }

  /**
   * Captura para os agentes. Reduzida (540 px de largura, JPEG), já que uma imagem custa tokens pelo
   * tamanho; `full` devolve o PNG no tamanho real. Base64.
   */
  async screenshot(avd: string, full = false): Promise<string> {
    const emu = this.#need(avd);
    if (full) {
      const img = await emu.call<{ image: Buffer }>('getScreenshot', { format: 'PNG' }, 20_000);
      return Buffer.from(img.image).toString('base64');
    }
    const width = Math.min(540, emu.lcd.width);
    const img = await emu.call<{ image: Buffer }>('getScreenshot', { format: 'PNG', width, height: Math.round((width * emu.lcd.height) / emu.lcd.width) }, 20_000);
    return nativeImage.createFromBuffer(Buffer.from(img.image)).toJPEG(80).toString('base64');
  }

  /**
   * A tela como árvore de acessibilidade, pelo ajudante dentro do aparelho (~20 ms; ~0,5 s esperando
   * a tela parar com `idleMs`). Sem o ajudante, pelo `uiautomator` (lento).
   */
  async dump(avd: string, idleMs = 300, changeMs = 0): Promise<UiDump> {
    const emu = this.#need(avd);
    const t0 = Date.now();
    for (;;) {
      let d: UiDump;
      try {
        d = await this.#retryOffline(emu, () => this.#agent(emu).dump(idleMs, changeMs));
      } catch (e) {
        // Nem o ajudante nem o uiautomator leem a tela: o Android travou (visto com um estado salvo
        // ruim). Reiniciar do zero resolve.
        throw new Error(`o Android não responde à leitura da tela (${e instanceof Error ? e.message : String(e)}). Peça ao humano para reiniciar o aparelho pelo botão "Reiniciar" no nó do Android.`, { cause: e });
      }
      // Tela vazia (o app ainda desenhando, logo depois de abrir ou do boot, quando a tela inicial
      // pode levar segundos): lê de novo por até 8 s.
      if (d.nodes.length > 0 || Date.now() - t0 > 8000) return d;
      await new Promise((r) => setTimeout(r, 250));
    }
  }

  /**
   * Comandos dos agentes (E4): um roteiro (`tap 3; type 1 "oi"`) com a tela nova no fim. Ver
   * `android/commands.ts`.
   */
  async exec(avd: string, script: string, quiet = false): Promise<{ ok: boolean; output: string }> {
    const emu = this.#need(avd);
    let ses = this.#sessions.get(avd);
    if (!ses) this.#sessions.set(avd, (ses = new DeviceSession()));
    const dev: Device = {
      width: emu.lcd.width,
      height: emu.lcd.height,
      dump: (idle, change) => this.dump(avd, idle, change),
      mark: () => this.#agent(emu).mark(),
      tap: (x, y, hold) => this.tap(avd, x, y, hold),
      swipe: async (x1, y1, x2, y2, ms) => {
        const steps = Math.max(4, Math.round(ms / 16));
        for (let i = 0; i <= steps; i++) {
          emu.send(touch(Math.round(x1 + ((x2 - x1) * i) / steps), Math.round(y1 + ((y2 - y1) * i) / steps), true));
          await new Promise((r) => setTimeout(r, ms / steps));
        }
        emu.send(touch(x2, y2, false));
        // Deixa a rolagem assentar antes da leitura.
        await new Promise((r) => setTimeout(r, 250));
      },
      key: async (name) => emu.send({ key_event: { eventType: 'keypress', key: name } }),
      text: async (text) => emu.send({ key_event: { eventType: 'keypress', text } }),
      setText: (text) => this.#agent(emu).setText(text),
      shell: (command, timeoutMs) => this.shell(avd, command, timeoutMs),
      push: (local, remote) => this.#adbClient().push(emu.serial, local, remote),
      screenshot: (full) => this.screenshot(avd, full),
    };
    const t0 = Date.now();
    const r = await runScript(dev, ses, script, { quiet });
    this.#log(`exec ${JSON.stringify(script.slice(0, 200))} → ${r.ok ? 'ok' : 'erro'} em ${Date.now() - t0} ms, ${r.output.length} caracteres`);
    return r;
  }

  /** Textos visíveis na tela, com o centro de cada um (formato da D5). */
  async read(avd: string): Promise<Array<{ text: string; x: number; y: number }>> {
    const d = await this.dump(avd);
    return d.nodes.filter((n) => n.t || n.d).map((n) => ({ text: (n.t || n.d)!, x: Math.round((n.b[0] + n.b[2]) / 2), y: Math.round((n.b[1] + n.b[3]) / 2) }));
  }

  #agent(emu: Emulator): DeviceAgent {
    let a = this.#agents.get(emu.serial);
    if (!a) {
      a = new DeviceAgent(this.#adbClient(), emu.serial, this.#dexPath, this.#log);
      this.#agents.set(emu.serial, a);
    }
    return a;
  }

  #adbClient(): Adb {
    this.#adbTcp ??= new Adb(join(this.#sdk!, 'platform-tools', `adb${EXE}`));
    return this.#adbTcp;
  }

  /** Toque num ponto (px do aparelho). */
  async tap(avd: string, x: number, y: number, holdMs = 60): Promise<void> {
    const emu = this.#need(avd);
    emu.send(touch(x, y, true));
    await new Promise((r) => setTimeout(r, holdMs));
    emu.send(touch(x, y, false));
  }

  /** Abre um endereço (ou link de app) no aparelho. */
  async open(avd: string, url: string): Promise<void> {
    await this.shell(avd, `am start -a android.intent.action.VIEW -d '${url.replace(/'/g, '')}'`);
  }

  /** O app e a tela em primeiro plano (`pacote/atividade`). */
  async top(avd: string): Promise<string> {
    const out = await this.shell(avd, 'dumpsys window | grep -E "mCurrentFocus|mFocusedApp"');
    return out.match(/u0 (\S+\/\S+?)[}\s]/)?.[1] ?? out.match(/u0 (\S+)/)?.[1] ?? '';
  }

  /** Comando no aparelho, pelo servidor adb (sem lançar o programa `adb`). */
  async shell(avd: string, command: string, timeoutMs = 30_000): Promise<string> {
    const emu = this.#need(avd);
    return this.#retryOffline(emu, () => this.#adbClient().shell(emu.serial, command, timeoutMs));
  }

  #need(avd: string): Emulator {
    const emu = this.#emus.get(avd);
    if (!emu || emu.exited) throw new Error(`o aparelho ${avd} não está ligado (abra o nó dele no canvas)`);
    return emu;
  }

  /** Logo depois do boot, o adb pode ver o aparelho "offline" por alguns segundos: tenta de novo. */
  async #retryOffline<T>(emu: Emulator, fn: () => Promise<T>): Promise<T> {
    for (let i = 0; ; i++) {
      try {
        return await fn();
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        const offline = /offline|not found|no devices|unauthorized/i.test(msg);
        if (offline && i >= 15) {
          throw new Error(`o adb não conecta em ${emu.avd} (fica "offline"). Tela, toque e teclado funcionam; para ler os textos ou abrir endereços, use outro aparelho ou apague os dados dele no Device Manager do Android Studio (Wipe Data).`, { cause: e });
        }
        if (!offline) throw e;
        await new Promise((r) => setTimeout(r, 1000));
      }
    }
  }

  /** Ao fechar o Regente: desliga os aparelhos em uso, salvando o estado para o próximo boot rápido. */
  async shutdown(): Promise<void> {
    for (const t of this.#idle.values()) clearTimeout(t);
    this.#idle.clear();
    for (const s of this.#streams.values()) s.cancel();
    this.#streams.clear();
    this.#wanted.clear();
    await Promise.all([...this.#emus.keys()].map((avd) => this.stop(avd).catch(() => {})));
  }
}
