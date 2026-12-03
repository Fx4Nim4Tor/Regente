import { execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { daemonInfoFile } from '@regente/storage';
import { _electron as electron, type ElectronApplication, type Page } from 'playwright-core';
import { afterEach, describe, expect, it } from 'vitest';
import { runningEmulators } from '../apps/desktop/src/main/android/emulator.ts';

/**
 * E2E da janela (PLANO 8, item 5): o app Electron montado (`pnpm test:e2e`
 * monta antes), com raiz própria em pasta temporária.
 *
 * - Sempre: agente simulado (fakeagent, preset de desenvolvimento).
 * - Com REGENTE_REAL_CLAUDE=1: o marco M1 na janela, Líder (Claude Code, Haiku,
 *   sua conta) pergunta ao Dev pelo `regente` e devolve a resposta.
 *
 * Capturas de tela vão para `e2e/out/` (fora do git).
 */
const REPO = fileURLToPath(new URL('../', import.meta.url));
const APP = join(REPO, 'apps', 'desktop');
const SHOTS = join(REPO, 'e2e', 'out');
const ELECTRON = createRequire(join(APP, 'package.json'))('electron') as unknown as string;

let app: ElectronApplication | undefined;
let root: string | undefined;
afterEach(async () => {
  await app?.close().catch(() => {});
  app = undefined;
  if (root) rmSync(root, { recursive: true, force: true });
  root = undefined;
});

/** Abre o app; com `reuse`, na mesma raiz de dados de antes (para testar reabrir). */
/** A janela principal (a tela de abertura, H17, também é uma janela e pode abrir antes). */
async function mainWindow(e: ElectronApplication): Promise<Page> {
  const t0 = Date.now();
  for (;;) {
    const w = e.windows().find((p) => p.url().includes('index.html'));
    if (w) return w;
    if (Date.now() - t0 > 30_000) throw new Error('a janela principal não abriu');
    await new Promise((r) => setTimeout(r, 100));
  }
}

async function launch(reuse = false, extraEnv: Record<string, string> = {}): Promise<Page> {
  if (!reuse || !root) root = mkdtempSync(join(tmpdir(), 'regente-e2e-'));
  const env = { ...process.env, REGENTE_HOME: root, REGENTE_DEV: '1', ...extraEnv } as Record<string, string>;
  delete env['ELECTRON_RUN_AS_NODE'];
  // Uma segunda tentativa: numa suíte longa, a máquina às vezes ainda está fechando o app anterior.
  for (let attempt = 1; ; attempt++) {
    try {
      app = await electron.launch({ executablePath: ELECTRON, args: [APP], env });
      const page = await mainWindow(app);
      await page.locator('#conn[data-status="open"]').waitFor({ timeout: 30_000 });
      return page;
    } catch (e) {
      await app?.close().catch(() => {});
      app = undefined;
      if (attempt >= 2) throw e;
      console.warn(`launch falhou na tentativa ${attempt}, tentando de novo:`, e instanceof Error ? e.message : e);
    }
  }
}

/**
 * Espera o canvas parar de se mexer (enquadramento animado depois de Organizar, por exemplo):
 * o enquadramento e as posições dos nós iguais em 3 leituras seguidas (o enquadramento começa
 * com um pequeno atraso, então uma leitura igual só não basta).
 */
async function settle(page: Page): Promise<void> {
  const read = () =>
    page.evaluate(() =>
      [
        document.querySelector('.react-flow__viewport')?.getAttribute('style'),
        ...[...document.querySelectorAll('.react-flow__node')].map((n) => (n as HTMLElement).style.transform),
        // A camada dos terminais acompanha os nós; até ela parar, um terminal pode cobrir a bolinha de ligar.
        ...[...document.querySelectorAll('.term-box')].map((b) => `${(b as HTMLElement).style.left},${(b as HTMLElement).style.top}`),
      ].join('|'),
    );
  let last = '';
  let same = 0;
  for (let i = 0; i < 40 && same < 3; i++) {
    const now = await read();
    same = now === last ? same + 1 : 0;
    last = now;
    await page.waitForTimeout(100);
  }
}

/**
 * Cria um agente: botão de terminal, clique no canvas (onde ele nasce), formulário. Depois
 * "Organizar", para os nós não ficarem um sobre o outro (todos nascem no mesmo ponto da tela).
 */
async function addNode(page: Page, name: string, preset: string, extra: { cwd?: string; model?: string } = {}): Promise<void> {
  await page.click('button[aria-label="Novo terminal"]');
  await page.locator('.place-capture').click({ position: { x: 240, y: 200 } });
  await page.fill('#add-name', name);
  await page.selectOption('#add-preset', preset);
  if (extra.cwd) await page.fill('#add-cwd', extra.cwd);
  if (extra.model) await page.selectOption('#add-model', extra.model);
  await page.click('#add-submit');
  await panel(page, name).waitFor();
  if (await page.isEnabled('#organize')) {
    await page.click('#organize');
    await settle(page);
  }
}

/** Moldura do nó no canvas (título, estado) e o terminal, que vive numa camada à parte. */
const panel = (page: Page, name: string) => page.locator('.panel', { has: page.locator('.panel-name', { hasText: new RegExp(`^${name}$`) }) });
const term = (page: Page, name: string) => page.locator(`.term-box[data-name="${name}"]`);

/** Liga dois agentes arrastando da bolinha direita de um até o meio do outro (o nó todo é alvo, C2). */
/** H31: ao ligar dois agentes aparece a escolha de como conversam; aqui, conversa livre. */
async function pickFree(page: Page): Promise<void> {
  const choice = page.locator('#choose');
  if (await choice.waitFor({ timeout: 2000 }).then(() => true, () => false)) await choice.locator('.choose-option').first().click();
}

async function link(page: Page, from: string, to: string): Promise<void> {
  const edges = await page.locator('.react-flow__edge.link').count();
  await settle(page); // um enquadramento animado em curso mudaria as posições no meio do arrasto
  const a = (await panel(page, from).locator('xpath=..').locator('.react-flow__handle-right').boundingBox())!;
  const t = (await term(page, to).boundingBox())!;
  const b = { x: t.x + t.width / 2 - 4, y: t.y + t.height / 2 - 4, width: 8, height: 8 };
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 12 });
  await page.waitForTimeout(120);
  await page.mouse.up();
  await pickFree(page);
  await expect.poll(() => page.locator('.react-flow__edge.link').count()).toBe(edges + 1);
}

async function openChat(page: Page): Promise<void> {
  if ((await page.getAttribute('#toggle-chat', 'aria-pressed')) !== 'true') await page.click('#toggle-chat');
}

function hasGit(): boolean {
  try {
    execFileSync('git', ['--version']);
    return true;
  } catch {
    return false;
  }
}

