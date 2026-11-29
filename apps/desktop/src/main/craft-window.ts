/**
 * Apps de criação dentro do bloco (H27). O FilmCraft/PhotoCraft roda numa janela escondida (fora de
 * todas as telas, sem barra de tarefas nem Alt+Tab); a janela do Regente mostra o vídeo dela
 * (`desktopCapturer`, o mesmo do OBS) dentro do bloco. Para mexer, "editar no lugar": a janela de
 * verdade vai para cima do bloco (com o canvas em 100%) e recebe mouse, caneta e teclado; ao voltar
 * ao Regente, ela sai de novo das telas.
 *
 * Conferido com o FilmCraft 0.20.1 e o PhotoCraft 0.23.1: fora da tela eles continuam desenhando
 * (o vídeo de demonstração toca) e a captura recebe os quadros. Cliques e teclas mandados à janela
 * escondida não chegam ao PhotoCraft (ele lê mouse e caneta pela API de ponteiro do Windows), por
 * isso a edição é na janela de verdade. Eles não têm tamanho mínimo próprio; o Regente usa 1280×720.
 *
 * O ajudante é um PowerShell com um trecho C# (user32): fica aberto e recebe um comando por linha.
 */
import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createInterface } from 'node:readline';

/** Menor área do app, em pixels (os dois apps cabem inteiros nisso). */
export const CRAFT_MIN_PX = { w: 1280, h: 720 };

