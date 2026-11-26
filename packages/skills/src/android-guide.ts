/**
 * Guia de uso do simulador Android para os agentes (E5): o "contexto embutido" do simulador.
 *
 * Chega à IA sem gastar tokens à toa:
 * - Claude Code: skill própria (`regente:android`) no plugin; até ser usada, só a descrição fica no
 *   contexto, e o Claude a carrega sozinho quando o assunto é o Android;
 * - ao ligar um Android a um agente no canvas, uma linha avisa no próximo prompt dele (pelo hook,
 *   sem interromper o que ele está fazendo);
 * - outras CLIs (sem skills): o guia vai junto da primeira resposta de `regente android`.
 *
 * Por modelo: `androidGuide(model)` escolhe o perfil. O primeiro é o do Claude (recomendações para o
 * Claude: texto antes de imagem, agir por número, juntar passos). Outro modelo ganha um perfil novo
 * em PROFILES (por exemplo, mais captura de tela para um modelo forte em visão e fraco em listas).
 * Texto em inglês, como a skill principal.
 */

export const ANDROID_SKILL_NAME = 'android';

export const ANDROID_SKILL_DESCRIPTION =
  'Operate the Android simulator (emulator) connected to you in Regente like a user: read the screen, tap, type, scroll, launch apps and check results with `regente android`. Use whenever a task involves an Android phone, app or emulator, or the human mentions the Android connected to you.';

const CLAUDE = `# Using the Android simulator in Regente

The human connected an Android emulator to you. Operate it like a user through \`regente android\`.
With several Androids connected, put the name first: \`regente android "<name>" <command>\`.

## The loop
1. \`regente android read\` prints the screen as numbered lines: \`[n] label {tags}\`.
   Tags: {field} text field, {on}/{off} switch or checkbox, {scroll} scrollable, {focused},
   {disabled}, {selected}, {text} plain text (tappable, but not a button).
2. Act by number: \`regente android tap 4\`. Every action (tap, type, launch, key, scroll...) waits
   for the screen to react and prints the NEW screen. NEVER run \`read\` right after an action: it
   costs a call and shows the same thing. "(screen unchanged)" means the tap did nothing: try
   another item, scroll, or \`wait\`.
3. Numbers refer to the last screen printed; after it changes, use the new numbers.

## Spend few calls and tokens
- Chain steps you can predict in ONE call: \`regente android do 'tap 2; type 2 "hello"; key enter'\`
  (only the final screen is printed; it stops at the first error and shows the screen).
- Prefer \`read\` (text, cheap) over \`screenshot\` (an image costs far more tokens). Take a screenshot
  only to check visuals (images, layout, colors, games) or when \`read\` shows nothing useful; it
  prints a file path: open that file to see it.
- Add \`--quiet\` to actions whose resulting screen you do not need.
- Target by text when you know it: \`tap "Sign in"\` (exact match first, then contains). Use x,y only
  as a last resort (\`read --xy\` shows each item's center in device pixels).

## Commands
read [--xy] | tap <t> | long <t> | type <t|-> "text" | clear <t|-> | key back|home|recents|enter|tab|delete
scroll down|up|left|right [<t>] | swipe x1,y1 x2,y2 [ms] | launch <app name or package> | apps
open <url> | wait "text" [seconds] | sleep <s> | install <file.apk> | rotate [portrait|landscape]
url | screenshot [--full] | do '<cmd>; <cmd>; ...'   (<t> = number, "text" or x,y)

## Tips
- Start apps with \`launch Settings\` (or the package name), not by hunting icons. \`apps\` lists them.
- \`type 3 "text"\` taps field 3 and REPLACES its content; then \`key enter\` to submit. When the
  header says "keyboard open" it may cover items: \`key back\` closes it.
- Handle permission dialogs and pop-ups first; they show up as items in the screen.
- Something loading: \`wait "Expected text" 10\` instead of reading in a loop.
- Long lists: \`scroll down\` (or \`scroll 5 down\` for list 5) until the item appears.
- \`key back\` goes back; \`key home\` leaves the app.
- Use only \`regente android\`, not \`adb\` or other shell tools on the phone: the human wants to see you
  use it like a person, and the commands above already cover what a user can do.
- Never type passwords or personal data unless the human gave them to you for this task.
- When done, say what you did and what you saw (the human watches the same screen live).`;

const PROFILES: Record<string, string> = { claude: CLAUDE };

/** Perfil para um modelo (nome do modelo, como o agente informa ou o registro da conversa mostra). */
export function androidProfile(model?: string | null): string {
  const m = (model ?? '').toLowerCase();
  if (/claude|opus|sonnet|haiku|fable/.test(m)) return 'claude';
  // Outros modelos usam o do Claude até ganharem um perfil próprio.
  return 'claude';
}

export function androidGuide(model?: string | null): string {
  return PROFILES[androidProfile(model)] ?? CLAUDE;
}

/** Aviso curto ao ligar um Android a um agente (entra no próximo prompt dele). */
export function androidConnectedNotice(names: string[]): string {
  const list = names.map((n) => `"${n}"`).join(', ');
  return `Regente: the Android simulator ${list} is now connected to you. To operate it, use \`regente android <command>\` (load the regente:android skill first, or run \`regente android guide\`).`;
}
