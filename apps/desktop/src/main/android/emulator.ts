/**
 * Emulador do Android SDK (E1): achar o SDK e os aparelhos, achar um emulador já ligado,
 * falar com o console dele e desligá-lo direito.
 *
 * - Os aparelhos (AVDs) vêm dos arquivos `~/.android/avd/*.ini`, sem rodar o `emulator -list-avds`
 *   (que levava segundos e travava a janela).
 * - Cada emulador ligado grava `pid_<pid>.ini` numa pasta "running" (porta, porta gRPC, aparelho).
 *   Com ele, o Regente reaproveita um emulador que já está ligado (que sobrou de uma queda, ou que
 *   outro programa ligou) em vez de lançar outro.
 * - Desligar pelo console (`kill`) faz o emulador salvar o estado: o próximo boot é rápido.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { connect } from 'node:net';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';

const EXE = process.platform === 'win32' ? '.exe' : '';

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

/** Pasta dos aparelhos virtuais. */
export function avdHome(): string {
  if (process.env['ANDROID_AVD_HOME']) return process.env['ANDROID_AVD_HOME'];
  const user = process.env['ANDROID_USER_HOME'] ?? join(process.env['ANDROID_SDK_HOME'] ?? homedir(), '.android');
  return join(user, 'avd');
}

