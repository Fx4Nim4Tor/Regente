import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { CraftWindows } from './craft-window.ts';

let root: string | null = null;
let helper: CraftWindows | null = null;
let child: ChildProcess | null = null;
afterEach(() => {
  helper?.close();
  helper = null;
  child?.kill();
  child = null;
  if (root) rmSync(root, { recursive: true, force: true });
  root = null;
});

/** Uma janela de verdade (formulário do Windows) para o ajudante mexer. */
async function testWindow(): Promise<{ pid: number }> {
  const ps = [
    'Add-Type -AssemblyName System.Windows.Forms',
    '$f = New-Object System.Windows.Forms.Form',
    "$f.Text = 'regente-teste'",
    '$f.Width = 900; $f.Height = 600',
    '[System.Windows.Forms.Application]::Run($f)',
  ].join('; ');
  child = spawn('powershell.exe', ['-NoProfile', '-Command', ps], { stdio: 'ignore', windowsHide: false });
  return { pid: child.pid! };
}

describe.runIf(process.platform === 'win32')('janelas dos apps de criação (H40)', () => {
  it('escondida fica fora das telas junto ao monitor do Regente; editar põe no tamanho do bloco; o gancho pesado desliga', async () => {
    root = mkdtempSync(join(tmpdir(), 'regente-craftwin-'));
    helper = new CraftWindows(root);
    // O Regente no monitor principal (o ponto 100,100 está nele).
    await helper.anchor(100, 100);
    const { pid } = await testWindow();
    const got = await helper.attach(pid, 1280, 720, 20_000);
    expect(got).not.toBeNull();
    const { hwnd, info } = got!;
    // Fora das telas (acima, abaixo ou ao lado do monitor principal), na escala dele.
    expect(info.cw).toBe(1280);
    expect(info.alive).toBe(true);
    // Editar: posição e tamanho do bloco, exatos.
    await helper.edit(hwnd, 50, 60, 1000, 640, 0);
    await new Promise((r) => setTimeout(r, 800));
    const placed = await helper.place(hwnd, 50, 60, 1000, 640);
    expect({ x: placed.x, y: placed.y, cw: placed.cw, ch: placed.ch }).toEqual({ x: 50, y: 60, cw: 1000, ch: 640 });
    // Volta para fora das telas.
    await helper.park(hwnd);

    // H43: escondida, ela nunca entra numa tela: nem crescendo (bloco maior)...
    const onScreen = (r: { x: number; y: number; cw: number; ch: number }) =>
      execFileSync(
        'powershell.exe',
        ['-NoProfile', '-Command', `Add-Type -AssemblyName System.Windows.Forms; [System.Windows.Forms.Screen]::AllScreens | ForEach-Object { $_.Bounds.IntersectsWith((New-Object System.Drawing.Rectangle ${r.x},${r.y},${r.cw},${r.ch})) }`],
        { encoding: 'utf8' },
      ).includes('True');
    const grown = await helper.size(hwnd, 2600, 1700);
    expect(onScreen(grown)).toBe(false);
    // ...nem quando o próprio app se move para dentro da tela (outro processo, como o app faria).
    execFileSync('powershell.exe', [
      '-NoProfile',
      '-Command',
      `Add-Type -Name W -Namespace U -MemberDefinition '[DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr h, IntPtr a, int x, int y, int w, int hh, uint f);'; [U.W]::SetWindowPos([IntPtr]${hwnd}, [IntPtr]::Zero, 100, 100, 0, 0, 0x15) | Out-Null`,
    ]);
    await expect
      .poll(async () => onScreen(await helper!.info(hwnd)), { timeout: 3000, interval: 200 })
      .toBe(false);
    // Sem nenhum app abrindo, o gancho de "todas as janelas" fica desligado (pesa no PC inteiro).
    await helper.arm(root, 200);
    expect(await helper.hooked()).toBe(true);
    await expect.poll(() => helper!.hooked(), { timeout: 5000, interval: 200 }).toBe(false);
  }, 60_000);
});
