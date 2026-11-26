package com.regente.agent;

import android.accessibilityservice.AccessibilityServiceInfo;
import android.app.UiAutomation;
import android.graphics.Rect;
import android.net.LocalServerSocket;
import android.net.LocalSocket;
import android.os.HandlerThread;
import android.os.Looper;
import android.view.accessibility.AccessibilityNodeInfo;
import android.view.accessibility.AccessibilityWindowInfo;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.lang.reflect.Constructor;
import java.lang.reflect.Method;
import java.nio.charset.StandardCharsets;
import java.util.List;

/**
 * Ajudante do Regente dentro do Android (E3). Roda como o usuário "shell" por
 * {@code app_process} (como o scrcpy) e mantém um {@link UiAutomation} conectado, para ler a
 * árvore de acessibilidade em décimos de segundo em vez dos 4 a 8 s do {@code uiautomator dump},
 * que liga uma máquina Java nova a cada vez.
 *
 * Fala por um socket local abstrato ({@code regente-agent}, alcançado com {@code adb forward}):
 * uma linha JSON de pedido, uma linha JSON de resposta.
 *
 *   {"op":"dump","idle":300}  → {"ok":true,"pkg":"...","ime":false,"w":1080,"h":2400,"nodes":[...]}
 *   {"op":"ping"}             → {"ok":true}
 *
 * Toque e teclado não passam por aqui: vão pelo gRPC do emulador.
 */
public final class Main {
  private static UiAutomation ui;
  /** Último evento de acessibilidade e a marca da última ação (relógio do aparelho, ms). */
  private static volatile long lastEvent = 0;
  private static volatile long mark = 0;

  public static void main(String[] args) throws Exception {
    // O cliente de acessibilidade usa o looper principal: cria e o põe para rodar no fim.
    Looper.prepareMainLooper();
    HandlerThread thread = new HandlerThread("regente-ui");
    thread.start();
    ui = connect(thread.getLooper());
    // Sem isto, a árvore não traz as janelas nem os ids das views.
    AccessibilityServiceInfo info = ui.getServiceInfo();
    if (info != null) {
      info.flags |= AccessibilityServiceInfo.FLAG_RETRIEVE_INTERACTIVE_WINDOWS
          | AccessibilityServiceInfo.FLAG_REPORT_VIEW_IDS
          | AccessibilityServiceInfo.FLAG_INCLUDE_NOT_IMPORTANT_VIEWS;
      ui.setServiceInfo(info);
    }
    // Qualquer mudança na tela (janela nova, conteúdo, rolagem) marca a hora: depois de uma ação,
    // a leitura espera a tela reagir em vez de adivinhar quanto tempo esperar.
    ui.setOnAccessibilityEventListener(e -> {
      int t = e.getEventType();
      if (t == android.view.accessibility.AccessibilityEvent.TYPE_NOTIFICATION_STATE_CHANGED) return;
      lastEvent = android.os.SystemClock.uptimeMillis();
    });
    final LocalServerSocket server = new LocalServerSocket("regente-agent");
    Thread accept = new Thread(() -> {
      for (;;) {
        try {
          final LocalSocket s = server.accept();
          new Thread(() -> serve(s)).start();
        } catch (Throwable t) {
          System.exit(1);
        }
      }
    }, "regente-accept");
    accept.start();
    System.out.println("regente-agent ready");
    System.out.flush();
    Looper.loop();
  }

  /** {@code new UiAutomation(looper, new UiAutomationConnection()).connect()}, por reflexão (API escondida). */
  private static UiAutomation connect(Looper looper) throws Exception {
    Class<?> connCls = Class.forName("android.app.UiAutomationConnection");
    Class<?> iConn = Class.forName("android.app.IUiAutomationConnection");
    Constructor<?> cc = connCls.getDeclaredConstructor();
    cc.setAccessible(true);
    Object conn = cc.newInstance();
    Constructor<UiAutomation> uc = UiAutomation.class.getDeclaredConstructor(Looper.class, iConn);
    uc.setAccessible(true);
    UiAutomation u = uc.newInstance(looper, conn);
    Method m;
    try {
      m = UiAutomation.class.getDeclaredMethod("connect", int.class);
      m.setAccessible(true);
      m.invoke(u, 0);
    } catch (NoSuchMethodException e) {
      m = UiAutomation.class.getDeclaredMethod("connect");
      m.setAccessible(true);
      m.invoke(u);
    }
    return u;
  }

  private static void serve(LocalSocket s) {
    try {
      BufferedReader in = new BufferedReader(new InputStreamReader(s.getInputStream(), StandardCharsets.UTF_8));
      OutputStream out = s.getOutputStream();
      String line;
      while ((line = in.readLine()) != null) {
        JSONObject res;
        try {
          res = handle(new JSONObject(line));
        } catch (Throwable t) {
          res = new JSONObject().put("ok", false).put("error", String.valueOf(t));
        }
        out.write((res.toString() + "\n").getBytes(StandardCharsets.UTF_8));
        out.flush();
      }
    } catch (Throwable t) {
      // conexão caiu
    } finally {
      try {
        s.close();
      } catch (Throwable ignored) {
      }
    }
  }