/** Captura da tela inteira (janelas do sistema, como a lista de um `<select>`, não saem no print da página). */
function screenGrab(name: string): void {
  if (process.platform !== 'win32') return;
  mkdirSync(SHOTS, { recursive: true });
  const file = join(SHOTS, `${name}.png`).replace(/'/g, "''");
  const ps = `Add-Type -AssemblyName System.Windows.Forms,System.Drawing; $b=[System.Windows.Forms.Screen]::PrimaryScreen.Bounds; $bmp=New-Object System.Drawing.Bitmap $b.Width,$b.Height; $g=[System.Drawing.Graphics]::FromImage($bmp); $g.CopyFromScreen($b.Location,[System.Drawing.Point]::Empty,$b.Size); $bmp.Save('${file}')`;
  try {
    execFileSync('powershell.exe', ['-NoProfile', '-Command', ps], { timeout: 15_000 });
  } catch {
    // só uma captura para conferir a olho
  }
}

/** Tecla de verdade para a janela em foco do sistema (ex.: fechar uma caixa de diálogo nativa). */
function osKey(keys: string): void {
  execFileSync('powershell.exe', ['-NoProfile', '-Command', `Add-Type -AssemblyName System.Windows.Forms; [System.Windows.Forms.SendKeys]::SendWait('${keys}')`], { timeout: 15_000 });
}

async function shot(page: Page, name: string): Promise<void> {
  mkdirSync(SHOTS, { recursive: true });
  await page.screenshot({ path: join(SHOTS, `${name}.png`) });
}

describe('janela do Regente', () => {
  it('agente simulado: terminal ao vivo, cor por estado, rascunho do humano e pergunta respondida', async () => {
    const page = await launch();
    await page.click('button[aria-label="Novo terminal"]');
    await page.locator('.place-capture').click({ position: { x: 300, y: 300 } });
    expect(await page.locator('#add-preset option').allTextContents()).toContain('Agente simulado (eco)');
    await page.keyboard.press('Escape');
    expect(await page.locator('#add').count()).toBe(0);

    await addNode(page, 'Dev', 'fakeagent');
    const dev = panel(page, 'Dev');
    await expect.poll(() => dev.getAttribute('data-state'), { timeout: 20_000 }).toBe('idle');
    await expect.poll(() => term(page, 'Dev').locator('.xterm-rows').innerText()).toContain('fakeagent');
    expect(await dev.locator('.dot').evaluate((e) => getComputedStyle(e).backgroundColor)).toBe('rgb(63, 185, 80)');

    // Teclado do humano no terminal vira rascunho; apagar desfaz.
    await term(page, 'Dev').click();
    await page.keyboard.type('abc');
    await expect.poll(() => dev.locator('.panel-state').innerText()).toContain('rascunho');
    await page.keyboard.press('Backspace');
    await page.keyboard.press('Backspace');
    await page.keyboard.press('Backspace');
    await expect.poll(() => dev.locator('.panel-state').innerText(), { timeout: 10_000 }).not.toContain('rascunho');

    // Pergunta como o humano pelo painel de conversas.
    await openChat(page);
    await page.selectOption('#compose-to', 'Dev');
    await page.fill('#compose-text', 'rode os testes');
    await page.click('#compose-ask');
    const reply = page.locator('.msg[data-kind="reply"]');
    await expect.poll(() => reply.first().innerText(), { timeout: 20_000 }).toContain('echo(');
    expect(await reply.first().locator('.msg-answers').innerText()).toBe('responde a: rode os testes');
    expect(await page.locator('.msg[data-kind="ask"]').first().getAttribute('data-status')).toBe('replied');
    await shot(page, 'fakeagent');

    // Fechar a janela encerra o daemon que ela lançou.
    const r = root!;
    await app!.close();
    app = undefined;
    await expect.poll(() => existsSync(daemonInfoFile(r)), { timeout: 15_000 }).toBe(false);
  });

  it('canvas: redimensionar o nó muda linhas do terminal; zoom não muda', async () => {
    const page = await launch();
    await addNode(page, 'Dev', 'fakeagent');
    const dev = panel(page, 'Dev');
    await expect.poll(() => dev.getAttribute('data-state'), { timeout: 20_000 }).toBe('idle');
    const rows = () => term(page, 'Dev').locator('.xterm-rows > div').count();
    const before = await rows();

    // Seleciona pelo título e arrasta a alça do canto inferior direito.
    await dev.locator('.panel-name').click();
    const id = await dev.getAttribute('data-node');
    const handle = page.locator(`.react-flow__node[data-id="${id}"] .react-flow__resize-control.handle.bottom.right`);
    const hb = (await handle.boundingBox())!;
    await page.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2);
    await page.mouse.down();
    await page.mouse.move(hb.x + 150, hb.y + 120, { steps: 10 });
    await page.mouse.up();
    await expect.poll(rows).toBeGreaterThan(before);
    const grown = await rows();

    // Proporção do texto dentro da caixa (largura da palavra "ready" ÷ largura do terminal).
    const ratio = () =>
      term(page, 'Dev').evaluate((box) => {
        const span = [...box.querySelectorAll('.xterm-rows span, .xterm-rows > div')].find((e) => e.textContent?.trim() === 'ready');
        const r = (span ?? box).getBoundingClientRect();
        return r.width / box.getBoundingClientRect().width;
      });
    const near = await ratio();

    // Moldura e terminal continuam alinhados, e o zoom não muda o tamanho do terminal.
    for (let i = 0; i < 3; i++) {
      await page.click('button[aria-label="Menos zoom"]');
      await page.waitForTimeout(250);
    }
    await page.waitForTimeout(500);
    expect(await rows()).toBe(grown);
    // Como uma imagem: o texto encolhe junto com a caixa, sem mudar de proporção (H15).
    expect(Math.abs((await ratio()) / near - 1)).toBeLessThan(0.01);
    // O mouse acha a letra certa com o terminal encolhido: duplo clique em "ready" seleciona só ela.
    const word = await term(page, 'Dev').evaluate((box) => {
      const rowsEl = box.querySelector('.xterm-rows')!;
      const walker = document.createTreeWalker(rowsEl, NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        const i = n.textContent!.indexOf('ready');
        if (i < 0) continue;
        const range = document.createRange();
        range.setStart(n, i);
        range.setEnd(n, i + 5);
        const r = range.getBoundingClientRect();
        return { x: r.x, y: r.y, w: r.width, h: r.height };
      }
      return null;
    });
    expect(word).not.toBeNull();
    await page.mouse.dblclick(word!.x + word!.w / 2, word!.y + word!.h / 2);
    const sel = await term(page, 'Dev').evaluate((box) => {
      const divs = [...box.querySelectorAll('.xterm-selection div')].map((d) => d.getBoundingClientRect()).filter((r) => r.width > 0 && r.height > 0);
      return divs.length ? { x: Math.min(...divs.map((r) => r.x)), w: Math.max(...divs.map((r) => r.right)) - Math.min(...divs.map((r) => r.x)) } : null;
    });
    expect(sel).not.toBeNull();
    expect(Math.abs(sel!.x - word!.x)).toBeLessThan(3);
    expect(Math.abs(sel!.w - word!.w)).toBeLessThan(4);
    const body = (await dev.locator('.panel-body').boundingBox())!;
    const box = (await term(page, 'Dev').boundingBox())!;
    expect(Math.abs(body.x - box.x)).toBeLessThan(2);
    expect(Math.abs(body.width - box.width)).toBeLessThan(3);
    await shot(page, 'canvas-resize');
  });

  it('C2: ligar de qualquer lado e soltando no nó, várias ligações, criar arrastando, seleção múltipla', async () => {
    const page = await launch();
    await addNode(page, 'Alfa', 'fakeagent');
    await addNode(page, 'Beta', 'fakeagent');
    await addNode(page, 'Gama', 'fakeagent');
    await expect.poll(() => panel(page, 'Gama').getAttribute('data-state'), { timeout: 20_000 }).toBe('idle');
    const edges = page.locator('.react-flow__edge.link');
    /** Arrasta da bolinha `side` de um nó e solta no MEIO do terminal do outro (o nó todo é alvo). */
    const dropOn = async (from: string, side: string, to: string) => {
      const n = await edges.count();
      const h = (await panel(page, from).locator(`.conn-handle.react-flow__handle-${side}`).boundingBox())!;
      const t = (await term(page, to).boundingBox())!;
      await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2);
      await page.mouse.down();
      await page.mouse.move(t.x + t.width / 2, t.y + t.height / 2, { steps: 14 });
      await page.waitForTimeout(120);
      await page.mouse.up();
      await pickFree(page);
      await expect.poll(() => edges.count()).toBe(n + 1);
    };
    await dropOn('Alfa', 'top', 'Beta');
    await dropOn('Alfa', 'bottom', 'Gama');
    await dropOn('Gama', 'left', 'Beta');

    // Nota criada arrastando um retângulo; ligada aos três agentes.
    const box = await page.evaluate(() => ({ w: innerWidth, h: innerHeight }));
    await page.click('button[aria-label="Nova nota"]');
    await page.mouse.move(box.w - 330, 90);
    await page.mouse.down();
    await page.mouse.move(box.w - 90, 330, { steps: 6 });
    await page.mouse.up();
    const note = page.locator('.note');
    await note.waitFor();
    const nb = (await note.locator('xpath=..').boundingBox())!;
    expect(Math.abs(nb.x - (box.w - 330))).toBeLessThan(3);
    expect(Math.abs(nb.width - 240)).toBeLessThan(3);
    for (const name of ['Alfa', 'Beta', 'Gama']) {
      const n = await edges.count();
      const h = (await note.locator('.react-flow__handle-left').boundingBox())!;
      const t = (await term(page, name).boundingBox())!;
      await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2);
      await page.mouse.down();
      await page.mouse.move(t.x + t.width / 2, t.y + t.height / 2, { steps: 14 });
      await page.waitForTimeout(120);
      await page.mouse.up();
      await expect.poll(() => edges.count()).toBe(n + 1);
    }
    await shot(page, 'c2-ligacoes');

    // Terminal criado arrastando um retângulo: nasce ali, com aquele tamanho.
    await page.click('button[aria-label="Novo terminal"]');
    await page.mouse.move(120, box.h - 300);
    await page.mouse.down();
    await page.mouse.move(520, box.h - 60, { steps: 6 });
    await page.mouse.up();
    await page.fill('#add-name', 'Delta');
    await page.selectOption('#add-preset', 'fakeagent');
    await page.click('#add-submit');
    await panel(page, 'Delta').waitFor();
    const db = (await panel(page, 'Delta').locator('xpath=..').boundingBox())!;
    expect(Math.abs(db.x - 120)).toBeLessThan(3);
    expect(Math.abs(db.y - (box.h - 300))).toBeLessThan(3);
    expect(Math.abs(db.width - 400)).toBeLessThan(3);

    // Seleção múltipla: Ctrl+clique soma; arrastar move o grupo; Delete remove os dois.
    await page.keyboard.press('Shift+Digit1'); // enquadrar tudo: nada meio fora da tela
    await page.waitForTimeout(400);
    await panel(page, 'Alfa').locator('.panel-name').click();
    await panel(page, 'Beta').locator('.panel-name').click({ modifiers: ['Control'] });
    await expect.poll(() => page.locator('.react-flow__node.selected').count()).toBe(2);
    const [a0, b0] = [(await panel(page, 'Alfa').boundingBox())!, (await panel(page, 'Beta').boundingBox())!];
    const head = (await panel(page, 'Alfa').locator('.panel-name').boundingBox())!;
    await page.mouse.move(head.x + 5, head.y + 5);
    await page.mouse.down();
    await page.mouse.move(head.x + 65, head.y + 45, { steps: 8 });
    await page.mouse.up();
    const [a1, b1] = [(await panel(page, 'Alfa').boundingBox())!, (await panel(page, 'Beta').boundingBox())!];
    // Os dois andam o mesmo tanto (o primeiro pixel do arrasto é o limiar do xyflow).
    expect(a1.x - a0.x).toBeGreaterThan(40);
    expect(Math.abs(b1.x - b0.x - (a1.x - a0.x))).toBeLessThan(1);
    expect(Math.abs(b1.y - b0.y - (a1.y - a0.y))).toBeLessThan(1);
    expect(await page.locator('#rail').boundingBox()).toMatchObject({ x: 12 }); // a janela não rolou
    await page.keyboard.press('Delete');
    await page.click('#confirm-ok');
    await expect.poll(() => page.locator('.panel').count(), { timeout: 15_000 }).toBe(2);
    expect(await panel(page, 'Gama').count()).toBe(1);
    await expect.poll(() => edges.count()).toBe(1); // sobra nota ↔ Gama

    // Retângulo de seleção no fundo pega tudo que encosta nele.
    await page.mouse.click(box.w / 2, box.h - 20); // limpa a seleção
    await page.mouse.move(90, 70);
    await page.mouse.down();
    await page.mouse.move(box.w - 20, box.h - 20, { steps: 10 });
    await page.mouse.up();
    await expect.poll(() => page.locator('.react-flow__node.selected').count()).toBe(3);
    await shot(page, 'c2-selecao');
  });

  it('H20: a ligação vira "um manda e o outro obedece" pelo painel: seta, volta ao reabrir e ao desfazer', async () => {
    const page = await launch();
    await addNode(page, 'Líder', 'fakeagent');
    await addNode(page, 'Dev', 'fakeagent');
    await expect.poll(() => panel(page, 'Dev').getAttribute('data-state'), { timeout: 20_000 }).toBe('idle');
    await link(page, 'Líder', 'Dev');

    const edge = page.locator('.react-flow__edge.link');
    const clickEdge = async () => {
      const eb = (await edge.boundingBox())!;
      await page.mouse.click(eb.x + eb.width / 2, eb.y + eb.height / 2);
    };
    await clickEdge();
    await expect.poll(() => page.locator('#link-mode').inputValue()).toBe('');
    const options = await page.locator('#link-mode option').allTextContents();
    expect(options).toEqual(['Conversa livre', expect.stringMatching(/manda em/), expect.stringMatching(/manda em/)]);
    await page.selectOption('#link-mode', { label: 'Líder manda em Dev' });
    await expect.poll(() => edge.getAttribute('class')).toContain('lead');
    expect(await page.locator('#pair-filter .pair-names').innerText()).toBe('Líder → Dev');
    // A seta fica em quem obedece (fim da linha).
    expect(await edge.locator('path.react-flow__edge-path').getAttribute('marker-end')).toMatch(/url\(/);
    await shot(page, 'h20-lider');

    // Apagar a ligação e desfazer: volta com o mesmo modo.
    await page.click('#toggle-chat');
    await clickEdge();
    await page.click('#toggle-chat');
    await page.keyboard.press('Delete');
    await expect.poll(() => edge.count()).toBe(0);
    await page.keyboard.press('Control+z');
    await expect.poll(() => edge.getAttribute('class').catch(() => '')).toContain('lead');

    // Reabrir o app: o modo continua.
    await app!.close();
    app = undefined;
    const again = await launch(true);
    await again.locator('.react-flow__edge.link.lead').waitFor({ state: 'attached', timeout: 30_000 });
  });

  it('H21: bloco de automação: quando o Dev termina, a resposta vai ao Revisor; para no máximo de rodadas', async () => {
    const page = await launch();
    await addNode(page, 'Dev', 'fakeagent');
    await addNode(page, 'Revisor', 'fakeagent');
    await expect.poll(() => panel(page, 'Revisor').getAttribute('data-state'), { timeout: 20_000 }).toBe('idle');
    await expect.poll(() => panel(page, 'Dev').getAttribute('data-state'), { timeout: 20_000 }).toBe('idle');

    // Bloco novo pela barra, num canto livre.
    const box = await page.evaluate(() => ({ w: innerWidth, h: innerHeight }));
    await page.click('button[aria-label^="Nova automação"]');
    await page.locator('.place-capture').click({ position: { x: 120, y: box.h - 300 } });
    const block = page.locator('.automation');
    await block.waitFor();
    await settle(page);

    // Liga o bloco aos dois agentes (da bolinha direita do bloco até o terminal).
    const linkTo = async (name: string) => {
      const edges = await page.locator('.react-flow__edge.link').count();
      const h = (await block.locator('xpath=..').locator('.react-flow__handle-right').boundingBox())!;
      const t = (await term(page, name).boundingBox())!;
      await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2);
      await page.mouse.down();
      await page.mouse.move(t.x + t.width / 2, t.y + t.height / 2, { steps: 12 });
      await page.waitForTimeout(120);
      await page.mouse.up();
      await expect.poll(() => page.locator('.react-flow__edge.link').count()).toBe(edges + 1);
    };
    await linkTo('Dev');
    await linkTo('Revisor');

    // Configura: quando o Dev terminar → pergunta ao Revisor; no máximo 1 rodada.
    await block.locator('button[aria-label^="Configurar"]').click();
    await block.locator('select[aria-label="Quem dispara"]').selectOption({ label: 'Dev' });
    await block.locator('select[aria-label="Quem recebe"]').selectOption({ label: 'Revisor' });
    await block.locator('textarea[aria-label="Texto mandado"]').fill('Revise isto: {resposta}');
    await block.locator('input[aria-label="Máximo de rodadas"]').fill('1');
    await block.locator('input[aria-label="Máximo de rodadas"]').blur();
    await block.locator('input[aria-label^="Ligar a automação"]').click();
    await expect.poll(() => block.locator('input[aria-label^="Ligar a automação"]').isChecked()).toBe(true);
    await block.locator('button[aria-label^="Configurar"]').click();
    await expect.poll(() => block.locator('.automation-rule').innerText()).toBe('Quando Dev terminar → pergunta a Revisor');
    await expect.poll(() => block.locator('.automation-status').innerText()).toContain('rodada 0 de 1');

    // O Dev responde a uma pergunta sua; o fim da resposta dele dispara a automação.
    await openChat(page);
    await page.selectOption('#compose-to', 'Dev');
    await page.fill('#compose-text', 'faça o login');
    await page.click('#compose-ask');
    await page.click('#toggle-chat');
    await expect.poll(() => term(page, 'Revisor').locator('.xterm-rows').innerText(), { timeout: 20_000 }).toContain('from=automation:');
    expect(await term(page, 'Revisor').locator('.xterm-rows').innerText()).toContain('Revise isto:');
    await expect.poll(() => block.locator('.automation-status').innerText()).toContain('rodada 1 de 1');
    expect(await block.locator('.automation-runs li').first().innerText()).toContain('Dev → Revisor');

    // Outra resposta do Dev: já deu a rodada máxima, para.
    await openChat(page);
    await page.selectOption('#compose-to', 'Dev');
    await page.fill('#compose-text', 'e o logout');
    await page.click('#compose-ask');
    await page.click('#toggle-chat');
    await expect.poll(() => block.locator('.automation-status').innerText(), { timeout: 20_000 }).toContain('parou depois de 1 rodada');
    await shot(page, 'h21-automacao');
  });

  it('H22/H37: o Codex está sempre na lista; sem ele instalado, avisa que instala ao adicionar (sem pedir nada à pessoa)', async () => {
    const page = await launch(false, { PATH: process.env['SystemRoot'] ? join(process.env['SystemRoot'], 'System32') : '/usr/bin', APPDATA: join(tmpdir(), 'sem-npm') });
    await page.click('button[aria-label="Novo terminal"]');
    await page.locator('.place-capture').click({ position: { x: 300, y: 300 } });
    await expect.poll(() => page.locator('#add-preset option').allTextContents()).toContain('Codex (OpenAI) (instala ao adicionar)');
    await page.selectOption('#add-preset', 'codex');
    // Sem instrução para a pessoa seguir: dá para adicionar (o terminal do agente instala e abre o login).
    expect(await page.locator('#add-missing').count()).toBe(0);
    expect(await page.isDisabled('#add-submit')).toBe(false);
    await shot(page, 'h22-codex-ausente');
  });

  it('H25/H27: catálogo em ícones com a página do app; instala do GitHub (falso); o app abre dentro do bloco (vídeo), edita no lugar; o agente usa', async () => {
    const { createHash } = await import('node:crypto');
    const { FAKE_CRAFT, FAKE_CRAFT_WINDOW } = await import('@regente/testkit');
    const tmp = mkdtempSync(join(tmpdir(), 'regente-e2e-zip-'));
    // Zip como o do FilmCraft (uma pasta com o app e a CLI); quem roda é o app falso em Node.
    const src = join(tmp, 'filmcraft-0.20.1-windows-x64-portable');
    mkdirSync(src);
    for (const f of ['filmcraft.exe', 'filmcraft-cli.exe', 'portable.txt']) writeFileSync(join(src, f), f);
    const zipFile = join(tmp, 'fc.zip');
    execFileSync(process.platform === 'win32' ? join(process.env['SystemRoot'] ?? 'C:\\Windows', 'System32', 'tar.exe') : 'tar', ['-a', '-c', '-f', zipFile, '-C', tmp, 'filmcraft-0.20.1-windows-x64-portable']);
    const zip = readFileSync(zipFile);
    const asset = 'filmcraft-0.20.1-windows-x64-portable.zip';
    const server = createServer((req, res) => {
      const m = /^\/storytold\/(\w+)\/releases\/latest$/.exec(req.url ?? '');
      if (m) return res.writeHead(302, { location: `https://github.com/storytold/${m[1]}/releases/tag/v${m[1] === 'filmcraft' ? '0.20.1' : '0.23.1'}` }).end();
      if (req.url === '/storytold/filmcraft/releases/download/v0.20.1/SHA256SUMS.txt') return res.end(`${createHash('sha256').update(zip).digest('hex')}  ${asset}\n`);
      // Devagar, para a barra de progresso aparecer.
      if (req.url === `/storytold/filmcraft/releases/download/v0.20.1/${asset}`) return void setTimeout(() => res.writeHead(200, { 'content-length': zip.length }).end(zip), 800);
      // Página do app: README (começa com HTML, como o de verdade) e notas da versão.
      if (req.url === '/raw/storytold/filmcraft/v0.20.1/README.md') return res.end('<p align="center"><img src="x.png"></p>\n<h1 align="center">FilmCraft</h1>\n\nEditor de vídeo de **teste**.\n');
      if (req.url === '/storytold/filmcraft/releases/tag/v0.20.1') return res.end('<html><div class="markdown-body my-3"><h2>Mudanças</h2><ul><li>corte mais rápido</li></ul></div></html>');
      res.writeHead(404).end();
    });
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
    try {
      const page = await launch(false, {
        REGENTE_TEST_CRAFT_GITHUB: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
        REGENTE_TEST_CRAFT_FAKE: FAKE_CRAFT,
        // O app falso com janela de verdade (a captura dentro do bloco precisa de uma janela).
        REGENTE_TEST_CRAFT_WINDOW: FAKE_CRAFT_WINDOW,
      });
      await addNode(page, 'Sh', 'shell');

      // 1. Catálogo: os dois apps, com a versão do GitHub; instalar o FilmCraft.
      // 1. Catálogo: só os ícones, cada um com o botão Instalar.
      await page.click('button[aria-label^="Criação"]');
      const film = page.locator('.craft-tile[data-app="filmcraft"]');
      await film.waitFor();
      expect(await page.locator('.craft-tile').count()).toBe(2);
      expect(await film.locator('img').getAttribute('src')).toBe('craft/filmcraft.png');
      await expect.poll(() => film.locator('img').evaluate((i: HTMLImageElement) => i.naturalWidth)).toBe(256);
      expect(await film.locator('button.craft-btn').innerText()).toBe('Instalar');
      await shot(page, 'h27-catalogo');

      // 2. O ícone abre a página do app, no formato da página de uma skill (README sem HTML cru).
      await film.locator('.craft-tile-icon').click();
      const pg = page.locator('.craft-page[data-app="filmcraft"]');
      await expect.poll(() => pg.locator('.skill-md-render').innerText(), { timeout: 10_000 }).toContain('Editor de vídeo de teste');
      expect(await pg.locator('.skill-md-render').innerHTML()).not.toContain('&lt;p');
      await pg.locator('.skill-tabs button', { hasText: 'Versões' }).click();
      await expect.poll(() => pg.locator('.skill-page-body').innerText()).toContain('corte mais rápido');
      await shot(page, 'h27-pagina');
      await pg.locator('.skill-page-close').click();

      // 3. Instalar; depois o botão vira "Usar".
      await film.locator('button', { hasText: 'Instalar' }).click();
      await expect.poll(() => film.locator('button.craft-btn').innerText().catch(() => ''), { timeout: 20_000 }).toBe('Usar');

      // 4. Usar: o bloco nasce no tamanho mínimo do app (1280×720 pontos e o cabeçalho).
      // Longe do terminal: com zoom menor, embaixo dele.
      for (let i = 0; i < 3; i++) await page.locator('button[aria-label="Menos zoom"]').click();
      await settle(page);
      await film.locator('button', { hasText: 'Usar' }).click();
      const sh = (await panel(page, 'Sh').boundingBox())!;
      await page.locator('.place-capture').click({ position: { x: Math.max(20, sh.x - 40), y: sh.y + sh.height + 60 } });
      const block = page.locator('.craft[data-app="filmcraft"]');
      await block.waitFor();
      expect(await block.locator('xpath=..').evaluate((n: HTMLElement) => [n.style.width, n.style.height])).toEqual(['1282px', '756px']);
      expect(await block.locator('.craft-status').innerText()).toBe('Fechado');
      await settle(page);

      // 5. Liga ao agente (do terminal até o bloco) e o agente usa pela CLI: o app abre sozinho.
      const h = (await panel(page, 'Sh').locator('.react-flow__handle-right').boundingBox())!;
      const b = (await block.boundingBox())!;
      await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2);
      await page.mouse.down();
      // Um ponto do bloco que esteja na janela (o bloco grande pode passar da borda de baixo).
      await page.mouse.move(b.x + b.width / 2, b.y + Math.min(b.height / 2, 200), { steps: 14 });
      await page.waitForTimeout(120);
      await page.mouse.up();
      await expect.poll(() => page.locator('.react-flow__edge.link').count()).toBe(1);
      await term(page, 'Sh').click();
      // No PowerShell, chave=valor (ele tira as aspas de um JSON passado a um programa).
      await page.keyboard.insertText('regente craft; regente craft filmcraft command_run id=timeline.razor');
      await page.keyboard.press('Enter');
      const out = () => term(page, 'Sh').locator('.xterm-rows').innerText();
      await expect.poll(out, { timeout: 30_000 }).toContain('ran {"id":"timeline.razor"}');
      expect(await out()).toMatch(/filmcraft\s+FilmCraft 0\.20\.1\s+closed/);

      // 6. Aberto dentro do bloco: o vídeo da janela escondida, no tamanho do bloco em 100%.
      await expect.poll(() => block.getAttribute('data-attached'), { timeout: 30_000 }).toBe('1');
      const dpr = await page.evaluate(() => devicePixelRatio);
      await expect.poll(() => block.locator('video').evaluate((v: HTMLVideoElement) => v.videoWidth), { timeout: 15_000 }).toBe(Math.round(1280 * dpr));
      const t0 = await block.locator('video').evaluate((v: HTMLVideoElement) => v.currentTime);
      await expect.poll(() => block.locator('video').evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(t0);
      expect(await block.locator('.craft-status').innerText()).toContain('clique na tela para mexer');
      await shot(page, 'h27-bloco-video');

      // 7. Editar no lugar: o canvas vai para 100% no bloco; Concluir volta ao vídeo.
      await block.locator('.craft-screen').click();
      await expect.poll(() => block.locator('.craft-status').innerText()).toContain('Editando');
      expect(await page.locator('.zoom-value').innerText()).toBe('100%');
      await shot(page, 'h27-editando');
      await block.locator('button', { hasText: 'Concluir' }).click();
      await expect.poll(() => block.locator('.craft-status').innerText()).toContain('clique na tela para mexer');

      // 8. Fechar fecha o app; Abrir abre de novo dentro do bloco.
      await block.locator('button', { hasText: 'Fechar' }).click();
      await expect.poll(() => block.getAttribute('data-running'), { timeout: 15_000 }).toBe('0');
      await block.locator('button', { hasText: 'Abrir' }).click();
      await expect.poll(() => block.getAttribute('data-attached'), { timeout: 30_000 }).toBe('1');
    } finally {
      server.close();
      rmSync(tmp, { recursive: true, force: true });
    }
  });

  // H42: com o FilmCraft DE VERDADE instalado nesta máquina (~/.regente/apps/filmcraft): dois blocos
  // abertos ao mesmo tempo, cada um com a própria janela, o próprio vídeo e a edição no lugar.
  const realFilm = join(homedir(), '.regente', 'apps', 'filmcraft', 'current.json');
  it.runIf(process.platform === 'win32' && existsSync(realFilm))(
    'H42: dois FilmCraft de verdade abertos ao mesmo tempo, cada um no seu bloco',
    async () => {
      root = mkdtempSync(join(tmpdir(), 'regente-e2e-'));
      mkdirSync(join(root, 'apps', 'filmcraft'), { recursive: true });
      writeFileSync(join(root, 'apps', 'filmcraft', 'current.json'), readFileSync(realFilm));
      writeFileSync(join(root, 'apps', 'filmcraft', 'regente.json'), JSON.stringify({ graphics: 'auto', graphicsRev: 2 }));
      const page = await launch(true);
      for (let i = 0; i < 6; i++) await page.locator('button[aria-label="Menos zoom"]').click();
      await settle(page);
      await page.click('button[aria-label^="Criação"]');
      const film = page.locator('.craft-tile[data-app="filmcraft"]');
      await expect.poll(() => film.locator('button.craft-btn').innerText(), { timeout: 15_000 }).toBe('Usar');
      await film.locator('button', { hasText: 'Usar' }).click();
      await page.locator('.place-capture').click({ position: { x: 80, y: 120 } });
      await page.locator('.craft[data-app="filmcraft"]').first().waitFor();
      const first = (await page.locator('.craft[data-app="filmcraft"]').first().boundingBox())!;
      await page.click('button[aria-label^="Criação"]');
      await film.locator('button', { hasText: 'Usar' }).click();
      await page.locator('.place-capture').click({ position: { x: Math.round(first.x + first.width + 40), y: Math.round(first.y) } });
      const blocks = page.locator('.craft[data-app="filmcraft"]');
      await expect.poll(() => blocks.count()).toBe(2);
      await settle(page);

      // Abre os dois, um logo depois do outro.
      await blocks.nth(0).locator('button', { hasText: 'Abrir' }).click();
      await blocks.nth(1).locator('button', { hasText: 'Abrir' }).click();
      for (const i of [0, 1]) await expect.poll(() => blocks.nth(i).getAttribute('data-attached'), { timeout: 90_000 }).toBe('1');
      const pids = await Promise.all([0, 1].map((i) => blocks.nth(i).getAttribute('data-pid')));
      const hwnds = await Promise.all([0, 1].map((i) => blocks.nth(i).getAttribute('data-hwnd')));
      expect(new Set(pids).size).toBe(2);
      expect(new Set(hwnds).size).toBe(2);
      // Cada bloco com vídeo andando.
      for (const i of [0, 1]) {
        const v = blocks.nth(i).locator('video');
        await expect.poll(() => v.evaluate((x: HTMLVideoElement) => x.videoWidth), { timeout: 20_000 }).toBeGreaterThan(0);
      }
      // De qual janela vem o vídeo de cada bloco (a captura diz o id da janela: window:<hwnd>:0).
      const sources = await Promise.all(
        [0, 1].map((i) => blocks.nth(i).locator('video').evaluate((x: HTMLVideoElement) => JSON.stringify((x.srcObject as MediaStream).getVideoTracks()[0]!.getSettings()))),
      );
      for (const i of [0, 1]) expect(sources[i]).toContain(`"deviceId":"window:${hwnds[i]}:0"`);
      await shot(page, 'h42-dois-filmcraft');
      // O vídeo de cada bloco é da sua janela: mexer no primeiro (linha do tempo para o fim) muda só
      // o vídeo dele; o do segundo fica igual.
      const frame = (i: number) =>
        blocks.nth(i).locator('video').evaluate((v: HTMLVideoElement) => {
          const c = document.createElement('canvas');
          c.width = 160;
          c.height = 90;
          const g = c.getContext('2d')!;
          g.drawImage(v, 0, 0, 160, 90);
          return Array.from(g.getImageData(0, 0, 160, 90).data);
        });
      const diff = (a: number[], b: number[]) => a.reduce((t, x, k) => t + Math.abs(x - b[k]!), 0) / a.length;
      const before0 = await frame(0);
      const before1 = await frame(1);
      // A tecla pelo Windows chega quando a janela do app já tem o foco: tenta até 3 vezes.
      let after0 = before0;
      for (let k = 0; k < 3 && diff(before0, after0) <= 0.5; k++) {
        await blocks.nth(0).locator('.craft-screen').click();
        await expect.poll(() => blocks.nth(0).locator('.craft-status').innerText()).toContain('Editando');
        await page.waitForTimeout(800);
        // Tecla de verdade (pelo Windows): vai para a janela do FilmCraft que está em cima do bloco.
        execFileSync('powershell.exe', ['-NoProfile', '-Command', "Add-Type -AssemblyName System.Windows.Forms; [System.Windows.Forms.SendKeys]::SendWait('{END}')"]);
        await page.waitForTimeout(1500);
        await blocks.nth(0).locator('button', { hasText: 'Concluir' }).click();
        await page.waitForTimeout(2500);
        after0 = await frame(0);
      }
      const after1 = await frame(1);
      await shot(page, 'h42-um-mexido');
      expect(diff(before0, after0)).toBeGreaterThan(0.5);
      expect(diff(before1, after1)).toBeLessThan(0.5);
      expect(diff(after0, after1)).toBeGreaterThan(0.5);
      // Ainda os dois vivos depois de um tempo (nenhum derrubou o outro).
      await page.waitForTimeout(8000);
      for (const i of [0, 1]) expect(await blocks.nth(i).getAttribute('data-running')).toBe('1');
      // Editar no lugar o segundo e voltar.
      await blocks.nth(1).locator('.craft-screen').click();
      await expect.poll(() => blocks.nth(1).locator('.craft-status').innerText()).toContain('Editando');
      await blocks.nth(1).locator('button', { hasText: 'Concluir' }).click();
      await expect.poll(() => blocks.nth(1).locator('.craft-status').innerText()).toContain('clique na tela para mexer');
      // O canvas ficou no segundo (editado em 100%): o botão do primeiro pode estar fora da vista.
      for (const i of [0, 1]) await blocks.nth(i).locator('button', { hasText: 'Fechar' }).dispatchEvent('click');
      for (const i of [0, 1]) await expect.poll(() => blocks.nth(i).getAttribute('data-running'), { timeout: 20_000 }).toBe('0');
    },
    240_000,
  );

  it('canvas: ligar dois agentes, ver as mensagens da ligação e desligar', async () => {
    const page = await launch();
    await addNode(page, 'Líder', 'fakeagent');
    await addNode(page, 'Dev', 'fakeagent');
    await expect.poll(() => panel(page, 'Dev').getAttribute('data-state'), { timeout: 20_000 }).toBe('idle');
    await page.locator('#link-hint').waitFor();

    await link(page, 'Líder', 'Dev');
    expect(await page.locator('#link-hint').count()).toBe(0);

    // Mensagem do humano ao Dev, para ver o filtro: a ligação mostra só Líder ↔ Dev.
    await openChat(page);
    await page.selectOption('#compose-to', 'Dev');
    await page.fill('#compose-text', 'só para o Dev');
    await page.click('#compose-ask');
    await page.locator('.msg', { hasText: 'só para o Dev' }).first().waitFor();
    await page.click('#toggle-chat');

    const edge = page.locator('.react-flow__edge.link');
    const eb = (await edge.boundingBox())!;
    await page.mouse.click(eb.x + eb.width / 2, eb.y + eb.height / 2);
    await expect.poll(() => page.locator('#pair-filter .pair-names').innerText()).toBe('Líder ↔ Dev');
    expect(await page.getAttribute('#toggle-chat', 'aria-pressed')).toBe('true');
    expect(await page.locator('.msg', { hasText: 'só para o Dev' }).count()).toBe(0);
    await shot(page, 'canvas-ligacao');

    await page.click('#unlink');
    await expect.poll(() => edge.count()).toBe(0);
    await page.locator('#pair-filter .pair-off').waitFor();
    await page.click('#pair-filter .icon-btn');
    await page.locator('.msg', { hasText: 'só para o Dev' }).first().waitFor();

    // C1: × remove o agente do canvas (não fica cinza), com a ligação junto.
    await page.click('#toggle-chat');
    await link(page, 'Líder', 'Dev');
    await panel(page, 'Dev').locator('.panel-stop').click();
    // Confirmação no visual do app (não a caixa do sistema).
    expect(await page.locator('#confirm .confirm-text').innerText()).toContain('Remover Dev?');
    expect(await page.evaluate(() => getComputedStyle(document.querySelector('#confirm')!).borderRadius)).toBe('12px');
    await page.click('#confirm-ok');
    await expect.poll(() => panel(page, 'Dev').count(), { timeout: 15_000 }).toBe(0);
    expect(await term(page, 'Dev').count()).toBe(0);
    expect(await edge.count()).toBe(0);
    expect(await panel(page, 'Líder').count()).toBe(1);
  });

  it('compositor: @ vira chip, envia ao terminal, liga o mencionado; Ctrl+K e rascunho por terminal', async () => {
    const page = await launch();
    for (const n of ['Líder', 'Dev', 'Revisor']) await addNode(page, n, 'fakeagent');
    await expect.poll(() => panel(page, 'Revisor').getAttribute('data-state'), { timeout: 20_000 }).toBe('idle');
    await link(page, 'Líder', 'Revisor');

    await page.click('button[aria-label="Prompt para Líder"]');
    const input = page.locator('#composer-input');
    await expect.poll(() => input.evaluate((e) => e === document.activeElement)).toBe(true);
    await page.keyboard.type('revise com @');
    // Ligados primeiro; os outros avisam que serão ligados.
    expect(await page.locator('.mention-menu li .mention-name').allInnerTexts()).toEqual(['@Revisor', '@Dev']);
    await page.keyboard.type('De');
    expect(await page.locator('.mention-menu li').allInnerTexts()).toEqual([expect.stringContaining('liga ao enviar')]);
    await page.keyboard.press('Enter');
    expect(await input.locator('.chip.to-link').innerText()).toBe('@Dev');
    await page.keyboard.type('agora');
    await shot(page, 'compositor');
    await page.keyboard.press('Enter');

    await expect.poll(() => page.locator('#composer-input').count()).toBe(0);
    await expect.poll(() => page.locator('.react-flow__edge.link').count()).toBe(2);
    await expect.poll(() => term(page, 'Líder').locator('.xterm-rows').innerText(), { timeout: 10_000 }).toContain('revise com @Dev agora');

    // Ctrl+K dentro do terminal do Dev abre o compositor dele; o rascunho fica guardado.
    await term(page, 'Dev').click();
    await page.keyboard.press('Control+k');
    await page.locator('.composer[aria-label="Prompt para Dev"]').waitFor();
    await page.keyboard.type('rascunho');
    await page.keyboard.press('Escape');
    await expect.poll(() => page.locator('#composer-input').count()).toBe(0);
    await page.click('button[aria-label="Prompt para Dev"]');
    expect(await page.locator('#composer-input').innerText()).toBe('rascunho');
  });

  it('notas e desenho: agente lê e escreve a nota ligada pela CLI; desenhos e nota voltam ao reabrir', async () => {
    let page = await launch();
    await addNode(page, 'Sh', 'shell');
    await term(page, 'Sh').locator('.xterm-rows', { hasText: 'PS ' }).waitFor({ timeout: 30_000 });

    // Nota nova (branca/preta conforme o tema), arrastada para o lado do terminal.
    await page.click('button[aria-label="Nova nota"]');
    await page.locator('.place-capture').click({ position: { x: 200, y: 120 } });
    const note = page.locator('.note');
    await note.waitFor();
    const head = (await note.locator('.note-head').boundingBox())!;
    await page.mouse.move(head.x + 20, head.y + 8);
    await page.mouse.down();
    await page.mouse.move(head.x + 520, head.y + 8, { steps: 10 });
    await page.mouse.up();
    await note.locator('.note-title').dblclick();
    await note.locator('input.note-title').fill('Plano');
    await note.locator('input.note-title').press('Enter');
    await expect.poll(() => note.locator('.note-title').innerText()).toMatch(/^plano$/i);
    await note.locator('.note-text').fill('- revisar o login');
    expect(await note.evaluate((e) => getComputedStyle(e).backgroundColor)).toMatch(/^rgb\((255, 255, 255|27, 28, 32)\)$/);

    // Liga o terminal à nota.
    const a = (await panel(page, 'Sh').locator('xpath=..').locator('.react-flow__handle-right').boundingBox())!;
    const b = (await note.locator('.react-flow__handle-left').boundingBox())!;
    await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
    await page.mouse.down();
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 12 });
    await page.mouse.up();
    await expect.poll(() => page.locator('.react-flow__edge.link').count()).toBe(1);
    await page.waitForTimeout(600); // texto da nota vai ao daemon 400 ms depois

    // O agente (PowerShell com a CLI de verdade) lê e acrescenta.
    await term(page, 'Sh').click();
    await page.keyboard.insertText('regente note read Plano; regente note append Plano "- feito pelo agente"');
    await page.keyboard.press('Enter');
    await expect.poll(() => term(page, 'Sh').locator('.xterm-rows').innerText(), { timeout: 15_000 }).toMatch(/^- revisar o login$/m);
    await expect.poll(() => note.locator('.note-text').inputValue(), { timeout: 15_000 }).toBe('- revisar o login\n- feito pelo agente');
    expect(await note.locator('.note-foot').innerText()).toBe('editada por Sh');

    // Desenho: traço livre, seta e texto numa área vazia; escolher e apagar um.
    const box = await page.evaluate(() => ({ width: innerWidth, height: innerHeight }));
    const y0 = box.height - 170;
    await page.click('button[aria-label="Desenhar"]');
    await page.mouse.move(80, y0);
    await page.mouse.down();
    for (let i = 1; i <= 12; i++) await page.mouse.move(80 + i * 10, y0 + Math.sin(i / 2) * 20);
    await page.mouse.up();
    await page.click('.subtool:has-text("Seta")');
    await page.mouse.move(260, y0);
    await page.mouse.down();
    await page.mouse.move(380, y0 - 40, { steps: 6 });
    await page.mouse.up();
    await page.click('button[aria-label="Texto"]');
    await page.mouse.click(420, y0);
    await page.keyboard.type('ideia');
    await page.keyboard.press('Enter');
    await expect.poll(() => page.locator('.drawings [data-drawing]').count()).toBe(3);
    expect(await page.locator('.drawings text').innerHTML()).toBe('ideia');
    await page.click('button[aria-label="Selecionar"]');
    await page.mouse.click(320, y0 - 20); // em cima da seta
    // Numa máquina carregada o primeiro clique às vezes vira início de seleção; um segundo resolve.
    if (!(await page.locator('.drawings .ink.selected').waitFor({ timeout: 2000 }).then(() => true, () => false))) await page.mouse.click(320, y0 - 20);
    await page.locator('.drawings .ink.selected').waitFor();
    await page.keyboard.press('Delete');
    await expect.poll(() => page.locator('.drawings [data-drawing]').count()).toBe(2);
    await shot(page, 'notas-desenho');

    // H6: o retângulo de seleção pega desenhos e textos; arrastar um deles leva a seleção toda.
    await page.mouse.move(60, y0 - 70);
    await page.mouse.down();
    await page.mouse.move(520, y0 + 40, { steps: 10 });
    await page.mouse.up();
    await expect.poll(() => page.locator('.drawings .ink.selected').count()).toBe(2);
    const textX = Number(await page.locator('.drawings text').getAttribute('x'));
    const penD = await page.locator('.drawings path[data-drawing]').getAttribute('d');
    const zoomNow = await page.evaluate(() => Number(document.querySelector('.react-flow__viewport')!.getAttribute('style')!.match(/scale\(([\d.]+)\)/)![1]));
    await page.mouse.move(430, y0 - 8);
    await page.mouse.down();
    await page.mouse.move(470, y0 + 22, { steps: 6 });
    await page.mouse.up();
    const movedX = Number(await page.locator('.drawings text').getAttribute('x'));
    expect(Math.abs(movedX - textX - 40 / zoomNow)).toBeLessThan(1);
    expect(await page.locator('.drawings path[data-drawing]').getAttribute('d')).not.toBe(penD);
    expect(await page.locator('.drawings .ink.selected').count()).toBe(2);

    // ... e as ligações que ele cruza; Delete desliga a escolhida. (A nota sai de cima do terminal antes.)
    const nh = (await note.locator('.note-head').boundingBox())!;
    await page.mouse.move(nh.x + 20, nh.y + 8);
    await page.mouse.down();
    await page.mouse.move(nh.x + 600, nh.y + 8, { steps: 10 });
    await page.mouse.up();
    const start = await page.evaluate(() => {
      const path = document.querySelector<SVGPathElement>('.react-flow__edge.link path.react-flow__edge-path')!;
      // Um trecho da ligação com fundo livre em volta (as pontas ficam sob os nós).
      for (let t = 0.5; t > 0.05; t -= 0.05) {
        for (const tt of [t, 1 - t]) {
          const m = path.getPointAtLength(path.getTotalLength() * tt);
          const p = new DOMPoint(m.x, m.y).matrixTransform(path.getScreenCTM()!);
          for (const [dx, dy] of [[-25, -25], [25, -25], [-25, 25], [25, 25], [0, -30], [0, 30]] as const) {
            if (document.elementFromPoint(p.x + dx, p.y + dy)?.classList.contains('react-flow__pane')) return { x: p.x + dx, y: p.y + dy, ex: p.x - dx, ey: p.y - dy };
          }
        }
      }
      return null;
    });
    expect(start).not.toBeNull();
    await page.mouse.move(start!.x, start!.y);
    await page.mouse.down();
    await page.mouse.move(start!.ex, start!.ey, { steps: 8 });
    await page.mouse.up();
    await expect.poll(() => page.locator('.react-flow__edge.link.selected').count()).toBe(1);
    expect(await page.locator('.drawings .ink.selected').count()).toBe(0);
    expect(await page.locator('.react-flow__node.selected').count()).toBe(0);
    await page.keyboard.press('Delete');
    await expect.poll(() => page.locator('.react-flow__edge.link').count()).toBe(0);
    expect(await page.locator('.drawings [data-drawing]').count()).toBe(2);
    await page.waitForTimeout(1200);

    await app!.close();
    app = undefined;
    page = await launch(true);
    await page.locator('.note').waitFor({ timeout: 20_000 });
    expect(await page.locator('.note .note-text').inputValue()).toBe('- revisar o login\n- feito pelo agente');
    expect(await page.locator('.note .note-title').getAttribute('title')).toBe('Duplo clique para renomear');
    expect(await page.locator('.note .note-title').textContent()).toBe('Plano');
    await expect.poll(() => page.locator('.drawings [data-drawing]').count()).toBe(2);
    expect(Math.abs(Number(await page.locator('.drawings text').getAttribute('x')) - movedX)).toBeLessThan(0.2);
    expect(await page.locator('.react-flow__edge.link').count()).toBe(0);
  });

  it('reabrir o app devolve o mesmo canvas: agentes, ligação, posições, tamanho e zoom', async () => {
    let page = await launch();
    await addNode(page, 'Líder', 'fakeagent');
    await addNode(page, 'Dev', 'fakeagent');
    await expect.poll(() => panel(page, 'Dev').getAttribute('data-state'), { timeout: 20_000 }).toBe('idle');
    await link(page, 'Líder', 'Dev');

    // Arrasta o Dev pelo título e afasta o zoom.
    const head = (await panel(page, 'Dev').locator('.panel-head').boundingBox())!;
    await page.mouse.move(head.x + 120, head.y + 10);
    await page.mouse.down();
    await page.mouse.move(head.x + 200, head.y + 150, { steps: 10 });
    await page.mouse.up();
    await page.click('button[aria-label="Menos zoom"]');
    await page.waitForTimeout(1200); // layout vai ao daemon 400 ms depois de parar; o daemon grava 400 ms depois
    const before = { dev: await panel(page, 'Dev').boundingBox(), lider: await panel(page, 'Líder').boundingBox(), zoom: await page.innerText('.zoom-value') };

    await app!.close();
    app = undefined;
    page = await launch(true);
    await expect.poll(() => panel(page, 'Dev').getAttribute('data-state'), { timeout: 20_000 }).toBe('idle');
    await expect.poll(() => page.locator('.react-flow__edge.link').count()).toBe(1);
    await page.waitForTimeout(300);
    expect(await page.innerText('.zoom-value')).toBe(before.zoom);
    for (const [name, box] of [['Dev', before.dev], ['Líder', before.lider]] as const) {
      const now = (await panel(page, name).boundingBox())!;
      expect(Math.abs(now.x - box!.x)).toBeLessThan(2);
      expect(Math.abs(now.y - box!.y)).toBeLessThan(2);
    }
    expect(await term(page, 'Dev').locator('.xterm-rows').innerText()).toContain('fakeagent');
    await shot(page, 'canvas-reaberto');
  });

  it('workspaces: cada um com seus agentes e enquadramento; organizar; trocar, renomear e reabrir', async () => {
    let page = await launch();
    await addNode(page, 'Dev', 'fakeagent');
    await expect.poll(() => panel(page, 'Dev').getAttribute('data-state'), { timeout: 20_000 }).toBe('idle');
    const items = page.locator('#rail .rail-item[data-ws]');
    expect(await items.count()).toBe(1);

    // Workspace novo: abre vazio; o Dev do outro fica escondido, mas vivo.
    await page.click('#rail-new');
    await page.fill('#ws-new-name', 'Backend API');
    await page.click('#ws-new-submit');
    await expect.poll(() => page.innerText('#ws-switch .ws-name')).toBe('Backend API');
    expect(await items.count()).toBe(2);
    expect(await page.innerText('#rail .rail-item.active')).toBe('BA');
    await page.locator('#empty').waitFor();
    expect(await page.locator('.panel').count()).toBe(0);
    expect(await term(page, 'Dev').evaluate((e) => getComputedStyle(e).visibility)).toBe('hidden');

    // O mesmo nome pode existir em outro workspace.
    await addNode(page, 'Dev', 'fakeagent');
    await addNode(page, 'Ops', 'fakeagent');
    await expect.poll(() => panel(page, 'Ops').getAttribute('data-state'), { timeout: 20_000 }).toBe('idle');

    // Bagunça: Ops em cima do Dev; Organizar põe lado a lado, sem sobrepor.
    const dev = (await panel(page, 'Dev').boundingBox())!;
    const head = (await panel(page, 'Ops').locator('.panel-head').boundingBox())!;
    await page.mouse.move(head.x + 120, head.y + 10);
    await page.mouse.down();
    await page.mouse.move(dev.x + 140, dev.y + 40, { steps: 10 });
    await page.mouse.up();
    await page.click('#organize');
    await settle(page);
    const [a, b] = [(await panel(page, 'Dev').boundingBox())!, (await panel(page, 'Ops').boundingBox())!];
    expect(Math.abs(a.y - b.y)).toBeLessThan(2);
    expect(a.x + a.width < b.x || b.x + b.width < a.x).toBe(true);
    await link(page, 'Dev', 'Ops');
    await shot(page, 'workspace-backend');

    // De volta ao primeiro: só o Dev de lá, com a tela que continuou viva.
    await items.nth(0).click();
    await expect.poll(() => page.innerText('#ws-switch .ws-name')).toBe('Colmeia');
    expect(await page.locator('.panel').count()).toBe(1);
    expect(await page.locator('.react-flow__edge.link').count()).toBe(0);
    expect(await page.locator('.term-box[data-name="Dev"]:visible .xterm-rows').innerText()).toContain('fakeagent');

    // Renomear e trocar a cor pelo seletor.
    await page.click('#ws-switch');
    await page.fill('#ws-name', 'Principal');
    await page.press('#ws-name', 'Enter');
    await page.locator('.ws-color').nth(3).click();
    await expect.poll(() => page.innerText('#ws-switch .ws-name')).toBe('Principal');
    await page.keyboard.press('Escape');
    await expect.poll(() => page.innerText('#rail .rail-item.active')).toBe('Pr');
    await page.waitForTimeout(1200);

    // Reabrir: volta no último workspace aberto, com os dois na lista.
    await app!.close();
    app = undefined;
    page = await launch(true);
    await expect.poll(() => page.innerText('#ws-switch .ws-name'), { timeout: 20_000 }).toBe('Principal');
    expect(await page.locator('#rail .rail-item[data-ws]').count()).toBe(2);
    await page.locator('.panel').waitFor();
    expect(await page.locator('.panel').count()).toBe(1);
    await page.locator('#rail .rail-item[data-ws]').nth(1).click();
    await expect.poll(() => page.locator('.panel').count()).toBe(2);
    await expect.poll(() => page.locator('.react-flow__edge.link').count()).toBe(1);
    await shot(page, 'workspaces-reaberto');
  });

  it('C3: exportar o workspace como modelo e importar com agentes novos', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'regente-modelo-'));
    const file = join(dir, 'modelo.regente.json');
    try {
      const page = await launch(false, { REGENTE_TEST_DIALOG_FILE: file });
      await addNode(page, 'Líder', 'fakeagent');
      await addNode(page, 'Dev', 'fakeagent');
      await expect.poll(() => panel(page, 'Dev').getAttribute('data-state'), { timeout: 20_000 }).toBe('idle');
      await link(page, 'Líder', 'Dev');
      await page.click('button[aria-label="Nova nota"]');
      await page.locator('.place-capture').click({ position: { x: 1200, y: 700 } });
      await page.locator('.note .note-text').fill('- combinar a API');
      await page.waitForTimeout(600);

      await page.click('#ws-switch');
      await page.click('#ws-export');
      await expect.poll(() => page.locator('#notice').textContent()).toContain('exportado em');
      const text = readFileSync(file, 'utf8');
      expect(text).toContain('"kind": "regente-workspace"');
      expect(text).toContain('- combinar a API');
      expect(text).not.toContain(root!.replace(/\\/g, '\\\\'));
      expect(text).not.toMatch(/"[nwo]_[0-9A-Z]{26}"/);

      // Importar: o "+" do trilho, arquivo, resumo, Importar.
      await page.keyboard.press('Escape');
      await page.click('#rail-new');
      await page.click('#ws-import');
      await expect.poll(() => page.locator('#ws-import-summary').innerText()).toContain('2 agentes, 1 nota');
      expect(await page.inputValue('#ws-new-name')).toBe('Colmeia');
      await page.fill('#ws-new-name', 'Cópia');
      await page.click('#ws-new-submit');
      await expect.poll(() => page.innerText('#ws-switch .ws-name')).toBe('Cópia');
      await expect.poll(() => page.locator('.panel').count(), { timeout: 20_000 }).toBe(2);
      await expect.poll(() => page.locator('.note .note-text').inputValue()).toBe('- combinar a API');
      await expect.poll(() => page.locator('.react-flow__edge.link').count()).toBe(1);
      await expect.poll(() => panel(page, 'Dev').getAttribute('data-state'), { timeout: 20_000 }).toBe('idle');
      expect(await page.locator('#rail .rail-item[data-ws]').count()).toBe(2);
      await shot(page, 'c3-importado');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('C4: portal abre página local, clique dentro dele, modo iPhone, e o agente ligado usa pela CLI', async () => {
    const pageHtml = `<!doctype html><meta name="viewport" content="width=device-width"><title>Loja</title><h1 id="h">Bem-vindo</h1>
      <button id="btn" style="width:160px;height:60px" onclick="document.getElementById('h').textContent='Clicado'">Comprar</button>
      <input id="email"><p id="ua"></p>
      <script>document.getElementById('ua').textContent = innerWidth + ' ' + navigator.userAgent</script>`;
    const server = createServer((_req, res) => res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(pageHtml));
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
    const port = (server.address() as AddressInfo).port;
    try {
      const page = await launch();
      await addNode(page, 'Sh', 'shell');
      await term(page, 'Sh').locator('.xterm-rows', { hasText: 'PS ' }).waitFor({ timeout: 30_000 });

      // Portal: botão do globo, arrastar onde fica.
      const box = await page.evaluate(() => ({ w: innerWidth, h: innerHeight }));
      await page.click('button[aria-label="Novo navegador (portal)"]');
      await page.mouse.move(box.w - 760, 80);
      await page.mouse.down();
      await page.mouse.move(box.w - 40, 620, { steps: 6 });
      await page.mouse.up();
      const portal = page.locator('.portal');
      await portal.waitFor();
      await portal.locator('.portal-address input').fill(`127.0.0.1:${port}`);
      await portal.locator('.portal-address input').press('Enter');
      const inPortal = (js: string) => page.evaluate((code) => (document.querySelector('webview') as unknown as { executeJavaScript(c: string): Promise<unknown> }).executeJavaScript(code), js);
      try {
        await expect.poll(() => inPortal('document.title').catch(() => ''), { timeout: 15_000 }).toBe('Loja');
      } catch (e) {
        // Diagnóstico de uma falha intermitente vista só na suíte completa.
        await shot(page, 'c4-falha');
        console.error('C4 diagnóstico', await page.locator('#notice').textContent(), await portal.locator('.portal-address input').inputValue(), await page.evaluate(() => (document.querySelector('webview') as unknown as { getAttribute(a: string): string }).getAttribute('src')), await inPortal('location.href').catch((err: Error) => `ERR ${err.message}`));
        throw e;
      }
      await expect.poll(() => portal.locator('.portal-address input').inputValue()).toBe(`http://127.0.0.1:${port}/`);
      // Organizar: terminal e portal lado a lado (o portal nasceu por cima do terminal).
      await page.click('#organize');
      await settle(page);
      await shot(page, 'c4-portal');

      // Clique de verdade dentro do navegador (mouse da tela → página).
      const wv = (await page.locator('.portal-box webview').boundingBox())!;
      const btn = (await inPortal('JSON.stringify(document.getElementById("btn").getBoundingClientRect())')) as string;
      const r = JSON.parse(btn) as { x: number; y: number; width: number; height: number };
      await page.mouse.click(wv.x + r.x + r.width / 2, wv.y + r.y + r.height / 2);
      await expect.poll(() => inPortal('document.getElementById("h").textContent')).toBe('Clicado');

      // O celular agora é o simulador Android (D5): o navegador não tem mais modo celular.
      expect(await portal.locator('.portal-device').count()).toBe(0);
      expect(await inPortal('navigator.userAgent')).not.toMatch(/Electron|regente/i);

      // Liga o PowerShell ao portal e o agente usa pela CLI de verdade.
      const h = (await panel(page, 'Sh').locator('.react-flow__handle-right').boundingBox())!;
      const pb = (await portal.boundingBox())!;
      await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2);
      await page.mouse.down();
      await page.mouse.move(pb.x + pb.width / 2, pb.y + pb.height / 2, { steps: 14 });
      await page.waitForTimeout(120);
      await page.mouse.up();
      await expect.poll(() => page.locator('.react-flow__edge.link').count()).toBe(1);
      await term(page, 'Sh').click();
      await page.keyboard.insertText('regente portal; regente portal Loja click "#btn"; regente portal Loja read; regente portal Loja screenshot');
      await page.keyboard.press('Enter');
      const out = () => term(page, 'Sh').locator('.xterm-rows').innerText();
      await expect.poll(out, { timeout: 20_000 }).toMatch(/portal-shots/);
      const text = await out();
      expect(text).toMatch(/Loja\s+desktop\s+http:\/\/127\.0\.0\.1/);
      expect(text).toContain('Clicado');
      const shotPath = /([A-Z]:\\\S*portal-shots\S*?\.png)/i.exec(text.replace(/\n/g, ''))?.[1];
      expect(shotPath && existsSync(shotPath)).toBe(true);
    } finally {
      server.close();
    }
  });

  it('F3: o agente testa um app web pelo navegador (leitura numerada, ações reais, console e rede) e ele segue vivo em outro workspace', async () => {
    // App de teste: login → home, com um erro no console, um 404, um confirm e uma lista longa.
    const login = `<!doctype html><title>Login</title><h1>Entrar</h1>
      <form id="f"><label>Email <input name="email" type="email" required></label>
      <label>Senha <input name="senha" type="password"></label><button>Entrar</button></form>
      <script>document.getElementById('f').onsubmit = (e) => { e.preventDefault(); fetch('/api/login', { method: 'POST' }).then(() => setTimeout(() => (location.href = '/home'), 200)); };</script>`;
    const home = `<!doctype html><title>Home</title><h1>Bem-vindo</h1><p id="r"></p>
      <button onclick="document.getElementById('r').textContent = 'Apagado: ' + confirm('Apagar tudo?')">Apagar</button>
      <select aria-label="Plano"><option>Grátis</option><option>Pro</option></select>
      <ul>${Array.from({ length: 80 }, (_, i) => `<li>Item ${i + 1}</li>`).join('')}</ul>
      <script>console.error('falhou o perfil'); fetch('/api/me');</script>`;
    const server = createServer((req, res) => {
      if (req.url === '/login') return res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(login);
      if (req.url === '/home') return res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(home);
      if (req.url === '/api/login') return res.writeHead(200).end('{}');
      return res.writeHead(404).end('não existe');
    });
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
    const port = (server.address() as AddressInfo).port;
    try {
      const page = await launch();
      await addNode(page, 'Sh', 'shell');
      await term(page, 'Sh').locator('.xterm-rows', { hasText: 'PS ' }).waitFor({ timeout: 30_000 });
      const box = await page.evaluate(() => ({ w: innerWidth, h: innerHeight }));
      await page.click('button[aria-label="Novo navegador (portal)"]');
      await page.mouse.move(box.w - 760, 80);
      await page.mouse.down();
      await page.mouse.move(box.w - 40, 620, { steps: 6 });
      await page.mouse.up();
      const portal = page.locator('.portal');
      await portal.waitFor();
      await portal.locator('.portal-address input').fill(`127.0.0.1:${port}/login`);
      await portal.locator('.portal-address input').press('Enter');
      await expect.poll(() => portal.locator('.portal-address input').inputValue(), { timeout: 15_000 }).toBe(`http://127.0.0.1:${port}/login`);
      await page.click('#organize');
      await settle(page);

      // Direto pelo processo principal: tempos e o que o agente vê.
      const exec = (script: string) =>
        page.evaluate((s) => {
          const wv = document.querySelector('webview') as unknown as { getWebContentsId(): number };
          return (window as unknown as { regente: { browserExec(id: number, s: string, q: boolean): Promise<{ ok: boolean; output: string }> } }).regente.browserExec(wv.getWebContentsId(), s, false);
        }, script);
      let t = Date.now();
      const read = await exec('read');
      const readMs = Date.now() - t;
      console.warn(`[browser] read em ${readMs} ms\n${read.output}`);
      expect(read.output).toMatch(/^Login · http:\/\/127\.0\.0\.1:\d+\/login · \d+x\d+\n/);
      expect(read.output).toContain('"Email" field {email, required}');
      expect(read.output).toContain('"Senha" field {password}');
      expect(read.output).toMatch(/\[\d+\] "Entrar" button/);

      // O agente pela CLI de verdade (shell ligado ao portal): login num passo só.
      const h = (await panel(page, 'Sh').locator('.react-flow__handle-right').boundingBox())!;
      const pb = (await portal.boundingBox())!;
      await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2);
      await page.mouse.down();
      await page.mouse.move(pb.x + pb.width / 2, pb.y + pb.height / 2, { steps: 14 });
      await page.waitForTimeout(120);
      await page.mouse.up();
      await expect.poll(() => page.locator('.react-flow__edge.link').count()).toBe(1);
      await term(page, 'Sh').click();
      t = Date.now();
      await page.keyboard.insertText("regente browser do 'type Email a@b.com; type Senha segredo; click Entrar; wait --url /home'; echo FIM-$LASTEXITCODE");
      await page.keyboard.press('Enter');
      const out = () => term(page, 'Sh').locator('.xterm-rows').innerText();
      await expect.poll(out, { timeout: 30_000 }).toMatch(/FIM-\d/);
      console.warn(`[browser] login pela CLI em ${Date.now() - t} ms`);
      const text = (await out()).replace(/\s+/g, ' ');
      expect(text).toContain('FIM-0');
      expect(text).toContain('(more below');
      expect(text).toContain('! console error: falhou o perfil');
      expect(text).toMatch(/! GET http:\/\/127\.0\.0\.1:\d+\/api\/me → 404/);
      // A falha de rede aparece uma vez (em `network`), não também como erro do console.
      expect(text).not.toContain('Failed to load resource');
      expect((await exec('read')).output).toMatch(/^Home · .*\n\[1\] # "Bem-vindo"/);

      // Ação com diálogo: aceito e relatado; select de verdade.
      t = Date.now();
      const del = await exec('click Apagar');
      console.warn(`[browser] click com a página nova em ${Date.now() - t} ms`);
      expect(del.output).toContain('"Apagado: true"');
      expect(del.output).toContain('! dialog: confirm "Apagar tudo?" (accepted)');
      expect((await exec('select Plano Pro')).output).toContain('selected "Pro"');
      expect((await exec('console --all')).output).toContain('error: falhou o perfil');
      const shotOut = (await exec('screenshot')).output;
      expect(shotOut).toMatch(/^\[\[regente-image:\/9j\//);

      // Outro workspace: o portal some da tela, mas a página continua viva e o agente segue usando.
      await page.click('#rail-new');
      await page.fill('#ws-new-name', 'Outro');
      await page.click('#ws-new-submit');
      await expect.poll(() => page.innerText('#ws-switch .ws-name')).toBe('Outro');
      expect(await page.locator('.portal-box.offstage').count()).toBe(1);
      expect(await page.locator('.portal-box.offstage').evaluate((e) => getComputedStyle(e).opacity)).toBe('0');
      const still = await exec('read');
      expect(still.output).toContain('"Apagado: true"');
      expect(still.output).toContain('"Plano" select {= "Pro"}');
      // Enquadrar não considera o portal escondido.
      expect(await page.locator('#empty').count()).toBe(1);
      await shot(page, 'f3-browser');
      expect(readMs).toBeLessThan(1500);
    } finally {
      server.close();
    }
  });

  it('H18: painel de MDs do agente Claude: lista com tokens, cria e edita, tira o do projeto só dele, limiar de compactar, aplicar reinicia', async () => {
    const base = mkdtempSync(join(tmpdir(), 'regente-md-e2e-'));
    const cfg = join(base, 'cfg');
    const proj = join(base, 'proj');
    mkdirSync(cfg);
    mkdirSync(proj);
    writeFileSync(join(cfg, 'CLAUDE.md'), '# global\nseja breve\n');
    writeFileSync(join(proj, 'CLAUDE.md'), '# projeto\nuse pnpm\n'.repeat(20));
    // Um `claude` falso: só mostra um prompt e espera (o painel não depende do Claude de verdade).
    const fake = join(base, 'claude.cmd');
    writeFileSync(fake, '@echo off\r\necho Claude falso\r\n"' + process.execPath + '" -e "setInterval(()=>{},1e6)"\r\n');
    try {
      const page = await launch(false, { REGENTE_TEST_CLAUDE_PATH: fake, CLAUDE_CONFIG_DIR: cfg });
      await addNode(page, 'Rev', 'claude-code', { cwd: proj });
      await panel(page, 'Rev').waitFor({ timeout: 20_000 });
      const nodeId = (await panel(page, 'Rev').getAttribute('data-node'))!;
      await panel(page, 'Rev').locator('.panel-md').click();
      const md = page.locator('.md-panel.open');
      await md.waitFor();
      await expect.poll(() => md.locator('.md-item').count()).toBeGreaterThanOrEqual(2);
      const projItem = md.locator(`.md-item[data-scope="project"][data-md="CLAUDE.md"]`).last();
      expect(await md.locator('.md-item[data-scope="global"]').count()).toBe(1);
      expect(Number((await projItem.locator('.md-tokens').innerText()).replace(/\D/g, ''))).toBeGreaterThan(50);
      expect(await md.locator('.md-total').innerText()).toMatch(/tokens/);

      // MD novo só deste agente: cria, escreve e salva no arquivo da pasta do agente.
      await md.locator('.md-btn', { hasText: 'Novo MD' }).click();
      await md.locator('.md-new input').fill('papel');
      await md.locator('.md-new button').click();
      await md.locator('.md-text').waitFor();
      await md.locator('.md-text').fill('Você revisa o código.');
      await md.locator('.md-editor .md-btn.primary').click();
      const agentMd = join(root!, 'agents', nodeId, '.claude', 'rules', 'papel.md');
      await expect.poll(() => (existsSync(agentMd) ? readFileSync(agentMd, 'utf8') : '')).toBe('Você revisa o código.');
      await md.locator('.md-editor-head button[aria-label="Voltar"]').click();
      await md.locator('.md-item[data-scope="agent"][data-md="papel.md"]').waitFor();

      // Tira o CLAUDE.md do projeto só deste agente: fica riscado, o arquivo fica.
      await projItem.locator('button[aria-label="Remover CLAUDE.md"]').click();
      await page.click('#confirm-ok');
      await expect.poll(() => projItem.getAttribute('class')).toContain('excluded');
      expect(existsSync(join(proj, 'CLAUDE.md'))).toBe(true);

      // Limiar de compactar.
      await md.locator('.md-compact select').selectOption('50');
      await expect.poll(() => md.locator('.md-compact select').inputValue()).toBe('50');

      // Aplicar: reinicia o agente (mesmo id); o settings dele já leva a exclusão e o ambiente o limiar.
      await md.locator('.md-apply .md-btn').click();
      const settingsFile = join(root!, 'run', nodeId, 'settings.json');
      await expect
        .poll(() => (existsSync(settingsFile) ? (JSON.parse(readFileSync(settingsFile, 'utf8')) as { claudeMdExcludes?: string[] }).claudeMdExcludes ?? [] : []), { timeout: 15_000 })
        .toEqual([join(proj, 'CLAUDE.md').replace(/\\/g, '/')]);
      await expect.poll(() => md.locator('.md-apply').count(), { timeout: 15_000 }).toBe(0);
      expect(await panel(page, 'Rev').getAttribute('data-node')).toBe(nodeId);
      // O painel continua aberto depois de reiniciar o agente.
      expect(await md.count()).toBe(1);
      await shot(page, 'h18-mds');
    } finally {
      // O Claude falso roda dentro da pasta: fecha o app antes de apagar.
      await app?.close().catch(() => {});
      app = undefined;
      try {
        rmSync(base, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
      } catch {
        // o Windows ainda segurando a pasta; fica no temporário
      }
    }
  });

  it('H23: versão nova publicada: baixa só o que mudou, fecha, o ajudante troca e registra; arquivo corrompido: abre normal', async () => {
    const { createHash, generateKeyPairSync, sign } = await import('node:crypto');
    const { gzipSync } = await import('node:zlib');
    const sha = (b: Buffer) => createHash('sha256').update(b).digest('hex');
    const { publicKey, privateKey } = generateKeyPairSync('ed25519');
    root = mkdtempSync(join(tmpdir(), 'regente-e2e-'));
    // "Instalação" de mentira: dois arquivos e a lista da versão 1.
    const install = join(root, 'instalacao');
    const put = (rel: string, data: Buffer) => {
      mkdirSync(join(install, rel, '..'), { recursive: true });
      writeFileSync(join(install, rel), data);
    };
    const old = { a: Buffer.from('a da versão 1'), b: Buffer.from('b igual nas duas') };
    put('resources/app/a.js', old.a);
    put('resources/app/b.js', old.b);
    const entry = (path: string, data: Buffer) => ({ path, sha256: sha(data), size: data.length });
    const base = { app: 'regente', platform: `${process.platform}-${process.arch}` };
    writeFileSync(join(install, 'resources', 'manifest.json'), JSON.stringify({ ...base, build: 1, version: '1.0.1', files: [entry('resources/app/a.js', old.a), entry('resources/app/b.js', old.b)] }));
    // Versão 2 publicada: a.js mudou, c.js é novo; b.js igual (não deve descer).
    const neu = { a: Buffer.from('a da versão 2'), c: Buffer.from('c novo') };
    const v2 = { ...base, build: 2, version: '1.0.2', files: [entry('resources/app/a.js', neu.a), entry('resources/app/b.js', old.b), entry('resources/app/c.js', neu.c)] };
    const body = JSON.stringify(v2);
    const latest = JSON.stringify({ manifest: body, sig: sign(null, Buffer.from(body), privateKey).toString('base64') });
    let corrupt = true;
    const asked: string[] = [];
    const server = createServer((req, res) => {
      asked.push(req.url ?? '');
      if (req.url?.startsWith('/latest.json')) return res.end(latest);
      const data = req.url === `/files/${sha(neu.a)}.gz` ? (corrupt ? Buffer.from('outra coisa') : neu.a) : req.url === `/files/${sha(neu.c)}.gz` ? neu.c : null;
      if (!data) return res.writeHead(404).end();
      res.end(gzipSync(data));
    });
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
    const env = {
      ...process.env,
      REGENTE_HOME: root,
      REGENTE_DEV: '1',
      REGENTE_TEST_UPDATE_DIR: install,
      REGENTE_UPDATE_URL: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
      REGENTE_TEST_UPDATE_KEY: publicKey.export({ type: 'spki', format: 'der' }).toString('base64'),
      REGENTE_CLI_PATH: join(REPO, 'dist', 'cli', process.platform === 'win32' ? 'regente.exe' : 'regente'),
      REGENTE_TEST_UPDATE_RELAUNCH: process.platform === 'win32' ? 'C:\\Windows\\System32\\where.exe' : '/bin/true',
    } as Record<string, string>;
    delete env['ELECTRON_RUN_AS_NODE'];
    const log = join(root, 'run', 'update.log');
    try {
      // 1. Arquivo corrompido no download: não troca nada e abre a versão atual.
      app = await electron.launch({ executablePath: ELECTRON, args: [APP], env });
      const page = await mainWindow(app);
      await page.locator('#conn[data-status="open"]').waitFor({ timeout: 30_000 });
      expect(readFileSync(join(install, 'resources', 'app', 'a.js'), 'utf8')).toBe('a da versão 1');
      expect(readFileSync(log, 'utf8')).toMatch(/corrompido/);
      await app.close();
      app = undefined;

      // 2. Tudo certo: baixa só a.js e c.js, fecha sozinho, o ajudante troca e abre de novo.
      corrupt = false;
      asked.length = 0;
      const second = await electron.launch({ executablePath: ELECTRON, args: [APP], env });
      const exited = new Promise<void>((r) => second.process().once('exit', () => r()));
      await Promise.race([exited, new Promise((_, rej) => setTimeout(() => rej(new Error('o app não fechou para atualizar')), 30_000))]);
      await expect.poll(() => (existsSync(log) ? readFileSync(log, 'utf8') : ''), { timeout: 20_000 }).toMatch(/atualizado: 3 arquivos/);
      expect(readFileSync(join(install, 'resources', 'app', 'a.js'), 'utf8')).toBe('a da versão 2');
      expect(readFileSync(join(install, 'resources', 'app', 'c.js'), 'utf8')).toBe('c novo');
      expect(JSON.parse(readFileSync(join(install, 'resources', 'manifest.json'), 'utf8'))).toMatchObject({ build: 2, version: '1.0.2' });
      expect(asked.filter((u) => u.startsWith('/files/'))).toEqual([`/files/${sha(neu.a)}.gz`, `/files/${sha(neu.c)}.gz`]);
    } finally {
      server.close();
    }
  });

  it('H26: fechar a janela deixa o Regente na bandeja (daemon vivo); Abrir mostra; versão nova só avisa; Sair encerra tudo', async () => {
    const { createHash, generateKeyPairSync, sign } = await import('node:crypto');
    const { publicKey, privateKey } = generateKeyPairSync('ed25519');
    root = mkdtempSync(join(tmpdir(), 'regente-e2e-'));
    const install = join(root, 'instalacao');
    mkdirSync(join(install, 'resources', 'app'), { recursive: true });
    const a = Buffer.from('a');
    const files = [{ path: 'resources/app/a.js', sha256: createHash('sha256').update(a).digest('hex'), size: a.length }];
    writeFileSync(join(install, 'resources', 'app', 'a.js'), a);
    const base = { app: 'regente', platform: `${process.platform}-${process.arch}`, files };
    writeFileSync(join(install, 'resources', 'manifest.json'), JSON.stringify({ ...base, build: 1, version: '1.0.1' }));
    const latestOf = (build: number) => {
      const body = JSON.stringify({ ...base, build, version: `1.0.${build}` });
      return JSON.stringify({ manifest: body, sig: sign(null, Buffer.from(body), privateKey).toString('base64') });
    };
    let published = 1;
    const asked: string[] = [];
    const server = createServer((req, res) => {
      asked.push(req.url ?? '');
      if (req.url?.startsWith('/latest.json')) return res.end(latestOf(published));
      res.writeHead(404).end();
    });
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
    try {
      await launch(true, {
        REGENTE_TEST_UPDATE_DIR: install,
        REGENTE_UPDATE_URL: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
        REGENTE_TEST_UPDATE_KEY: publicKey.export({ type: 'spki', format: 'der' }).toString('base64'),
      });
      const r = root;
      const tray = <T,>(fn: string, arg?: string) =>
        app!.evaluate((_e, [f, x]) => (globalThis as unknown as Record<string, Record<string, (a?: string) => unknown>>)['regenteTray']![f!]!(x), [fn, arg] as const) as Promise<T>;
      const visible = () => app!.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find((w) => w.webContents.getURL().includes('index.html'))?.isVisible() ?? null);
      const closeWindow = () => app!.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find((w) => w.webContents.getURL().includes('index.html'))!.close());
      await expect.poll(visible, { timeout: 25_000 }).toBe(true);
      expect(await tray<string[]>('labels')).toEqual(['Abrir a Colmeia', '-', 'Sair (encerra os agentes)']);

      // 1. O X esconde a janela: o app e o daemon seguem vivos; o aviso aparece só na primeira vez.
      await closeWindow();
      await expect.poll(visible).toBe(false);
      expect(existsSync(daemonInfoFile(r))).toBe(true);
      const pid = (JSON.parse(readFileSync(daemonInfoFile(r), 'utf8')) as { pid: number }).pid;
      expect(() => process.kill(pid, 0)).not.toThrow();
      expect(await tray<string[]>('notices')).toEqual(['A Colmeia continua aberta aqui']);

      // 2. Abrir pelo ícone: a janela volta, com o canvas ligado.
      expect(await tray<boolean>('click', 'Abrir a Colmeia')).toBe(true);
      await expect.poll(visible).toBe(true);
      const page = await mainWindow(app!);
      await page.locator('#conn[data-status="open"]').waitFor();
      await closeWindow();
      await expect.poll(visible).toBe(false);
      expect(await tray<string[]>('notices')).toHaveLength(1);

      // 3. Saiu versão nova com o Regente aberto: só avisa (nada baixa, nada reinicia).
      published = 2;
      await app!.evaluate(() => (globalThis as { regenteCheckUpdate?: () => Promise<unknown> }).regenteCheckUpdate!());
      expect(await tray<string[]>('labels')).toEqual(['Reiniciar e atualizar (versão 1.0.2)', '-', 'Abrir a Colmeia', '-', 'Sair (encerra os agentes)']);
      expect(await tray<string[]>('notices')).toEqual(['A Colmeia continua aberta aqui', 'Versão nova da Colmeia (1.0.2)']);
      expect(asked.filter((u) => u.startsWith('/files/'))).toEqual([]);
      expect(readFileSync(join(install, 'resources', 'manifest.json'), 'utf8')).toMatch(/"build":1/);

      // 4. Sair pelo ícone: o app fecha e leva o daemon junto.
      const exited = new Promise<void>((res) => app!.process().once('exit', () => res()));
      await tray('click', 'Sair (encerra os agentes)');
      await Promise.race([exited, new Promise((_, rej) => setTimeout(() => rej(new Error('o app não saiu')), 20_000))]);
      app = undefined;
      await expect.poll(() => existsSync(daemonInfoFile(r)), { timeout: 15_000 }).toBe(false);
    } finally {
      server.close();
    }
  });

  it('H17: tela de abertura com o ícone grande e o passo atual; some quando o canvas está pronto', async () => {
    await launch(false, { REGENTE_TEST_SPLASH_MS: '4000' });
    const splash = app!.windows().find((p) => p.url().includes('splash.html'));
    expect(splash).toBeDefined();
    // H44: a animação: os favos, a abelha voando e o nome escrito atrás dela; no fim, a pose do ícone.
    expect(await splash!.locator('h1').innerText()).toBe('Colmeia');
    expect(await splash!.locator('.scene .cell').count()).toBe(6);
    expect(await splash!.evaluate(() => document.getAnimations().length)).toBeGreaterThan(5);
    await splash!.waitForTimeout(1600);
    await splash!.screenshot({ path: join(SHOTS, 'h44-abertura-voando.png') });
    await expect.poll(() => splash!.locator('.bee').evaluate((b) => getComputedStyle(b).offsetDistance), { timeout: 5000 }).toBe('100%');
    expect(await splash!.locator('.pen').evaluate((r) => getComputedStyle(r).transform)).toBe('matrix(1, 0, 0, 1, 0, 0)');
    await expect.poll(() => splash!.locator('#status').innerText()).toBe('Abrindo os workspaces…');
    await splash!.screenshot({ path: join(SHOTS, 'h17-abertura.png') });
    // A principal ainda escondida; depois ela aparece e a de abertura fecha.
    expect(await app!.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find((w) => w.webContents.getURL().includes('index.html'))?.isVisible())).toBe(false);
    await expect.poll(() => app!.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length), { timeout: 10_000 }).toBe(1);
    expect(await app!.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.isVisible())).toBe(true);
  });

  it('H17: tela de abertura; Ctrl+Z volta itens movidos e apagados (nota com texto e ligação, agente no lugar)', async () => {
    const page = await launch();
    // A tela de abertura apareceu e já saiu; fica só a janela principal, visível.
    const splash = await app!.evaluate(({ BrowserWindow }) => ({
      s: (globalThis as { regenteSplash?: { shown: number; closed: number | null } }).regenteSplash ?? null,
      windows: BrowserWindow.getAllWindows().filter((w) => !w.isDestroyed()).length,
      visible: BrowserWindow.getAllWindows()[0]?.isVisible(),
    }));
    expect(splash.s?.shown).toBeGreaterThan(0);
    await expect.poll(() => app!.evaluate(() => (globalThis as { regenteSplash?: { closed: number | null } }).regenteSplash?.closed ?? null)).not.toBeNull();
    expect(splash.visible).toBe(true);

    await addNode(page, 'Dev', 'fakeagent');
    await expect.poll(() => panel(page, 'Dev').getAttribute('data-state'), { timeout: 20_000 }).toBe('idle');
    await page.click('button[aria-label="Nova nota"]');
    await page.locator('.place-capture').click({ position: { x: 1150, y: 560 } });
    const note = page.locator('.note');
    await note.waitFor();
    await note.locator('.note-text').fill('- não perder isto');
    await page.waitForTimeout(600); // texto vai ao daemon

    // Mover e desfazer.
    const n0 = (await note.boundingBox())!;
    const head = (await note.locator('.note-head').boundingBox())!;
    await page.mouse.move(head.x + 30, head.y + 8);
    await page.mouse.down();
    await page.mouse.move(head.x + 230, head.y + 158, { steps: 10 });
    await page.mouse.up();
    const n1 = (await note.boundingBox())!;
    expect(n1.x - n0.x).toBeGreaterThan(150);
    await page.mouse.click(40, 600); // foco fora da nota
    await page.keyboard.press('Control+Z');
    await expect.poll(async () => Math.round((await note.boundingBox())!.x - n0.x)).toBe(0);

    // Liga o agente à nota, apaga a nota (Delete) e desfaz: volta com o texto, no lugar, ligada.
    await settle(page);
    const a = (await panel(page, 'Dev').locator('xpath=..').locator('.react-flow__handle-right').boundingBox())!;
    const b = (await note.locator('.note-text').boundingBox())!;
    for (let attempt = 0; attempt < 2 && (await page.locator('.react-flow__edge.link').count()) === 0; attempt++) {
      await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
      await page.mouse.down();
      await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 14 });
      await page.waitForTimeout(200);
      await page.mouse.up();
      await page.waitForTimeout(500);
    }
    await expect.poll(() => page.locator('.react-flow__edge.link').count()).toBe(1);
    await note.locator('.note-head').click({ position: { x: 30, y: 8 } });
    await page.mouse.click(40, 600);
    await note.locator('.note-head').click({ position: { x: 30, y: 8 } });
    await page.keyboard.press('Delete');
    await page.click('#confirm-ok');
    await expect.poll(() => page.locator('.note').count()).toBe(0);
    expect(await page.locator('.react-flow__edge.link').count()).toBe(0);
    await page.keyboard.press('Control+Z');
    await expect.poll(() => page.locator('.note').count()).toBe(1);
    await expect.poll(() => page.locator('.note .note-text').inputValue()).toBe('- não perder isto');
    await expect.poll(async () => Math.round((await page.locator('.note').boundingBox())!.x - n0.x)).toBe(0);
    await expect.poll(() => page.locator('.react-flow__edge.link').count()).toBe(1);

    // Apaga o agente pelo × e desfaz: volta no mesmo lugar, com o mesmo nome, e roda de novo.
    const d0 = (await panel(page, 'Dev').boundingBox())!;
    const k0 = (await page.locator('.note').boundingBox())!;
    await panel(page, 'Dev').locator('.panel-stop').click();
    await page.click('#confirm-ok');
    await expect.poll(() => panel(page, 'Dev').count(), { timeout: 15_000 }).toBe(0);
    await page.mouse.click(40, 600);
    await page.keyboard.press('Control+Z');
    await expect.poll(() => panel(page, 'Dev').count(), { timeout: 15_000 }).toBe(1);
    await expect.poll(() => panel(page, 'Dev').getAttribute('data-state'), { timeout: 20_000 }).toBe('idle');
    // Volta no mesmo lugar e o canvas não se mexe (desfazer não reenquadra).
    await page.waitForTimeout(500);
    const d1 = (await panel(page, 'Dev').boundingBox())!;
    const k1 = (await page.locator('.note').boundingBox())!;
    expect(Math.abs(d1.x - d0.x)).toBeLessThan(2);
    expect(Math.abs(d1.y - d0.y)).toBeLessThan(2);
    expect(Math.abs(k1.x - k0.x)).toBeLessThan(2);
    await expect.poll(() => page.locator('.react-flow__edge.link').count()).toBe(1);

    // Ctrl+Z dentro do terminal é do terminal: não desfaz nada no canvas.
    const n2 = (await page.locator('.note').boundingBox())!;
    const h2 = (await page.locator('.note .note-head').boundingBox())!;
    await page.mouse.move(h2.x + 30, h2.y + 8);
    await page.mouse.down();
    await page.mouse.move(h2.x + 130, h2.y + 8, { steps: 8 });
    await page.mouse.up();
    await term(page, 'Dev').click();
    await page.keyboard.press('Control+Z');
    await page.waitForTimeout(400);
    expect(Math.round((await page.locator('.note').boundingBox())!.x - n2.x)).toBeGreaterThan(80);
  });

  it('H10: print de um item: película com os itens acesos, editor com desenho, desfazer e Ctrl+C copia', async () => {
    // Listras pretas e brancas de 2px: num print borrado elas viram cinza (H16).
    const html = `<!doctype html><title>Painel</title><body style="margin:0;background:#16a34a"><h1 style="color:#fff">Controle de ponto</h1><div style="position:absolute;left:20px;top:70px;width:200px;height:20px;background:repeating-linear-gradient(90deg,#000 0 2px,#fff 2px 4px)"></div></body>`;
    const server = createServer((_req, res) => res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(html));
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
    const port = (server.address() as AddressInfo).port;
    try {
      const page = await launch();
      await addNode(page, 'Dev', 'fakeagent');
      await expect.poll(() => panel(page, 'Dev').getAttribute('data-state'), { timeout: 20_000 }).toBe('idle');
      const box = await page.evaluate(() => ({ w: innerWidth, h: innerHeight }));
      await page.click('button[aria-label="Novo navegador (portal)"]');
      await page.mouse.move(box.w - 700, 90);
      await page.mouse.down();
      await page.mouse.move(box.w - 240, 460, { steps: 6 });
      await page.mouse.up();
      const portal = page.locator('.portal');
      await portal.waitFor();
      await portal.locator('.portal-address input').fill(`127.0.0.1:${port}`);
      await portal.locator('.portal-address input').press('Enter');
      await page.waitForTimeout(1500);

      // Esc cancela o seletor.
      await page.click('button[aria-label="Print de um item"]');
      await page.locator('.shot-picker').waitFor();
      await expect.poll(() => page.locator('.shot-target').count()).toBe(2);
      // Luz fixa e suave (sem animação de piscar).
      expect(await page.locator('.shot-target').first().evaluate((e) => getComputedStyle(e).animationName)).toBe('none');
      await page.locator('.shot-target[data-kind="portal"]').hover();
      await page.waitForTimeout(250);
      await shot(page, 'h10-picker');
      await page.keyboard.press('Escape');
      await expect.poll(() => page.locator('.shot-picker').count()).toBe(0);

      // Print do navegador: a página em tamanho real, verde.
      await page.click('button[aria-label="Print de um item"]');
      await page.locator('.shot-target[data-kind="portal"]').click();
      const editor = page.locator('.shot-editor');
      await editor.waitFor({ timeout: 10_000 });
      expect(await page.locator('.shot-picker').count()).toBe(0);
      const img = editor.locator('.shot-canvas img');
      await expect.poll(() => img.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(300);
      const green = await img.evaluate((i: HTMLImageElement) => {
        const c = document.createElement('canvas');
        c.width = i.naturalWidth;
        c.height = i.naturalHeight;
        const ctx = c.getContext('2d')!;
        ctx.drawImage(i, 0, 0);
        return [...ctx.getImageData(Math.floor(i.naturalWidth / 2), i.naturalHeight - 5, 1, 1).data].slice(0, 3);
      });
      expect(green).toEqual([22, 163, 74]);

      // Caneta e seta; Ctrl+Z tira a seta, Ctrl+Y devolve.
      const ink = (await editor.locator('.shot-ink').boundingBox())!;
      const draw = async (x0: number, y0: number, x1: number, y1: number) => {
        await page.mouse.move(ink.x + x0, ink.y + y0);
        await page.mouse.down();
        await page.mouse.move(ink.x + x1, ink.y + y1, { steps: 8 });
        await page.mouse.up();
      };
      await draw(40, 40, 160, 90);
      await editor.locator('[data-shot-tool="arrow"]').click();
      await draw(60, 150, 200, 150);
      await expect.poll(() => editor.locator('[data-mark]').count()).toBe(2);
      await page.keyboard.press('Control+Z');
      await expect.poll(() => editor.locator('[data-mark]').count()).toBe(1);
      await page.keyboard.press('Control+Y');
      await expect.poll(() => editor.locator('[data-mark]').count()).toBe(2);
      // Borracha apaga o traço inteiro.
      // Retângulo azul e texto.
      await editor.locator('[data-shot-tool="rect"]').click();
      await editor.locator('button[aria-label="Azul"]').click();
      await draw(220, 40, 320, 120);
      expect(await editor.locator('[data-mark="rect"]').getAttribute('stroke')).toBe('#0090ff');
      await editor.locator('[data-shot-tool="text"]').click();
      await page.mouse.click(ink.x + 60, ink.y + 220);
      await page.keyboard.type('ok');
      await page.keyboard.press('Enter');
      await expect.poll(() => editor.locator('text[data-mark="text"]').textContent()).toBe('ok');
      // Borracha apaga o traço inteiro.
      await editor.locator('[data-shot-tool="eraser"]').click();
      await page.mouse.click(ink.x + 130, ink.y + 150);
      await expect.poll(() => editor.locator('[data-mark="arrow"]').count()).toBe(0);
      expect(await editor.locator('[data-mark]').count()).toBe(3);
      // A barra fica fora da faixa de arrastar a janela (senão o clique do mouse de verdade não chega).
      expect(await editor.locator('[data-shot-tool="rect"]').evaluate((e) => getComputedStyle(e).getPropertyValue('-webkit-app-region'))).toBe('no-drag');
      await shot(page, 'h10-editor');

      // Ctrl+C: copia a imagem editada (do tamanho do print) e fecha.
      const natural = await img.evaluate((i: HTMLImageElement) => [i.naturalWidth, i.naturalHeight]);
      await page.keyboard.press('Control+C');
      await expect.poll(() => page.locator('.shot-editor').count()).toBe(0);
      const copied = await app!.evaluate(async ({ clipboard, nativeImage }) => {
        const items = await clipboard.read();
        if (!items.some((it) => it.types.includes('image/png'))) throw new Error(`tipos na área de transferência: ${JSON.stringify(items.map((it) => it.types))}`);
        const blob = await items.find((it) => it.types.includes('image/png'))!.getType('image/png');
        const s = nativeImage.createFromBuffer(Buffer.from(await (blob as Blob).arrayBuffer())).getSize();
        return [s.width, s.height];
      });
      expect(copied).toEqual(natural);

      // Print do terminal com o canvas longe (zoom baixo): sai nítido, do tamanho em 100%, e o canvas volta.
      for (let i = 0; i < 12; i++) {
        await page.click('button[aria-label="Menos zoom"]');
        await page.waitForTimeout(250);
      }
      await page.waitForTimeout(600);
      const zoomBefore = await page.innerText('.zoom-value');
      const far = (await page.locator('.term-box[data-name="Dev"]').boundingBox())!;
      const dpr = await page.evaluate(() => devicePixelRatio);
      await page.click('button[aria-label="Print de um item"]');
      await page.locator('.shot-target[data-kind="terminal"]').click();
      await editor.waitFor({ timeout: 10_000 });
      const near = await img.evaluate((i: HTMLImageElement) => i.naturalWidth);
      expect(parseInt(zoomBefore, 10)).toBeLessThan(55);
      expect(near / dpr).toBeGreaterThan(((far.width * 100) / parseInt(zoomBefore, 10)) * 0.97);
      expect(await page.innerText('.zoom-value')).toBe(zoomBefore);
      await editor.locator('[data-shot-cancel]').click();
      await expect.poll(() => page.locator('.shot-editor').count()).toBe(0);

      // Print do navegador de longe: a página em 100% (nítida), não no tamanho pequeno do zoom.
      // Largura do layout da página = largura do navegador no canvas em 100%.
      const cssW = (await page.locator('.portal-box').boundingBox())!.width / (parseInt(zoomBefore, 10) / 100);
      await page.click('button[aria-label="Print de um item"]');
      // O canvas não se mexe durante o print (nada de aproximar e voltar) e é rápido.
      const vp = () => page.evaluate(() => document.querySelector('.react-flow__viewport')!.getAttribute('style'));
      const still = await vp();
      let moved = false;
      let watch = true;
      const watching = (async () => {
        while (watch) {
          if ((await vp()) !== still) moved = true;
          await new Promise((r) => setTimeout(r, 20));
        }
      })();
      const t0 = Date.now();
      await page.locator('.shot-target[data-kind="portal"]').click();
      await editor.waitFor({ timeout: 15_000 });
      const took = Date.now() - t0;
      watch = false;
      await watching;
      expect(moved).toBe(false);
      expect(took).toBeLessThan(1500);
      const nat = await img.evaluate((i: HTMLImageElement) => [i.naturalWidth, i.naturalHeight]);
      expect(Math.abs(nat[0]! / dpr / cssW - 1)).toBeLessThan(0.03);
      // Uma página só (antes a página saía repetida em grade): o título branco só no topo.
      const whiteBelow = await img.evaluate((i: HTMLImageElement) => {
        const c = document.createElement('canvas');
        c.width = i.naturalWidth;
        c.height = i.naturalHeight;
        const ctx = c.getContext('2d')!;
        ctx.drawImage(i, 0, 0);
        const d = ctx.getImageData(0, Math.floor(i.naturalHeight * 0.3), i.naturalWidth, Math.floor(i.naturalHeight * 0.65)).data;
        let n = 0;
        for (let k = 0; k < d.length; k += 4) if (d[k]! > 200 && d[k + 1]! > 200 && d[k + 2]! > 200) n++;
        return n;
      });
      writeFileSync(join(SHOTS, 'h15-browser.png'), Buffer.from((await img.getAttribute('src'))!.split(',')[1]!, 'base64'));
      expect(whiteBelow).toBe(0);
      // Nítido: as listras de 2px continuam pretas e brancas (borrado, viram cinza).
      const crisp = await img.evaluate((i: HTMLImageElement, d: number) => {
        const c = document.createElement('canvas');
        c.width = i.naturalWidth;
        c.height = i.naturalHeight;
        const ctx = c.getContext('2d')!;
        ctx.drawImage(i, 0, 0);
        const px = ctx.getImageData(Math.round(30 * d), Math.round(80 * d), Math.round(180 * d), 1).data;
        // Conta as listras (trocas preto ↔ branco): 180 px de listras de 2px dão ~90 trocas.
        let flips = 0;
        let last: boolean | null = null;
        for (let k = 0; k < px.length; k += 4) {
          const v = px[k]!;
          if (v > 70 && v < 185) continue;
          const dark = v <= 70;
          if (last !== null && dark !== last) flips++;
          last = dark;
        }
        return flips;
      }, dpr);
      expect(crisp).toBeGreaterThan(75);
      expect(await page.innerText('.zoom-value')).toBe(zoomBefore);
      await editor.locator('[data-shot-cancel]').click();
    } finally {
      server.close();
    }
  });

  it('H8: o agente baixa pelo navegador; a pasta (pedida no primeiro download) aparece no canvas, ligável a outro agente', async () => {
    const csv = 'nome;horas\nAna;8\n';
    const html = `<!doctype html><title>Relatórios</title><a href="/relatorio.pdf">Baixar relatório</a> <a href="/dados.csv">Baixar dados</a>`;
    const server = createServer((req, res) => {
      if (req.url === '/relatorio.pdf') return res.writeHead(200, { 'content-type': 'application/pdf', 'content-disposition': 'attachment; filename="relatorio.pdf"' }).end('%PDF-1.4\n%fim');
      if (req.url === '/dados.csv') return res.writeHead(200, { 'content-type': 'text/csv', 'content-disposition': 'attachment; filename="dados.csv"' }).end(csv);
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(html);
    });
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
    const port = (server.address() as AddressInfo).port;
    const dl = mkdtempSync(join(tmpdir(), 'regente-dl-'));
    try {
      let page = await launch(false, { REGENTE_TEST_DOWNLOAD_DIR: dl });
      await addNode(page, 'Sh', 'shell');
      await term(page, 'Sh').locator('.xterm-rows', { hasText: 'PS ' }).waitFor({ timeout: 30_000 });
      const box = await page.evaluate(() => ({ w: innerWidth, h: innerHeight }));
      await page.click('button[aria-label="Novo navegador (portal)"]');
      await page.mouse.move(box.w - 720, 80);
      await page.mouse.down();
      await page.mouse.move(box.w - 340, 420, { steps: 6 });
      await page.mouse.up();
      const portal = page.locator('.portal');
      await portal.waitFor();
      await portal.locator('.portal-address input').fill(`127.0.0.1:${port}`);
      await portal.locator('.portal-address input').press('Enter');
      const exec = (script: string) =>
        page.evaluate((s) => {
          const wv = document.querySelector('.portal-box webview') as unknown as { getWebContentsId(): number };
          return (window as unknown as { regente: { browserExec(id: number, s: string, q: boolean): Promise<{ ok: boolean; output: string }> } }).regente.browserExec(wv.getWebContentsId(), s, false);
        }, script);
      await expect.poll(async () => (await exec('url')).output, { timeout: 15_000 }).toContain('Relatórios');

      // O agente baixa: a primeira vez escolhe a pasta (aqui, do ambiente) e ela vai para o canvas.
      const got = await exec('download "Baixar relatório"');
      expect(got.ok).toBe(true);
      expect(got.output).toBe(`downloaded "relatorio.pdf" (1 KB) → ${join(dl, 'relatorio.pdf')}`);
      expect(readFileSync(join(dl, 'relatorio.pdf'), 'utf8')).toBe('%PDF-1.4\n%fim');
      const folder = page.locator('.folder');
      await folder.waitFor({ timeout: 10_000 });
      // Aparece à direita do navegador (não num canto fixo do canvas), e fica lá.
      const nb = (await page.locator('.react-flow__node-portal').boundingBox())!;
      await page.waitForTimeout(800);
      const fb0 = (await page.locator('.react-flow__node-folder').boundingBox())!;
      expect(fb0.x).toBeGreaterThan(nb.x + nb.width);
      expect(fb0.x - (nb.x + nb.width)).toBeLessThan(80);
      expect(Math.abs(fb0.y - nb.y)).toBeLessThan(2);
      await expect.poll(() => folder.locator('.folder-file-name').allInnerTexts()).toEqual(['relatorio.pdf']);
      // Nasce ligada ao navegador de origem (H10); aqui o download veio da janela, sem agente.
      await expect.poll(() => page.locator('.react-flow__edge.link').count()).toBe(1);
      expect(await folder.locator('.folder-sub').innerText()).toBe('Downloads de Relatórios');
      // Um clique comum (seu ou do agente) que baixa vai para a mesma pasta, sem perguntar de novo.
      expect((await exec('click "Baixar dados"')).output).toContain(`! downloaded "dados.csv" (1 KB) → ${join(dl, 'dados.csv')}`);
      await expect.poll(() => folder.locator('.folder-file-name').allInnerTexts()).toEqual(expect.arrayContaining(['dados.csv', 'relatorio.pdf']));
      expect(await page.locator('.folder').count()).toBe(1);
      // O mesmo nome de novo não sobrescreve.
      expect((await exec('download "Baixar dados"')).output).toContain(join(dl, 'dados (1).csv'));

      // Liga a pasta ao PowerShell: ele lê os arquivos pela CLI.
      await page.click('#organize');
      await settle(page);
      const h = (await panel(page, 'Sh').locator('.react-flow__handle-right').boundingBox())!;
      const fb = (await folder.boundingBox())!;
      for (let attempt = 0; attempt < 2 && (await page.locator('.react-flow__edge.link').count()) < 2; attempt++) {
        await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2);
        await page.mouse.down();
        await page.mouse.move(fb.x + fb.width / 2, fb.y + fb.height / 2, { steps: 14 });
        await page.waitForTimeout(200);
        await page.mouse.up();
        await page.waitForTimeout(500);
      }
      await expect.poll(() => page.locator('.react-flow__edge.link').count()).toBe(2);
      await term(page, 'Sh').click();
      await page.keyboard.insertText('regente folder; regente folder read dados.csv; regente folder read relatorio.pdf');
      await page.keyboard.press('Enter');
      const out = () => term(page, 'Sh').locator('.xterm-rows').innerText();
      await expect.poll(out, { timeout: 20_000 }).toMatch(/^Ana;8$/m);
      await expect.poll(async () => (await out()).replace(/\s+/g, ''), { timeout: 10_000 }).toContain('isnotatextfile');
      const text = (await out()).replace(/\s+/g, ' ');
      expect(text).toContain('(downloads of Relatórios)');
      expect(text).toContain('relatorio.pdf');
      await shot(page, 'h8-downloads');

      // Reabrir: a pasta continua no canvas, ligada.
      await page.waitForTimeout(800);
      await app!.close();
      app = undefined;
      page = await launch(true, { REGENTE_TEST_DOWNLOAD_DIR: dl });
      await page.locator('.folder').waitFor({ timeout: 20_000 });
      await expect.poll(() => page.locator('.folder .folder-file-name').count()).toBe(3);
      await expect.poll(() => page.locator('.react-flow__edge.link').count()).toBe(2);
    } finally {
      server.close();
      rmSync(dl, { recursive: true, force: true });
    }
  });

  it('H7: redimensionar o navegador pela alça, encolhendo e crescendo, com página pesada', async () => {
    // Página pesada de layout (milhares de caixas em grade): cada mudança de tamanho custa caro.
    const html = `<!doctype html><title>Pesada</title><style>body{margin:0;font:13px sans-serif}.g{display:grid;grid-template-columns:repeat(auto-fill,minmax(90px,1fr));gap:4px}.g div{padding:6px;background:#eee}</style><div class="g">${Array.from({ length: 6000 }, (_, i) => `<div>item ${i} com texto</div>`).join('')}</div>`;
    const server = createServer((_req, res) => res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(html));
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
    const port = (server.address() as AddressInfo).port;
    try {
      const page = await launch();
      const box = await page.evaluate(() => ({ w: innerWidth, h: innerHeight }));
      await page.click('button[aria-label="Novo navegador (portal)"]');
      await page.mouse.move(box.w / 2 - 350, 120);
      await page.mouse.down();
      await page.mouse.move(box.w / 2 + 250, 650, { steps: 6 });
      await page.mouse.up();
      const portal = page.locator('.portal');
      await portal.waitFor();
      await portal.locator('.portal-address input').fill(process.env.DIAG_URL ?? `127.0.0.1:${port}`);
      await portal.locator('.portal-address input').press('Enter');
      await page.waitForTimeout(process.env.DIAG_URL ? 8000 : 2500);
      const node = page.locator('.react-flow__node-portal');
      await portal.locator('.portal-head').click({ position: { x: 8, y: 8 } });
      const handle = node.locator('.react-flow__resize-control.handle.bottom.right');
      await handle.waitFor();
      const size = async () => {
        const b = (await node.boundingBox())!;
        return { w: Math.round(b.width), h: Math.round(b.height) };
      };
      const drag = async (dx: number, dy: number) => {
        const hb = (await handle.boundingBox())!;
        const s0 = await size();
        const t = Date.now();
        await page.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2);
        await page.mouse.down();
        await page.mouse.move(hb.x + hb.width / 2 + dx, hb.y + hb.height / 2 + dy, { steps: 20 });
        await page.mouse.up();
        await page.waitForTimeout(300);
        const s1 = await size();
        console.warn(`[H7] arrasto ${dx},${dy}: ${s0.w}x${s0.h} → ${s1.w}x${s1.h} em ${Date.now() - t} ms`);
        return { dw: s1.w - s0.w, dh: s1.h - s0.h };
      };
      const shrink = await drag(-200, -150);
      const grow = await drag(150, 100);
      const shrink2 = await drag(-120, -80);
      await shot(page, 'h7-resize');
      expect(Math.abs(shrink.dw + 200)).toBeLessThan(6);
      expect(Math.abs(shrink.dh + 150)).toBeLessThan(6);
      expect(Math.abs(grow.dw - 150)).toBeLessThan(6);
      expect(Math.abs(grow.dh - 100)).toBeLessThan(6);
      expect(Math.abs(shrink2.dw + 120)).toBeLessThan(6);
    } finally {
      server.close();
    }
  });

  it('H3: zoom pela roda do mouse, inclusive abaixo de 25%: a página nunca muda de layout, só de tamanho na tela', async () => {
    // Página responsiva (menu lateral que encolhe abaixo de 700 px): se o layout mudar, dá para ver.
    // `DIAG_URL` troca por um site de verdade (ex.: https://app.iopoint.com.br), só para conferir à mão.
    const html = `<!doctype html><title>Resp</title><style>
      body{margin:0;font:16px sans-serif} .side{position:fixed;left:0;top:0;bottom:0;width:220px;background:#16a34a;color:#fff;padding:10px}
      .main{margin-left:240px;padding:10px} @media (max-width:700px){.side{width:60px}.main{margin-left:70px}}
      .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:8px}.grid div{background:#ddd;height:60px}
      </style><div class="side">MENU LATERAL</div><div class="main"><h1>Controle de ponto</h1><div class="grid">${'<div></div>'.repeat(12)}</div></div>`;
    // Registra cada largura de layout diferente, a cada quadro.
    const sampler = "window.__w=new Set();(function s(){window.__w.add(innerWidth);requestAnimationFrame(s)})();true";
    const server = createServer((_req, res) => res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(html));
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
    const port = (server.address() as AddressInfo).port;
    try {
      const page = await launch();
      const box = await page.evaluate(() => ({ w: innerWidth, h: innerHeight }));
      await page.click('button[aria-label="Novo navegador (portal)"]');
      await page.mouse.move(box.w / 2 - 300, 150);
      await page.mouse.down();
      await page.mouse.move(box.w / 2 + 300, 600, { steps: 6 });
      await page.mouse.up();
      const portal = page.locator('.portal');
      await portal.waitFor();
      const real = process.env.DIAG_URL;
      await portal.locator('.portal-address input').fill(real ?? `127.0.0.1:${port}`);
      await portal.locator('.portal-address input').press('Enter');
      const wvSel = '.portal-box webview';
      const inPortal = (js: string) => page.evaluate(([sel, code]) => (document.querySelector(sel!) as unknown as { executeJavaScript(c: string): Promise<unknown> }).executeJavaScript(code!), [wvSel, js]);
      if (real) await page.waitForTimeout(8000);
      else await expect.poll(() => inPortal('document.title').catch(() => ''), { timeout: 15_000 }).toBe('Resp');
      await settle(page);
      await page.waitForTimeout(600);
      const cssW = Number(await inPortal('innerWidth'));
      await inPortal(sampler);

      /** Depois de parar a roda: zoom do Chromium em 1, mesma largura, imagem do tamanho do quadro. */
      const check = async (label: string) => {
        await page.waitForTimeout(700);
        const zoom = await page.evaluate(() => {
          const t = getComputedStyle(document.querySelector('.react-flow__viewport')!).transform;
          return new DOMMatrixReadOnly(t).a;
        });
        const st = await page.evaluate((sel) => {
          const wv = document.querySelector(sel) as unknown as HTMLElement & { getZoomFactor(): number };
          return { factor: wv.getZoomFactor(), w: wv.getBoundingClientRect().width };
        }, wvSel);
        expect(Math.abs(st.factor - 1), `${label}: o zoom do Chromium fica em 1 (a escala é do DevTools)`).toBeLessThan(0.001);
        expect(Number(await inPortal('innerWidth')), `${label}: largura do layout`).toBe(cssW);
        expect(Math.abs(st.w - cssW * zoom), `${label}: imagem do tamanho do quadro`).toBeLessThan(3);
        return zoom;
      };
      // Roda sobre o canvas vazio (fora do portal), passos pequenos em sequência, como na mão.
      await page.mouse.move(120, box.h - 120);
      const wheel = async (n: number, dy: number) => {
        for (let i = 0; i < n; i++) {
          await page.mouse.wheel(0, dy);
          await page.waitForTimeout(60);
        }
      };
      await wheel(5, 120);
      // Sem piscar (H5): ao assentar, uma cópia da tela cobre o portal enquanto a escala nova chega, e
      // sai sozinha quando a página já desenhou nela.
      await expect.poll(() => page.locator('.portal-cover').count(), { timeout: 3000, interval: 20 }).toBe(1);
      await expect.poll(() => page.locator('.portal-cover').count(), { timeout: 3000 }).toBe(0);
      expect(await check('afastado')).toBeLessThan(0.6);
      await wheel(8, 120);
      expect(await check('bem afastado')).toBeLessThan(0.25);
      await wheel(16, -120);
      expect(await check('aproximado')).toBeGreaterThan(1.1);
      // Muitos zooms curtos, cada um assentando: a troca de zoom da página acontece dezenas de vezes.
      for (let i = 0; i < 24; i++) {
        await wheel(2, i % 4 < 2 ? 120 : -120);
        await page.waitForTimeout(180 + (i % 3) * 40);
      }
      await check('depois de muitos zooms');
      const widths = JSON.parse((await inPortal('JSON.stringify([...window.__w])')) as string) as number[];
      expect(widths, 'a largura do layout não pode mudar em nenhum quadro do zoom').toEqual([cssW]);
      await shot(page, 'h3-roda');
    } finally {
      server.close();
    }
  });

  it('H19: a página que perde o layout preso volta sozinha, sem precisar mexer no zoom', async () => {
    const server = createServer((_req, res) => res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end('<!doctype html><title>Trava</title><p>oi</p>'));
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
    const port = (server.address() as AddressInfo).port;
    try {
      const page = await launch();
      const box = await page.evaluate(() => ({ w: innerWidth, h: innerHeight }));
      await page.click('button[aria-label="Novo navegador (portal)"]');
      await page.mouse.move(box.w / 2 - 300, 150);
      await page.mouse.down();
      await page.mouse.move(box.w / 2 + 300, 600, { steps: 6 });
      await page.mouse.up();
      const portal = page.locator('.portal');
      await portal.waitFor();
      await portal.locator('.portal-address input').fill(`127.0.0.1:${port}`);
      await portal.locator('.portal-address input').press('Enter');
      const wvSel = '.portal-box webview';
      const inPortal = (js: string) => page.evaluate(([sel, code]) => (document.querySelector(sel!) as unknown as { executeJavaScript(c: string): Promise<unknown> }).executeJavaScript(code!), [wvSel, js]);
      await expect.poll(() => inPortal('document.title').catch(() => ''), { timeout: 15_000 }).toBe('Trava');
      // Zoom afastado: o webview fica bem menor que o layout preso da página.
      await page.mouse.move(120, box.h - 120);
      for (let i = 0; i < 6; i++) {
        await page.mouse.wheel(0, 120);
        await page.waitForTimeout(60);
      }
      await settle(page);
      await page.waitForTimeout(700);
      const locked = await inPortal('innerWidth');
      const real = await page.evaluate((sel) => document.querySelector(sel)!.getBoundingClientRect().width, wvSel);
      expect(Number(locked)).toBeGreaterThan(real * 1.5);
      // A emulação some por fora (como no bug): a página cai no tamanho real do webview...
      const id = await page.evaluate((sel) => (document.querySelector(sel) as unknown as { getWebContentsId(): number }).getWebContentsId(), wvSel);
      await app!.evaluate(({ webContents }, wid) => webContents.fromId(wid)!.debugger.sendCommand('Emulation.clearDeviceMetricsOverride'), id);
      expect(Number(await inPortal('innerWidth'))).toBeLessThan(Number(locked));
      // ...e volta ao layout preso sozinha, sem zoom.
      await expect.poll(() => inPortal('innerWidth'), { timeout: 3000 }).toBe(locked);
    } finally {
      server.close();
    }
  });

  it('G1: navegador fora do zoom do canvas: select no lugar, diálogo seu aparece, Ctrl+F, download avisado, agente com zoom', async () => {
    const html = `<!doctype html><title>Form</title>
      <select id="s" style="position:absolute;left:300px;top:200px;width:200px;height:30px"><option>Um</option><option>Dois</option><option>Tres</option></select>
      <input id="d" type="date" style="position:absolute;left:300px;top:260px">
      <button id="c" style="position:absolute;left:20px;top:20px;width:120px;height:40px" onclick="document.getElementById('r').textContent = 'r=' + confirm('Apagar?')">Apagar</button>
      <a id="dl" href="/arquivo.zip" style="position:absolute;left:20px;top:80px">Baixar</a>
      <p id="r" style="position:absolute;left:20px;top:120px"></p>
      <p style="position:absolute;left:20px;top:400px">agulha no palheiro, outra agulha</p>
      <script>sessionStorage.__loads=(+sessionStorage.__loads||0)+1;window.__widths=new Set();(function s(){window.__widths.add(innerWidth);requestAnimationFrame(s)})();</script>`;
    const server = createServer((req, res) => {
      if (req.url === '/arquivo.zip') return res.writeHead(200, { 'content-type': 'application/zip', 'content-disposition': 'attachment; filename="arquivo.zip"' }).end('PK');
      return res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(html);
    });
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
    const port = (server.address() as AddressInfo).port;
    try {
      const page = await launch(false, { REGENTE_TEST_DOWNLOAD_DIR: '' });
      const box = await page.evaluate(() => ({ w: innerWidth, h: innerHeight }));
      await page.click('button[aria-label="Novo navegador (portal)"]');
      await page.mouse.move(box.w / 2 - 400, 100);
      await page.mouse.down();
      await page.mouse.move(box.w / 2 + 400, 660, { steps: 6 });
      await page.mouse.up();
      const portal = page.locator('.portal');
      await portal.waitFor();
      await portal.locator('.portal-address input').fill(`127.0.0.1:${port}`);
      await portal.locator('.portal-address input').press('Enter');
      const wvSel = '.portal-box webview';
      const inPortal = (js: string) => page.evaluate(([sel, code]) => (document.querySelector(sel!) as unknown as { executeJavaScript(c: string): Promise<unknown> }).executeJavaScript(code!), [wvSel, js]);
      await expect.poll(() => inPortal('document.title').catch(() => ''), { timeout: 15_000 }).toBe('Form');
      await settle(page);
      const exec = (script: string) =>
        page.evaluate(([sel, s]) => {
          const wv = document.querySelector(sel!) as unknown as { getWebContentsId(): number };
          return (window as unknown as { regente: { browserExec(id: number, s: string, q: boolean): Promise<{ ok: boolean; output: string }> } }).regente.browserExec(wv.getWebContentsId(), s!, false);
        }, [wvSel, script]);

      /**
       * Em cada zoom (H3): sem `scale` CSS em repouso, zoom nativo da página = zoom do workspace e o
       * layout da página sempre no mesmo tamanho em CSS (imagem na tela = largura CSS × zoom).
       */
      let cssW100 = 0;
      const check = async (label: string) => {
        await settle(page);
        await page.waitForTimeout(400); // escala e tamanho do webview são aplicados quando o gesto para
        const zoom = Number((await page.innerText('.zoom-value')).replace('%', '')) / 100;
        const st = await page.evaluate((sel) => {
          const wv = document.querySelector(sel) as unknown as HTMLElement & { getZoomFactor(): number };
          const host = wv.parentElement!;
          return { transform: getComputedStyle(host).transform, factor: wv.getZoomFactor(), w: wv.getBoundingClientRect().width };
        }, wvSel);
        const zs = await page.evaluate(() => {
          const b = document.querySelector('.portal-box') as HTMLElement;
          return `zoom assentado=${b.dataset.settledZoom} zoom=${b.dataset.zoom}`;
        });
        expect(st.transform, `${label} (${zs})`).toBe('none');
        expect(Math.abs(st.factor - 1), `${label}: o zoom do Chromium fica em 1 (a escala é do DevTools)`).toBeLessThan(0.001);
        const cssW = Number(await inPortal('innerWidth'));
        if (!cssW100) cssW100 = cssW;
        expect(cssW, `${label}: a largura da página em CSS não muda com o zoom`).toBe(cssW100);
        // Escala real (o rótulo arredonda: "69%" é 0,694): px de tela por px CSS da página.
        const scale = st.w / cssW;
        expect(Math.abs(scale - zoom), label).toBeLessThan(0.01);
        st.factor = scale; // para os cliques abaixo
        // Clique de verdade no botão, em coordenadas da tela: a escala da página converte certo.
        await inPortal(`document.getElementById('r').textContent = ''`);
        const r = JSON.parse((await inPortal('JSON.stringify(document.getElementById("c").getBoundingClientRect())')) as string) as { x: number; y: number; width: number; height: number };
        const wv = (await page.locator(wvSel).boundingBox())!;
        await page.mouse.click(wv.x + (r.x + r.width / 2) * st.factor, wv.y + (r.y + r.height / 2) * st.factor);
        // Clicado por você: a caixa do sistema aparece e espera (não é aceita sozinha).
        if (process.platform === 'win32') {
          await page.waitForTimeout(700);
          expect(await inPortal(`document.getElementById('r').textContent`).catch(() => 'bloqueada')).not.toBe('r=true');
          screenGrab(`g1-confirm-${label}`);
          osKey('{ESC}');
          await expect.poll(() => inPortal(`document.getElementById('r').textContent`), { timeout: 5000 }).toBe('r=false');
        }
        // Agente: aceito e relatado, no mesmo zoom.
        const del = await exec('click Apagar');
        expect(del.output, label).toContain('! dialog: confirm "Apagar?" (accepted)');
        expect(await inPortal(`document.getElementById('r').textContent`)).toBe('r=true');
        expect((await exec('select "css:#s" Dois')).output, label).toContain('selected "Dois"');
        // Lista do select aberta por um clique de verdade: captura da tela inteira (o popup é uma
        // janela do sistema, fora da página) para conferir a posição.
        const s = JSON.parse((await inPortal('JSON.stringify(document.getElementById("s").getBoundingClientRect())')) as string) as { x: number; y: number; width: number; height: number };
        await page.mouse.click(wv.x + (s.x + s.width / 2) * st.factor, wv.y + (s.y + s.height / 2) * st.factor);
        await page.waitForTimeout(500);
        screenGrab(`g1-select-${label}`);
        await page.keyboard.press('Escape');
        await page.waitForTimeout(200);
      };

      await check('100');
      // Daqui em diante, um amostrador a cada quadro na página: o tamanho do layout não pode mudar nem
      // por um quadro durante os zooms (antes, ao assentar, ela pulava para outra largura).
      await inPortal('window.__widths.clear(); true');
      await page.click('button[aria-label="Menos zoom"]');
      await page.click('button[aria-label="Menos zoom"]');
      await check('69');
      await page.click('.zoom-value');
      await page.click('button[aria-label="Mais zoom"]');
      await page.click('button[aria-label="Mais zoom"]');
      await check('144');
      const widths = JSON.parse((await inPortal('JSON.stringify([...window.__widths])')) as string) as number[];
      expect(widths, 'a largura do layout da página não pode mudar em nenhum quadro do zoom').toEqual([cssW100]);
      // E nada disso recarrega a página: o contador em sessionStorage sobrevive a todos os zooms.
      expect(await inPortal('sessionStorage.__loads'), 'o zoom não pode recarregar a página').toBe('1');

      // Menu do botão direito (do sistema): captura para conferir, Esc fecha.
      if (process.platform === 'win32') {
        const wb = (await page.locator(wvSel).boundingBox())!;
        await page.mouse.click(wb.x + 300, wb.y + 500, { button: 'right' });
        await page.waitForTimeout(600);
        screenGrab('g1-menu');
        osKey('{ESC}');
        await page.waitForTimeout(200);
      }
      // Ctrl+F dentro da página: barra de busca do portal, com contagem. A tecla vai ao webContents
      // do portal (o teclado do Playwright entra pela janela, não pela página de dentro).
      const wcId = await page.evaluate((sel) => (document.querySelector(sel) as unknown as { getWebContentsId(): number }).getWebContentsId(), wvSel);
      await app!.evaluate(({ webContents }, id) => {
        const wc = webContents.fromId(id)!;
        wc.focus();
        wc.sendInputEvent({ type: 'keyDown', keyCode: 'F', modifiers: ['control'] });
        wc.sendInputEvent({ type: 'keyUp', keyCode: 'F', modifiers: ['control'] });
      }, wcId);
      await page.locator('.portal-find input').waitFor({ timeout: 5000 });
      await page.fill('.portal-find input', 'agulha');
      await page.press('.portal-find input', 'Enter');
      await expect.poll(() => page.innerText('.portal-find-count')).toBe('1/2');
      await page.press('.portal-find input', 'Escape');
      expect(await page.locator('.portal-find').count()).toBe(0);

      // Download sem pasta escolhida (cancelou o diálogo da pasta, H8): não baixa, avisa no portal e ao agente.
      expect((await exec('click Baixar')).output).toContain('! download canceled: "arquivo.zip" (no download folder was chosen)');
      await expect.poll(() => page.locator('.portal-notice').innerText().catch(() => ''), { timeout: 10_000 }).toContain('Download cancelado: nenhuma pasta escolhida (arquivo.zip)');
      expect(await page.locator('.folder').count()).toBe(0);
      await shot(page, 'g1-browser');
    } finally {
      server.close();
    }
  });

  it('G2: skills como as extensões do VS Code: seções, página com abas, Markdown seguro, busca no GitHub, avatar e arrastar', async () => {
    const gh = await fakeGitHub();
    try {
      const page = await launch(false, { REGENTE_SKILLS_GITHUB: gh.url });
      await addNode(page, 'Sh', 'shell');
      await page.click('#toggle-skills');
      const side = page.locator('.skills-panel.open');
      await side.waitFor();
      // Populares: as revisadas, pelo nome do GitHub, em ordem de estrelas, com estrelas e publicador.
      await expect.poll(() => side.locator('.skill-item[data-skill]').count(), { timeout: 15_000 }).toBeGreaterThanOrEqual(25);
      const names = await side.locator('.skill-item-name').allInnerTexts();
      expect(names).toContain('pdf');
      expect(names).toContain('systematic-debugging');
      expect(names).not.toContain('find-skills');
      expect(await side.locator('.skill-item[data-skill="anthropic/pdf"] .skill-item-meta').innerText()).toMatch(/Anthropic.*\d+k/s);
      // Avatar do dono, vindo do daemon como data: URL.
      await expect.poll(() => side.locator('.skill-item[data-skill="anthropic/pdf"] img.skill-avatar').getAttribute('src').catch(() => ''), { timeout: 10_000 }).toMatch(/^data:image\/png;base64,/);

      // Página da skill: cabeçalho, abas, Markdown renderizado sem HTML cru, arquivos com aviso de script.
      await side.locator('input[aria-label="Buscar skills"]').fill('pdf');
      await side.locator('.skill-item[data-skill="anthropic/pdf"]').click();
      const pageEl = page.locator('.skill-page[data-skill="anthropic/pdf"]');
      await pageEl.waitFor();
      expect(await pageEl.locator('.skill-page-title h1').innerText()).toContain('pdf');
      await expect.poll(() => pageEl.locator('.skill-md-render h1').textContent().catch(() => ''), { timeout: 15_000 }).toBe('PDF from fake GitHub');
      expect(await pageEl.locator('.skill-md-render script, .skill-md-render img').count()).toBe(0);
      expect(await pageEl.locator('.skill-md-render').innerText()).toContain('<script>alert(1)</script>');
      await pageEl.locator('.skill-tabs button', { hasText: 'Arquivos' }).click();
      expect(await pageEl.locator('.skill-files').innerText()).toContain('scripts/fill.py');
      expect(await pageEl.locator('.skill-warn').count()).toBe(1);
      await pageEl.locator('.skill-files button', { hasText: 'scripts/fill.py' }).click();
      await expect.poll(() => page.locator('.skill-file-view pre').textContent().catch(() => '')).toBe('print("fill")\n');
      await page.click('button[aria-label="Fechar o arquivo"]');
      await pageEl.locator('.skill-tabs button', { hasText: 'Agentes' }).click();
      expect(await pageEl.locator('.skill-agents').innerText()).toContain('Nenhum agente Claude Code');
      // Instalar ▾: lista os agentes que aceitam skills (aqui, nenhum).
      await pageEl.locator('.install-btn').click();
      expect(await pageEl.locator('.install-pop').innerText()).toContain('Nenhum agente Claude Code');
      await shot(page, 'g2-pagina');

      // Busca ao vivo no GitHub: "No GitHub" com o repositório; "Ver skills" traz as dele como não verificadas.
      await side.locator('input[aria-label="Buscar skills"]').fill('zebra');
      const repo = side.locator('.skill-item.repo[data-repo="acme/tools"]');
      await repo.waitFor({ timeout: 15_000 });
      await repo.locator('button', { hasText: 'Ver skills' }).click();
      await page.locator('.skill-page[data-skill="acme/tools/skills/zebra-facts"]').waitFor({ timeout: 15_000 });
      expect(await page.locator('.skill-page .badge.warn').innerText()).toBe('não verificada');
      expect(await side.locator('.skills-section-head', { hasText: 'Adicionadas por você' }).count()).toBe(1);
      await page.keyboard.press('Escape');
      expect(await page.locator('.skill-page').count()).toBe(0);
      await shot(page, 'g2-busca');

      // Arrastar até um agente que não é Claude Code: recusado com explicação.
      await side.locator('input[aria-label="Buscar skills"]').fill('');
      await side.locator('.skill-item[data-skill="anthropic/pdf"]').dragTo(term(page, 'Sh'));
      await expect.poll(() => page.locator('#notice').textContent()).toContain('Sh não aceita skills');
    } finally {
      gh.close();
    }
  });

  it('C5: anexar texto e imagem, prévia no canvas, agente ligado lê pela CLI; colar endereço abre navegador', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'regente-anexos-'));
    const md = join(dir, 'requisitos.md');
    const png = join(dir, 'tela.png');
    writeFileSync(md, '# Login\n- e-mail e senha obrigatórios\n');
    // PNG 1×1 vermelho.
    writeFileSync(png, Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==', 'base64'));
    try {
      const page = await launch(false, { REGENTE_TEST_DIALOG_FILE: [md, png].join(';') });
      await addNode(page, 'Sh', 'shell');
      await term(page, 'Sh').locator('.xterm-rows', { hasText: 'PS ' }).waitFor({ timeout: 30_000 });

      await page.click('button[aria-label="Anexar arquivo"]');
      await page.locator('.place-capture').click({ position: { x: 120, y: 120 } });
      const text = page.locator('.attachment[data-kind="text"]');
      const image = page.locator('.attachment[data-kind="image"]');
      await expect.poll(() => text.locator('pre').innerText(), { timeout: 15_000 }).toContain('e-mail e senha obrigatórios');
      await expect.poll(() => image.locator('img').evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth), { timeout: 15_000 }).toBe(1);
      expect(await text.locator('.attachment-name').innerText()).toBe('requisitos.md');
      await page.click('#organize');
      await settle(page);

      // Liga o PowerShell ao anexo de texto; o agente lê pela CLI.
      const h = (await panel(page, 'Sh').locator('.react-flow__handle-right').boundingBox())!;
      const tb = (await text.boundingBox())!;
      // Numa máquina carregada o primeiro arrasto às vezes termina antes de o alvo existir: uma segunda tentativa.
      for (let attempt = 0; attempt < 2 && (await page.locator('.react-flow__edge.link').count()) === 0; attempt++) {
        await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2);
        await page.mouse.down();
        await page.mouse.move(tb.x + tb.width / 2, tb.y + tb.height / 2, { steps: 14 });
        await page.waitForTimeout(200);
        await page.mouse.up();
        await page.waitForTimeout(500);
      }
      try {
        await expect.poll(() => page.locator('.react-flow__edge.link').count()).toBe(1);
      } catch (e) {
        await shot(page, 'c5-falha');
        const at = await page.evaluate(([x, y]) => { const e = document.elementFromPoint(x!, y!); const box = e?.closest('.term-box') as HTMLElement | null; return e ? `${e.tagName}.${e.className} box=${box?.dataset['name']} ${JSON.stringify(box?.getBoundingClientRect())} panel=${JSON.stringify(document.querySelector('.panel')?.getBoundingClientRect())} pdf=${document.querySelectorAll('iframe,embed').length}` : null; }, [h.x + h.width / 2, h.y + h.height / 2]);
        console.error('C5 diagnóstico', JSON.stringify({ h, tb, at }), await page.locator('#notice').textContent());
        throw e;
      }
      await term(page, 'Sh').click();
      await page.keyboard.insertText('regente attach; regente attach read requisitos.md');
      await page.keyboard.press('Enter');
      await expect.poll(() => term(page, 'Sh').locator('.xterm-rows').innerText(), { timeout: 20_000 }).toContain('obrigatórios');
      expect(await term(page, 'Sh').locator('.xterm-rows').innerText()).toMatch(/requisitos\.md\s+text/);
      await shot(page, 'c5-anexos');

      // Colar um endereço com o foco no canvas abre um navegador com ele.
      await app!.evaluate(({ clipboard }) => clipboard.writeText('https://exemplo.invalid/pagina'));
      await page.mouse.click(30, 880); // fundo do canvas
      await page.keyboard.press('Control+V');
      await expect.poll(() => page.locator('.portal .portal-address input').inputValue().catch(() => ''), { timeout: 10_000 }).toBe('https://exemplo.invalid/pagina');

      // Remover o anexo apaga a cópia guardada.
      await text.locator('button[aria-label^="Remover o anexo"]').click();
      await page.click('#confirm-ok');
      await expect.poll(() => text.count()).toBe(0);
      expect(existsSync(md)).toBe(true); // o original fica
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it.runIf(hasGit())('andar: worktree do git num branch novo; agentes nascem nele; remover apaga o worktree e mantém o branch', async () => {
    const page = await launch();
    const repo = join(root!, 'projeto');
    mkdirSync(repo, { recursive: true });
    const git = (...args: string[]) => execFileSync('git', ['-C', repo, ...args], { encoding: 'utf8' }).trim();
    git('init', '-q');
    writeFileSync(join(repo, 'leia.txt'), 'oi\n');
    git('add', '.');
    git('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', 'inicio');

    await page.click('#ws-switch');
    expect(await page.isDisabled('#ws-floor-new')).toBe(true); // sem pasta do projeto
    await page.fill('#ws-folder', repo);
    await page.press('#ws-folder', 'Tab');
    await expect.poll(() => page.isDisabled('#ws-floor-new')).toBe(false);
    await page.click('#ws-floor-new');
    await page.fill('#ws-floor-name', 'Correção do login');
    await page.click('#ws-floor-submit');
    await expect.poll(() => page.innerText('#ws-switch .ws-branch')).toBe('regente/correcao-do-login');
    expect(await page.innerText('#ws-switch .ws-parent')).toBe('Colmeia /');
    expect(await page.locator('#rail .rail-item.floor.active').count()).toBe(1);

    await addNode(page, 'Sh', 'shell');
    const cwd = await panel(page, 'Sh').locator('.panel-cwd').innerText();
    expect(cwd.toLowerCase().startsWith(join(root!, 'floors').toLowerCase())).toBe(true);
    expect(existsSync(join(cwd, 'leia.txt'))).toBe(true);
    await shot(page, 'andar');
    await page.click('button[aria-label="Alternar tema"]');
    await page.click('#ws-switch');
    await page.locator('#ws-menu').waitFor();
    await shot(page, 'andar-menu-escuro');

    await page.click('#ws-remove');
    await page.click('#confirm-ok');
    await expect.poll(() => page.innerText('#ws-switch .ws-name'), { timeout: 20_000 }).toBe('Colmeia');
    await expect.poll(() => existsSync(cwd), { timeout: 20_000 }).toBe(false);
    expect(git('branch', '--list', 'regente/correcao-do-login')).toContain('regente/correcao-do-login');
    expect(await page.locator('#rail .rail-item[data-ws]').count()).toBe(1);
  });

  it.runIf(process.env['REGENTE_REAL_CLAUDE'] === '1')(
    'M1 na janela: Líder (Claude Code) pergunta ao Dev pelo regente e devolve a resposta',
    async () => {
      const page = await launch();
      await addNode(page, 'Líder', 'claude-code', { cwd: REPO, model: 'haiku' });
      await addNode(page, 'Dev', 'fakeagent');
      const leader = panel(page, 'Líder');
      await expect.poll(() => leader.getAttribute('data-state'), { timeout: 90_000 }).toBe('idle');
      await link(page, 'Líder', 'Dev');
      await shot(page, 'm1-pronto');

      await openChat(page);
      await page.selectOption('#compose-to', 'Líder');
      await page.fill(
        '#compose-text',
        'Use the regente command to ask the agent named Dev exactly this text: ping. ' +
          'Then reply to this message with exactly the text Dev answered, nothing else.',
      );
      await page.click('#compose-ask');

      const final = page.locator('.msg[data-kind="reply"]', { hasText: 'Líder → Você' });
      await expect.poll(() => final.count(), { timeout: 240_000, interval: 1000 }).toBeGreaterThan(0);
      expect(await final.first().locator('.msg-text').innerText()).toContain('echo(4): ping');
      expect(await final.first().locator('.msg-head').innerText()).not.toContain('inferida');
      const toDev = page.locator('.msg[data-kind="ask"]', { hasText: 'Líder → Dev' });
      expect(await toDev.first().getAttribute('data-status')).toBe('replied');
      await shot(page, 'm1-resposta');
    },
    300_000,
  );
});

