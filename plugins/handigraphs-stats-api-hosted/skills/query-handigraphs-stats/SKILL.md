---
name: query-handigraphs-stats
description: Use the Handigraphs Stats API MCP tools for ATP and WTA Tennis stats and matchups, MLB player statistics and NHL prop research, including tonight's shots-on-goal candidates, matchup ranks, recent game logs, exact-line hit rates and sportsbook quotes. Also use for metric/split discovery, filtered rankings and sample interpretation.
---

# Query Handigraphs Stats

## Connection

This plugin connects to the hosted Handigraphs MCP server at
`https://mcp.handigraphs.com/mcp`, available to eligible Handigraphs All Access members.
Use only this plugin's `handigraphs-stats-hosted` connection;
never silently switch connections, identities or local credentials following
an OAuth failure.

Sign in through the client's browser OAuth flow as the intended Handigraphs
account. Never ask for, accept or repeat an API key, website JWT, access/refresh
token or service secret in chat, tool arguments, headers or configuration.
No local key setup helpers are included. The client discovers public registration
and authorization metadata; do not ask users to register a confidential client.

`stats:read` is required; `filters:write` and `research:run` are independent opt-in
consent choices. A connection grants only approved scopes and current eligibility,
Terms, rollout and worker policy still apply. For 401 or revoked/expired consent,
use the client's reconnect/login flow. For missing scopes, explain the denial;
the owner can revoke the app at `/account/api` and reconnect with explicit consent.
Never approve broader scopes automatically. A lapsed account can still inspect
and revoke connections. Do not fall back to an API key or another account to
bypass policy, quotas, errors or an unavailable worker. Switching to local is a
separate user choice; the existing local installation and keys remain supported.

## NHL prop research

For requests such as "who are the best shots on goal candidates tonight", use
the hosted read-only evidence workflow. Its market support and availability come
from `describe_resource`'s `prop_evidence` descriptor. Other NHL skater markets
and goalie saves follow the same shortlist workflow.

1. Discover the NHL resource once when its contract is unknown. For SOG screen
   `query_stats` with `sport=nhl`, `resource=skaters`, `day=today`, `split=L10`,
   `metrics=[sog_per_game,icf_per_game,games_played]`, `sort=-sog_per_game`,
   `matchup_market=shots`, `matchup_window=sea`, `page_size=12`, `prop_screen=true`,
   and compact output. Shared rank metadata is returned once in `meta.matchup_basis`.
2. Compare recent SOG and attempts volume, actual sample sizes, and the opponent's
   season SOG-allowed rank plus `context.matchup.attempts` rank. Rank 1 means most
   allowed. Preserve unavailable ranks and current-season context. Select three
   to five IDs from the screen. For a named player whose ID is known, start at
   the evidence call.
3. Call `get_player_prop_evidence` once with that market and those IDs. For full
   prop research request `sections=[hit_rates,odds,matchup,opponent_recent]` when
   `prop_evidence.sections` lists the last two, otherwise
   `sections=[hit_rates,game_logs,odds]`. `matchup` is the opponent's season rank
   for the market; send `side=under` for an under so rank 1 means least allowed.
   `opponent_recent` is how the player's position group did against tonight's
   opponent at that line over its last ten games. Add `game_logs` when the user
   wants the games; all five sections with both sides and season results were verified for three
   players; four can exceed the byte cap. Defaults are over,
   recent ten skater games or five goalie starts, and five logs per player.
   Supply an exact user-requested line when present. Otherwise use the site's
   resolved main line. Fixed record markets use their discovered fixed line.
4. Each player has its own line. Compare that exact line's sample and price.
   Report hits/misses/pushes, missing observations and the graded denominator.
   `hit_rate` is a fraction describing historical observations. A price's implied
   probability is its break-even threshold before costs. Explain the evidence
   supporting the shortlist and its limitations.
5. Cite the game/start sample, split, season matchup basis, line, book and
   `fetched_at`. Quotes are the latest ingested prices. They become unavailable
   after 45 minutes or game start. `generated_at` describes the response. Preserve
   missing quotes and per-section source failures. With `line_required`, request
   an explicit line if a hit rate is needed. Requested logs remain available.