const SCRIPT = String.raw`$ErrorActionPreference = 'Stop'
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;

[ComImport, Guid("56FDF342-FD6D-11d0-958A-006097C9A090"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
public interface ITaskbarList { void HrInit(); void AddTab(IntPtr h); void DeleteTab(IntPtr h); void ActivateTab(IntPtr h); void SetActiveAlt(IntPtr h); }
[ComImport, Guid("56FDF344-FD6D-11d0-958A-006097C9A090")] public class TaskbarList {}

public static class RegWin {
  public delegate bool EnumProc(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] public static extern bool EnumWindows(EnumProc f, IntPtr l);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] public static extern bool IsWindow(IntPtr h);
  [DllImport("user32.dll")] public static extern IntPtr GetWindow(IntPtr h, uint cmd);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("user32.dll")] public static extern bool GetClientRect(IntPtr h, out RECT r);
  [DllImport("user32.dll")] public static extern bool ClientToScreen(IntPtr h, ref POINT p);
  [DllImport("user32.dll")] public static extern int GetWindowLong(IntPtr h, int i);
  [DllImport("user32.dll")] public static extern int SetWindowLong(IntPtr h, int i, int v);
  [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int w, int hh, uint f);
  [DllImport("user32.dll")] public static extern bool PostMessage(IntPtr h, uint m, IntPtr w, IntPtr l);
  [DllImport("user32.dll")] public static extern uint MapVirtualKey(uint c, uint t);
  [DllImport("user32.dll")] public static extern int GetSystemMetrics(int i);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int c);
  [DllImport("user32.dll")] public static extern bool IsZoomed(IntPtr h);
  [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll")] public static extern uint GetDpiForWindow(IntPtr h);
  [DllImport("user32.dll")] public static extern IntPtr MonitorFromWindow(IntPtr h, uint f);
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll", EntryPoint = "SetWindowLongPtrW")] public static extern IntPtr SetWindowLongPtr(IntPtr h, int i, IntPtr v);
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("kernel32.dll")] public static extern uint GetCurrentThreadId();
  [DllImport("user32.dll")] public static extern bool AttachThreadInput(uint a, uint b, bool attach);
  [DllImport("user32.dll")] public static extern bool BringWindowToTop(IntPtr h);
  [DllImport("user32.dll")] public static extern bool SetProcessDpiAwarenessContext(IntPtr v);
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int L, T, R, B; }
  [StructLayout(LayoutKind.Sequential)] public struct POINT { public int X, Y; }

  // A janela principal: a maior visível do processo, sem dona (os apps abrem antes uma de 14x14).
  public static IntPtr Find(uint pid) {
    IntPtr best = IntPtr.Zero; long area = 0;
    EnumWindows((h, l) => {
      uint p; GetWindowThreadProcessId(h, out p);
      if (p != pid || !IsWindowVisible(h) || GetWindow(h, 4) != IntPtr.Zero) return true;
      RECT r; GetWindowRect(h, out r);
      long a = (long)(r.R - r.L) * (r.B - r.T);
      if (a > area && a > 40000) { area = a; best = h; }
      return true;
    }, IntPtr.Zero);
    return best;
  }

  public static string Info(IntPtr h) {
    RECT w, c; GetWindowRect(h, out w); GetClientRect(h, out c);
    return string.Format("{{\"x\":{0},\"y\":{1},\"cw\":{2},\"ch\":{3},\"dpi\":{4},\"alive\":{5}}}", w.L, w.T, c.R, c.B, GetDpiForWindow(h), IsWindow(h) ? "true" : "false");
  }

  public static void Size(IntPtr h, int cw, int ch) {
    if (IsZoomed(h)) ShowWindow(h, 4);
    RECT w, c; GetWindowRect(h, out w); GetClientRect(h, out c);
    int fw = (w.R - w.L) - c.R, fh = (w.B - w.T) - c.B;
    SetWindowPos(h, IntPtr.Zero, 0, 0, cw + fw, ch + fh, 0x0002 | 0x0004 | 0x0010);
  }

  const int FRAME = 0x00C00000 | 0x00040000 | 0x00020000 | 0x00010000 | 0x00080000;
  static ITaskbarList bar;

  // Tira o botão da barra de tarefas (mesmo que o app recoloque o estilo por um instante).
  static void NoTab(IntPtr h) {
    try {
      if (bar == null) { bar = (ITaskbarList)new TaskbarList(); bar.HrInit(); }
      bar.DeleteTab(h);
    } catch { }
  }

  // Estilo escondido: sem moldura, janela de ferramenta (sem barra de tarefas nem Alt+Tab).
  // Devolve true se precisou corrigir (o app tinha recolocado o estilo dele).
  public static bool Guard(IntPtr h) { return Guard(h, true); }
  // tab: também tira o botão da barra mesmo com o estilo certo (custa uma chamada ao Explorer;
  // o vigia faz isso só de vez em quando, para o caso de o app ter trocado o estilo e voltado).
  public static bool Guard(IntPtr h, bool tab) {
    // Minimizada ou maximizada pelos botões do próprio app: volta ao tamanho do bloco, sem ativar.
    bool moved = false;
    if (IsIconic(h) || IsZoomed(h)) { ShowWindow(h, 4); moved = true; }
    int st = GetWindowLong(h, -16), ex = GetWindowLong(h, -20);
    bool bad = moved || (st & FRAME) != 0 || (ex & 0x80) == 0 || (ex & 0x40000) != 0 || (ex & 0x200) != 0;
    if (bad) {
      SetWindowLong(h, -16, st & ~FRAME);
      SetWindowLong(h, -20, (ex | 0x80) & ~0x40000 & ~0x200);
      SetWindowPos(h, IntPtr.Zero, 0, 0, 0, 0, 0x0001 | 0x0002 | 0x0004 | 0x0010 | 0x0020);
    }
    if (bad || tab) NoTab(h);
    return bad;
  }

  // Sem moldura do Windows (o vídeo e a janela por cima do bloco têm só a área do app), sem barra
  // de tarefas e sem Alt+Tab; fora das telas.
  public static void Hide(IntPtr h, int cw, int ch) {
    if (IsZoomed(h)) ShowWindow(h, 4);
    Guard(h);
    Size(h, cw, ch);
    Park(h);
  }

  public static void Park(IntPtr h) {
    // Sem dona fora da edição: a lista de janelas da captura ignora janelas com dona.
    SetWindowLongPtr(h, -8, IntPtr.Zero);
    RECT w; GetWindowRect(h, out w);
    int vx = GetSystemMetrics(76), vy = GetSystemMetrics(77);
    SetWindowPos(h, IntPtr.Zero, vx - (w.R - w.L) - 64, vy, 0, 0, 0x0001 | 0x0004 | 0x0010);
  }

  // Editar no lugar: a janela vai para cima do bloco (pixels de tela) e recebe o teclado.
  // Dona = a janela do Regente: fica acima dela e some junto se ela for minimizada.
  public static bool Edit(IntPtr h, int x, int y, IntPtr owner) {
    if (owner != IntPtr.Zero) SetWindowLongPtr(h, -8, owner);
    SetWindowPos(h, IntPtr.Zero, x, y, 0, 0, 0x0001 | 0x0040);
    IntPtr fg = GetForegroundWindow();
    uint pid;
    uint a = GetWindowThreadProcessId(fg, out pid), b = GetCurrentThreadId();
    bool attached = a != 0 && a != b && AttachThreadInput(b, a, true);
    BringWindowToTop(h);
    bool ok = SetForegroundWindow(h);
    if (attached) AttachThreadInput(b, a, false);
    Guard(h);
    return ok;
  }

  // Diálogos do app (abrir/salvar arquivo, avisos): outras janelas visíveis do processo. As que
  // estão fora de todas as telas (abriram junto da janela escondida) vão para o centro dado.
  public static int Dialogs(uint pid, IntPtr main, int cx, int cy) {
    int moved = 0;
    EnumWindows((h, l) => {
      uint p; GetWindowThreadProcessId(h, out p);
      if (p != pid || h == main || !IsWindowVisible(h)) return true;
      RECT r; GetWindowRect(h, out r);
      int w = r.R - r.L, hh = r.B - r.T;
      if (w * hh < 2500) return true;
      if (MonitorFromWindow(h, 0) != IntPtr.Zero) return true;
      SetWindowPos(h, IntPtr.Zero, cx - w / 2, cy - hh / 2, 0, 0, 0x0001 | 0x0004 | 0x0040);
      SetForegroundWindow(h);
      moved++;
      return true;
    }, IntPtr.Zero);
    return moved;
  }

}
'@

# Pixels de verdade (sem a escala de tela que o Windows aplica a processos sem DPI).
[RegWin]::SetProcessDpiAwarenessContext([IntPtr](-4)) | Out-Null
[Console]::Out.WriteLine('{"ready":true}')
while ($null -ne ($line = [Console]::In.ReadLine())) {
  $a = $line.Split(' ')
  try {
    $h = if ($a.Length -gt 1) { [IntPtr][long]$a[1] } else { [IntPtr]::Zero }
    switch ($a[0]) {
      'find' { $f = [RegWin]::Find([uint32]$a[1]); [Console]::Out.WriteLine("{""hwnd"":$([long]$f)}") }
      'info' { [Console]::Out.WriteLine([RegWin]::Info($h)) }
      'hide' { [RegWin]::Hide($h, [int]$a[2], [int]$a[3]); [Console]::Out.WriteLine([RegWin]::Info($h)) }
      'park' { [RegWin]::Park($h); [RegWin]::Guard($h) | Out-Null; [Console]::Out.WriteLine('{"ok":true}') }
      'guard' { $f = [RegWin]::Guard($h); [Console]::Out.WriteLine("{""fixed"":$($f.ToString().ToLower())}") }
      'edit' { $ok = [RegWin]::Edit($h, [int]$a[2], [int]$a[3], [IntPtr][long]$a[4]); [Console]::Out.WriteLine("{""ok"":$($ok.ToString().ToLower())}") }
      'size' { [RegWin]::Size($h, [int]$a[2], [int]$a[3]); [Console]::Out.WriteLine([RegWin]::Info($h)) }
      'tick' {
        # Vigia numa ida e volta: tick <hwnd> <pid> <cx> <cy> <tab 0|1>
        if (-not [RegWin]::IsWindow($h)) { [Console]::Out.WriteLine('{"alive":false}') }
        else {
          $f = [RegWin]::Guard($h, $a[5] -eq '1')
          $m = [RegWin]::Dialogs([uint32]$a[2], $h, [int]$a[3], [int]$a[4])
          [Console]::Out.WriteLine("{""alive"":true,""fixed"":$($f.ToString().ToLower()),""moved"":$m}")
        }
      }
      'dialogs' { [Console]::Out.WriteLine("{""moved"":$([RegWin]::Dialogs([uint32]$a[1], [IntPtr][long]$a[2], [int]$a[3], [int]$a[4]))}") }
      default { [Console]::Out.WriteLine('{"error":"comando desconhecido"}') }
    }
  } catch {
    [Console]::Out.WriteLine('{"error":' + (ConvertTo-Json $_.Exception.Message) + '}')
  }
}
`;