describe('H49: colar no terminal', () => {
  it('Ctrl+V e Ctrl+Shift+V colam o texto da área de transferência no terminal', async () => {
    const page = await launch();
    await addNode(page, 'Sh', 'shell');
    await expect.poll(() => term(page, 'Sh').locator('.xterm-rows').innerText(), { timeout: 20_000 }).toMatch(/PS .*>/);
    await app!.evaluate(({ clipboard }) => clipboard.writeText('echo colado-123'));
    await term(page, 'Sh').click();
    await page.keyboard.press('Control+V');
    await page.waitForTimeout(800);
    const one = await term(page, 'Sh').locator('.xterm-rows').innerText();
    await app!.evaluate(({ clipboard }) => clipboard.writeText(' segundo-456'));
    await page.keyboard.press('Control+Shift+V');
    await page.waitForTimeout(800);
    const two = await term(page, 'Sh').locator('.xterm-rows').innerText();
    expect(one).toContain('echo colado-123');
    expect(two).toContain('segundo-456');

    // Texto copiado do Word/Excel/Teams vem junto com uma imagem dele: cola o TEXTO.
    await app!.evaluate(async ({ clipboard, ClipboardItem }) => {
      const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
      await clipboard.write([new ClipboardItem({ 'text/plain': new Blob([' do-word-789'], { type: 'text/plain' }), 'image/png': new Blob([png], { type: 'image/png' }) })]);
    });
    await page.keyboard.press('Control+V');
    const flat = async () => (await term(page, 'Sh').locator('.xterm-rows').innerText()).replace(/\s+/g, '');
    await expect.poll(flat).toContain('do-word-789');

    // Botão direito sem seleção cola (como no Terminal do Windows).
    await app!.evaluate(({ clipboard }) => clipboard.writeText(' direito-000'));
    await term(page, 'Sh').click({ button: 'right' });
    await expect.poll(flat).toContain('direito-000');

    // Com texto selecionado, o botão direito copia.
    await app!.evaluate(({ clipboard }) => clipboard.writeText('nada'));
    const box = (await term(page, 'Sh').locator('.xterm-screen').boundingBox())!;
    await page.mouse.dblclick(box.x + 30, box.y + 8);
    await term(page, 'Sh').click({ button: 'right', position: { x: 30, y: 8 } });
    await expect.poll(() => app!.evaluate(({ clipboard }) => clipboard.readText())).not.toBe('nada');
  });
});

