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
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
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
  [DllImport("user32.dll")] public static extern IntPtr MonitorFromPoint(POINT p, uint f);
  [DllImport("user32.dll")] public static extern IntPtr MonitorFromRect(ref RECT r, uint f);
  [DllImport("user32.dll")] public static extern bool GetMonitorInfo(IntPtr m, ref MONITORINFO i);
  [StructLayout(LayoutKind.Sequential)] public struct MONITORINFO { public int cb; public RECT rcMonitor, rcWork; public uint dwFlags; }
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll", EntryPoint = "SetWindowLongPtrW")] public static extern IntPtr SetWindowLongPtr(IntPtr h, int i, IntPtr v);
  [DllImport("user32.dll", EntryPoint = "GetWindowLongPtrW")] public static extern IntPtr GetWindowLongPtr(IntPtr h, int i);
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
  public static void NoTab(IntPtr h) {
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
    // Fora das telas: nada pode piscar; o que o vigia de abertura deixou escondido sai.
    if (MonitorFromWindow(h, 0) == IntPtr.Zero) Catcher.Release(h);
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

  // H40: onde fica a janela do Regente (pixels de tela). A janela escondida fica fora das telas,
  // mas colada ao monitor do Regente: o Windows dá a ela a escala (DPI) desse monitor. Sem isso,
  // com dois monitores de escalas diferentes, o app mudava de tamanho ao ir para cima do bloco.
  public static volatile bool HasAnchor;
  public static int AX, AY;

  // Lugar fora de todas as telas cujo monitor mais próximo é o do Regente.
  public static void ParkPos(int w, int hh, out int x, out int y) {
    int vx = GetSystemMetrics(76), vy = GetSystemMetrics(77);
    x = vx - w - 64; y = vy;
    if (!HasAnchor) return;
    POINT pt; pt.X = AX; pt.Y = AY;
    IntPtr mon = MonitorFromPoint(pt, 2);
    MONITORINFO mi = new MONITORINFO(); mi.cb = Marshal.SizeOf(typeof(MONITORINFO));
    if (mon == IntPtr.Zero || !GetMonitorInfo(mon, ref mi)) return;
    RECT m = mi.rcMonitor;
    // H43: primeiro embaixo e à direita: a janela cresce para baixo e para a direita (o app muda de
    // tamanho sozinho às vezes), e assim crescer a afasta da tela em vez de entrar nela.
    int[][] tries = new int[][] {
      new int[] { m.L, m.B + 64 },
      new int[] { m.R + 64, m.T },
      new int[] { m.L, m.T - hh - 64 },
      new int[] { m.L - w - 64, m.T },
    };
    foreach (int[] t in tries) {
      RECT r; r.L = t[0]; r.T = t[1]; r.R = t[0] + w; r.B = t[1] + hh;
      if (MonitorFromRect(ref r, 0) != IntPtr.Zero) continue;
      if (MonitorFromRect(ref r, 2) != mon) continue;
      x = t[0]; y = t[1];
      return;
    }
  }

  public static void Park(IntPtr h) {
    // Sem dona fora da edição: a lista de janelas da captura ignora janelas com dona.
    SetWindowLongPtr(h, -8, IntPtr.Zero);
    RECT w; GetWindowRect(h, out w);
    int x, y; ParkPos(w.R - w.L, w.B - w.T, out x, out y);
    SetWindowPos(h, IntPtr.Zero, x, y, 0, 0, 0x0001 | 0x0004 | 0x0010);
  }

  // H43: fora da edição (sem dona), a janela escondida nunca fica em nenhuma tela: se entrou (o app
  // cresceu ou mudou de escala), volta para fora. Devolve true se precisou mover.
  public static bool KeepParked(IntPtr h) {
    if (!IsWindow(h) || GetWindowLongPtr(h, -8) != IntPtr.Zero) return false;
    RECT r; GetWindowRect(h, out r);
    if (MonitorFromRect(ref r, 0) == IntPtr.Zero) return false;
    Park(h);
    return true;
  }

  // H40: põe a janela exatamente no retângulo dado (pixels de tela), sem ativar.
  public static void Place(IntPtr h, int x, int y, int w, int hh) {
    RECT r; GetWindowRect(h, out r);
    if (r.L == x && r.T == y && r.R - r.L == w && r.B - r.T == hh) return;
    SetWindowPos(h, IntPtr.Zero, x, y, w, hh, 0x0004 | 0x0010);
  }

  // Editar no lugar: a janela vai para cima do bloco (pixels de tela) e recebe o teclado.
  // Dona = a janela do Regente: fica acima dela e some junto se ela for minimizada.
  // H40: também com o tamanho do bloco (w, hh > 0): o app não fica maior que ele.
  public static bool Edit(IntPtr h, int x, int y, int w, int hh, IntPtr owner) {
    if (owner != IntPtr.Zero) SetWindowLongPtr(h, -8, owner);
    Catcher.Release(h);
    if (w > 0 && hh > 0) SetWindowPos(h, IntPtr.Zero, x, y, w, hh, 0x0040);
    else SetWindowPos(h, IntPtr.Zero, x, y, 0, 0, 0x0001 | 0x0040);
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

// H28: pega a janela do app logo que ela nasce (ainda invisível), antes de ele se mostrar
// maximizado na tela: transparente, sem barra de tarefas e fora das telas. O FilmCraft ignora o
// pedido de abrir escondido e se maximiza ~0,7 s depois de criar a janela; sem isto ele aparecia
// no Windows inteiro até o Regente esconder.
public static class Catcher {
  [DllImport("user32.dll")] static extern bool SetLayeredWindowAttributes(IntPtr h, uint key, byte alpha, uint flags);
  [DllImport("user32.dll")] static extern bool GetLayeredWindowAttributes(IntPtr h, out uint key, out byte alpha, out uint flags);
  [DllImport("user32.dll")] static extern bool ShowWindowAsync(IntPtr h, int c);
  [DllImport("user32.dll")] static extern int SetWindowRgn(IntPtr h, IntPtr rgn, bool redraw);
  [DllImport("user32.dll")] static extern int GetWindowRgnBox(IntPtr h, out RegWin.RECT r);
  [DllImport("gdi32.dll")] static extern IntPtr CreateRectRgn(int a, int b, int c, int d);
  [DllImport("kernel32.dll")] static extern IntPtr OpenProcess(uint access, bool inherit, uint pid);
  [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr h);
  [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] static extern bool QueryFullProcessImageName(IntPtr h, uint flags, System.Text.StringBuilder s, ref uint n);
  public delegate void WinEventProc(IntPtr hook, uint ev, IntPtr h, int obj, int child, uint thread, uint time);
  [DllImport("user32.dll")] static extern IntPtr SetWinEventHook(uint min, uint max, IntPtr mod, WinEventProc f, uint pid, uint tid, uint flags);
  [DllImport("user32.dll")] static extern int GetMessage(out MSG m, IntPtr h, uint a, uint b);
  [DllImport("user32.dll")] static extern bool UnhookWinEvent(IntPtr hook);
  [DllImport("user32.dll")] static extern bool PostThreadMessage(uint tid, uint m, IntPtr w, IntPtr l);
  const uint HOOK_ON = 0x8001, HOOK_OFF = 0x8002, WATCH_PID = 0x8003;
  // H43: movimentos/tamanho só das janelas do app escondido (barato: um processo, não o Windows todo).
  static readonly WinEventProc moveProc = OnMove;
  static readonly System.Collections.Generic.HashSet<uint> watched = new System.Collections.Generic.HashSet<uint>();
  static IntPtr objHook = IntPtr.Zero;
  static volatile uint hookTid;
  [DllImport("user32.dll")] static extern bool TranslateMessage(ref MSG m);
  [DllImport("user32.dll")] static extern IntPtr DispatchMessage(ref MSG m);
  [StructLayout(LayoutKind.Sequential)] struct MSG { public IntPtr h; public uint m; public IntPtr w, l; public uint t; public int x, y; }
  const int LAYERED = 0x80000, TOOL = 0x80, APP = 0x40000;
  const uint ASYNC = 0x4000, NOSIZE = 0x0001, NOMOVE = 0x0002, NOZORDER = 0x0004, NOACTIVATE = 0x0010, FRAME = 0x0020;
  static readonly WinEventProc proc = OnEvent;
  static System.Threading.Thread hookThread, finisher;
  static readonly System.Threading.ManualResetEvent hooked = new System.Threading.ManualResetEvent(false);
  static volatile int deadline;
  static volatile string root = "";
  static readonly object gate = new object();
  // Janela segurada -> último momento em que ela mexeu (0: ainda invisível).
  static readonly System.Collections.Generic.Dictionary<long, int> held = new System.Collections.Generic.Dictionary<long, int>();
  static readonly System.Collections.Generic.HashSet<long> done = new System.Collections.Generic.HashSet<long>();
  static readonly System.Collections.Generic.HashSet<long> busy = new System.Collections.Generic.HashSet<long>();
  static readonly System.Collections.Generic.Dictionary<uint, bool> isApp = new System.Collections.Generic.Dictionary<uint, bool>();

  // Vigia por ms milissegundos as janelas novas de programas dentro de dir (a pasta dos apps).
  public static void Arm(string dir, int ms) {
    lock (gate) {
      root = dir.TrimEnd('\\').ToLowerInvariant() + "\\";
      deadline = Environment.TickCount + ms;
      isApp.Clear();
      IntPtr fg = RegWin.GetForegroundWindow();
      if (fg != IntPtr.Zero) lastFg = fg;
      if (hookThread == null) {
        hookThread = new System.Threading.Thread(HookLoop);
        hookThread.IsBackground = true;
        hookThread.Start();
      } else {
        // H40: o gancho das janelas só fica ligado enquanto um app abre (ver FinishLoop).
        hooked.Reset();
        PostThreadMessage(hookTid, HOOK_ON, IntPtr.Zero, IntPtr.Zero);
      }
      // O app pode ter criado a janela (ainda invisível) antes deste aviso chegar.
      System.Threading.ThreadPool.QueueUserWorkItem(_ => RegWin.EnumWindows((h, l) => { if (!RegWin.IsWindowVisible(h)) { try { Touch(h, true); } catch { } } return true; }, IntPtr.Zero));
      if (finisher == null || !finisher.IsAlive) {
        finisher = new System.Threading.Thread(FinishLoop);
        finisher.IsBackground = true;
        finisher.Start();
      }
    }
    // Só responde com o gancho já instalado: o app pode abrir logo em seguida. (Fora da trava: o
    // gancho pode estar esperando por ela.)
    hooked.WaitOne(3000);
  }

  [DllImport("kernel32.dll")] static extern bool GetProcessTimes(IntPtr p, out long c, out long e, out long k, out long u);
  // Processo aberto há menos de 15 s (a janela dele é nova, mesmo que o aviso tenha chegado tarde).
  static bool Young(uint pid) {
    IntPtr p = OpenProcess(0x1000, false, pid);
    if (p == IntPtr.Zero) return false;
    long c, e, k, u;
    bool ok = GetProcessTimes(p, out c, out e, out k, out u);
    CloseHandle(p);
    return ok && (DateTime.UtcNow - DateTime.FromFileTimeUtc(c)).TotalSeconds < 15;
  }

  static bool Armed { get { return Environment.TickCount - deadline < 0; } }

  static bool AppProcess(uint pid) {
    bool v;
    lock (gate) if (isApp.TryGetValue(pid, out v)) return v;
    v = false;
    IntPtr p = OpenProcess(0x1000, false, pid);
    if (p != IntPtr.Zero) {
      var sb = new System.Text.StringBuilder(1024); uint n = 1024;
      if (QueryFullProcessImageName(p, 0, sb, ref n)) {
        string path = sb.ToString().ToLowerInvariant();
        v = path.StartsWith(root) && (path.EndsWith("\\filmcraft.exe") || path.EndsWith("\\photocraft.exe"));
      }
      CloseHandle(p);
    }
    lock (gate) isApp[pid] = v;
    return v;
  }

  // Avisos do Windows (criar, mostrar, mudar de lugar/estado) de qualquer janela; reage na hora.
  // H40: esses avisos vêm de TODAS as janelas (até o mouse mexendo) e pesam no computador inteiro:
  // ficam ligados só enquanto um app abre; o de "janela da frente" (raro) fica sempre.
  static void HookLoop() {
    hookTid = RegWin.GetCurrentThreadId();
    SetWinEventHook(0x0003, 0x0003, IntPtr.Zero, proc, 0, 0, 0x0000 | 0x0002);
    objHook = SetWinEventHook(0x8000, 0x800B, IntPtr.Zero, proc, 0, 0, 0x0000 | 0x0002);
    hooked.Set();
    MSG m;
    while (GetMessage(out m, IntPtr.Zero, 0, 0) > 0) {
      if (m.h == IntPtr.Zero && m.m == HOOK_ON) {
        if (objHook == IntPtr.Zero) objHook = SetWinEventHook(0x8000, 0x800B, IntPtr.Zero, proc, 0, 0, 0x0000 | 0x0002);
        hooked.Set();
        continue;
      }
      if (m.h == IntPtr.Zero && m.m == WATCH_PID) {
        uint pid = (uint)m.w.ToInt64();
        if (watched.Add(pid)) SetWinEventHook(0x800B, 0x800B, IntPtr.Zero, moveProc, pid, 0, 0x0000 | 0x0002);
        continue;
      }
      if (m.h == IntPtr.Zero && m.m == HOOK_OFF) {
        if (objHook != IntPtr.Zero && !Armed) { UnhookWinEvent(objHook); objHook = IntPtr.Zero; }
        continue;
      }
      TranslateMessage(ref m); DispatchMessage(ref m);
    }
  }

  public static bool Hooked { get { return objHook != IntPtr.Zero; } }

  // H43: vigia as janelas deste processo: escondida que entrou numa tela volta para fora na hora.
  public static void Watch(uint pid) {
    if (hookThread == null) {
      hookThread = new System.Threading.Thread(HookLoop);
      hookThread.IsBackground = true;
      hookThread.Start();
      hooked.WaitOne(3000);
    }
    PostThreadMessage(hookTid, WATCH_PID, new IntPtr(pid), IntPtr.Zero);
  }

  static readonly System.Collections.Generic.HashSet<long> fixing = new System.Collections.Generic.HashSet<long>();
  static void OnMove(IntPtr hook, uint ev, IntPtr h, int obj, int child, uint thread, uint time) {
    if (obj != 0 || child != 0 || h == IntPtr.Zero) return;
    if (RegWin.GetWindow(h, 4) != IntPtr.Zero || !RegWin.IsWindowVisible(h)) return;
    long k = h.ToInt64();
    lock (fixing) { if (!fixing.Add(k)) return; }
    System.Threading.ThreadPool.QueueUserWorkItem(_ => {
      try { RegWin.KeepParked(h); } catch { }
      lock (fixing) fixing.Remove(k);
    });
  }

  static void OnEvent(IntPtr hook, uint ev, IntPtr h, int obj, int child, uint thread, uint time) {
    if (obj != 0 || child != 0 || h == IntPtr.Zero) return;
    if (ev == 0x0003) { try { Foreground(h); } catch { } return; }
    try { Touch(h, ev == 0x8000); } catch { }
  }

  // O app escondido pegou o foco ao se mostrar: devolve a quem tinha antes (o teclado não pode ir
  // para uma janela invisível).
  static IntPtr lastFg;
  [DllImport("user32.dll")] static extern bool PeekMessage(out MSG m, IntPtr h, uint a, uint b, uint r);
  static void Foreground(IntPtr h) {
    bool mine;
    lock (gate) mine = held.ContainsKey(h.ToInt64());
    if (!mine) {
      uint pid; RegWin.GetWindowThreadProcessId(h, out pid);
      if (!(Armed && AppProcess(pid))) lastFg = h;
      return;
    }
    if (lastFg == IntPtr.Zero || !RegWin.IsWindow(lastFg)) return;
    uint fgPid, a = RegWin.GetWindowThreadProcessId(h, out fgPid), b = RegWin.GetCurrentThreadId();
    bool att = a != 0 && a != b && RegWin.AttachThreadInput(b, a, true);
    RegWin.SetForegroundWindow(lastFg);
    if (att) RegWin.AttachThreadInput(b, a, false);
  }

  // Confere uma janela; o que pode travar (mexer no estilo de outro programa) vai para outra linha.
  static void Touch(IntPtr h, bool created) {
    long k = h.ToInt64();
    lock (gate) {
      if (done.Contains(k)) return;
      if (!held.ContainsKey(k) && !Armed) return;
    }
    if (RegWin.GetWindow(h, 4) != IntPtr.Zero) return;
    uint pid; RegWin.GetWindowThreadProcessId(h, out pid);
    if (!AppProcess(pid)) return;
    bool vis = RegWin.IsWindowVisible(h);
    lock (gate) {
      if (!held.ContainsKey(k)) {
        // Já visível na primeira vez: é de um app que já estava aberto; não mexe.
        if (vis && !created && !Young(pid)) { done.Add(k); return; }
        held[k] = 0;
      }
      if (vis) held[k] = Environment.TickCount;
      if (busy.Contains(k)) return;
      busy.Add(k);
    }
    System.Threading.ThreadPool.QueueUserWorkItem(_ => {
      try { Hide(h, vis); } catch { }
      lock (gate) busy.Remove(k);
    });
  }

  // Transparente, sem barra de tarefas; visível: tamanho normal e fora das telas.
  static void Hide(IntPtr h, bool vis) {
    // Área visível vazia: nada da janela aparece, mesmo maximizada (o app não desfaz isso).
    // Já visível: o botão da barra sai antes de tudo (não depende do app responder).
    if (vis) RegWin.NoTab(h);
    RegWin.RECT rb;
    if (GetWindowRgnBox(h, out rb) == 0) SetWindowRgn(h, CreateRectRgn(0, 0, 0, 0), false);
    int ex = RegWin.GetWindowLong(h, -20);
    uint key; byte alpha = 255; uint fl;
    bool clear = (ex & LAYERED) != 0 && GetLayeredWindowAttributes(h, out key, out alpha, out fl) && alpha == 0;
    if (!clear || (ex & TOOL) == 0 || (ex & APP) != 0) {
      RegWin.SetWindowLong(h, -20, (ex | LAYERED | TOOL) & ~APP);
      SetLayeredWindowAttributes(h, 0, 0, 2);
    }
    if (!vis) return;
    if (RegWin.IsZoomed(h) || RegWin.IsIconic(h)) ShowWindowAsync(h, 4);
    RegWin.RECT r; RegWin.GetWindowRect(h, out r);
    int px, py; RegWin.ParkPos(r.R - r.L, r.B - r.T, out px, out py);
    if (r.L != px || r.T != py) RegWin.SetWindowPos(h, IntPtr.Zero, px, py, 0, 0, NOSIZE | NOZORDER | NOACTIVATE | ASYNC);
  }

  // A janela já está com o Regente (fora das telas ou editando): solta do vigia e desfaz o
  // escondido (área vazia, transparência), se ainda estiver. Sem isso a captura fica preta se o
  // vigia não chegou a soltar sozinho.
  public static void Release(IntPtr h) {
    lock (gate) { held.Remove(h.ToInt64()); done.Add(h.ToInt64()); }
    int ex = RegWin.GetWindowLong(h, -20);
    if ((ex & LAYERED) != 0) {
      uint key; byte alpha = 255; uint fl;
      if (GetLayeredWindowAttributes(h, out key, out alpha, out fl) && alpha == 0) RegWin.SetWindowLong(h, -20, ex & ~LAYERED);
    }
    RegWin.RECT rb;
    if (GetWindowRgnBox(h, out rb) == 1) SetWindowRgn(h, IntPtr.Zero, true);
  }

  // Quieta fora das telas por 1,5 s: volta a ser opaca (a captura precisa dos quadros).
  static void FinishLoop() {
    for (;;) {
      System.Threading.Thread.Sleep(100);
      var ready = new System.Collections.Generic.List<long>();
      lock (gate) {
        var gone = new System.Collections.Generic.List<long>();
        foreach (var kv in held) {
          IntPtr h = new IntPtr(kv.Key);
          if (!RegWin.IsWindow(h)) { gone.Add(kv.Key); continue; }
          if (kv.Value != 0 && Environment.TickCount - kv.Value > 1500 && !busy.Contains(kv.Key) && RegWin.IsWindowVisible(h) && !RegWin.IsZoomed(h) && RegWin.MonitorFromWindow(h, 0) == IntPtr.Zero) ready.Add(kv.Key);
        }
        foreach (var k in gone) held.Remove(k);
        foreach (var k in ready) { held.Remove(k); done.Add(k); }
        if (held.Count == 0 && !Armed && ready.Count == 0) {
          PostThreadMessage(hookTid, HOOK_OFF, IntPtr.Zero, IntPtr.Zero);
          return;
        }
      }
      foreach (var k in ready) {
        IntPtr h = new IntPtr(k);
        int ex = RegWin.GetWindowLong(h, -20);
        RegWin.SetWindowLong(h, -20, ex & ~LAYERED);
        SetWindowRgn(h, IntPtr.Zero, true);
        RegWin.SetWindowPos(h, IntPtr.Zero, 0, 0, 0, 0, NOSIZE | NOMOVE | NOZORDER | NOACTIVATE | FRAME | ASYNC);
      }
    }
  }
}
'@

# Pixels de verdade (sem a escala de tela que o Windows aplica a processos sem DPI).
[RegWin]::SetProcessDpiAwarenessContext([IntPtr](-4)) | Out-Null
[Console]::Out.WriteLine('{"ready":true}')
while ($null -ne ($line = [Console]::In.ReadLine())) {
  $a = $line.Split(' ')
  try {
    $h = if ($a.Length -gt 1 -and $a[1] -match '^-?\d+$') { [IntPtr][long]$a[1] } else { [IntPtr]::Zero }
    switch ($a[0]) {
      'find' { $f = [RegWin]::Find([uint32]$a[1]); [Console]::Out.WriteLine("{""hwnd"":$([long]$f)}") }
      'info' { [Console]::Out.WriteLine([RegWin]::Info($h)) }
      'hide' { [RegWin]::Hide($h, [int]$a[2], [int]$a[3]); [Console]::Out.WriteLine([RegWin]::Info($h)) }
      'park' { [RegWin]::Park($h); [RegWin]::Guard($h) | Out-Null; [Console]::Out.WriteLine('{"ok":true}') }
      'guard' { $f = [RegWin]::Guard($h); [Console]::Out.WriteLine("{""fixed"":$($f.ToString().ToLower())}") }
      'edit' { $ok = [RegWin]::Edit($h, [int]$a[2], [int]$a[3], [int]$a[4], [int]$a[5], [IntPtr][long]$a[6]); [Console]::Out.WriteLine("{""ok"":$($ok.ToString().ToLower())}") }
      'place' { [RegWin]::Place($h, [int]$a[2], [int]$a[3], [int]$a[4], [int]$a[5]); [Console]::Out.WriteLine([RegWin]::Info($h)) }
      'anchor' { [RegWin]::AX = [int]$a[1]; [RegWin]::AY = [int]$a[2]; [RegWin]::HasAnchor = $true; [Console]::Out.WriteLine('{"ok":true}') }
      'hooked' { [Console]::Out.WriteLine("{""hooked"":$([Catcher]::Hooked.ToString().ToLower())}") }
      'size' { [RegWin]::Size($h, [int]$a[2], [int]$a[3]); [RegWin]::KeepParked($h) | Out-Null; [Console]::Out.WriteLine([RegWin]::Info($h)) }
      'keep' { $m = [RegWin]::KeepParked($h); [Console]::Out.WriteLine("{""moved"":$($m.ToString().ToLower())}") }
      'watch' { [Catcher]::Watch([uint32]$a[1]); [Console]::Out.WriteLine('{"ok":true}') }
      'arm' { [Catcher]::Arm($line.Substring(4, $line.LastIndexOf(' ') - 4), [int]$a[-1]); [Console]::Out.WriteLine('{"ok":true}') }
      'tick' {
        # Vigia numa ida e volta: tick <hwnd> <pid> <cx> <cy> <tab 0|1>
        if (-not [RegWin]::IsWindow($h)) { [Console]::Out.WriteLine('{"alive":false}') }
        else {
          $f = [RegWin]::Guard($h, $a[5] -eq '1')
          if ([RegWin]::KeepParked($h)) { $f = $true }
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
    // Caminho completo: o PATH do Regente pode não ter o PowerShell (e sem ele o ajudante não sobe).
    const ps = join(process.env['SystemRoot'] ?? 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
    const child = spawn(existsSync(ps) ? ps : 'powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', file], { stdio: ['pipe', 'pipe', 'ignore'], windowsHide: true });
    this.#child = child;
    this.#waiting.length = 0;
    createInterface({ input: child.stdout! }).on('line', (l) => this.#waiting.shift()?.(l));
    child.stdin!.on('error', () => {});
    const gone = () => {
      for (const w of this.#waiting.splice(0)) w('{"error":"ajudante fechou"}');
    };
    child.once('exit', gone);
    // Não subiu (sem PowerShell): quem espera recebe erro em vez de travar o app.
    child.once('error', gone);
    this.#ready = new Promise((r) => this.#waiting.push(() => r()));
    return this.#ready;
  }

  async #ask(cmd: string): Promise<Record<string, unknown>> {
    await this.#start();
    // O ajudante não subiu (sem PowerShell): responde na hora em vez de esperar para sempre.
    if (!this.#child?.pid) return { error: 'o ajudante de janelas não abriu (PowerShell ausente)' };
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
    // H43: se o app mudar de tamanho ou de lugar sozinho, a janela escondida não entra na tela.
    await this.#ask(`watch ${Math.trunc(pid)}`);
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
   * H28: por `ms`, toda janela nova de um app instalado em `dir` nasce escondida (transparente,
   * sem barra de tarefas, fora das telas) em vez de aparecer maximizada no Windows. Chamar logo
   * que o app começa a abrir.
   */
  async arm(dir: string, ms = 30_000): Promise<void> {
    await this.#ask(`arm ${dir.replace(/[\r\n]/g, '')} ${Math.trunc(ms)}`);
  }

  /**
   * O vigia numa só ida e volta: confere a janela, corrige o estilo e traz os diálogos fora das
   * telas para (cx, cy). `tab`: tira o botão da barra mesmo sem nada errado (só de vez em quando).
   */
  async tick(hwnd: number, pid: number, cx: number, cy: number, tab: boolean): Promise<{ alive: boolean; fixed: boolean; moved: number }> {
    const r = await this.#ask(`tick ${Math.trunc(hwnd)} ${Math.trunc(pid)} ${Math.round(cx)} ${Math.round(cy)} ${tab ? 1 : 0}`);
    return { alive: r['alive'] === true, fixed: r['fixed'] === true, moved: Number(r['moved'] ?? 0) };
  }

  /** Onde está a janela (pixels de tela) e se ainda existe; não mexe nela. */
  async info(hwnd: number): Promise<CraftWindowInfo> {
    return (await this.#ask(`info ${Math.trunc(hwnd)}`)) as unknown as CraftWindowInfo;
  }

  async alive(hwnd: number): Promise<boolean> {
    return (await this.#ask(`info ${Math.trunc(hwnd)}`))['alive'] === true;
  }

  /**
   * Editar no lugar: a janela do app em cima do bloco (retângulo em pixels de tela), com o teclado.
   * H40: com o tamanho do bloco, reaplicado logo depois (o app pode se redimensionar sozinho ao
   * mudar de monitor).
   */
  async edit(hwnd: number, x: number, y: number, w: number, h: number, owner: number): Promise<boolean> {
    const rect = `${Math.round(x)} ${Math.round(y)} ${Math.round(w)} ${Math.round(h)}`;
    const ok = (await this.#ask(`edit ${Math.trunc(hwnd)} ${rect} ${Math.trunc(owner)}`))['ok'] === true;
    for (const ms of [150, 600]) setTimeout(() => void this.#ask(`place ${Math.trunc(hwnd)} ${rect}`).catch(() => {}), ms);
    return ok;
  }

  /** Põe a janela num retângulo de tela (pixels), sem ativar. */
  async place(hwnd: number, x: number, y: number, w: number, h: number): Promise<CraftWindowInfo> {
    return (await this.#ask(`place ${Math.trunc(hwnd)} ${Math.round(x)} ${Math.round(y)} ${Math.round(w)} ${Math.round(h)}`)) as unknown as CraftWindowInfo;
  }

  /** H40: onde está a janela do Regente (pixels de tela): as escondidas ficam junto ao monitor dela. */
  async anchor(x: number, y: number): Promise<void> {
    await this.#ask(`anchor ${Math.round(x)} ${Math.round(y)}`);
  }

  /** H43: a janela escondida entrou numa tela? Volta para fora (true se moveu). */
  async keepParked(hwnd: number): Promise<boolean> {
    return (await this.#ask(`keep ${Math.trunc(hwnd)}`))['moved'] === true;
  }

  /** Testes: o gancho das janelas (pesado) está ligado? */
  async hooked(): Promise<boolean> {
    return (await this.#ask('hooked'))['hooked'] === true;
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
