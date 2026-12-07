# TVTube

TV aberta feita de vídeos do YouTube: canais que passam vídeos 24h por dia, em
ordem aleatória, e todo mundo que liga vê a mesma coisa ao mesmo tempo.

Primeiro canal: **1 · Manual do Mundo** (`@manualdomundo`).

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

O catálogo versionado hoje é uma **semente com só os ~24 vídeos mais
recentes**. Para puxar o canal inteiro:

1. Crie uma chave da YouTube Data API v3 no Google Cloud Console.
2. Copie `.env.example` para `.env` e preencha `YOUTUBE_API_KEY`.
3. `npm run catalog`

O script ignora vídeos sem permissão de embed, privados, lives e bloqueados
no Brasil. Custa ~2 unidades de cota a cada 50 vídeos (cota diária grátis:
10.000).

## Atalhos

`M` som · `G` programação · `F` tela cheia · `↑/↓` ou `Channel+/−` troca de
canal · `Enter` ativa o som. Funcionam com controle remoto de smart TV.

## Contribuindo

O projeto segue Git Flow (`main` ← `release/*` ← `develop` ← `feature/*`, e `hotfix/*` a partir de `main`). Detalhes em [CONTRIBUTING.md](CONTRIBUTING.md).

## Próximos passos

- Rodar `npm run catalog` periodicamente (ex.: GitHub Action diária) e
  publicar o site estático (Vercel, Netlify, Cloudflare Pages).
- Novos canais: adicionar em `packages/core/src/channels.ts`.
- Apps: Expo/React Native (celular e Android TV/Fire TV) usando
  `@tvtube/core` e `react-native-youtube-iframe`; Tizen/webOS podem
  empacotar o próprio site.