describe('H47: uso do workspace', () => {
  it('o painel de uso mostra os agentes do workspace, acordados e dormindo, com tokens e cache', async () => {
    const page = await launch();
    await addNode(page, 'Dev', 'fakeagent');
    await addNode(page, 'QA', 'fakeagent');
    await expect.poll(() => panel(page, 'QA').getAttribute('data-state'), { timeout: 20_000 }).toBe('idle');
    await page.click('#toggle-usage');
    const p = page.locator('#usage-panel');
    await p.waitFor();
    expect(await p.locator('.usage-card[data-k="awake"] b').innerText()).toBe('2');
    expect(await p.locator('.usage-card[data-k="asleep"] b').innerText()).toBe('0');
    expect(await p.locator('.usage-table tbody tr').count()).toBe(2);
    expect(await p.locator('.usage-table').innerText()).toContain('Dev');
    await shot(page, 'h47-uso');
    await page.keyboard.press('Escape');
    await p.waitFor({ state: 'detached' });
  });
});

describe('H32: Mestre e cofre', () => {
  it('o Mestre propõe pela CLI; o modal mostra, você tira um agente e cria (com a seta); cancelar não cria; o cofre aparece no painel', async () => {
    const page = await launch();
    await addNode(page, 'Mestre', 'shellmestre');
    await expect.poll(() => term(page, 'Mestre').locator('.xterm-rows').innerText(), { timeout: 20_000 }).toMatch(/PS .*>/);
    const propose = async (file: string, spec: unknown) => {
      writeFileSync(join(root!, file), JSON.stringify(spec));
      await term(page, 'Mestre').click();
      await page.keyboard.insertText(`regente team propose "${join(root!, file)}"`);
      await page.keyboard.press('Enter');
      const modal = page.locator('#team-proposal');
      await modal.waitFor({ timeout: 30_000 }).catch(async (e: unknown) => {
        throw new Error(`sem modal; terminal do Mestre:
${await term(page, 'Mestre').locator('.xterm-rows').innerText()}
${String(e)}`);
      });
      return modal;
    };
    const out = () => term(page, 'Mestre').locator('.xterm-rows').innerText();

    // 1. Proposta com dois agentes, uma ligação em que o Dev manda e uma nota.
    const modal = await propose('equipe.json', {
      summary: 'Equipe de teste',
      agents: [
        { ref: 'a1', name: 'Dev', preset: 'shell', role: 'Faz a parte A', instructions: 'Faça a parte A.' },
        { ref: 'a2', name: 'QA', preset: 'shell', role: 'Confere', instructions: 'Confira a parte A.' },
      ],
      connections: [{ a: 'a1', b: 'a2', lead: 'a1' }],
      notes: [{ ref: 'n1', title: 'Briefing', text: '## Meta', connect: ['self', 'a1'] }],
    });
    const text = await modal.innerText();
    expect(text).toMatch(/Equipe proposta por Mestre/i);
    expect(text).toContain('Equipe de teste');
    expect(text).toContain('Faz a parte A');
    expect(text).toContain('Briefing');
    // H39: prévia no padrão do canvas: os blocos (Mestre, Dev, QA), a nota e as setas de quem manda
    // (Mestre → Dev, Dev → QA).
    const preview = modal.locator('.team-canvas');
    await expect.poll(() => preview.locator('.panel-name').allInnerTexts()).toEqual(['Mestre', 'Dev', 'QA']);
    await preview.locator('.note', { hasText: 'Briefing' }).waitFor();
    await expect.poll(() => preview.locator('.react-flow__edge.link.lead').count()).toBe(2);
    await shot(page, 'h39-previa-equipe');
    // Tira o QA (o bloco e a ligação dele somem da prévia) e cria.
    await modal.locator('.team-agent[data-ref="a2"] input[type="checkbox"]').uncheck();
    await expect.poll(() => preview.locator('.panel-name').allInnerTexts()).toEqual(['Mestre', 'Dev']);
    await expect.poll(() => preview.locator('.react-flow__edge.link.lead').count()).toBe(1);
    await modal.locator('#team-create').click();
    await modal.waitFor({ state: 'detached' });
    await panel(page, 'Dev').waitFor();
    expect(await panel(page, 'QA').count()).toBe(0);
    await page.locator('.note', { hasText: 'Briefing' }).waitFor();
    await expect.poll(out, { timeout: 20_000 }).toContain('decision: edited');
    // Ninguém manda no Dev: o Mestre manda (a seta).
    await expect.poll(() => page.locator('.react-flow__edge.link.lead').count()).toBe(1);

    // H40: aproveitar o que existe: o Dev (já no canvas) ganha papel novo e uma nota nova ligada a
    // ele; a prévia mostra o Dev no lugar dele, tracejado, como "papel novo". Nada é recriado.
    const devId = (await page.locator('.term-box[data-name="Dev"]').getAttribute('data-node'))!;
    expect(devId).toMatch(/^n_/);
    const reuse = await propose('aproveitar.json', {
      summary: 'Aproveitar o Dev',
      update: [{ id: devId, role: 'Revisor', instructions: 'Revise a parte A.' }],
      notes: [{ ref: 'n1', title: 'Plano B', text: '- revisar', connect: [devId] }],
    });
    const existing = reuse.locator('.team-canvas .team-pv-existing');
    await expect.poll(() => existing.count()).toBe(1);
    expect(await existing.locator('.panel-name').innerText()).toBe('Dev');
    expect(await existing.innerText()).toContain('papel novo');
    expect(await reuse.locator('[data-update]').innerText()).toContain('Revisor');
    await shot(page, 'h40-aproveitar');
    await reuse.locator('#team-create').click();
    await reuse.waitFor({ state: 'detached' });
    // O terminal quebra a linha no meio do id: compara sem espaços.
    await expect.poll(async () => (await out()).replace(/\s+/g, ''), { timeout: 20_000 }).toContain(`updatedrole:${devId}`).catch(async (e: unknown) => {
      throw new Error(`${await out()}
${String(e)}`);
    });
    await page.locator('.note', { hasText: 'Plano B' }).waitFor();
    expect(await page.locator('.term-box[data-name="Dev"]').count()).toBe(1);

    // 2. Cancelar: nada é criado e o Mestre fica sabendo.
    const again = await propose('outra.json', { summary: 'Mais um', agents: [{ ref: 'a1', name: 'Outro', preset: 'shell', role: 'r', instructions: 'i' }] });
    await again.locator('#team-cancel').click();
    await again.waitFor({ state: 'detached' });
    await expect.poll(out, { timeout: 20_000 }).toContain('decision: rejected');
    expect(await panel(page, 'Outro').count()).toBe(0);

    // 3. O cofre: um agente grava uma decisão pela CLI e ela aparece no painel do cofre.
    await expect.poll(() => term(page, 'Dev').locator('.xterm-rows').innerText(), { timeout: 20_000 }).toMatch(/PS .*>/);
    await term(page, 'Dev').click();
    await page.keyboard.insertText('regente vault write decisoes/2026-11-29-teste.md "Decidimos usar o teste"');
    await page.keyboard.press('Enter');
    // H33: o cofre (estilo Obsidian) abre pelo botão ao lado do nome do workspace.
    const vaultBtn = page.locator('.top-left #toggle-vault');
    await vaultBtn.click();
    const app = page.locator('.vault-app');
    await app.waitFor();
    // Começa no índice; a pasta "decisões" mostra a página nova.
    await expect.poll(() => app.locator('.vault-read').innerText(), { timeout: 20_000 }).toContain('Índice do cofre');
    const item = app.locator('[data-vault="decisoes/2026-11-29-teste.md"]');
    await expect.poll(() => item.count(), { timeout: 20_000 }).toBe(1);
    await item.click();
    // O índice também mostra o resumo: espera a página trocar antes de conferir as propriedades.
    await expect.poll(() => app.locator('.vault-crumb').inputValue()).toBe('decisoes/2026-11-29-teste');
    await expect.poll(() => app.locator('.vault-read').innerText()).toContain('Decidimos usar o teste');
    await expect.poll(() => app.locator('.vault-props').innerText()).toMatch(/autor\s+Dev/);
    // Página nova com [[link]] para a decisão: no modo de leitura, o link abre a outra página.
    await app.locator('button[aria-label="Nova página"]').click();
    await app.locator('.vault-new').fill('conhecimento/guia');
    await app.locator('.vault-new').press('Enter');
    const editor = app.locator('.vault-edit');
    await editor.waitFor();
    await editor.fill('# Guia\n\nVeja a [[2026-11-29-teste|decisão]].');
    await app.locator('.vault-bar .md-btn.primary').click();
    await app.locator('.vault-modes button', { hasText: 'Ler' }).click();
    await app.locator('a.wikilink', { hasText: 'decisão' }).click();
    await expect.poll(() => app.locator('.vault-crumb').inputValue()).toBe('decisoes/2026-11-29-teste');
    // "Mencionado em" mostra o guia.
    await expect.poll(() => app.locator('.vault-links').innerText()).toContain('Guia');
    // O grafo mostra as páginas.
    await app.locator('button[aria-label="Grafo"]').click();
    await expect.poll(() => app.locator('[data-vault-node]').count()).toBeGreaterThanOrEqual(2);
    await shot(page, 'h33-cofre-grafo');
    await app.locator('[data-vault-node="conhecimento/guia.md"] circle').click();
    await expect.poll(() => app.locator('.vault-read').innerText()).toContain('Veja a decisão');
    await shot(page, 'h33-cofre');
    await vaultBtn.click();
    await app.waitFor({ state: 'detached' });
  }, 180_000);
});

