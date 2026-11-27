/**
 * Guia de uso do navegador (portal) para os agentes (F3), no mesmo molde do Android (E5):
 * - Claude Code: skill própria `regente:browser` no plugin (só a descrição fica no contexto até ser usada);
 * - ao ligar um navegador a um agente, uma linha avisa no próximo prompt dele (pelo hook);
 * - outras CLIs: o guia vai junto da primeira resposta de `regente browser`.
 *
 * Por modelo: `browserGuide(model)` escolhe o perfil (o do Claude primeiro). Texto em inglês.
 */
import { androidProfile } from './android-guide.ts';

export const BROWSER_SKILL_NAME = 'browser';

export const BROWSER_SKILL_DESCRIPTION =
  'Use the browser portal connected to you in Regente like a user, mainly to test web apps: read the page as numbered items, click, type, submit forms, wait, and check console errors and failed requests with `regente browser`. Use whenever a task involves a web page, a local web app (localhost) or the browser connected to you.';

const CLAUDE = `# Using the browser in Regente

The human connected a browser portal to you (they watch it live). Drive it like a user with
\`regente browser\`. With several browsers connected, put the name first: \`regente browser "<name>" <command>\`.

## The loop
1. \`regente browser open http://localhost:3000\` (any action prints the page) or \`regente browser read\`.
   The page comes as numbered lines: \`[n] "label" kind {tags}\` (kind: button, link, field, checkbox,
   select, tab...; tags: = "value", on/off, disabled, focused, required, → link target).
   Only what is on screen (plus half a screen below) is listed; \`read --all\` lists the whole page.
2. Act by number: \`regente browser click 4\`, \`regente browser type 2 "hello" --enter\`. Every action
   (click, type, key, select, open, back...) waits for the page to settle (navigation, network,
   DOM) and prints the NEW page. NEVER run \`read\` right after an action. "(page unchanged)" means
   the action did nothing visible.
3. Numbers refer to the last page printed; after it changes, use the new numbers.

## Testing
- Lines starting with \`!\` after an action are problems it caused: console errors, uncaught
  exceptions, failed requests (4xx/5xx or network errors) and dialogs (alert/confirm are accepted).
  Report them; \`regente browser console\` and \`regente browser network\` show the history
  (\`--all\` for everything since the page opened).
- \`wait "Welcome" 10\`, \`wait --url /dashboard\` or \`wait --gone "Loading"\` instead of reading in a loop.
- \`eval "document.title"\` for quick checks of state the page does not show.
- \`viewport 390x844\` to test a phone-sized layout; \`viewport reset\` to go back.

## Spend few calls and tokens
- Chain predictable steps in ONE call (only the final page is printed; stops at the first error):
  \`regente browser do 'type 1 "a@b.com"; type 2 "secret123"; click "Sign in"; wait --url /home'\`
- Prefer \`read\` (text) over \`screenshot\` (an image costs far more tokens). Screenshot only to check
  visuals (layout, colors, images); it prints a file path: open that file to see it.
- Add \`--quiet\` to actions whose resulting page you do not need.
- Target by text when you know it: \`click "Sign in"\`. Also: x,y (viewport pixels) or \`css:<selector>\`.

## Commands
read [--all] | click <t> [--right] | dblclick <t> | hover <t> | type <t|-> "text" [--enter] | clear <t>
key enter|tab|escape|backspace|up|down|ctrl+a | select <t> "option" | check <t> | uncheck <t>
upload <t> <file> | download <t|url> | scroll down|up|top|bottom [<t>] | open <url> | back | forward | reload | url
wait "text" [s] | wait --url <part> [s] | wait --gone "text" [s] | console [--all] | network [--all]
eval <js> | viewport <WxH|reset> | screenshot [--full] | do '<cmd>; <cmd>; ...'   (<t> = number, "text", x,y, css:<sel>)

## Tips
- \`type\` clicks the field and REPLACES its content. Custom dropdowns: click to open, then click the option.
- Only http(s) pages open. Permission prompts (camera, location...) are blocked.
- Files (PDF, CSV...): \`download <t|url>\` clicks the link and waits; it prints where the file was saved.
  The first download of a browser asks the human for a folder; then \`regente folder\` lists and reads it.
- Never type real passwords or personal data unless the human gave them to you for this task.
- When done, say what you tested, what worked and what failed (with the \`!\` problems you saw).`;

const PROFILES: Record<string, string> = { claude: CLAUDE };

export function browserGuide(model?: string | null): string {
  return PROFILES[androidProfile(model)] ?? CLAUDE;
}

/** Aviso curto ao ligar um navegador a um agente (entra no próximo prompt dele). */
export function browserConnectedNotice(names: string[]): string {
  const list = names.map((n) => `"${n}"`).join(', ');
  return `Regente: the browser ${list} is now connected to you. To use it, run \`regente browser <command>\` (load the regente:browser skill first, or run \`regente browser guide\`).`;
}
