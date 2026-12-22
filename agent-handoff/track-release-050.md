# MCP 0.5.0 release preparation

Claude Code on Windows is the sole writer on `codex/release-0.5.0`, from `2616838a`.

- **Changes:** package, lockfile, source version, plugins, marketplace, Desktop
  manifest, changelog, release guide and tests. No tool behavior changes.
- **Hold:** do not merge before the hosted production deploy of `2616838a` is live.
  The bump changes `src/version.ts`, so merging it first would no longer match the
  accepted runtime and production preflight would refuse.
- **After merging:** the hosted sandbox redeploys as 0.5.0. Hosted production keeps
  reporting 0.4.0 until its next accepted deploy. Its Track tools are the same.
- **Publishing:** needs the owner's explicit approval. Create the v0.5.0 GitHub
  release on the merged commit, then verify npm and the Desktop extension.
- **App follow-up after publishing:** the app names the published version in its
  OpenAPI source and agent guides. Update those in the app repository.

## Checks

Node 22 on Windows: 240 tests (238 passed, 2 platform skips), production audit,
typecheck, build, pack, distributions and MCPB. The built server reports 0.5.0 and
lists 30 tools. Three snapshot hashes changed because those manifests carry the
version and description; no other field in them changed. CI has not run yet.

## Draft release notes

**Ask your agent about your Track results.**

- "How are my tracked rules doing?" gives each rule's record, the win rate its
  prices needed and its units.
- "What changed in this rule?" shows results for each version of the rule.
- "Which picks lost this week?" lists the picks and bets behind the numbers.

These tools only read. Your agent can't start or stop tracking or record a bet.
Refresh or reconnect your client if it still shows the older tool list.
