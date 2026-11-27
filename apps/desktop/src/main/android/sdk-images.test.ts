import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { PHONE_SPEC, REGENTE_PHONE, createPhone, phoneConfig, phoneExists } from './avd-create.ts';
import { parseIni } from './emulator.ts';
import { acceptLicense, fetchImageInfo, imageDir, imageInstalled, installImage, licenseAccepted, licenseHash, localPackageXml, parseIndex, type InstallProgress } from './sdk-images.ts';

const LICENSE = 'Terms and Conditions\n\nThis is the Android Software Development Kit License Agreement &amp; more\n';

function index(file: string, size: number, sha1: string): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<sys-img:sdk-sys-img xmlns:sys-img="http://schemas.android.com/sdk/android/repo/sys-img2/04" xmlns:common="http://schemas.android.com/repository/android/common/02" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
<license id="android-sdk-license" type="text">${LICENSE}</license>
<remotePackage path="system-images;android-37.0;google_apis_playstore;x86_64"><revision><major>7</major></revision><uses-license ref="android-sdk-license"/><archives><archive><complete><size>9</size><checksum type="sha1">${'0'.repeat(40)}</checksum><url>x86_64-37.zip</url></complete></archive></archives></remotePackage>
<remotePackage path="system-images;android-34;google_apis_playstore;x86_64"><type-details xsi:type="sys-img:sysImgDetailsType"><api-level>34</api-level><tag><id>google_apis_playstore</id><display>Google Play</display></tag><abi>x86_64</abi></type-details><revision><major>14</major></revision><display-name>Google Play Intel x86_64 Atom System Image</display-name><uses-license ref="android-sdk-license"/><channelRef ref="channel-0"/><archives><archive><complete><size>${size}</size><checksum type="sha1">${sha1}</checksum><url>${file}</url></complete></archive></archives></remotePackage>
</sys-img:sdk-sys-img>`;
}

let dir: string | undefined;
let server: Server | undefined;
afterEach(() => {
  server?.close();
  server = undefined;
  if (dir) rmSync(dir, { recursive: true, force: true });
  dir = undefined;
});

describe('imagem do Android 14 (G3)', () => {
  it('acha a API 34 no índice, com arquivo, SHA-1 e licença', () => {
    const info = parseIndex(index('x86_64-34_r14.zip', 1510752654, 'a'.repeat(40)), 'https://dl.google.com/android/repository/sys-img/google_apis_playstore/')!;
    expect(info).toMatchObject({ url: 'https://dl.google.com/android/repository/sys-img/google_apis_playstore/x86_64-34_r14.zip', size: 1510752654, sha1: 'a'.repeat(40), revision: 14, licenseId: 'android-sdk-license' });
    expect(info.licenseText).toContain('License Agreement & more');
    expect(parseIndex(index('../fora.zip', 1, 'a'.repeat(40)), 'https://x/')).toBeNull();
  });

  it('licença: aceite gravado como o SDK grava (SHA-1 do texto), sem duplicar', () => {
    dir = mkdtempSync(join(tmpdir(), 'regente-sdk-'));
    mkdirSync(join(dir, 'licenses'));
    writeFileSync(join(dir, 'licenses', 'android-sdk-license'), '\n24333f8a63b6825ea9c5514f83c2829b004d1fee');
    expect(licenseAccepted(dir, 'android-sdk-license', LICENSE)).toBe(false);
    acceptLicense(dir, 'android-sdk-license', LICENSE);
    acceptLicense(dir, 'android-sdk-license', LICENSE);
    const lines = readFileSync(join(dir, 'licenses', 'android-sdk-license'), 'utf8').split('\n').filter(Boolean);
    expect(lines).toEqual(['24333f8a63b6825ea9c5514f83c2829b004d1fee', licenseHash(LICENSE)]);
    expect(licenseAccepted(dir, 'android-sdk-license', LICENSE)).toBe(true);
  });

  it.runIf(process.platform === 'win32')('baixa, confere o SHA-1, descompacta e grava o package.xml; sem licença ou com SHA-1 errado não instala', async () => {
    dir = mkdtempSync(join(tmpdir(), 'regente-sdk-'));
    const src = join(dir, 'src', 'x86_64');
    mkdirSync(src, { recursive: true });
    writeFileSync(join(src, 'system.img'), 'imagem');
    writeFileSync(join(src, 'source.properties'), 'AndroidVersion.ApiLevel=34\n');
    const zip = join(dir, 'img.zip');
    execFileSync('tar', ['-a', '-cf', zip, '-C', join(dir, 'src'), 'x86_64']);
    const bytes = readFileSync(zip);
    const sha1 = createHash('sha1').update(bytes).digest('hex');
    let good = true;
    server = createServer((req, res) => {
      if (req.url === '/sys-img2-4.xml') return res.writeHead(200).end(index('img.zip', bytes.length, good ? sha1 : 'b'.repeat(40)));
      if (req.url === '/img.zip') return res.writeHead(200).end(bytes);
      return res.writeHead(404).end();
    });
    await new Promise<void>((r) => server!.listen(0, '127.0.0.1', r));
    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`;
    const sdk = join(dir, 'sdk');
    mkdirSync(sdk);

    const info = await fetchImageInfo(base);
    await expect(installImage(sdk, info, () => {})).rejects.toThrow(/licença/);
    acceptLicense(sdk, info.licenseId, info.licenseText);

    good = false;
    const bad = await fetchImageInfo(base);
    await expect(installImage(sdk, bad, () => {})).rejects.toThrow(/SHA-1/);
    expect(imageInstalled(sdk)).toBe(false);

    good = true;
    const phases: string[] = [];
    await installImage(sdk, await fetchImageInfo(base), (p: InstallProgress) => phases.push(p.phase));
    expect(imageInstalled(sdk)).toBe(true);
    expect(readFileSync(join(imageDir(sdk), 'system.img'), 'utf8')).toBe('imagem');
    const pkg = readFileSync(join(imageDir(sdk), 'package.xml'), 'utf8');
    expect(pkg).toContain('<localPackage path="system-images;android-34;google_apis_playstore;x86_64"');
    expect(pkg).not.toContain('<archives>');
    expect(phases).toEqual(expect.arrayContaining(['download', 'verify', 'extract', 'done']));
    expect(existsSync(join(sdk, '.temp', 'regente-android-34'))).toBe(false);
  });

  it('package.xml local escapa a licença e tira os arquivos do índice', () => {
    const info = parseIndex(index('x.zip', 10, 'c'.repeat(40)), 'https://x/')!;
    const xml = localPackageXml(info);
    expect(xml).toContain('License Agreement &amp; more');
    expect(xml).toContain('xsi:type="ns5:sysImgDetailsType"');
    expect(xml).not.toMatch(/channelRef|<url>/);
  });
});

