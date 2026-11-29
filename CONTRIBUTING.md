# Contributing

This is a solo hackathon project. These rules keep the history readable for anyone who inspects the repository.

## Branches

- `main` is always runnable. Clone it and the README steps work.
- Work happens on short-lived branches named `<type>/<short-description>`, for example `feat/lockfile-ingest` or `fix/path-query-order`.
- Branches merge into `main` through a pull request with **squash merge**, so `main` has one commit per change.
- Merged branches are deleted. Force pushes to `main` are blocked.

## Commit messages

Commits follow [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/), the same style the Relate repository uses.

```
<type>(<scope>): <subject>
```

| Type | Use for |
|---|---|
| `feat` | A new capability |
| `fix` | A bug fix |
| `docs` | README and other documentation |
| `refactor` | A code change that keeps behavior the same |
| `test` | Tests |
| `perf` | A performance improvement |
| `build` | Dependencies and packaging |
| `ci` | GitHub Actions and automation |
| `chore` | Repository upkeep, including rebuilding the store in `data/` |

- The scope is optional and lowercase: `graph`, `ingest`, `query`, `cli`, `mcp`, `data`, `readme`.
- The subject is imperative, starts lowercase, has no trailing period, and is at most 72 characters.
- Commits made with substantial AI assistance carry a `Co-Authored-By` trailer.

Examples:

```
feat(ingest): load lockfile packages into the graph
fix(query): return shortest exposure path first
chore(data): rebuild the persistent store
```

## Local setup

Enable the commit message check and the message template once per clone:

```
git config core.hooksPath .githooks
git config commit.template .gitmessage
```

## What is never committed

- API keys and other secrets. Use `.env`, which is ignored. Document the variable names in `.env.example`.

## What is always committed

- The persistent Relate store under `data/`. Judges inspect it directly.