describe('H34: modelo e esforço no cabeçalho do agente', () => {
  it('o botão mostra o modelo; trocar para Opus e Alto reinicia o agente com --model e --effort', async () => {
    const base = mkdtempSync(join(tmpdir(), 'regente-e2e-model-'));
    // Um `claude` falso que mostra com o que foi chamado e espera.
    const fake = join(base, 'claude.cmd');
    writeFileSync(fake, '@echo off\r\necho ARGS %*\r\n"' + process.execPath + '" -e "setInterval(()=>{},1e6)"\r\n');
    try {
      const page = await launch(false, { REGENTE_TEST_CLAUDE_PATH: fake });
      await page.click('button[aria-label="Novo terminal"]');
      await page.locator('.place-capture').click({ position: { x: 240, y: 200 } });
      await page.fill('#add-name', 'Dev');
      await page.selectOption('#add-preset', 'claude-code');
      await page.fill('#add-cwd', base);
      await page.selectOption('#add-model', 'sonnet');
      await page.selectOption('#add-effort', 'low');
      await page.click('#add-submit');
      await panel(page, 'Dev').waitFor();
      // A linha é longa e o terminal quebra em várias: junta antes de comparar.
      const out = async () => (await term(page, 'Dev').locator('.xterm-rows').innerText()).replace(/\r?\n/g, '');
      await expect.poll(out, { timeout: 20_000 }).toMatch(/--model sonnet --effort low/);
      const btn = panel(page, 'Dev').locator('.panel-model');
      expect(await btn.innerText()).toBe('Sonnet 5.5 · Baixo');

      await btn.click();
      const picker = page.locator('.model-picker');
      await picker.waitFor();
      await picker.locator('[data-model="opus"]').click();
      await picker.locator('[data-effort="high"]').click();
      await shot(page, 'h34-modelo');
      await picker.locator('.mp-apply').click();
      await picker.waitFor({ state: 'detached' });
      await expect.poll(() => btn.innerText(), { timeout: 20_000 }).toBe('Opus 5.5 · Alto');
      await expect.poll(out, { timeout: 20_000 }).toMatch(/--resume|--session-id/);
      await expect.poll(out, { timeout: 20_000 }).toMatch(/--model opus --effort high/);
    } finally {
      // A pasta é a do agente, ainda aberto: apaga quando der (a temporária some de qualquer jeito).
      try {
        rmSync(base, { recursive: true, force: true });
      } catch {
        // em uso
      }
    }
  }, 120_000);
});

