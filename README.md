# TVTube

TV aberta feita de vídeos do YouTube: canais que passam vídeos 24h por dia, em
ordem aleatória, e todo mundo que liga vê a mesma coisa ao mesmo tempo.

Canais:

| Nº | Canal | YouTube |
|----|-------|---------|
| 1 | Manual do Mundo | `@manualdomundo` |
| 2 | Mundo Sem Fim | `@MundoSemFim` |
| 3 | Jovem Nerd | `@JovemNerd` |

## Como funciona

- **Grade determinística, sem servidor.** Cada dia de transmissão (00:00–24:00,
  horário de Brasília) tem uma grade gerada a partir de uma semente
  (`canal + dia`). Qualquer dispositivo calcula a mesma grade, então todos
  estão no mesmo vídeo e no mesmo segundo.
- **Aleatório com prioridade para vídeos novos.** Sorteio ponderado sem
  repetição no dia; o peso cai pela metade a cada `halfLifeDays` (365) de
  idade, com um piso (`minWeight`) para que os vídeos antigos também passem.
- **Grade estável.** Vídeos publicados durante o dia só entram no dia
  seguinte, e cada vídeo tem sua própria semente: atualizar o catálogo não
  muda o que está no ar.
- **Ao vivo de verdade.** Não dá para pausar nem pular; se o player atrasar
  mais de 6 s, ele volta para o ponto "ao vivo". O relógio do aparelho é
  corrigido pelo cabeçalho `Date` do servidor.

## Estrutura

```
packages/core   Lógica pura em TypeScript (canais, grade, PRNG). Sem DOM:
                reaproveitável no site, em React Native e em apps de TV.
apps/web        Site (Vite + React) com o player do YouTube (IFrame API).
apps/web/public/catalog/<canal>.json
                Catálogo de vídeos de cada canal; servido como arquivo
                estático, também funciona como "API" para os futuros apps.
scripts/fetch-catalog.ts
                Atualiza os catálogos pela YouTube Data API v3.
```

## Rodando

```sh
npm install
npm run dev          # http://localhost:5173
npm test             # testes da grade
npm run build        # gera apps/web/dist (site estático)
```

### Atualizar o catálogo

Os catálogos versionados hoje são **sementes com só os ~25 vídeos mais
recentes** de cada canal. Para puxar os canais inteiros:

1. Crie uma chave da YouTube Data API v3 no Google Cloud Console.
2. Copie `.env.example` para `.env` e preencha `YOUTUBE_API_KEY`.
3. `npm run catalog`

O script ignora vídeos sem permissão de embed, privados, lives e bloqueados
no Brasil. Custa ~2 unidades de cota a cada 50 vídeos (cota diária grátis:
10.000).

## CI e deploy (GitHub Actions)

- **CI** (`.github/workflows/ci.yml`): todo PR para `main` ou `develop` roda
  typecheck, testes e build. Use como check obrigatório nas regras de branch.
- **Deploy** (`.github/workflows/deploy.yml`): todo push em `main` (merge de
  `release/*` ou `hotfix/*`) roda o CI e publica no GitHub Pages, em
  `https://rafabandoni.github.io/tvtube/`. Também pode ser disparado à mão na
  aba Actions.

Para testar localmente como no Pages: `npm run build` com
`BASE_PATH=/tvtube/` e `npm run preview -- --base /tvtube/`.

## Atalhos

`M` som · `C` legendas · `S` configurações · `G` programação · `L` canais ·
`F` tela cheia · `1`–`9` vai direto ao canal · `↑/↓` ou `Channel+/−` troca de
canal · `Enter` ativa o som. No celular, deslize para cima/baixo para zapear.

## Configurações do espectador

Na engrenagem (ou `S`): legendas desligadas (padrão), no idioma original do
canal ou traduzidas automaticamente pelo YouTube (~150 idiomas), e o tamanho
da legenda. Fica salvo no navegador (`localStorage`). O modelo das
preferências está em `packages/core/src/settings.ts`, para os apps usarem o
mesmo formato. Funcionam com controle remoto de smart TV.

## Contribuindo

O projeto segue Git Flow (`main` ← `release/*` ← `develop` ← `feature/*`, e `hotfix/*` a partir de `main`). Detalhes em [CONTRIBUTING.md](CONTRIBUTING.md).
Instruções para sessões do Claude Code ficam em [CLAUDE.md](CLAUDE.md).

## Próximos passos

- Rodar `npm run catalog` periodicamente (ex.: GitHub Action diária).
- Novos canais: adicionar em `packages/core/src/channels.ts` e rodar
  `npm run catalog -- <id-do-canal>`.
- Apps: Expo/React Native (celular e Android TV/Fire TV) usando
  `@tvtube/core` e `react-native-youtube-iframe`; Tizen/webOS podem
  empacotar o próprio site.
