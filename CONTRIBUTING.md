# Fluxo de trabalho (Git Flow)

## Branches permanentes

| Branch    | Papel                                                        |
|-----------|--------------------------------------------------------------|
| `main`    | Produção. Só recebe merges de `release/*` e `hotfix/*`. Cada merge vira uma tag `vX.Y.Z`. |
| `develop` | Integração. Base de todo trabalho novo.                      |

A branch `dados` é especial: guarda só catálogos e grades, é escrita pelo
GitHub Actions todo dia às ~21h e **não** faz parte do Git Flow (não sai nem
volta para nenhuma outra branch).

## Branches temporárias

| Tipo        | Sai de    | Volta para           | Nome                       |
|-------------|-----------|----------------------|----------------------------|
| Feature     | `develop` | `develop`            | `feature/<descricao-curta>` |
| Release     | `develop` | `main` **e** `develop` | `release/X.Y.Z`          |
| Hotfix      | `main`    | `main` **e** `develop` | `hotfix/X.Y.Z`           |

## Passo a passo

**Feature**
```sh
git switch develop && git pull
git switch -c feature/novo-canal
# ...commits...
git switch develop && git merge --no-ff feature/novo-canal
git branch -d feature/novo-canal
```

**Release**
```sh
git switch -c release/0.2.0 develop
# só ajustes finais: versão no package.json, changelog, correções pequenas
git switch main && git merge --no-ff release/0.2.0 && git tag -a v0.2.0 -m "v0.2.0"
git switch develop && git merge --no-ff release/0.2.0
git branch -d release/0.2.0
```

**Hotfix**
```sh
git switch -c hotfix/0.2.1 main
# ...correção + versão...
git switch main && git merge --no-ff hotfix/0.2.1 && git tag -a v0.2.1 -m "v0.2.1"
git switch develop && git merge --no-ff hotfix/0.2.1
git branch -d hotfix/0.2.1
```

## Convenções

- Merges sempre com `--no-ff`, para o histórico mostrar cada feature/release.
- Versionamento semântico: `MAJOR.MINOR.PATCH` (feature → MINOR, hotfix → PATCH).
- Mensagens de commit no formato `tipo: descrição` (`feat`, `fix`, `chore`, `docs`, `refactor`, `test`).
- Antes de abrir merge para `develop`: `npm test` e `npm run typecheck` passando.
