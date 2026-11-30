/**
 * Gera o ícone do app a partir de `apps/desktop/assets/icon.svg`, com o próprio Electron
 * (o Chromium desenha o SVG; nenhuma dependência a mais):
 *
 *   electron scripts/render-icon.mjs
 *
 * Saída em `apps/desktop/assets/`: `icon.png` (512 px, janela e Linux) e `icon.ico`
 * (16 a 256 px em PNG, Windows). Rode de novo só quando o SVG mudar; os arquivos vão no git.
 */
import { Buffer } from 'node:buffer';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import process from 'node:process';
import { app, BrowserWindow } from 'electron';

const DIR = join(import.meta.dirname, '..', 'apps', 'desktop', 'assets');
const SIZES = [16, 20, 24, 32, 40, 48, 64, 96, 128, 256];
/** H44: até este tamanho usa `icon-small.svg` (sem os detalhes finos), se existir. */
const SMALL_MAX = 24;

/** ICO com as imagens em PNG (aceito pelo Windows desde o Vista). */
function ico(pngs) {
  const head = Buffer.alloc(6 + 16 * pngs.length);
  head.writeUInt16LE(0, 0);
  head.writeUInt16LE(1, 2);
  head.writeUInt16LE(pngs.length, 4);
  let offset = head.length;
  pngs.forEach(({ size, data }, i) => {
    const e = 6 + 16 * i;
    head.writeUInt8(size >= 256 ? 0 : size, e);
    head.writeUInt8(size >= 256 ? 0 : size, e + 1);
    head.writeUInt16LE(1, e + 4);
    head.writeUInt16LE(32, e + 6);
    head.writeUInt32LE(data.length, e + 8);
    head.writeUInt32LE(offset, e + 12);
    offset += data.length;
  });
  return Buffer.concat([head, ...pngs.map((p) => p.data)]);
}

app.whenReady().then(async () => {
  const svg = readFileSync(join(DIR, 'icon.svg'), 'utf8');
  const small = existsSync(join(DIR, 'icon-small.svg')) ? readFileSync(join(DIR, 'icon-small.svg'), 'utf8') : svg;
  const win = new BrowserWindow({ show: false, webPreferences: { offscreen: true } });
  await win.loadURL('data:text/html,<body></body>');
  const render = (size, src = size <= SMALL_MAX ? small : svg) =>
    win.webContents.executeJavaScript(`new Promise((ok, fail) => {
      const img = new Image();
      img.onload = () => {
        const c = document.createElement('canvas');
        c.width = c.height = ${size};
        const g = c.getContext('2d');
        g.imageSmoothingQuality = 'high';
        g.drawImage(img, 0, 0, ${size}, ${size});
        ok(c.toDataURL('image/png').split(',')[1]);
      };
      img.onerror = () => fail(new Error('SVG inválido'));
      img.src = 'data:image/svg+xml;base64,${Buffer.from(src).toString('base64')}';
    })`);
  const png = async (size) => Buffer.from(await render(size), 'base64');
  writeFileSync(join(DIR, 'icon.png'), await png(512));
  const pngs = [];
  for (const size of SIZES) pngs.push({ size, data: await png(size) });
  writeFileSync(join(DIR, 'icon.ico'), ico(pngs));
  process.stderr.write(`ok: ${join(DIR, 'icon.ico')} (${SIZES.join(', ')} px) e icon.png (512 px)\n`);
  app.quit();
});
