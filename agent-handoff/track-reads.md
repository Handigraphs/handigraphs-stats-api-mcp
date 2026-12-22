# Track reads

Second half of the app's "agent reads Track" step. The API half is REST 1.33.0
(`plans/handoffs/agent-track-read.md` in the private app repository).

- **Branch:** `codex/track-read-tools` from `8964dac`. One writer: Claude Code on Windows.
- **Adds:** `list_tracked_rules`, `get_tracked_rule` and `list_tracked_entries` on
  both transports, in `src/track.ts`. Three operations are pinned in
  `src/discovery.ts`. Catalog revision `track-reads-v1`; 30 shared tools.
- **Behavior:** read only, `stats:read`, no caching. Figures pass through
  unchanged. A response for another rule, period, sport or selection is refused.
- **Guides:** README, changelog and a short section in both copies of
  `research-handigraphs-filters`.
- **Versions:** package and plugins stay at 0.4.0. The release PR bumps them.

## Checks

- Full `mcp` validation profile passed on Windows. Tests cover both transports,
  bad input, redirected operations, mismatched responses and refused access.
- The built server read real sandbox data through the app's own Track routes on
  loopback in read-only transactions: 27 rules, 1,240 entries, and all 28 stored
  rule versions accepted by `validate_filter`. No key was used.
- Live sandbox discovery advertises the three operations.
- Not run: a call with a real key or OAuth connection.

## Remaining

1. Merge, then sandbox acceptance with a real connection.
2. Production needs the app's web deploy first, including the connection screen
   wording that names Track results. A hosted deploy needs a new owner acceptance.
3. A package release (npm, plugins, Desktop) with the version bump.
4. The separate "review my week" skill.

Each of these needs the owner's approval.