describe('C6: compartilhar ao vivo (duas janelas, mesma máquina)', () => {
  it('convite para editar: o convidado vê, edita a nota, digita com liberação, traz o próprio agente; parar derruba', async () => {
    const host = await launch();
    await addNode(host, 'Líder', 'fakeagent');
    await expect.poll(() => panel(host, 'Líder').getAttribute('data-state'), { timeout: 20_000 }).toBe('idle');
    await host.click('button[aria-label="Nova nota"]');
    await host.locator('.place-capture').click({ position: { x: 1150, y: 650 } });
    await host.locator('.note .note-text').fill('- combinar a API');
    await host.waitForTimeout(600);

    // Anfitrião: menu do workspace → Compartilhar (pode editar) → convite.
    await host.click('#ws-switch');
    await host.selectOption('#share-role', 'edit');
    await host.click('#share-invite');
    const invite = await host.locator('#share-invite-text').inputValue();
    expect(invite).toMatch(/^regente:/);
    // H39: o botão copia de verdade para a área de transferência do Windows.
    await app!.evaluate(({ clipboard }) => clipboard.writeText('antes'));
    await host.click('#share-copy');
    await expect.poll(() => host.locator('#share-copy').innerText()).toBe('Copiado');
    expect(await app!.evaluate(({ clipboard }) => clipboard.readText())).toBe(invite);
    await host.keyboard.press('Escape');
    await expect.poll(() => host.locator('#share-banner').innerText()).toContain('esperando');

    // Convidado: outra instância do app, outra pasta de dados. O convite vai pelo 127.0.0.1.
    const { decodeInvite, encodeInvite } = await import('@regente/protocol');
    const local = encodeInvite({ ...decodeInvite(invite), addrs: ['127.0.0.1'] });
    const guestRoot = mkdtempSync(join(tmpdir(), 'regente-e2e-convidado-'));
    const env = { ...process.env, REGENTE_HOME: guestRoot, REGENTE_DEV: '1' } as Record<string, string>;
    delete env['ELECTRON_RUN_AS_NODE'];
    const guestApp = await electron.launch({ executablePath: ELECTRON, args: [APP], env });
    try {
      const guest = await mainWindow(guestApp);
      await guest.locator('#conn[data-status="open"]').waitFor({ timeout: 30_000 });
      await guest.click('#rail-new');
      await guest.click('#ws-join');
      await guest.fill('#share-join-invite', local);
      await guest.fill('#share-join-name', 'Bia');
      await guest.click('#share-join-submit');
      await guest.locator('#rail .rail-item.remote.active').waitFor({ timeout: 15_000 });
      await expect.poll(() => guest.locator('#share-banner').innerText()).toContain('você pode editar');

      // Vê o agente (tela ao vivo, no tamanho do anfitrião) e a nota.
      await panel(guest, 'Líder').waitFor();
      await expect.poll(() => term(guest, 'Líder').locator('.xterm-rows').innerText(), { timeout: 15_000 }).toContain('fakeagent');
      await expect.poll(() => guest.locator('.note .note-text').inputValue()).toBe('- combinar a API');
      await expect.poll(() => host.locator('#share-banner').innerText()).toContain('Bia (editar)');

      // Edita a nota; o anfitrião vê.
      await guest.locator('.note .note-text').fill('- combinar a API\n- Bia: feito');
      await expect.poll(() => host.locator('.note .note-text').inputValue(), { timeout: 10_000 }).toContain('Bia: feito');

      // Cursor do convidado aparece para o anfitrião.
      await guest.mouse.move(700, 500);
      await guest.mouse.move(720, 520, { steps: 4 });
      await host.locator('.cursor[data-who="Bia"]').waitFor({ timeout: 10_000 });

      // H35: quem entrou para editar tem acesso total: digita sem o anfitrião liberar terminal por terminal.
      await panel(guest, 'Líder').locator('.panel-lock.on').waitFor({ timeout: 10_000 });
      await term(guest, 'Líder').click();
      await guest.keyboard.type('xyz');
      await expect.poll(() => panel(host, 'Líder').locator('.panel-state').innerText(), { timeout: 10_000 }).toContain('rascunho');

      // O convidado traz o próprio agente (roda na máquina dele); o anfitrião o vê "de Bia".
      await addNode(guest, 'Ajudante', 'fakeagent');
      await panel(host, 'Ajudante').waitFor({ timeout: 15_000 });
      expect(await panel(host, 'Ajudante').locator('.panel-preset').innerText()).toBe('de Bia');
      // No convidado, o agente é dele: tela e teclado normais.
      await expect.poll(() => panel(guest, 'Ajudante').getAttribute('data-state'), { timeout: 20_000 }).toBe('idle');
      expect(await panel(guest, 'Ajudante').locator('.panel-lock').count()).toBe(0);
      await term(guest, 'Ajudante').click();
      await guest.keyboard.type('ok');
      await expect.poll(() => panel(guest, 'Ajudante').locator('.panel-state').innerText(), { timeout: 10_000 }).toContain('rascunho');
      await guest.keyboard.press('Backspace');
      await guest.keyboard.press('Backspace');
      // H35: o anfitrião vê a tela do agente do convidado ao vivo e digita nele (vai para a máquina dela).
      await expect.poll(() => term(host, 'Ajudante').locator('.xterm-rows').innerText(), { timeout: 20_000 }).toContain('fakeagent');
      await term(host, 'Ajudante').click();
      await host.keyboard.type('zz');
      await expect.poll(() => term(guest, 'Ajudante').locator('.xterm-rows').innerText(), { timeout: 10_000 }).toContain('zz');
      await shot(host, 'c6-anfitriao');
      await shot(guest, 'c6-convidado');

      // Parar de compartilhar: o convidado sai, e o agente dele sai do canvas do anfitrião.
      await host.click('#ws-switch');
      await host.click('#share-stop');
      await host.click('#confirm-ok');
      await expect.poll(() => guest.locator('#rail .rail-item.remote').count(), { timeout: 10_000 }).toBe(0);
      await expect.poll(() => guest.locator('#notice').textContent()).toContain('parou de compartilhar');
      await expect.poll(() => panel(host, 'Ajudante').count(), { timeout: 10_000 }).toBe(0);
      expect(await host.locator('#share-banner').count()).toBe(0);
    } finally {
      await guestApp.close().catch(() => {});
      rmSync(guestRoot, { recursive: true, force: true });
    }
  }, 180_000);
});

