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

- **Tela inicial.** O site abre num menu com os canais (e o que está no ar
  agora em cada um) e uma explicação rápida, deixando claro que os vídeos são
  só incorporados do YouTube. Escolher um canal já liga o som. Um link direto
  (`/<canal>`) pula o menu; o botão "Início" no painel de canais volta a ele.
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
- **Sem lista de programação.** Como na TV, o espectador não escolhe o que
  vê: só aparece o vídeo atual (com o tempo que falta) e, nos últimos 15
  segundos, um aviso "A seguir" no canto inferior direito com o próximo título
  (`COMING_UP_MS` em `packages/core/src/schedule.ts`).
- **00:00 às 23:59, sem cortar vídeo.** Perto da meia-noite entra o próximo
  vídeo que ainda cabe; se nenhum couber, repete um curto já exibido no dia; o
  que sobrar (segundos ou poucos minutos) vira um **intervalo** com barras de
  cor e contagem regressiva.
- **Grade do dia seguinte às 21h.** Todo dia às ~21h (Brasília) o GitHub
  Actions atualiza os catálogos, congela a grade de amanhã em
  `grade/<canal>/<AAAA-MM-DD>.json` e publica o site. Uma grade publicada
  nunca é reescrita. Se a grade de um dia faltar, o site calcula a partir do
  catálogo (mesmo algoritmo).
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
apps/web/public/grade/<canal>/<data>.json
                Grade congelada de cada dia (gerada, não versionada em
                develop/main: fica na branch `dados`).
scripts/fetch-catalog.ts
                Atualiza os catálogos pela YouTube Data API v3.
scripts/build-grade.ts
                Congela a grade de hoje e de amanhã (`npm run grade`).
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
no Brasil. Há dois modos (regras em `packages/core/src/catalog.ts`):

- **Diário:** busca só os vídeos novos (até achar um que já está no
  catálogo) e soma ao catálogo. ~3 unidades de cota por canal.
- **Completo:** revê todos os vídeos do canal e tira os apagados, privados ou
  sem embed. ~2 unidades a cada 50 vídeos. Roda uma vez por semana por canal
  (cada canal num dia da semana, pelo número), quando o canal ainda não tem
  catálogo, ou à mão com `npm run catalog -- --completo [id-do-canal]`.

A cota diária grátis é de 10.000 unidades; o script mostra quanto gastou.

## CI e deploy (GitHub Actions)

- **CI** (`.github/workflows/ci.yml`): todo PR para `main` ou `develop` roda
  typecheck, testes e build. Use como check obrigatório nas regras de branch.
- **Deploy** (`.github/workflows/deploy.yml`): publica no GitHub Pages, em
  `https://rafabandoni.github.io/tvtube/`:
  - todo push em `main` (merge de `release/*` ou `hotfix/*`);
  - **todo dia às ~21h (Brasília)**: atualiza os catálogos (se o Secret
    `YOUTUBE_API_KEY` existir), gera a grade de amanhã e publica;
  - à mão, na aba Actions → Deploy → "Run workflow" (também atualiza).

  Catálogos e grades ficam na branch **`dados`** (só dados, sem código),
  escrita apenas pelo robô do Actions. Não abra PR nem faça merge dela.

Para testar localmente como no Pages: `npm run build` com
`BASE_PATH=/tvtube/` e `npm run preview -- --base /tvtube/`.

## Atalhos

`M` som · `C` legendas · `S` configurações · `L` canais ·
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

- Novos canais: adicionar em `packages/core/src/channels.ts` e rodar
  `npm run catalog -- <id-do-canal>`.
- Apps: Expo/React Native (celular e Android TV/Fire TV) usando
  `@tvtube/core` e `react-native-youtube-iframe`; Tizen/webOS podem
  empacotar o próprio site.