6. Keep detailed evidence on the shortlist. Request only the sections needed for
   a narrow follow-up, with at most ten logs per player. A size error requires
   fewer players, logs or sections. Honor 429/503 and Retry-After. Use Gamecenter
   when the user asks for published analysis. Use the filter research skill for
   an explicit historical filter test or save request.

## Shared business workflow

For Tennis singles, check `list_resources` for `tennis`, then use
`describe_resource` for `players` or `matchups`. If Tennis is absent, report
it as unavailable on this connection. If the client lacks an advertised
selector, refresh the same connection before trying a filtered query.
Never drop the requested tour or date to make a query run.

- For ATP hard-court rankings, use `query_stats` with `sport=tennis`,
  `resource=players`, `tour=atp`, `split=52w_hard`, metrics `matches_played`
  and `hold_plus_break_pct`, and `sort=-hold_plus_break_pct`. Use `tour=wta`
  for WTA. Omit the tour only for a combined list. Show the sample size.
- For WTA matchups use `resource=matchups`, `tour=wta` and either `day=today`
  or `day=tomorrow` in Eastern time. For a dated slate, replace `day` with
  `date=YYYY-MM-DD`. The API accepts 2025-01-01 through seven days ahead.
  Compare `hold_minus_opp_break` and `dominance_edge` using a discovered split.
  Keep all selectors unchanged on cursor pages.
- Historical matchups show pre-match stats. Leave missing prices unknown,
  preserve empty slates and distinguish stored moneylines from forecasts.
  Use the stats tools for Tennis. Angles testing and tracking are unavailable.

For broad NHL slate requests, inspect `slate_brief` in fresh resource discovery.
When enabled, start `get_slate_brief` with an explicit Eastern date and sport `nhl`.
For a top N request, use advertised compact_v4 view=shortlist and candidate_limit=N.
It ranks the entire covered eligible pool by season observed-rate minus quoted
break-even before paging, choosing one market per player globally. Read global
rank, pool/unique counts and source_coverage; partial sources still limit the pool.
Shortlist defaults context-light. Flat ordered candidates reference team_contexts
included on that same page, so no prior response is needed to read team facts.
matched_known_entry concerns resolved report entries; overall unknown remains
when identities are unresolved. Neither field establishes medical clearance.
candidate_limit is an upper bound. Check coverage.returned, byte_limited and
remaining; follow next_cursor with unchanged selectors, including any game cap.
When advertised, max_candidates_per_game (1..12) optionally limits the whole
shortlist after global player dedup; default uncapped. rank is selected order;
pool_rank retains uncapped position. This controls concentration, not correlation
or risk, and can return fewer than requested even with a larger uncapped pool.
Research view keeps round-robin browsing and alternative markets. Never describe
five items from partial unranked research pages as the full-pool top five.
It supports today and regular season only. Advertised compact_v3 defaults to
pregame context; follow next_cursor with identical selection controls. Continuations
omit repeated context by default; include_context=false also supports an initial
context-light read. pregame_only=false includes the full slate with scope counts.
Every eligible player-market selection is pageable, with one/player/page. Snapshots
expire180s/eight newer owner snapshots; restart explicitly after expiry/cache loss.
Injury listed/not_listed/unknown is a report match with separate freshness, never
medical clearance. Named teammate flags are facts, not usage-impact estimates.
Shared game/player/statistical-outcome IDs help compare pages/calls, without
correlation estimates or bookmaker settlement equivalence. Retain status_at_read
for started/stale snapshot quotes; refresh source evidence before using a price.
Older APIs retain compact_v2/legacy. V2 and V3 keep odds -250 through +300, at least 8/10 graded
skater games or five goalie starts, recent observed rate at least break-even
plus 10 percentage points and an overlapping season baseline at least break-even
(ten skater games/five starts). V2 selects one side and at most one item/player;
V3 applies that diversity within each page. V4 research retains that order;
shortlist applies the explicit historical season-gap order described above.
These are descriptive research gates, never win probabilities or EV. Do not
loosen price bounds automatically to fill a list. Legacy servers keep their
sample/matchup ordering. Report fewer picks when coverage is insufficient. Game lines
are context; do not turn a statistical watch into a price-edge claim. Follow
exact evidence selectors for detail when the corresponding tool is available.
Keep unknown freshness, missing quotes, mixed books, and starter limitations.
Read named injury alerts before discussing sides. Date-only get_injury_updates
returns slate flags with bounded whole-record paging; follow next_cursor instead
of calling every game. Stale or incomplete team reports never establish clearance.
For custom saves use goalies, day=today, split=season, prop_screen=true,
page_size=12, metrics saves_per_game/games_started/save_pct/gsax_per_60 and
matchup_market=saves, matchup_window=sea. Follow with goalie_saves evidence;
its recent sample is five starts. L60/L120 are minute windows, not recent starts.
Use describe_resource detail=compact (default) for definitions and units;
detail=full includes benchmark diagnostics. Compact tools intentionally use a
single text block; absence of duplicate structuredContent is not a data failure.
get_goalie_status page_size (1..4, default2) is an upper bound. Advertised
adaptive pages preserve whole games and report counts/byte_limited. Follow
next_cursor with the SAME requested page_size; one oversized game can still fail.
Gamecenter format=compact accepts omitted sections or sections=[analysis].
Pass a returned packet game_id unchanged: schedule and publication IDs are both
accepted opaque selectors. Join tools by league_game_id.
When advertised, include_current_offers=true attaches separate stored exact-line,
book, price and ingestion-time annotations to NHL watches. Preserve the published
reasoning and citation dependencies; a current offer is not evidence that its
published rationale evaluated that line. Missing/stale/started prices stay explicit.
Request cited evidence separately; preserve partial/unavailable market reviews.
opponent_recent describes a broad position cohort including low-volume players;
it is optional background, not a similar-player forecast or selection score.
get_game_odds include_price_math=true adds break-even and normalized same-book
paired prices when advertised. Stored started-game prices stay historical context.
If unavailable, use the existing composable tools without switching connections.
`describe_resource.mcp` distinguishes adapter and API capabilities. A client
whose cached schema omits advertised sections must refresh tools or reconnect
the same connection; a merged source change does not update its tool catalog.

