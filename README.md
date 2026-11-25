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
```

O TypeScript roda direto no Node 24 (remoção de tipos nativa), sem passo de build em desenvolvimento. Por isso:
- imports relativos usam a extensão `.ts`;
- só é permitida sintaxe apagável (`erasableSyntaxOnly`: nada de `enum` ou `namespace`).

Os executáveis distribuídos (daemon, `regente.exe`, app) serão empacotados com bundler nas tarefas 8 e 10.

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
