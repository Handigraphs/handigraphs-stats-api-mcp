# Tonight's leads and check this bet skills

Two of the four job skills in the app's `nhl_test_agent_depth` brief, approved 2026-12-22 on
the condition that the MCP does not get heavier or harder for agents to choose from.

- **Branch:** `codex/leads-and-check-skills` from `b786961`. One writer: Claude Code on Windows.
- **Adds:** `tonights-leads` (one slate call) and `check-this-bet` (two or three calls) in both
  plugins, each under 500 words. No new tools.
- **Removes:** prop, slate and version history guidance from `query-handigraphs-stats`, which is
  now a route table plus stat queries. It held two different routes for "tonight's plays".
  `research-handigraphs-filters` points to the one Connection section instead of repeating it, and
  its body is cut from 1,378 to about 850 words. Saving, budget, polling and retry rules stay.
- **Versions:** plugins go to 0.5.2. The package, server and Desktop extension stay at 0.5.0.
- **Runtime:** unchanged. Every edited path is distribution-only, so hosted production needs no
  new acceptance for this change.

## Size (approximate tokens)

| What an agent reads | Before | After |
|---|---|---|
| Skill names and descriptions, always | 207 | 273 |
| Skill opened for tonight's props | 2,831 | about 730 |
| Skill opened to check one bet | 2,831 | about 800 |
| Skill opened for a stat | 2,831 | about 850 |
| Skill opened for filters and tests | 2,268 | about 1,230 |

## Trials

Dry runs used 26 clear and 22 vague member messages, written before these skills. A small and a
mid-size model each chose tools from the full list. Results are in the pull request. One run per
setup, so small differences are noise.

Live read-only trials on 2026-12-22 led to these fixes: send `markets` when a stat is named,
mention only flagged injuries, pass the game ID to the goalie check, and count the ten-game
minimum over the season.

## Later, not in this change

The server's tool list repeats the rule format, and three answers carry more than agents use.
Both are on `codex/lighter-tool-list`, which starts from this branch.

## Remaining

Merging to `main` publishes the plugins, so it needs the owner's explicit approval.