  private static JSONObject handle(JSONObject req) throws Exception {
    String op = req.optString("op");
    if ("ping".equals(op)) return new JSONObject().put("ok", true);
    if ("mark".equals(op)) {
      mark = android.os.SystemClock.uptimeMillis();
      return new JSONObject().put("ok", true);
    }
    if ("dump".equals(op)) {
      // `change`: espera (até esse tempo) a tela reagir à última ação antes de esperar ela parar.
      long change = req.optLong("change", 0);
      boolean changed = true;
      if (change > 0) {
        long until = android.os.SystemClock.uptimeMillis() + change;
        while (lastEvent <= mark && android.os.SystemClock.uptimeMillis() < until) Thread.sleep(20);
        changed = lastEvent > mark;
      }
      return dump(req.optLong("idle", 300), req.optLong("timeout", 3000)).put("changed", changed);
    }
    if ("settext".equals(op)) return setText(req.optString("text", ""));
    return new JSONObject().put("ok", false).put("error", "unknown op " + op);
  }

  /**
   * Troca o texto do campo com foco de uma vez (ACTION_SET_TEXT): rápido, aceita qualquer
   * caractere e substitui o que havia (digitar tecla a tecla só acrescenta).
   */
  private static JSONObject setText(String text) throws Exception {
    AccessibilityNodeInfo root = ui.getRootInActiveWindow();
    AccessibilityNodeInfo field = root == null ? null : root.findFocus(AccessibilityNodeInfo.FOCUS_INPUT);
    if (field == null || !field.isEditable()) return new JSONObject().put("ok", false).put("error", "no focused text field");
    android.os.Bundle args = new android.os.Bundle();
    args.putCharSequence(AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE, text);
    boolean done = field.performAction(AccessibilityNodeInfo.ACTION_SET_TEXT, args);
    return new JSONObject().put("ok", done);
  }

  private static JSONObject dump(long idle, long timeout) throws Exception {
    long t0 = System.currentTimeMillis();
    boolean settled = true;
    if (idle > 0) {
      try {
        ui.waitForIdle(idle, timeout);
      } catch (java.util.concurrent.TimeoutException e) {
        settled = false; // tela ainda animando: lê assim mesmo
      }
    }
    JSONObject res = new JSONObject().put("ok", true).put("settled", settled);
    boolean ime = false;
    JSONArray nodes = new JSONArray();
    AccessibilityNodeInfo root = null;
    List<AccessibilityWindowInfo> windows = ui.getWindows();
    Rect screen = new Rect();
    for (AccessibilityWindowInfo w : windows) {
      if (w.getType() == AccessibilityWindowInfo.TYPE_INPUT_METHOD) ime = true;
      Rect r = new Rect();
      w.getBoundsInScreen(r);
      screen.union(r);
      if (w.isActive() && root == null) root = w.getRoot();
    }
    if (root == null) root = ui.getRootInActiveWindow();
    if (root != null) {
      res.put("pkg", String.valueOf(root.getPackageName()));
      walk(root, nodes, 0);
    }
    // Janelas de app que não são a ativa (um diálogo por cima, a outra metade da tela dividida).
    // As do sistema (barra de status, de navegação) ficam de fora: só ruído para quem lê.
    for (AccessibilityWindowInfo w : windows) {
      if (w.isActive() || w.getType() != AccessibilityWindowInfo.TYPE_APPLICATION) continue;
      AccessibilityNodeInfo r = w.getRoot();
      if (r != null) walk(r, nodes, 0);
    }
    return res.put("ime", ime).put("w", screen.width()).put("h", screen.height()).put("ms", System.currentTimeMillis() - t0).put("nodes", nodes);
  }

  private static void walk(AccessibilityNodeInfo n, JSONArray out, int depth) throws Exception {
    if (n == null || depth > 60) return;
    if (!n.isVisibleToUser()) return;
    Rect b = new Rect();
    n.getBoundsInScreen(b);
    CharSequence text = n.getText();
    CharSequence desc = n.getContentDescription();
    CharSequence hint = android.os.Build.VERSION.SDK_INT >= 26 ? n.getHintText() : null;
    String id = n.getViewIdResourceName();
    boolean click = n.isClickable() || n.isLongClickable();
    boolean edit = n.isEditable();
    boolean scroll = n.isScrollable();
    boolean check = n.isCheckable();
    if ((text != null && text.length() > 0) || (desc != null && desc.length() > 0) || click || edit || scroll || check) {
      JSONObject o = new JSONObject();
      if (text != null && text.length() > 0) o.put("t", text.toString());
      if (desc != null && desc.length() > 0) o.put("d", desc.toString());
      if (hint != null && hint.length() > 0) o.put("h", hint.toString());
      if (id != null) o.put("id", id);
      CharSequence cls = n.getClassName();
      if (cls != null) o.put("c", cls.toString());
      if (click) o.put("k", 1);
      if (edit) o.put("e", 1);
      if (scroll) o.put("s", 1);
      if (check) o.put("x", n.isChecked() ? 1 : 0);
      if (n.isFocused()) o.put("f", 1);
      if (!n.isEnabled()) o.put("off", 1);
      if (n.isSelected()) o.put("sel", 1);
      o.put("b", new JSONArray().put(b.left).put(b.top).put(b.right).put(b.bottom));
      o.put("p", depth);
      out.put(o);
    }
    for (int i = 0; i < n.getChildCount(); i++) walk(n.getChild(i), out, depth + 1);
  }
}
