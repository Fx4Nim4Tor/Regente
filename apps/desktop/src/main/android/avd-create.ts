/**
 * Aparelho padrão do Regente (G3): "Regente Phone", Android 14 com Play Store, criado escrevendo
 * os mesmos arquivos que o Device Manager do Android Studio escreve (`<nome>.ini` e
 * `<nome>.avd/config.ini`), já que o SDK daqui não tem `avdmanager`.
 *
 * Tela 720×1600 a 320 dpi: a mesma largura de um celular comum em dp (360 dp), com 44% dos pixels
 * de 1080×2400. Nesta máquina (i5 de notebook) o que pesa é desenhar e mandar cada quadro; a tela
 * no canvas aparece com ~400 px de largura, então a resolução maior não se vê.
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { avdHome } from './emulator.ts';
import { PHONE_IMAGE } from './sdk-images.ts';

export const REGENTE_PHONE = 'Regente_Phone';
/** Marca na pasta do aparelho: o primeiro boot (aquecimento) já terminou. */
export const WARM_MARK = 'regente-warm';

export interface PhoneSpec {
  width: number;
  height: number;
  density: number;
  ramMb: number;
  cores: number;
}

export const PHONE_SPEC: PhoneSpec = { width: 720, height: 1600, density: 320, ramMb: 4096, cores: 4 };

export function phoneDir(home = avdHome()): string {
  return join(home, `${REGENTE_PHONE}.avd`);
}

export function phoneExists(home = avdHome()): boolean {
  return existsSync(join(home, `${REGENTE_PHONE}.ini`)) && existsSync(join(phoneDir(home), 'config.ini'));
}

export function phoneConfig(spec: PhoneSpec = PHONE_SPEC): string {
  const sep = process.platform === 'win32' ? '\\' : '/';
  const sysdir = ['system-images', `android-${PHONE_IMAGE.api}`, PHONE_IMAGE.tag, PHONE_IMAGE.abi, ''].join(sep);
  const lines: Record<string, string> = {
    AvdId: REGENTE_PHONE,
    'PlayStore.enabled': 'true',
    'abi.type': PHONE_IMAGE.abi,
    'avd.ini.displayname': 'Colmeia Phone',
    'avd.ini.encoding': 'UTF-8',
    'disk.dataPartition.size': '8G',
    'fastboot.forceColdBoot': 'no',
    'fastboot.forceFastBoot': 'yes',
    'hw.accelerometer': 'yes',
    'hw.audioInput': 'no',
    'hw.battery': 'yes',
    'hw.camera.back': 'emulated',
    'hw.camera.front': 'emulated',
    'hw.cpu.arch': PHONE_IMAGE.abi,
    'hw.cpu.ncore': String(spec.cores),
    'hw.dPad': 'no',
    'hw.device.manufacturer': 'Regente',
    'hw.device.name': 'regente_phone',
    'hw.gps': 'yes',
    'hw.gpu.enabled': 'yes',
    'hw.gpu.mode': 'host',
    'hw.initialOrientation': 'portrait',
    'hw.keyboard': 'yes',
    'hw.lcd.density': String(spec.density),
    'hw.lcd.height': String(spec.height),
    'hw.lcd.width': String(spec.width),
    'hw.mainKeys': 'no',
    'hw.ramSize': String(spec.ramMb),
    'hw.sdCard': 'no',
    'hw.sensors.orientation': 'yes',
    'hw.sensors.proximity': 'yes',
    'hw.trackBall': 'no',
    'image.sysdir.1': sysdir,
    'runtime.network.latency': 'none',
    'runtime.network.speed': 'full',
    showDeviceFrame: 'no',
    'skin.dynamic': 'no',
    'skin.name': `${spec.width}x${spec.height}`,
    'skin.path': `${spec.width}x${spec.height}`,
    'tag.display': 'Google Play',
    'tag.id': PHONE_IMAGE.tag,
    target: `android-${PHONE_IMAGE.api}`,
    'vm.heapSize': '256',
  };
  return Object.entries(lines)
    .map(([k, v]) => `${k}=${v}`)
    .join('\n')
    .concat('\n');
}

/** Cria o aparelho (não mexe num que já exista). */
export function createPhone(home = avdHome(), spec: PhoneSpec = PHONE_SPEC): string {
  const dir = phoneDir(home);
  if (phoneExists(home)) return dir;
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'config.ini'), phoneConfig(spec));
  const sep = process.platform === 'win32' ? '\\' : '/';
  writeFileSync(join(home, `${REGENTE_PHONE}.ini`), `avd.ini.encoding=UTF-8\npath=${dir}\npath.rel=avd${sep}${REGENTE_PHONE}.avd\ntarget=android-${PHONE_IMAGE.api}\n`);
  return dir;
}