Use live discovery instead of guessing resource, metric, split, unit, or filter names.

For NHL Recheck questions, saved filters, Angles tests or research-and-save requests,
use the bundled `research-handigraphs-filters` skill. Its rules and units differ
from the simple numeric query filters below. The agent tools can save account
items and submit research when authorized; ordinary stats queries remain read-only.

## Workflow

1. Call `list_resources` when the sport or resource is uncertain.
2. Call `describe_resource` before a query unless the exact live metric, split, and filter contract is already present in the current conversation.
3. Call `query_stats` with one resource and a focused metric projection. Prefer compact output for comparisons; request standard output when performance tiers or sample qualification matter.
4. Continue pagination only by passing the returned cursor back to `query_stats` with the same filters and sort.
5. State the split, relevant filters, and `data_as_of` value when summarizing results.

## Query rules

- Use canonical units returned by discovery. A proportion such as 20% is normally passed as `0.20`, not `20`.
- Use only `eq`, `ne`, `gt`, `gte`, `lt`, or `lte` for numeric filters, with no more than five filters.
- Keep one split per query. Do not invent historical dates, archive selectors, custom ranges, or unsupported operators.
- When live discovery advertises `season`, NHL accepts an eight-digit ID such as `20262027`. Omit it to preserve the server default; retain the same season when following a cursor. The current slate is unchanged, and missing stats must not be replaced with prior-season or preseason numbers.
- Prefer stable entity IDs for follow-up lookups when the API returns them.
- Keep payloads focused. Request rich stats or full metadata only when benchmark details are necessary.

## Interpretation

- Treat performance tiers as metric-specific classifications, not universal rankings.
- Report low-sample or unqualified rows clearly rather than presenting them as equally reliable.
- Do not replace a null freshness timestamp, metric value, or tier with an estimate.
- Separate the API result from any analysis or recommendation derived from it.

## Errors

- Never expose credentials, authorization headers or private connection details in results or logs.
- Do not automatically retry `429` or `503` responses. Report the safe error code and honor any retry guidance returned by the tool.
- Keep this stats-query workflow read-only. Use the research skill for account
  saves and historical jobs; explicit save intent and confirmed replacements are
  required even when optional permissions are granted.
