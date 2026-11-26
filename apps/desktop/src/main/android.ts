/**
 * Simulador Android no canvas (D5): o emulador de verdade do Android SDK, sem janela própria, e a
 * tela dele dentro de um nó. Como o Android Studio faz com o emulador embutido:
 *
 * - liga `emulator -avd <aparelho> -no-window -grpc <porta>` (uma vez por aparelho; vários nós do
 *   mesmo aparelho veem a mesma tela);
 * - a tela vem por gRPC (`streamScreenshot`, só quando muda), já no tamanho do nó, em RGB;
 * - toque, teclas e texto vão pelo mesmo gRPC; o que precisa do sistema (abrir um endereço, ler
 *   os textos da tela) vai pelo `adb` do SDK.
 *
 * Os emuladores que o app ligou são desligados ao fechar (`adb emu kill`, que guarda o estado
 * para o próximo boot rápido).
 */
import { execFile, spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createServer } from 'node:net';
import { homedir } from 'node:os';
import { join } from 'node:path';
import * as grpc from '@grpc/grpc-js';
import * as loader from '@grpc/proto-loader';

const BOOT_TIMEOUT_MS = 240_000;
const EXE = process.platform === 'win32' ? '.exe' : '';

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

/** Pasta do Android SDK (variáveis de ambiente ou o lugar padrão do Android Studio). */
export function sdkDir(): string | null {
  const candidates = [
    process.env['ANDROID_HOME'],
    process.env['ANDROID_SDK_ROOT'],
    process.platform === 'win32' && process.env['LOCALAPPDATA'] ? join(process.env['LOCALAPPDATA'], 'Android', 'Sdk') : undefined,
    process.platform === 'darwin' ? join(homedir(), 'Library', 'Android', 'sdk') : join(homedir(), 'Android', 'Sdk'),
  ];
  for (const c of candidates) if (c && existsSync(join(c, 'emulator', `emulator${EXE}`))) return c;
  return null;
}

type Client = grpc.Client & Record<string, (...a: unknown[]) => unknown>;

class Emulator {
  readonly avd: string;
  readonly port: number;
  readonly grpcPort: number;
  readonly client: Client;
  readonly proc: ChildProcess | null;
  /** Tamanho da tela do aparelho (px), para converter o toque. */
  lcd = { width: 1080, height: 2400 };
  ready: Promise<void>;
  exited = false;

  constructor(avd: string, port: number, grpcPort: number, proc: ChildProcess | null, Ctor: grpc.ServiceClientConstructor) {
    this.avd = avd;
    this.port = port;
    this.grpcPort = grpcPort;
    this.proc = proc;
    this.client = new Ctor(`127.0.0.1:${grpcPort}`, grpc.credentials.createInsecure(), { 'grpc.max_receive_message_length': 64 * 1024 * 1024 }) as Client;
    proc?.once('exit', () => (this.exited = true));
    this.ready = this.#boot();
  }

  get serial(): string {
    return `emulator-${this.port}`;
  }

