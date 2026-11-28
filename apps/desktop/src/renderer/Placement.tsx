/**
 * Modo "posicionar" (C2): com a ferramenta de terminal ou de nota, uma película sobre o canvas
 * recebe o mouse. Clique = tamanho padrão a partir do ponto; arrastar = o retângulo desenhado.
 * Terminal: abre o formulário ali. Nota: nasce na hora.
 */
import { useRef, useState, type PointerEvent } from 'react';
import { useReactFlow } from '@xyflow/react';
import { MIN_H, MIN_W, NODE_H, NODE_W } from './canvas-layout.ts';
import { PORTAL_H, PORTAL_W } from './PortalNode.tsx';
import { ANDROID_H, ANDROID_W } from './AndroidNode.tsx';
import { attachFiles, expectAutomation, expectCraft, expectNote, expectPortal, getCraftToPlace, rectFrom, setCraftToPlace, setTerminalPlacement } from './placement-store.ts';
import { CRAFT_TITLES, craftMinSize } from './CraftNode.tsx';
import { AUTOMATION_H, AUTOMATION_W } from './AutomationNode.tsx';
import { session } from './session.ts';
import { setTool, useTool } from './tool-store.ts';

export const NOTE_W = 280;
export const NOTE_H = 240;
const CLICK_PX = 6;

export function PlaceCapture() {
  const tool = useTool();
  const rf = useReactFlow();
  const start = useRef<{ sx: number; sy: number } | null>(null);
  const [box, setBox] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  if (tool !== 'place-terminal' && tool !== 'place-note' && tool !== 'place-portal' && tool !== 'place-attachment' && tool !== 'place-android' && tool !== 'place-automation' && tool !== 'place-craft') return null;

  const terminal = tool === 'place-terminal';
  const portal = tool === 'place-portal';
  const phone = tool === 'place-android';
  const automation = tool === 'place-automation';
  const craft = tool === 'place-craft' ? getCraftToPlace() : null;
  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    start.current = { sx: e.clientX, sy: e.clientY };
    setBox({ x: e.clientX, y: e.clientY, w: 0, h: 0 });
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const s = start.current;
    if (!s) return;
    setBox({ x: Math.min(s.sx, e.clientX), y: Math.min(s.sy, e.clientY), w: Math.abs(e.clientX - s.sx), h: Math.abs(e.clientY - s.sy) });
  };
  const up = (e: PointerEvent<HTMLDivElement>) => {
    const s = start.current;
    start.current = null;
    setBox(null);
    if (!s) return;
    const a = rf.screenToFlowPosition({ x: s.sx, y: s.sy });
    const b = rf.screenToFlowPosition({ x: e.clientX, y: e.clientY });
    const zoom = rf.getZoom();
    const rect = terminal
      ? rectFrom(a.x, a.y, b.x, b.y, { w: MIN_W, h: MIN_H }, { w: NODE_W, h: NODE_H }, CLICK_PX / zoom)
      : phone
        ? rectFrom(a.x, a.y, b.x, b.y, { w: 240, h: 360 }, { w: ANDROID_W, h: ANDROID_H }, CLICK_PX / zoom)
        : portal
        ? rectFrom(a.x, a.y, b.x, b.y, { w: 360, h: 300 }, { w: PORTAL_W, h: PORTAL_H }, CLICK_PX / zoom)
        : automation
        ? rectFrom(a.x, a.y, b.x, b.y, { w: 260, h: 160 }, { w: AUTOMATION_W, h: AUTOMATION_H }, CLICK_PX / zoom)
        : craft
        ? { x: a.x, y: a.y, ...craftMinSize() }
        : rectFrom(a.x, a.y, b.x, b.y, { w: 180, h: 120 }, { w: NOTE_W, h: NOTE_H }, CLICK_PX / zoom);
    setTool('select');
    if (tool === 'place-attachment') {
      // Anexar: o ponto escolhido, depois o diálogo de arquivos.
      const ws = session.getState().active;
      void window.regente.pickFiles().then((paths) => attachFiles(paths, { x: rect.x, y: rect.y }, (m, p) => session.request(m, p), ws, (t) => session.say(t)));
      return;
    }
    if (terminal) {
      setTerminalPlacement({ rect, screen: { x: Math.min(s.sx, e.clientX), y: Math.min(s.sy, e.clientY) } });
      return;
    }
    const ws = session.getState().active;
    if (phone) {
      if (ws) expectPortal(ws, rect);
      session.request('portal.add', { ...(ws && { ws }), ...rect, device: 'android' }).catch((err: Error) => session.say(`não consegui pôr o Android: ${err.message}`));
      return;
    }
    if (portal) {
      if (ws) expectPortal(ws, rect);
      session.request('portal.add', { ...(ws && { ws }), ...rect }).catch((err: Error) => session.say(`não consegui abrir o portal: ${err.message}`));
      return;
    }
    if (tool === 'place-craft') {
      setCraftToPlace(null);
      if (!craft) return;
      if (ws) expectCraft(ws, rect);
      session.request('craft.add', { ...(ws && { ws }), app: craft, x: rect.x, y: rect.y, w: rect.w, h: rect.h }).catch((err: Error) => session.say(`não consegui pôr o app: ${err.message}`));
      return;
    }
    if (automation) {
      if (ws) expectAutomation(ws, rect);
      session.request('automation.add', { ...(ws && { ws }), x: rect.x, y: rect.y }).catch((err: Error) => session.say(`não consegui criar a automação: ${err.message}`));
      return;
    }
    if (ws) expectNote(ws, rect);
    session
      .request('note.add', { ...(ws && { ws }), x: rect.x, y: rect.y, w: rect.w, h: rect.h })
      .catch((err: Error) => session.say(`não consegui criar a nota: ${err.message}`));
  };

  return (
    <div className="place-capture" data-tool={tool} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => ((start.current = null), setBox(null))}>
      <span className="place-hint">Clique ou arraste onde {terminal ? 'o terminal' : phone ? 'o celular Android' : portal ? 'o navegador' : tool === 'place-attachment' ? 'o anexo' : automation ? 'a automação' : craft ? `o ${CRAFT_TITLES[craft]}` : 'a nota'} vai ficar · Esc cancela</span>
      {box && box.w + box.h > CLICK_PX && <div className="place-box" style={{ left: box.x, top: box.y, width: box.w, height: box.h }} />}
    </div>
  );
}