describe('Regente Phone (G3)', () => {
  it('config.ini: Android 14 com Play Store, 720×1600 a 320 dpi, 4 GB, 4 núcleos, vídeo da placa', () => {
    const cfg = parseIni(phoneConfig());
    expect(cfg).toMatchObject({
      'PlayStore.enabled': 'true',
      target: 'android-34',
      'tag.id': 'google_apis_playstore',
      'hw.lcd.width': String(PHONE_SPEC.width),
      'hw.lcd.height': String(PHONE_SPEC.height),
      'hw.lcd.density': '320',
      'hw.ramSize': '4096',
      'hw.cpu.ncore': '4',
      'hw.gpu.mode': 'host',
      'hw.keyboard': 'yes',
    });
    expect(cfg['image.sysdir.1']).toMatch(/system-images[\\/]android-34[\\/]google_apis_playstore[\\/]x86_64[\\/]$/);
  });

  it('cria os arquivos do aparelho e não mexe num que já existe', () => {
    dir = mkdtempSync(join(tmpdir(), 'regente-avd-'));
    expect(phoneExists(dir)).toBe(false);
    const avd = createPhone(dir);
    expect(phoneExists(dir)).toBe(true);
    const ini = parseIni(readFileSync(join(dir, `${REGENTE_PHONE}.ini`), 'utf8'));
    expect(ini['path']).toBe(avd);
    expect(ini['target']).toBe('android-34');
    writeFileSync(join(avd, 'config.ini'), 'mexido=1\n');
    createPhone(dir);
    expect(readFileSync(join(avd, 'config.ini'), 'utf8')).toBe('mexido=1\n');
  });
});
