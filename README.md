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
```

Teste com o Claude Code de verdade (usa a sua conta, com o modelo Haiku; não roda no CI):

```powershell
pnpm build:cli
$env:REGENTE_REAL_CLAUDE=1; pnpm vitest run packages/cli/src/claude.real.test.ts
```

O TypeScript roda direto no Node 24 (remoção de tipos nativa), sem passo de build em desenvolvimento. Por isso:
- imports relativos usam a extensão `.ts`;
- só é permitida sintaxe apagável (`erasableSyntaxOnly`: nada de `enum` ou `namespace`).

O `regente.exe` é um executável único do Node (SEA): o esbuild junta a CLI e o postject a injeta numa cópia do `node`. O daemon e o app serão empacotados na tarefa 10.

## Experimentar a CLI

Até a janela existir, um daemon de demonstração sobe com dois agentes simulados:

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