  call<T = unknown>(method: string, arg: unknown, timeoutMs = 10_000): Promise<T> {
    return new Promise((resolve, reject) => {
      const fn = this.client[method] as (a: unknown, o: grpc.CallOptions, cb: (e: Error | null, r: T) => void) => void;
      fn.call(this.client, arg, { deadline: Date.now() + timeoutMs }, (e, r) => (e ? reject(e) : resolve(r)));
    });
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
      await new Promise((r) => setTimeout(r, 1500));
    }
  }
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
  #ctor: grpc.ServiceClientConstructor | null = null;
  #emus = new Map<string, Emulator>();
  #streams = new Map<string, grpc.ClientReadableStream<unknown>>();

  get available(): boolean {
    return this.#sdk !== null;
  }

  /** Aparelhos virtuais (AVDs) criados no Android Studio. */
  list(): { sdk: string | null; avds: string[] } {
    if (!this.#sdk) return { sdk: null, avds: [] };
    const r = spawnSync(join(this.#sdk, 'emulator', `emulator${EXE}`), ['-list-avds'], { encoding: 'utf8', timeout: 15_000, windowsHide: true });
    const avds = (r.stdout ?? '')
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l && !/^(INFO|WARNING|ERROR)\b/.test(l) && /^[\w.-]+$/.test(l));
    return { sdk: this.#sdk, avds };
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
  async start(avd: string): Promise<{ width: number; height: number }> {
    if (!this.#sdk) throw new Error('Android SDK não encontrado (instale o Android Studio e crie um aparelho virtual)');
    if (!/^[\w.-]{1,100}$/.test(avd)) throw new Error('nome de aparelho inválido');
    let emu = this.#emus.get(avd);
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
      const proc = spawn(
        join(this.#sdk, 'emulator', `emulator${EXE}`),
        ['-avd', avd, '-port', String(port), '-grpc', String(grpcPort), '-no-window', '-no-audio', '-no-boot-anim', '-gpu', 'auto'],
        { stdio: 'ignore', windowsHide: true },
      );
      emu = new Emulator(avd, port, grpcPort, proc, this.#client());
      this.#emus.set(avd, emu);
    }
    try {
      await emu.ready;
    } catch (e) {
      this.#emus.delete(avd);
      emu.proc?.kill();
      throw e;
    }
    return emu.lcd;
  }

  /** Começa a mandar a tela do aparelho no tamanho pedido para `send` (troca o fluxo anterior da mesma vista). */
  stream(view: string, avd: string, width: number, height: number, send: (f: AndroidFrame) => void): void {
    this.unstream(view);
    const emu = this.#emus.get(avd);
    if (!emu) throw new Error(`o aparelho ${avd} não está ligado`);
    const s = (emu.client['streamScreenshot'] as (a: unknown) => grpc.ClientReadableStream<{ format: { width: number; height: number }; image: Buffer }>).call(emu.client, {
      format: 'RGB888',
      width: Math.max(64, Math.round(width)),
      height: Math.max(64, Math.round(height)),
    });
    s.on('data', (img) => send({ view, width: img.format.width, height: img.format.height, data: new Uint8Array(img.image.buffer, img.image.byteOffset, img.image.byteLength) }));
    s.on('error', () => {});
    this.#streams.set(view, s as grpc.ClientReadableStream<unknown>);
  }

  unstream(view: string): void {
    this.#streams.get(view)?.cancel();
    this.#streams.delete(view);
  }

  /** Toque e teclas. `x`/`y` do mouse de 0 a 1 (fração da tela). */
  async input(avd: string, ev: AndroidInput): Promise<void> {
    const emu = this.#emus.get(avd);
    if (!emu) throw new Error(`o aparelho ${avd} não está ligado`);
    switch (ev.kind) {
      case 'mouse':
        await emu.call('sendMouse', { x: Math.round(ev.x * emu.lcd.width), y: Math.round(ev.y * emu.lcd.height), buttons: ev.buttons });
        return;
      case 'key':
        await emu.call('sendKey', { eventType: 'keypress', key: ev.key });
        return;
      case 'text':
        await emu.call('sendKey', { eventType: 'keypress', text: ev.text });
        return;
      case 'wheel': {
        // Roda do mouse vira um arrasto vertical no meio da tela (pelo gRPC, sem depender do adb).
        const x = Math.round(emu.lcd.width / 2);
        const [from, to] = ev.dy > 0 ? [0.65, 0.35] : [0.35, 0.65];
        const steps = 6;
        for (let i = 0; i <= steps; i++) {
          const y = Math.round(emu.lcd.height * (from + ((to - from) * i) / steps));
          await emu.call('sendMouse', { x, y, buttons: 1 });
          await new Promise((r) => setTimeout(r, 16));
        }
        await emu.call('sendMouse', { x, y: Math.round(emu.lcd.height * to), buttons: 0 });
        return;
      }
    }
  }

  /** Captura em PNG (tamanho real), para os agentes. */
  async screenshot(avd: string): Promise<string> {
    const emu = this.#need(avd);
    const img = await emu.call<{ image: Buffer }>('getScreenshot', { format: 'PNG' }, 20_000);
    return Buffer.from(img.image).toString('base64');
  }

  /** Textos visíveis na tela (árvore de acessibilidade), com o centro de cada um. */
  async read(avd: string): Promise<Array<{ text: string; x: number; y: number }>> {
    const emu = this.#need(avd);
    // O uiautomator recusa enquanto a tela anima ("could not get idle state"): tenta de novo.
    let xml: string;
    for (let i = 0; ; i++) {
      try {
        await this.#adb(emu, ['shell', 'uiautomator', 'dump', '/sdcard/regente-ui.xml']);
        xml = await this.#adb(emu, ['shell', 'cat', '/sdcard/regente-ui.xml']);
        break;
      } catch (e) {
        if (i >= 4) throw new Error(`não consegui ler a tela do Android: ${e instanceof Error ? e.message.trim().split('\n').pop() : String(e)}`, { cause: e });
        await new Promise((r) => setTimeout(r, 1200));
      }
    }
    const out: Array<{ text: string; x: number; y: number }> = [];
    for (const m of xml.matchAll(/<node\b[^>]*>/g)) {
      const tag = m[0];
      const attr = (k: string) => tag.match(new RegExp(`\\b${k}="([^"]*)"`))?.[1] ?? '';
      const text = decodeXml(attr('text') || attr('content-desc'));
      const b = attr('bounds').match(/\[(\d+),(\d+)\]\[(\d+),(\d+)\]/);
      if (!text || !b) continue;
      out.push({ text, x: Math.round((Number(b[1]) + Number(b[3])) / 2), y: Math.round((Number(b[2]) + Number(b[4])) / 2) });
    }
    return out;
  }

  /** Toque num ponto (px do aparelho). */
  async tap(avd: string, x: number, y: number): Promise<void> {
    const emu = this.#need(avd);
    await emu.call('sendMouse', { x, y, buttons: 1 });
    await new Promise((r) => setTimeout(r, 60));
    await emu.call('sendMouse', { x, y, buttons: 0 });
  }

  /** Abre um endereço (ou link de app) no aparelho. */
  async open(avd: string, url: string): Promise<void> {
    const emu = this.#need(avd);
    await this.#adb(emu, ['shell', 'am', 'start', '-a', 'android.intent.action.VIEW', '-d', `'${url.replace(/'/g, '')}'`]);
  }

  /** O app em primeiro plano. */
  async top(avd: string): Promise<string> {
    const emu = this.#need(avd);
    const out = await this.#adb(emu, ['shell', 'dumpsys', 'activity', 'activities']);
    return out.match(/(?:mResumedActivity|topResumedActivity)[^\n]*?(\S+\/\S+)/)?.[1] ?? '';
  }

  #need(avd: string): Emulator {
    const emu = this.#emus.get(avd);
    if (!emu || emu.exited) throw new Error(`o aparelho ${avd} não está ligado (abra o nó dele no canvas)`);
    return emu;
  }

  /** `adb` no aparelho; logo depois do boot ele pode aparecer "offline" por alguns segundos. */
  async #adb(emu: Emulator, args: string[]): Promise<string> {
    for (let i = 0; ; i++) {
      try {
        return await this.#adbOnce(emu, args);
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        if (/offline|not found|no devices|unauthorized/i.test(msg) && i >= 15) {
          throw new Error(`o adb não conecta em ${emu.avd} (fica "offline"). Tela, toque e teclado funcionam; para ler os textos ou abrir endereços, use outro aparelho ou apague os dados dele no Device Manager do Android Studio (Wipe Data).`, { cause: e });
        }
        if (!/offline|not found|no devices|unauthorized/i.test(msg)) throw e;
        await new Promise((r) => setTimeout(r, 1000));
      }
    }
  }

  #adbOnce(emu: Emulator, args: string[]): Promise<string> {
    return new Promise((resolve, reject) => {
      execFile(join(this.#sdk!, 'platform-tools', `adb${EXE}`), ['-s', emu.serial, ...args], { encoding: 'utf8', timeout: 30_000, windowsHide: true, maxBuffer: 16 * 1024 * 1024 }, (e, out) =>
        e ? reject(e) : resolve(out),
      );
    });
  }

  /** Desliga os emuladores que o app ligou (guardando o estado para o próximo boot rápido). */
  shutdown(): void {
    for (const s of this.#streams.values()) s.cancel();
    this.#streams.clear();
    for (const emu of this.#emus.values()) {
      if (emu.exited) continue;
      try {
        spawnSync(join(this.#sdk!, 'platform-tools', `adb${EXE}`), ['-s', emu.serial, 'emu', 'kill'], { timeout: 10_000, windowsHide: true });
      } catch {
        emu.proc?.kill();
      }
    }
    this.#emus.clear();
  }
}

function decodeXml(s: string): string {
  return s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#10;/g, ' ').replace(/&amp;/g, '&');
}