export interface CraftWindowInfo {
  x: number;
  y: number;
  cw: number;
  ch: number;
  dpi: number;
  alive: boolean;
}

export class CraftWindows {
  readonly #dir: string;
  #child: ChildProcess | null = null;
  #ready: Promise<void> | null = null;
  readonly #waiting: Array<(line: string) => void> = [];
  /** Processos dos apps escondidos por esta janela (fecham junto ao sair). */
  readonly #pids = new Set<number>();

  constructor(runDir: string) {
    this.#dir = runDir;
  }

  #start(): Promise<void> {
    if (this.#ready && this.#child && this.#child.exitCode === null) return this.#ready;
    mkdirSync(this.#dir, { recursive: true });
    const file = join(this.#dir, 'craft-window.ps1');
    writeFileSync(file, SCRIPT);
    const child = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', file], { stdio: ['pipe', 'pipe', 'ignore'], windowsHide: true });
    this.#child = child;
    this.#waiting.length = 0;
    createInterface({ input: child.stdout! }).on('line', (l) => this.#waiting.shift()?.(l));
    child.stdin!.on('error', () => {});
    child.once('exit', () => {
      for (const w of this.#waiting.splice(0)) w('{"error":"ajudante fechou"}');
    });
    this.#ready = new Promise((r) => this.#waiting.push(() => r()));
    return this.#ready;
  }

  async #ask(cmd: string): Promise<Record<string, unknown>> {
    await this.#start();
    return new Promise((r) => {
      this.#waiting.push((l) => {
        try {
          r(JSON.parse(l) as Record<string, unknown>);
        } catch {
          r({ error: l });
        }
      });
      this.#child!.stdin!.write(cmd + '\n');
    });
  }

  /** Acha a janela principal do processo (espera ela aparecer) e esconde no tamanho dado. */
  async attach(pid: number, w: number, h: number, timeoutMs = 30_000): Promise<{ hwnd: number; info: CraftWindowInfo } | null> {
    const t0 = Date.now();
    let hwnd = 0;
    while (!hwnd && Date.now() - t0 < timeoutMs) {
      hwnd = Number((await this.#ask(`find ${Math.trunc(pid)}`))['hwnd'] ?? 0);
      if (!hwnd) await new Promise((r) => setTimeout(r, 250));
    }
    if (!hwnd) return null;
    this.#pids.add(Math.trunc(pid));
    const info = (await this.#ask(`hide ${hwnd} ${Math.max(CRAFT_MIN_PX.w, Math.round(w))} ${Math.max(CRAFT_MIN_PX.h, Math.round(h))}`)) as unknown as CraftWindowInfo;
    return { hwnd, info };
  }

  async size(hwnd: number, w: number, h: number): Promise<CraftWindowInfo> {
    return (await this.#ask(`size ${Math.trunc(hwnd)} ${Math.max(CRAFT_MIN_PX.w, Math.round(w))} ${Math.max(CRAFT_MIN_PX.h, Math.round(h))}`)) as unknown as CraftWindowInfo;
  }

  /** Diálogos do app fora das telas vão para o centro dado (pixels de tela); devolve quantos moveu. */
  async dialogs(pid: number, hwnd: number, cx: number, cy: number): Promise<number> {
    return Number((await this.#ask(`dialogs ${Math.trunc(pid)} ${Math.trunc(hwnd)} ${Math.round(cx)} ${Math.round(cy)}`))['moved'] ?? 0);
  }

  /**
   * O vigia numa só ida e volta: confere a janela, corrige o estilo e traz os diálogos fora das
   * telas para (cx, cy). `tab`: tira o botão da barra mesmo sem nada errado (só de vez em quando).
   */
  async tick(hwnd: number, pid: number, cx: number, cy: number, tab: boolean): Promise<{ alive: boolean; fixed: boolean; moved: number }> {
    const r = await this.#ask(`tick ${Math.trunc(hwnd)} ${Math.trunc(pid)} ${Math.round(cx)} ${Math.round(cy)} ${tab ? 1 : 0}`);
    return { alive: r['alive'] === true, fixed: r['fixed'] === true, moved: Number(r['moved'] ?? 0) };
  }

  async alive(hwnd: number): Promise<boolean> {
    return (await this.#ask(`info ${Math.trunc(hwnd)}`))['alive'] === true;
  }

  /** Editar no lugar: a janela do app em cima do bloco (canto em pixels de tela), com o teclado. */
  async edit(hwnd: number, x: number, y: number, owner: number): Promise<boolean> {
    return (await this.#ask(`edit ${Math.trunc(hwnd)} ${Math.round(x)} ${Math.round(y)} ${Math.trunc(owner)}`))['ok'] === true;
  }

  /** Confere e corrige o estilo escondido (o app às vezes recoloca o dele); true se corrigiu. */
  async guard(hwnd: number): Promise<boolean> {
    return (await this.#ask(`guard ${Math.trunc(hwnd)}`))['fixed'] === true;
  }

  /** Volta para fora das telas (o bloco mostra o vídeo de novo). */
  async park(hwnd: number): Promise<void> {
    await this.#ask(`park ${Math.trunc(hwnd)}`);
  }

  /** Fecha (à força, na hora) os apps de criação que esta janela escondeu e ainda estão abertos. */
  killAll(): void {
    for (const pid of this.#pids) {
      try {
        process.kill(pid, 0);
      } catch {
        continue;
      }
      killCraftProcess(pid);
    }
    this.#pids.clear();
  }

  close(): void {
    this.#child?.kill();
    this.#child = null;
  }
}

/** Fecha à força um app de criação pelo processo, só se ele ainda for um (filmcraft/photocraft.exe). */
export function killCraftProcess(pid: number): boolean {
  try {
    const row = execFileSync('tasklist', ['/fi', `PID eq ${Math.trunc(pid)}`, '/fo', 'csv', '/nh'], { encoding: 'utf8', windowsHide: true, timeout: 5000 });
    if (!/"(filmcraft|photocraft)\.exe"/i.test(row)) return false;
    execFileSync('taskkill', ['/pid', String(Math.trunc(pid)), '/t', '/f'], { stdio: 'ignore', windowsHide: true, timeout: 5000 });
    return true;
  } catch {
    return false;
  }
}
