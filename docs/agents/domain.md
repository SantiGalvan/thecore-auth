# Domain Docs

How the engineering skills should consume this repo's domain documentation when exploring the codebase.

## Before exploring, read these

- **`CONTEXT.md`** at the repo root.
- **`docs/en/adr/`** — read ADRs (English, primary) that touch the area you're about to work in. Each ADR has an Italian translation at the matching path under `docs/it/adr/` (no Spanish — ADRs are internal engineering docs, see AGENTS.md §4).

This is a single-context repo (one npm package, `thecore-auth`) — there is no `CONTEXT-MAP.md` and no per-context `CONTEXT.md` files to check.

If `CONTEXT.md` or an ADR for the area doesn't exist yet, **proceed silently**. Don't flag their absence; don't suggest creating them upfront. The `/domain-modeling` skill (reached via `/grill-with-docs` and `/improve-codebase-architecture`) creates them lazily when terms or decisions actually get resolved. When it does, follow AGENTS.md §6: commit the ADR and its Italian translation in the same PR as the change that motivated it.

## File structure

```
/
├── CONTEXT.md                      ← not yet created; created lazily by /domain-modeling
├── docs/
│   ├── en/adr/                     ← ADRs, English (primary)
│   │   └── NNNN-<kebab-title>.md
│   └── it/adr/                     ← Italian translation, same filenames
└── src/
```

## Use the glossary's vocabulary

When your output names a domain concept (in an issue title, a refactor proposal, a hypothesis, a test name), use the term as defined in `CONTEXT.md`. Don't drift to synonyms the glossary explicitly avoids.

If the concept you need isn't in the glossary yet, that's a signal — either you're inventing language the project doesn't use (reconsider) or there's a real gap (note it for `/domain-modeling`).

## Flag ADR conflicts

If your output contradicts an existing ADR, surface it explicitly rather than silently overriding:

> _Contradicts ADR-0007 (event-sourced orders) — but worth reopening because…_
