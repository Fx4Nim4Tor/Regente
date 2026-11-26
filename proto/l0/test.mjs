import { createRequire } from 'node:module';
import { _electron as electron } from '../../node_modules/playwright-core/index.mjs';

const ELECTRON = createRequire(new URL('../../apps/desktop/package.json', import.meta.url))('electron');
const cases = [];
for (const mode of ['overlay']) for (const webgl of [0, 1]) cases.push({ mode, webgl });
const ZOOMS = [0.5, 1, 1.5];
const out = [];

for (const c of cases) {
  const env = { ...process.env, L0_QUERY: `?mode=${c.mode}&webgl=${c.webgl}` };
  delete env.ELECTRON_RUN_AS_NODE;
  const app = await electron.launch({ executablePath: ELECTRON, args: ['electron-main.cjs'], env });
  const page = await app.firstWindow();
  page.on('pageerror', (e) => out.push(`  ERRO PAGINA: ${e.message}`));
  await page.waitForFunction(() => window.__terms?.a && window.__rf);
  for (const z of ZOOMS) {
    await page.evaluate((zoom) => window.__rf.setViewport({ x: 0, y: 0, zoom }), z);
    await page.waitForTimeout(400);
    const r = {};
    // 1. digitar
    const rect = await page.locator('[data-testid="term-a"] .xterm-screen').boundingBox();
    await page.mouse.click(rect.x + 30, rect.y + 20);
    await page.keyboard.type('xyz');
    r.typed = await page.evaluate(() => {
      const t = window.__terms.a.term;
      for (let i = 0; i < t.buffer.active.length; i++) {
        const s = t.buffer.active.getLine(i).translateToString(true);
        if (s.includes('$ xyz')) return true;
      }
      return false;
    });
    // 2. fit: cols x rows e razao entre o tamanho na tela e as celulas
    const info = await page.evaluate(() => {
      const t = window.__terms.a.term;
      const s = document.querySelector('[data-testid="term-a"] .xterm-screen').getBoundingClientRect();
      return { cols: t.cols, rows: t.rows, w: s.width, h: s.height, fs: t.options.fontSize };
    });
    r.cols = info.cols; r.rows = info.rows; r.fontSize = info.fs;
    // 3. selecao arrastando a linha 0, do centro da coluna 2 ao centro da coluna 10 (esperado "CDEFGHIJK")
    const box = await page.locator('[data-testid="term-a"] .xterm-screen').boundingBox();
    const cw = box.width / info.cols, ch = box.height / info.rows;
    const y = box.y + ch * 0.5;
    const posBefore = await page.evaluate(() => window.__rf.getNode('a').position);
    await page.mouse.move(box.x + cw * 2.3, y);
    await page.mouse.down();
    await page.mouse.move(box.x + cw * 6, y, { steps: 5 });
    await page.mouse.move(box.x + cw * 10.7, y, { steps: 5 });
    await page.mouse.up();
    r.selection = await page.evaluate(() => window.__terms.a.term.getSelection());
    const posAfter = await page.evaluate(() => window.__rf.getNode('a').position);
    r.nodeMoved = posBefore.x !== posAfter.x || posBefore.y !== posAfter.y;
    // 4. roda do mouse sobre o terminal nao deve dar zoom
    const zBefore = await page.evaluate(() => window.__rf.getZoom());
    await page.mouse.move(box.x + 50, box.y + 50);
    await page.mouse.wheel(0, 300);
    await page.waitForTimeout(200);
    r.wheelChangedZoom = Math.abs((await page.evaluate(() => window.__rf.getZoom())) - zBefore) > 0.001;
    await page.screenshot({ path: `out-${c.mode}-gl${c.webgl}-z${z}.png` });
    out.push(`${c.mode} webgl=${c.webgl} zoom=${z}: ${JSON.stringify(r)}`);
  }
  await app.close();
}
console.log(out.join('\n'));