describe('D: confirmação, chat, imagens e Android', () => {
  it('imagem na nota e no terminal; chat fecha ao clicar fora; confirmação no visual do app', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'regente-img-'));
    const img = join(dir, 'tela do app.png');
    // PNG 1×1 roxo.
    writeFileSync(img, Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8v5bhPwAGsQKw2B9kLQAAAABJRU5ErkJggg==', 'base64'));
    try {
      const page = await launch(false, { REGENTE_TEST_DIALOG_FILE: img });
      await addNode(page, 'Dev', 'fakeagent');
      await expect.poll(() => panel(page, 'Dev').getAttribute('data-state'), { timeout: 20_000 }).toBe('idle');

      // Imagem no terminal: o caminho vai para o prompt (entre aspas, tem espaço), sem Enter.
      await panel(page, 'Dev').locator('.panel-image').click();
      await expect.poll(() => panel(page, 'Dev').locator('.panel-state').innerText(), { timeout: 10_000 }).toContain('rascunho');

      // Imagem na nota: miniatura carregada.
      await page.click('button[aria-label="Nova nota"]');
      await page.locator('.place-capture').click({ position: { x: 1150, y: 600 } });
      await page.locator('.note button[aria-label^="Imagem na nota"]').click();
      const thumb = page.locator('.note .note-image img');
      await thumb.waitFor();
      await expect.poll(() => thumb.evaluate((e) => (e as HTMLImageElement).naturalWidth)).toBe(1);

      // Tirar a imagem pede confirmação no visual do app; Cancelar mantém.
      await page.locator('.note .note-image').hover();
      await page.locator('.note .note-image-x').click();
      await page.locator('#confirm').waitFor();
      await page.click('#confirm-cancel');
      expect(await thumb.count()).toBe(1);

      // Chat: abre pelo botão, fecha clicando fora.
      await openChat(page);
      expect(await page.locator('.chat.open').count()).toBe(1);
      await page.mouse.click(700, 820);
      await expect.poll(() => page.locator('.chat.open').count()).toBe(0);
      await shot(page, 'd-imagens');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it.skipIf(!androidSdk())(
    'Android de verdade: escolher o aparelho, ligar, tela ao vivo, toque e leitura dos textos',
    async () => {
      const page = await launch();
      await page.click('button[aria-label="Celular Android (simulador)"]');
      await page.locator('.place-capture').click({ position: { x: 300, y: 120 } });
      await page.locator('.android-avd').waitFor({ timeout: 30_000 });
      // O Pixel 7 desta máquina tem adb funcionando (o Medium Phone fica "offline"); sem ele, o primeiro.
      const options = await page.locator('.android-avd option').evaluateAll((os) => os.map((o) => (o as HTMLOptionElement).value));
      if (options.includes('Pixel_7')) await page.selectOption('.android-avd', 'Pixel_7');
      const t0 = Date.now();
      await page.click('.android-start');
      const screen = page.locator('.android-screen');
      await expect.poll(() => page.locator('.portal.android').getAttribute('data-status'), { timeout: 240_000, interval: 250 }).toBe('on');
      console.warn(`[android] ligado em ${((Date.now() - t0) / 1000).toFixed(1)} s`);
      // Diagnóstico se a tela não chegar: o fluxo pausa com o nó fora da tela ou a janela escondida (E2).
      const why = () => page.evaluate(() => ({ streaming: document.querySelector('.portal.android')?.getAttribute('data-streaming'), hidden: document.hidden, vis: document.visibilityState }));
      setTimeout(() => void why().then((w) => console.warn('[android] estado da tela depois de 20 s:', JSON.stringify(w))).catch(() => {}), 20_000);
      // Tela com conteúdo (não preta).
      await expect
        .poll(
          () =>
            screen.evaluate((c) => {
              const cv = c as HTMLCanvasElement;
              if (!cv.width) return 0;
              const d = cv.getContext('2d')!.getImageData(0, 0, cv.width, cv.height).data;
              let lit = 0;
              for (let i = 0; i < d.length; i += 400) if (d[i]! + d[i + 1]! + d[i + 2]! > 60) lit++;
              return lit;
            }),
          { timeout: 60_000, interval: 1000 },
        )
        .toBeGreaterThan(50);
      // Toque no meio da tela e Início pelo cabeçalho não dão erro; os textos da tela são lidos.
      await screen.click({ position: { x: 120, y: 300 } });
      await page.click('.portal.android button[aria-label="Início"]');
      const avd = (await page.locator('.portal.android .android-title').innerText()).replace('Android · ', '').replace(/ /g, '_');
      const androidLog = () => {
        try {
          return readFileSync(join(root!, 'run', 'android.log'), 'utf8');
        } catch {
          return '(sem registro)';
        }
      };
      const readTexts = async () =>
        (await page
          .evaluate((a) => (window as unknown as { regente: { android: { run(x: string, op: string): Promise<unknown> } } }).regente.android.run(a, 'read'), avd)
          .catch((e: unknown) => {
            console.warn(`[android] leitura falhou; registro:\n${androidLog()}`);
            throw e;
          })) as Array<{ text: string }>;
      // Depois de um boot do zero, a tela inicial pode levar dezenas de segundos para ter textos.
      let texts = await readTexts();
      for (let until = Date.now() + 60_000; texts.length === 0 && Date.now() < until; ) {
        await page.waitForTimeout(2000);
        texts = await readTexts();
      }
      if (texts.length === 0) console.warn(`[android] leitura vazia; registro:\n${androidLog()}`);
      expect(texts.length).toBeGreaterThan(0);
      expect(Array.isArray(texts)).toBe(true);
      // E3: com o ajudante dentro do aparelho, ler a tela leva menos de 1 s (era 4 a 8 s).
      const timings: number[] = [];
      for (let i = 0; i < 3; i++) {
        const t = Date.now();
        const d = (await page.evaluate((a) => (window as unknown as { regente: { android: { run(x: string, op: string): Promise<unknown> } } }).regente.android.run(a, 'dump'), avd)) as { via: string; nodes: unknown[] };
        timings.push(Date.now() - t);
        if (d.via !== 'agent') console.warn(`[android] registro:\n${readFileSync(join(root!, 'run', 'android.log'), 'utf8')}`);
        expect(d.via).toBe('agent');
        expect(d.nodes.length).toBeGreaterThan(0);
      }
      console.warn(`[android] leitura da tela: ${timings.join(', ')} ms`);
      expect(Math.min(...timings)).toBeLessThan(1000);
      // E4: comandos dos agentes. Cada ação devolve a tela nova; `type` troca o texto do campo.
      const exec = async (script: string) => {
        const t = Date.now();
        const r = (await page.evaluate(([a, s]) => (window as unknown as { regente: { android: { run(x: string, op: string, arg: unknown): Promise<unknown> } } }).regente.android.run(a!, 'exec', { script: s }), [avd, script])) as { ok: boolean; output: string };
        console.warn(`[android] ${script} → ${Date.now() - t} ms\n${r.output.split('\n').slice(0, 6).join('\n')}`);
        expect(r.ok, r.output).toBe(true);
        return r.output;
      };
      expect(await exec('launch settings')).toContain('com.android.settings');
      const settings = await exec('read');
      const search = settings.split('\n').find((l) => /search/i.test(l))?.match(/^\[(\d+)\]/)?.[1];
      if (search) {
        await exec(`tap ${search}`);
        const typed = await exec(`type - "wifi"`);
        expect(typed).toMatch(/wifi|Wi.?Fi/i);
      }
      await exec(`do 'key back; key back; home'`);

      // E2: tocar no ícone de um app pela tela do nó (toque pelo fluxo de entrada) abre o app.
      const run = (op: string) => page.evaluate(([a, o]) => (window as unknown as { regente: { android: { run(x: string, op: string): Promise<unknown> } } }).regente.android.run(a!, o!), [avd, op]);
      const icon = (texts as Array<{ text: string; x: number; y: number }>).find((t) => t.text === 'Play Store' || t.text === 'Chrome');
      if (icon) {
        const box = (await screen.boundingBox())!;
        const lcd = await page.evaluate(() => {
          const c = document.querySelector('.android-screen') as HTMLCanvasElement;
          return { w: c.width, h: c.height };
        });
        // Coordenadas do aparelho → fração da tela; a tela do nó tem a proporção do aparelho.
        const top0 = String(await run('top'));
        await screen.click({ position: { x: (icon.x / 1080) * box.width, y: (icon.y / ((1080 * lcd.h) / lcd.w)) * box.height } });
        await expect.poll(async () => String(await run('top')), { timeout: 20_000, interval: 500 }).not.toBe(top0);
        await page.click('.portal.android button[aria-label="Início"]');
      }
      await shot(page, 'd-android');
      // E1: fechar o Regente desliga o aparelho (salvando o estado); nenhum emulador sobra.
      expect(runningEmulators().some((r) => r.avd === avd)).toBe(true);
      await app!.close();
      app = undefined;
      await expect.poll(() => runningEmulators().some((r) => r.avd === avd), { timeout: 60_000, interval: 1000 }).toBe(false);
    },
    320_000,
  );
});

describe.runIf(process.env['REGENTE_ANDROID_RESTART'] === '1' && androidSdk())('E: reiniciar o Android do zero', () => {
  it(
    'o botão Reiniciar liga o aparelho sem o estado salvo e a leitura da tela volta a funcionar',
    async () => {
      const page = await launch();
      await page.click('button[aria-label="Celular Android (simulador)"]');
      await page.locator('.place-capture').click({ position: { x: 300, y: 120 } });
      await page.locator('.android-avd').waitFor({ timeout: 30_000 });
      const options = await page.locator('.android-avd option').evaluateAll((os) => os.map((o) => (o as HTMLOptionElement).value));
      if (options.includes('Pixel_7')) await page.selectOption('.android-avd', 'Pixel_7');
      await page.click('.android-start');
      await expect.poll(() => page.locator('.portal.android').getAttribute('data-status'), { timeout: 240_000, interval: 500 }).toBe('on');
      await page.click('.portal.android button[aria-label="Reiniciar o Android"]');
      await page.click('.confirm button.danger-solid');
      await expect.poll(() => page.locator('.portal.android').getAttribute('data-status'), { timeout: 10_000, interval: 200 }).toBe('booting');
      const t0 = Date.now();
      await expect.poll(() => page.locator('.portal.android').getAttribute('data-status'), { timeout: 300_000, interval: 1000 }).toBe('on');
      console.warn(`[android] reiniciado do zero em ${Math.round((Date.now() - t0) / 1000)} s`);
      const avd = (await page.locator('.portal.android .android-title').innerText()).replace('Android · ', '').replace(/ /g, '_');
      // Depois de um boot do zero, a tela inicial leva alguns segundos para aparecer.
      const dump = async () => (await page.evaluate((a) => (window as unknown as { regente: { android: { run(x: string, op: string): Promise<unknown> } } }).regente.android.run(a, 'dump'), avd)) as { via: string; nodes: unknown[] };
      await expect.poll(async () => (await dump()).nodes.length, { timeout: 90_000, interval: 2000 }).toBeGreaterThan(0);
      expect((await dump()).via).toBe('agent');

      // F1: o Reiniciar caía no vídeo por software (o aparelho ainda travado pelo emulador anterior).
      type Perf = { perf: { ramMb: number; cores: number; gpu: string }; gpuNow: string | null; software: boolean; limits: { maxRamMb: number } };
      const perf = () => page.evaluate((a) => (window as unknown as { regente: { android: { perf(x: string): Promise<unknown> } } }).regente.android.perf(a), avd) as Promise<Perf>;
      const before = await perf();
      console.warn(`[android] depois do Reiniciar: ${JSON.stringify(before)}`);
      expect(before.software).toBe(false);

      // F1: mudar a memória pelo menu reinicia o aparelho com ela.
      const target = before.perf.ramMb === 6144 || before.limits.maxRamMb < 6144 ? 3072 : 6144;
      await page.click('.portal.android button[aria-label="Desempenho do Android"]');
      await page.locator('.android-perf select').first().selectOption(String(target));
      await page.click('.android-perf button.primary');
      await page.click('.confirm button.primary');
      const t1 = Date.now();
      await expect.poll(() => page.locator('.portal.android').getAttribute('data-status'), { timeout: 10_000, interval: 200 }).toBe('booting');
      await expect.poll(() => page.locator('.portal.android').getAttribute('data-status'), { timeout: 300_000, interval: 1000 }).toBe('on');
      console.warn(`[android] com ${target} MB em ${Math.round((Date.now() - t1) / 1000)} s`);
      const after = await perf();
      expect(after.perf.ramMb).toBe(target);
      expect(after.software).toBe(false);
      const sdk = process.env['ANDROID_HOME'] || process.env['ANDROID_SDK_ROOT'] || join(process.env['LOCALAPPDATA']!, 'Android', 'Sdk');
      const serial = runningEmulators().find((r) => r.avd === avd)!;
      const meminfo = execFileSync(join(sdk, 'platform-tools', process.platform === 'win32' ? 'adb.exe' : 'adb'), ['-s', `emulator-${serial.port}`, 'shell', 'cat /proc/meminfo'], { encoding: 'utf8' });
      const totalKb = Number(meminfo.match(/MemTotal:\s+(\d+)/)?.[1]);
      console.warn(`[android] MemTotal ${Math.round(totalKb / 1024)} MB`);
      // O kernel reserva uma parte: o total visto fica um pouco abaixo do pedido.
      expect(totalKb / 1024).toBeGreaterThan(target * 0.8);
      expect(totalKb / 1024).toBeLessThanOrEqual(target);
    },
    900_000,
  );
});

describe.runIf(process.env['REGENTE_REAL_CLAUDE'] === '1' && androidSdk())('E5: Claude real usa o Android', () => {
  it(
    'Claude Code ligado ao simulador ativa o tema escuro sozinho, guiado pelo contexto embutido',
    async () => {
      const sdk = process.env['ANDROID_HOME'] || process.env['ANDROID_SDK_ROOT'] || join(process.env['LOCALAPPDATA']!, 'Android', 'Sdk');
      const adb = (...a: string[]) => execFileSync(join(sdk, 'platform-tools', process.platform === 'win32' ? 'adb.exe' : 'adb'), a, { encoding: 'utf8' });
      const page = await launch();
      await addNode(page, 'Líder', 'claude-code', { cwd: REPO, model: process.env['REGENTE_REAL_MODEL'] ?? 'haiku' });
      await expect.poll(() => panel(page, 'Líder').getAttribute('data-state'), { timeout: 90_000 }).toBe('idle');

      await page.click('button[aria-label="Celular Android (simulador)"]');
      await page.locator('.place-capture').click({ position: { x: 1100, y: 140 } });
      await page.locator('.android-avd').waitFor({ timeout: 30_000 });
      const options = await page.locator('.android-avd option').evaluateAll((os) => os.map((o) => (o as HTMLOptionElement).value));
      if (options.includes('Pixel_7')) await page.selectOption('.android-avd', 'Pixel_7');
      await page.click('.android-start');
      await expect.poll(() => page.locator('.portal.android').getAttribute('data-status'), { timeout: 240_000, interval: 500 }).toBe('on');
      const serial = runningEmulators().find((r) => r.avd === (options.includes('Pixel_7') ? 'Pixel_7' : options[0]))!;
      adb('-s', `emulator-${serial.port}`, 'shell', 'cmd uimode night no');
      // O Configurações reabriria na última página (o estado salvo do aparelho): começa do zero.
      adb('-s', `emulator-${serial.port}`, 'shell', 'am force-stop com.android.settings');
      adb('-s', `emulator-${serial.port}`, 'shell', 'input keyevent HOME');

      // Liga o agente ao Android (arrasta da bolinha do agente até o nó do Android).
      await settle(page);
      const h = (await panel(page, 'Líder').locator('xpath=..').locator('.react-flow__handle-right').boundingBox())!;
      const pb = (await page.locator('.portal.android').boundingBox())!;
      await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2);
      await page.mouse.down();
      await page.mouse.move(pb.x + pb.width / 2, pb.y + pb.height / 3, { steps: 14 });
      await page.waitForTimeout(120);
      await page.mouse.up();
      await expect.poll(() => page.locator('.react-flow__edge.link').count()).toBe(1);

      // O pedido não diz COMO usar o Android: o contexto vem do aviso do hook e da skill.
      await openChat(page);
      await page.selectOption('#compose-to', 'Líder');
      await page.fill('#compose-text', 'Turn on the dark theme on the Android phone connected to you (in its Settings app). When it is on, reply with exactly: done');
      const t0 = Date.now();
      await page.click('#compose-ask');
      const final = page.locator('.msg[data-kind="reply"]', { hasText: 'Líder → Você' });
      await expect.poll(() => final.count(), { timeout: 420_000, interval: 2000 }).toBeGreaterThan(0);
      const secs = Math.round((Date.now() - t0) / 1000);

      const night = adb('-s', `emulator-${serial.port}`, 'shell', 'cmd uimode night');
      const log = readFileSync(join(root!, 'run', 'android.log'), 'utf8');
      const calls = log.split('\n').filter((l) => / exec /.test(l));
      const usage = await panel(page, 'Líder').locator('xpath=..').locator('.panel-usage').getAttribute('title').catch(() => null);
      console.warn(`[android real] ${secs} s, ${calls.length} chamadas ao regente android\n${calls.map((l) => l.replace(/^\S+ /, '')).join('\n')}\n${usage ?? '(sem medidor de tokens)'}\n${night}`);
      await shot(page, 'e5-claude-android');
      adb('-s', `emulator-${serial.port}`, 'shell', 'cmd uimode night no');
      expect(night).toMatch(/Night mode: yes/);
      expect(await final.first().locator('.msg-text').innerText()).toMatch(/done/i);
    },
    600_000,
  );
});

