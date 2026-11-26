# Regente

Hub local de agentes de IA de código (Claude Code, Codex, OpenCode, qualquer CLI). Cada agente roda num terminal real, os agentes conversam por mensagens com resposta correlacionada, e você administra tudo num só lugar.

- Plano completo: [PLANO.md](PLANO.md)
- Decisões de arquitetura: [docs/adr](docs/adr/README.md)

## Requisitos

- Node.js 24+
- pnpm 12. Ative uma vez com `corepack enable pnpm` (pode pedir terminal de administrador no Windows) ou rode tudo com o prefixo `corepack pnpm`.

## Comandos

```powershell
pnpm install
pnpm check        # lint + typecheck + testes + smoke
pnpm test:watch
node packages/cli/src/main.ts --version
pnpm build:cli    # gera dist/cli/regente.exe (executável único do Node)
pnpm desktop      # monta e abre a janela (monta a CLI antes, se faltar)
```

Teste com o Claude Code de verdade (usa a sua conta, com o modelo Haiku; não roda no CI):

```powershell
pnpm build:cli
$env:REGENTE_REAL_CLAUDE=1; pnpm vitest run packages/cli/src/claude.real.test.ts
```

O TypeScript roda direto no Node 24 (remoção de tipos nativa), sem passo de build em desenvolvimento. Por isso:
- imports relativos usam a extensão `.ts`;
- só é permitida sintaxe apagável (`erasableSyntaxOnly`: nada de `enum` ou `namespace`).

O `regente.exe` é um executável único do Node (SEA): o esbuild junta a CLI e o postject a injeta numa cópia do `node`. O app é montado em `apps/desktop/out/` (`pnpm build:desktop`); o instalador e a assinatura ficam para o M5.

## A janela

```powershell
pnpm desktop        # agentes: Claude Code (se o claude estiver instalado) e Terminal
pnpm desktop:demo   # idem, mais um agente simulado que responde na hora
```

Dê um nome ao agente, escolha o tipo (e a pasta de trabalho, para o Claude Code) e clique em Adicionar. Cada agente ganha um terminal na grade, com o contorno na cor do estado:

| Cor | Estado |
|---|---|
| verde | ocioso |
| azul | trabalhando |
| âmbar | precisa de você |
| vermelho | bloqueado |
| roxo | incerto |
| cinza | iniciando ou encerrado |

À direita ficam as mensagens entre os agentes e as suas. Use o campo de baixo para perguntar (`Ctrl+Enter`) ou avisar um agente.

A janela sobe o daemon com o próprio binário do Electron e o encerra ao fechar, junto com os agentes. Se já houver um daemon no ar na mesma raiz, ela se liga a ele. Os dados ficam em `~/.regente`; para usar outra pasta, defina `REGENTE_HOME`.

Testes da janela (Playwright + Electron):

```powershell
pnpm test:e2e
$env:REGENTE_REAL_CLAUDE=1; pnpm test:e2e   # inclui o M1 com o Claude Code de verdade (sua conta, Haiku)
```

## Experimentar só a CLI

Um daemon de demonstração sobe com dois agentes simulados, sem janela:

```powershell
pnpm build:cli
node scripts/demo-daemon.ts
```

Em outro terminal:

```powershell
dist/cli/regente.exe list
dist/cli/regente.exe ask Dev "rode os testes"
dist/cli/regente.exe ask Revisor "revise o PR" --timeout 2s
```

O Dev responde na hora; o Revisor demora uns 8 s, então o segundo `ask` sai com código 3 e mostra o comando `regente wait` para pegar a resposta depois. Os dados ficam em `~/.regente` (troque com `--root <pasta>`).

## Estrutura

```
apps/desktop        app Electron (UI)
packages/protocol   tipos e schemas do protocolo (fonte única)
packages/daemon     regented: PTYs, espelho de tela, estados, barramento
packages/cli        CLI regente
packages/adapters   adaptadores por CLI de agente
packages/skills     templates da skill do Regente
packages/storage    ~/.regente em JSON/JSONL/Markdown
packages/testkit    fakeagent e harness de testes
docs/adr            registros de decisão
```
