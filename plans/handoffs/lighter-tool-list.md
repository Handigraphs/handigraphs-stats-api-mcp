# Lighter tool list and shorter answers

An agent loads the whole tool list with every message, and three answers carried far more than
any skill uses. The owner approved these trims on 2026-12-22. No tool is added, merged or removed.

- **Branch:** `codex/lighter-tool-list`, stacked on `codex/leads-and-check-skills` at `6dba364`.
  One writer: Claude Code on Windows.
- **Runtime:** changed. `src/` is hosted code, so this needs a sandbox deploy, the owner's test,
  a new acceptance record and the owner's production approval.
- **Versions:** package, server and Desktop extension stay at 0.5.0 here. A later release change
  bumps them. The catalog revision is `lighter-tools-v1`.
- **REST API:** unchanged. The adapter shortens an answer after its existing checks pass.

## What changed

1. `src/schemas.ts`: dates and UUIDs publish a `format` instead of a long pattern. The check is the same.
2. `ruleReference` in `src/agent-read.ts`: only `validate_filter` publishes every criterion option.
   It was copied into six tools, seven times. The others publish a small outline. Every action
   still checks the full strict schema before any request, and a bad input is a 400 that names the field.
3. `src/answer-compact.ts`: shorter ranked slate (`nhl-slate-brief-v4` only), all-games injury page
   (`nhl-injury-slate-v1` only) and filter options. Unknown fields pass through. If an injury page
   or unit list does not join up, the full original is returned.
4. Shorter tool descriptions. `tests/tool-list.test.ts` caps the list at 34,000 bytes.

## Size (approximate tokens, real 2026-12-22 answers)

| What an agent reads | Before | After |
|---|---|---|
| Tool list, every message | 15,696 | 7,539 |
| Five slate leads | 4,364 | 2,420 |
| Eight slate leads | 6,349 | 3,533 |
| Injuries, all 11 games and 72 players | 8,484 | 3,675 |
| Filter options, NHL skaters | 4,883 | 1,202 |
| Filter options, MLB batters | 4,003 | 1,638 |

## Clients to update with this change

`scripts/audit-agent-sandbox.mjs` reads `unavailable_tools` instead of `operations`.
`docs/acceptance/browser-oauth.mjs` builds its evidence selector from the lead and counts players,
because leads no longer carry `evidence` or `candidate_id`. Neither script was run here.

## Checks

Full validation profile passed on Windows: 251 tests, 249 pass, 2 skipped. In dry runs over 53
member messages a small model chose the right tools for 51 and a mid-size model for 53. The two
misses were extra reads. The live API accepted two rules a model wrote from the shorter options.

## Remaining

Merging to `main` deploys the hosted sandbox, so it needs the owner's explicit approval. Merge
the skills change first. Not tested yet: a real client connected to a server running this code.