/** Lê um `chave=valor` por linha (formato dos .ini do emulador). */
export function parseIni(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const line of text.split(/\r?\n/)) {
    const i = line.indexOf('=');
    if (i <= 0) continue;
    out[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
  return out;
}

function readIni(file: string): Record<string, string> | null {
  try {
    return parseIni(readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
}

export interface AvdInfo {
  /** Nome usado no `-avd` (o do arquivo .ini). */
  name: string;
  /** Pasta `<nome>.avd`. */
  dir: string;
}

/** Aparelhos virtuais criados no Android Studio (pelos arquivos, sem iniciar processo). */
export function listAvds(home = avdHome()): AvdInfo[] {
  let entries: string[];
  try {
    entries = readdirSync(home);
  } catch {
    return [];
  }
  const out: AvdInfo[] = [];
  for (const f of entries) {
    if (!f.endsWith('.ini')) continue;
    const name = f.slice(0, -4);
    if (!/^[\w.-]{1,100}$/.test(name)) continue;
    const ini = readIni(join(home, f));
    const dir = ini?.['path'] && existsSync(ini['path']) ? ini['path'] : join(home, `${name}.avd`);
    if (existsSync(join(dir, 'config.ini'))) out.push({ name, dir });
  }
  return out.sort((a, b) => a.name.localeCompare(b.name));
}

/** Pasta onde os emuladores ligados se anunciam (`pid_<pid>.ini`). */
export function runningDir(): string {
  if (process.platform === 'win32') return join(process.env['LOCALAPPDATA'] ?? join(homedir(), 'AppData', 'Local'), 'Temp', 'avd', 'running');
  if (process.platform === 'darwin') return join(homedir(), 'Library', 'Caches', 'TemporaryItems', 'avd', 'running');
  const xdg = process.env['XDG_RUNTIME_DIR'];
  return xdg ? join(xdg, 'avd', 'running') : join(tmpdir(), `android-${process.env['USER'] ?? 'user'}`, 'avd', 'running');
}

export interface RunningEmulator {
  pid: number;
  avd: string;
  /** Porta do console; o serial do adb é `emulator-<port>`. */
  port: number;
  grpcPort: number | null;
  /** Token do gRPC, quando o emulador exige (ligado pelo Android Studio, por exemplo). */
  grpcToken: string | null;
}

export function alive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    // EPERM: existe, mas é de outro usuário.
    return (e as NodeJS.ErrnoException).code === 'EPERM';
  }
}

/** Emuladores ligados agora (só os que ainda estão vivos). */
export function runningEmulators(dir = runningDir(), isAlive = alive): RunningEmulator[] {
  let files: string[];
  try {
    files = readdirSync(dir);
  } catch {
    return [];
  }
  const out: RunningEmulator[] = [];
  for (const f of files) {
    const m = f.match(/^pid_(\d+)\.ini$/);
    if (!m) continue;
    const pid = Number(m[1]);
    if (!isAlive(pid)) continue;
    const ini = readIni(join(dir, f));
    const avd = ini?.['avd.id'];
    const port = Number(ini?.['port.serial']);
    if (!avd || !(port > 0)) continue;
    const g = Number(ini?.['grpc.port']);
    out.push({ pid, avd, port, grpcPort: g > 0 ? g : null, grpcToken: ini?.['grpc.token'] || null });
  }
  return out;
}

/**
 * Situação do boot rápido do aparelho: se há um estado salvo e se ele foi salvo com o mesmo modo de
 * vídeo (trocar o modo invalida o estado e o boot volta a levar minutos).
 */
export function quickBoot(avdDir: string, gpu: string): 'ready' | 'none' | 'gpu-changed' {
  if (!existsSync(join(avdDir, 'snapshots', 'default_boot', 'snapshot.pb'))) return 'none';
  const hw = readIni(join(avdDir, 'hardware-qemu.ini'));
  const mode = hw?.['hw.gpu.mode'];
  // `auto` vira um modo concreto no arquivo; só dá para comparar quando pedimos um modo concreto.
  if (gpu !== 'auto' && mode && mode !== gpu) return 'gpu-changed';
  return 'ready';
}

/** Token de autenticação do console do emulador (`~/.emulator_console_auth_token`). */
function consoleToken(): string | null {
  try {
    return readFileSync(join(homedir(), '.emulator_console_auth_token'), 'utf8').trim() || null;
  } catch {
    return null;
  }
}

/**
 * Manda um comando ao console do emulador (telnet na porta dele) e devolve a resposta até o `OK`.
 * Rejeita com o texto do `KO`, ou se o console não responder no prazo.
 */
export function consoleCommand(port: number, command: string, timeoutMs = 5000): Promise<string> {
  return new Promise((resolve, reject) => {
    const sock = connect(port, '127.0.0.1');
    let buf = '';
    let stage: 'banner' | 'auth' | 'cmd' = 'banner';
    let mark = 0;
    const done = (e: Error | null, out = '') => {
      clearTimeout(timer);
      sock.destroy();
      if (e) reject(e);
      else resolve(out);
    };
    const timer = setTimeout(() => done(new Error(`o console do emulador (porta ${port}) não respondeu`)), timeoutMs);
    sock.setEncoding('utf8');
    sock.on('error', (e) => done(e));
    sock.on('close', () => {
      // O `kill` fecha a conexão logo depois do OK.
      if (stage === 'cmd' && /\bOK\b/.test(buf.slice(mark))) done(null, buf.slice(mark));
      else done(new Error(`o console do emulador (porta ${port}) fechou`));
    });
    sock.on('data', (d: string) => {
      buf += d;
      const tail = buf.slice(mark);
      if (stage === 'banner') {
        if (!/\bOK\r?\n/.test(tail)) return;
        mark = buf.length;
        if (/Authentication required/i.test(tail)) {
          const token = consoleToken();
          if (!token) return done(new Error('o console do emulador pede um token e ~/.emulator_console_auth_token não existe'));
          stage = 'auth';
          sock.write(`auth ${token}\n`);
        } else {
          stage = 'cmd';
          sock.write(`${command}\n`);
        }
        return;
      }
      const ko = tail.match(/^KO:?\s*(.*)$/m);
      if (ko) return done(new Error(`console do emulador: ${ko[1] || 'recusou'}`));
      if (!/(^|\n)OK\r?\n/.test(tail)) return;
      if (stage === 'auth') {
        mark = buf.length;
        stage = 'cmd';
        sock.write(`${command}\n`);
        return;
      }
      done(null, tail.replace(/(^|\n)OK\r?\n$/, '').trim());
    });
  });
}

/** Mata a árvore de processos do emulador (último recurso: não salva o estado). */
export function killTree(pid: number): void {
  try {
    if (process.platform === 'win32') spawnSync('taskkill', ['/PID', String(pid), '/T', '/F'], { windowsHide: true, timeout: 10_000 });
    else process.kill(pid, 'SIGKILL');
  } catch {
    // já saiu
  }
}