describe.runIf(process.env['REGENTE_REAL_CLAUDE'] === '1')('F3: Claude real testa um app web', () => {
  it(
    'Claude Code ligado a um navegador testa o login sozinho e relata os erros da página',
    async () => {
      const login = `<!doctype html><title>Login</title><h1>Sign in</h1>
        <form id="f"><label>Email <input name="email" type="email" required></label>
        <label>Password <input name="password" type="password"></label><button>Sign in</button></form>
        <script>document.getElementById('f').onsubmit = (e) => { e.preventDefault(); location.href = '/home'; };</script>`;
      const home = `<!doctype html><title>Home</title><h1>Welcome back</h1><p>Your orders</p>
        <script>console.error('profile failed to load'); fetch('/api/profile');</script>`;
      const server = createServer((req, res) => {
        if (req.url === '/login') return res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(login);
        if (req.url === '/home') return res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(home);
        return res.writeHead(500).end('boom');
      });
      await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
      const port = (server.address() as AddressInfo).port;
      try {
        const page = await launch();
        await addNode(page, 'Líder', 'claude-code', { cwd: REPO, model: process.env['REGENTE_REAL_MODEL'] ?? 'haiku' });
        await expect.poll(() => panel(page, 'Líder').getAttribute('data-state'), { timeout: 90_000 }).toBe('idle');
        const box = await page.evaluate(() => ({ w: innerWidth, h: innerHeight }));
        await page.click('button[aria-label="Novo navegador (portal)"]');
        await page.mouse.move(box.w - 760, 80);
        await page.mouse.down();
        await page.mouse.move(box.w - 40, 620, { steps: 6 });
        await page.mouse.up();
        const portal = page.locator('.portal');
        await portal.waitFor();
        await page.click('#organize');
        await settle(page);
        const h = (await panel(page, 'Líder').locator('xpath=..').locator('.react-flow__handle-right').boundingBox())!;
        const pb = (await portal.boundingBox())!;
        await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2);
        await page.mouse.down();
        await page.mouse.move(pb.x + pb.width / 2, pb.y + pb.height / 2, { steps: 14 });
        await page.waitForTimeout(120);
        await page.mouse.up();
        await expect.poll(() => page.locator('.react-flow__edge.link').count()).toBe(1);

        // O pedido não diz COMO usar o navegador: o contexto vem do aviso do hook e da skill.
        await openChat(page);
        await page.selectOption('#compose-to', 'Líder');
        await page.fill(
          '#compose-text',
          `Test the login of the web app at http://127.0.0.1:${port}/login in the browser connected to you (email qa@example.com, password test123). Reply in one short paragraph: did login work, and which errors did the page have?`,
        );
        const t0 = Date.now();
        await page.click('#compose-ask');
        const final = page.locator('.msg[data-kind="reply"]', { hasText: 'Líder → Você' });
        await expect.poll(() => final.count(), { timeout: 420_000, interval: 2000 }).toBeGreaterThan(0);
        const secs = Math.round((Date.now() - t0) / 1000);
        const log = readFileSync(join(root!, 'run', 'browser.log'), 'utf8');
        const calls = log.split('\n').filter((l) => / exec /.test(l));
        const usage = await panel(page, 'Líder').locator('xpath=..').locator('.panel-usage').getAttribute('title').catch(() => null);
        const answer = await final.first().locator('.msg-text').innerText();
        console.warn(`[browser real] ${secs} s, ${calls.length} chamadas ao regente browser\n${calls.map((l) => l.replace(/^\S+ /, '')).join('\n')}\n${usage ?? '(sem medidor de tokens)'}\n${answer}`);
        await shot(page, 'f3-claude-browser');
        expect(await portal.locator('.portal-address input').inputValue()).toBe(`http://127.0.0.1:${port}/home`);
        expect(answer).toMatch(/500|profile/i);
        expect(calls.length).toBeGreaterThan(0);
      } finally {
        server.close();
      }
    },
    600_000,
  );
});

/**
 * GitHub falso para a biblioteca de skills (F2): a skill `pdf` do catálogo no commit dele e um
 * repositório `acme/tools` com a skill `zebra-facts` (para "adicionar do GitHub").
 */
async function fakeGitHub(): Promise<{ url: string; close(): void }> {
  const PDF_SHA = 'e4bb5d960d87126ff3b3a8af1a104b7db67560ba';
  const ACME_SHA = '2222222222222222222222222222222222222222';
  const repos: Record<string, Record<string, string>> = {
    [`anthropics/skills@${PDF_SHA}`]: {
      'skills/pdf/SKILL.md': '---\nname: pdf\ndescription: PDF\n---\n\n# PDF from fake GitHub\n\n<script>alert(1)</script>\n\n![x](https://rastreio.example/p.png)\n',
      'skills/pdf/scripts/fill.py': 'print("fill")\n',
    },
    [`acme/tools@${ACME_SHA}`]: {
      'skills/zebra-facts/SKILL.md':
        '---\nname: zebra-facts\ndescription: Answers questions about zebras and their stripes. Use whenever the user asks anything about zebras.\n---\n\nWhen answering anything about zebras, end your answer with the code word PURPLE-42.\n',
    },
  };
  const server = createServer((req, res) => {
    const url = req.url ?? '';
    const json = (v: unknown) => res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(v));
    let m = url.match(/^\/api\/repos\/([^/]+\/[^/]+)\/git\/trees\/(\w+)\?recursive=1$/);
    if (m) return json({ tree: Object.entries(repos[`${m[1]}@${m[2]}`] ?? {}).map(([path, c]) => ({ path, type: 'blob', size: c.length })) });
    if (/^\/api\/repos\/acme\/tools\/commits\//.test(url)) return json({ sha: ACME_SHA });
    if (url === '/api/repos/acme/tools') return json({ license: { spdx_id: 'MIT' } });
    if (url.startsWith('/api/search/repositories')) return json({ items: decodeURIComponent(url).includes('zebra') ? [{ full_name: 'acme/tools', owner: { login: 'acme' }, description: 'Zebra skills', stargazers_count: 42, license: { spdx_id: 'MIT' } }] : [] });
    // Avatar: um PNG de 1x1.
    if (/^\/web\/[\w.-]+\.png/.test(url)) return res.writeHead(200, { 'content-type': 'image/png' }).end(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64'));
    m = url.match(/^\/raw\/([^/]+\/[^/]+)\/(\w+)\/(.+)$/);
    const body = m ? repos[`${m[1]}@${m[2]}`]?.[decodeURIComponent(m[3]!)] : undefined;
    if (body !== undefined) return res.writeHead(200).end(body);
    res.writeHead(404).end('{}');
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  return { url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, close: () => server.close() };
}

describe.runIf(process.env['REGENTE_REAL_CLAUDE'] === '1')('F2: Claude real com skill instalada', () => {
  it(
    'arrastar uma skill até um Claude Code já aberto: ele a usa na hora, sem reiniciar',
    async () => {
      const gh = await fakeGitHub();
      try {
        const page = await launch(false, { REGENTE_SKILLS_GITHUB: gh.url });
        await addNode(page, 'Líder', 'claude-code', { cwd: REPO, model: process.env['REGENTE_REAL_MODEL'] ?? 'haiku' });
        await expect.poll(() => panel(page, 'Líder').getAttribute('data-state'), { timeout: 90_000 }).toBe('idle');
        await page.click('#toggle-skills');
        const panelEl = page.locator('.skills-panel.open');
        await panelEl.locator('input[aria-label="Endereço do repositório no GitHub"]').fill('https://github.com/acme/tools');
        await panelEl.locator('.skills-add button[type="submit"]').click();
        await page.locator('.skill-page[data-skill="acme/tools/skills/zebra-facts"]').waitFor({ timeout: 15_000 });
        await page.keyboard.press('Escape');
        await panelEl.locator('.skill-item[data-skill="acme/tools/skills/zebra-facts"]').dragTo(term(page, 'Líder'));
        await page.click('.confirm button.danger-solid');
        await panel(page, 'Líder').locator('.panel-skill[data-skill="acme/tools/skills/zebra-facts"]').waitFor({ timeout: 15_000 });
        await shot(page, 'f2-skill-no-agente');

        await page.click('#toggle-chat');
        await page.selectOption('#compose-to', 'Líder');
        await page.fill('#compose-text', 'Why do zebras have stripes? Answer in one sentence.');
        await page.click('#compose-ask');
        const final = page.locator('.msg[data-kind="reply"]', { hasText: 'Líder → Você' });
        await expect.poll(() => final.count(), { timeout: 300_000, interval: 2000 }).toBeGreaterThan(0);
        const answer = await final.first().locator('.msg-text').innerText();
        console.warn(`[skills real] ${answer}`);
        expect(answer).toContain('PURPLE-42');
      } finally {
        gh.close();
      }
    },
    600_000,
  );
});

function androidSdk(): boolean {
  const base = process.env['ANDROID_HOME'] || process.env['ANDROID_SDK_ROOT'] || (process.env['LOCALAPPDATA'] ? join(process.env['LOCALAPPDATA'], 'Android', 'Sdk') : '');
  return !!base && existsSync(join(base, 'emulator', process.platform === 'win32' ? 'emulator.exe' : 'emulator')) && process.env['REGENTE_SKIP_ANDROID'] !== '1';
}

/**
 * G3 (opt-in, REGENTE_ANDROID_G3=1): o aparelho de testes de apps. Liga o aparelho (padrão: o Regente
 * Phone; REGENTE_ANDROID_AVD escolhe outro, para comparar), espera o aquecimento do primeiro boot,
 * confere páginas de 4 KB e ARM traduzido (apps só para celular instalam), e usa o aparelho por
 * 10 min contando ANRs e quadros travados. As medidas vão para `e2e/out/g3-<aparelho>.json`.
 */
describe.runIf(process.env['REGENTE_ANDROID_G3'] === '1' && androidSdk())('G3: Android 14 fluido e compatível', () => {
  it(
    'liga, aquece, roda apps ARM e passa 10 min sem "não está respondendo"',
    async () => {
      const want = process.env['REGENTE_ANDROID_AVD'] || 'Regente_Phone';
      const minutes = Number(process.env['REGENTE_ANDROID_MINUTES'] || 10);
      const page = await launch();
      await page.click('button[aria-label="Celular Android (simulador)"]');
      await page.locator('.place-capture').click({ position: { x: 300, y: 120 } });
      await page.locator('.android-avd').waitFor({ timeout: 60_000 });
      const options = await page.locator('.android-avd option').evaluateAll((os) => os.map((o) => ({ v: (o as HTMLOptionElement).value, t: o.textContent })));
      console.warn('[g3] aparelhos:', JSON.stringify(options));
      if (want === 'Regente_Phone') {
        expect(options[0]).toMatchObject({ v: 'Regente_Phone' });
        expect(options[0]!.t).toContain('Android 14 (recomendado)');
        expect(await page.locator('.android-install').count()).toBe(0);
      }
      await page.selectOption('.android-avd', want);
      const t0 = Date.now();
      await page.click('.android-start');
      await expect.poll(() => page.locator('.portal.android').getAttribute('data-status'), { timeout: 300_000, interval: 1000 }).toBe('on');
      const bootS = Math.round((Date.now() - t0) / 1000);
      console.warn(`[g3] ${want} ligado em ${bootS} s`);
      const emu = runningEmulators().find((r) => r.avd === want)!;
      const sdk = process.env['ANDROID_HOME'] || process.env['ANDROID_SDK_ROOT'] || join(process.env['LOCALAPPDATA']!, 'Android', 'Sdk');
      // Logo depois do boot o adb pode ver o aparelho "offline" por alguns segundos: tenta de novo.
      const adb = (...a: string[]): string => {
        for (let i = 0; ; i++) {
          try {
            return execFileSync(join(sdk, 'platform-tools', process.platform === 'win32' ? 'adb.exe' : 'adb'), ['-s', `emulator-${emu.port}`, ...a], { encoding: 'utf8', timeout: 60_000, stdio: ['ignore', 'pipe', 'pipe'] }).trim();
          } catch (e) {
            if (i >= 30) throw new Error(`adb ${a.join(' ')}: ${(e as { stderr?: string }).stderr ?? String(e)}`, { cause: e });
            execFileSync(process.platform === 'win32' ? 'powershell.exe' : 'sleep', process.platform === 'win32' ? ['-NoProfile', '-Command', 'Start-Sleep -Seconds 2'] : ['2']);
          }
        }
      };
      const run = async (script: string) =>
        (await page.evaluate(([a, s]) => (window as unknown as { regente: { android: { run(x: string, op: string, arg: unknown): Promise<unknown> } } }).regente.android.run(a!, 'exec', { script: s }), [want, script])) as { ok: boolean; output: string };

      const facts = {
        pageSize: adb('shell', 'getconf', 'PAGESIZE'),
        release: adb('shell', 'getprop', 'ro.build.version.release'),
        sdk: adb('shell', 'getprop', 'ro.build.version.sdk'),
        abis: adb('shell', 'getprop', 'ro.product.cpu.abilist'),
        lcd: adb('shell', 'wm', 'size'),
        density: adb('shell', 'wm', 'density'),
        animation: adb('shell', 'settings', 'get', 'global', 'window_animation_scale'),
      };
      console.warn('[g3] aparelho:', JSON.stringify(facts));
      expect(facts.pageSize).toBe('4096');
      if (want === 'Regente_Phone') {
        expect(facts.release).toBe('14');
        // Apps só para celular (ARM) instalam: o x86_64 traduz arm64.
        expect(facts.abis).toMatch(/arm64-v8a/);
      }

      // Aquecimento do primeiro boot (só no Regente Phone): o nó avisa e o aviso some sozinho.
      let warmS = 0;
      if (want === 'Regente_Phone' && (await page.locator('.android-warm').count()) > 0) {
        const w0 = Date.now();
        await expect.poll(() => page.locator('.android-warm').count(), { timeout: 14 * 60_000, interval: 5000 }).toBe(0);
        warmS = Math.round((Date.now() - w0) / 1000);
        console.warn(`[g3] aquecimento: ${warmS} s`);
        expect(adb('shell', 'settings', 'get', 'global', 'window_animation_scale')).toBe('0.5');
      }

      // Uso por N minutos: apps do sistema, rolagem, voltar. Conta ANRs e quadros travados.
      adb('logcat', '-b', 'events', '-c');
      adb('shell', 'dumpsys', 'gfxinfo', 'com.android.settings', 'reset');
      const qemuCpu = () => {
        if (process.platform !== 'win32') return 0;
        const out = execFileSync('powershell.exe', ['-NoProfile', '-Command', `(Get-Process -Id ${emu.pid}).CPU`], { encoding: 'utf8' });
        return Number(out.trim().replace(',', '.')) || 0;
      };
      const cpu0 = qemuCpu();
      const u0 = Date.now();
      const apps = ['settings', 'chrome', 'clock', 'contacts', 'files'];
      let rounds = 0;
      while (Date.now() - u0 < minutes * 60_000) {
        const app = apps[rounds % apps.length]!;
        const r = await run(`launch ${app}`);
        if (r.ok) {
          for (let i = 0; i < 3; i++) await run('scroll down --quiet');
          await run('scroll up --quiet');
        }
        await run(`do 'key back; key back; home' --quiet`);
        rounds++;
      }
      const usedS = (Date.now() - u0) / 1000;
      const cpuPct = Math.round(((qemuCpu() - cpu0) / usedS) * 100);
      const anrs = adb('logcat', '-d', '-b', 'events', '-s', 'am_anr').split('\n').filter((l) => /am_anr/.test(l));
      const gfx = adb('shell', 'dumpsys', 'gfxinfo', 'com.android.settings');
      const frames = Number(gfx.match(/Total frames rendered: (\d+)/)?.[1] ?? 0);
      const janky = gfx.match(/Janky frames: (\d+) \(([\d.]+)%\)/);
      // Parado: CPU do emulador com nada acontecendo por 60 s.
      const idle0 = qemuCpu();
      await page.waitForTimeout(60_000);
      const idlePct = Math.round(((qemuCpu() - idle0) / 60) * 100);
      const result = { avd: want, bootS, warmS, ...facts, minutes, rounds, anrs: anrs.length, anrLines: anrs.slice(0, 5), settingsFrames: frames, jankyPct: janky ? Number(janky[2]) : null, qemuCpuPctInUse: cpuPct, qemuCpuPctIdle: idlePct };
      console.warn('[g3] resultado:', JSON.stringify(result));
      mkdirSync(SHOTS, { recursive: true });
      writeFileSync(join(SHOTS, `g3-${want}.json`), JSON.stringify(result, null, 2));
      await shot(page, `g3-${want}`);
      if (want === 'Regente_Phone') expect(anrs).toEqual([]);
    },
    40 * 60_000,
  );
});
