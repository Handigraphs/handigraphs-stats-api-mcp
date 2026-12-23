# MCP 0.6.0 release preparation

Claude Code on Windows is the sole writer on `codex/release-0.6.0`, from `2dbe1560`.

- **Why 0.6.0:** lead, injury and filter-option field names changed since 0.5.0.
- **Changes:** package, lockfile, source version, all four plugin manifests, both Claude
  marketplace entries, Desktop manifest, changelog, README, release guide and tests.
- **One fix found here:** the server instructions told every agent to check a bet with
  `get_player_prop_evidence`, but only the hosted server has that tool. The local server
  now says to use `query_stats` and that it can't check the exact line or price. The
  hosted instructions and tool list are unchanged, so the catalog stays `stop-signals-v1`.
- **Skill:** `check-this-bet` asks for `game_logs` in its first call.
- **Hosted production:** runs the accepted `439f8d58`, deployed from `2dbe1560` on
  2026-12-23 UTC. It keeps reporting 0.5.0 until its next accepted deploy.

## Merging and publishing

Both need the owner's explicit approval, separately.

- **Merging** releases the plugin update, because Codex and Claude Code read the
  marketplace from `main`. It also redeploys the hosted sandbox as 0.6.0.
- **Publishing** is the `v0.6.0` GitHub release on the merged commit. It sends 0.6.0 to
  npm and attaches the Desktop extension. The local plugin starts the latest npm version,
  so publish soon after merging. Change the changelog date if it isn't 2026-12-22.
- **Afterwards:** the app names the published version in its OpenAPI source and agent
  guides. Update those in the app repository.

## Checks

Node 22 on Windows: 260 tests (258 passed, 2 platform skips), production audit, typecheck,
build, pack, distributions and MCPB. The built local server reports 0.6.0, lists 30 tools
and doesn't mention the hosted-only tool. A new test checks that every tool named in the
instructions exists on that server. Two "bad version" test cases were tied to the old
numbers and are now relative to the current version. The audit lists one low-severity
`hono` advisory about AWS Lambda adapters, which this server doesn't use.

## Draft release notes

**Faster answers from your agent.**

- "Anything good tonight?" takes one call instead of many. When there are no leads, your
  agent says why instead of searching for some.
- The tool list your agent loads with every message is about half its old size, with the
  same tools.
- Leads, injury reports and filter options are much shorter.
- A mistyped input or bad rule is refused right away, with the field to fix.

Lead, injury and filter-option field names changed. If you wrote a script that reads
those answers, check it first. Checking one bet at its price needs the hosted connection.
Restart or reconnect your client if it still shows the older tool list.
