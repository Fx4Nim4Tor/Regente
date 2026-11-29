/**
 * Mede a CPU do daemon com agentes simulados: N ociosos (prompt parado na tela) e 1 ocupado
 * (linha de status redesenhada e texto novo a cada 20 ms, em 5 pedaços), com uma UI assinada pelo WebSocket
 * (num processo à parte, para não contar a CPU dela).
 *
 *   node scripts/bench-daemon-cpu.ts [--idle 4] [--busy 1] [--seconds 20]
 *
 * Imprime a CPU média do processo (em % de um núcleo) e quantas mensagens a UI recebeu.
 */
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Daemon } from '@regente/daemon';
import { FakePty } from '@regente/daemon/testing';
import { newId } from '@regente/protocol';
import { daemonInfoFile } from '@regente/storage';

const arg = (name: string, def: number) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? Number(process.argv[i + 1]) : def;
};
const IDLE = arg('idle', 4);
const BUSY = arg('busy', 1);
const SECONDS = arg('seconds', 20);

const root = mkdtempSync(join(tmpdir(), 'regente-bench-'));
const ptys: FakePty[] = [];
const daemon = new Daemon({ root, cliPath: join(root, 'regente.exe'), ui: true, claudePath: 'claude', spawner: (_f, _a, opts) => {
  const p = new FakePty(opts);
  ptys.push(p);
  return p;
} });
await daemon.start();
const ws = newId('workspace');

// Tela de um Claude Code parado: histórico, prompt e rodapé.
const idleScreen = (n: number) =>
  `\x1b[2J\x1b[H${Array.from({ length: 30 }, (_, i) => `● linha ${i} do agente ${n}: resposta anterior com algum texto`).join('\r\n')}\r\n\r\n╭──────────────╮\r\n│ ❯ \r\n╰──────────────╯\r\n  ? for shortcuts\x1b[3A\x1b[5C`;

for (let i = 0; i < IDLE + BUSY; i++) {
  daemon.addClaudeCodeNode({ name: `A${i}`, ws, cwd: root, claudePath: 'claude' });
  ptys[i]!.emit(idleScreen(i));
}

// UI num processo separado: só conta bytes e mensagens.
const WS_MODULE = join(dirname(fileURLToPath(import.meta.url)), '..', 'packages', 'daemon', 'node_modules', 'ws');
const ui = JSON.parse(readFileSync(daemonInfoFile(root), 'utf8')) as { ui: { url: string; token: string } };
const client = spawn(process.execPath, ['-e', `
  const { WebSocket } = require(${JSON.stringify(WS_MODULE)});
  const ws = new WebSocket(${JSON.stringify(ui.ui.url)});
  let msgs = 0, bytes = 0;
  ws.on('open', () => {
    ws.send(JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'ui.hello', params: { token: ${JSON.stringify(ui.ui.token)} } }));
    ws.send(JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'ui.subscribe' }));
  });
  ws.on('message', (d) => { msgs++; bytes += d.length; });
  process.on('message', () => { process.send({ msgs, bytes }); });
`], { stdio: ['ignore', 'inherit', 'inherit', 'ipc'] });
await new Promise((r) => setTimeout(r, 1500));

// Agente ocupado: spinner redesenhado + uma linha nova a cada 20 ms.
let frame = 0;
const busyTimer = setInterval(() => {
  for (let b = 0; b < BUSY; b++) {
    const p = ptys[IDLE + b]!;
    frame++;
    // O ConPTY entrega a saída em vários pedaços pequenos.
    p.emit(`\r\x1b[2K✻ Pensando… (${frame} · esc para interromper)`);
    p.emit('\r\n● passo ');
    p.emit(`${frame}: lendo arquivo `);
    p.emit(`src/x${frame % 97}.ts`);
    p.emit(' e editando a função\r\n');
  }
}, 20);

const t0 = process.hrtime.bigint();
const c0 = process.cpuUsage();
await new Promise((r) => setTimeout(r, SECONDS * 1000));
const c1 = process.cpuUsage(c0);
const wall = Number(process.hrtime.bigint() - t0) / 1e6;
clearInterval(busyTimer);

const stats = await new Promise<{ msgs: number; bytes: number }>((resolve) => {
  client.once('message', (m) => resolve(m as { msgs: number; bytes: number }));
  client.send('x');
});
client.kill();

const cpuMs = (c1.user + c1.system) / 1000;
process.stdout.write(JSON.stringify({ idle: IDLE, busy: BUSY, seconds: SECONDS, cpuPct: +((cpuMs / wall) * 100).toFixed(2), userMs: Math.round(c1.user / 1000), sysMs: Math.round(c1.system / 1000), uiMsgs: stats.msgs, uiKB: Math.round(stats.bytes / 1024) }) + '\n');

await daemon.stop();
rmSync(root, { recursive: true, force: true });
process.exit(0);
