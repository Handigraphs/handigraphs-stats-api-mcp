---
name: query-handigraphs-stats
description: Look up MLB and NHL stats, splits, rankings, game odds, starting goalies, injuries and GameCenter write-ups on Handigraphs. Not for tonight's prop leads or checking a bet.
---

# Query Handigraphs Stats

## Connection

Use this plugin's local `handigraphs-stats` server. Never switch to a different
connection or account without the user's choice. Never ask for or repeat a Stats API key in chat.
If the local server is not configured, invoke the bundled
`setup-handigraphs-stats-api` skill and follow its platform-specific masked setup
workflow. Do not accept the key as a tool argument or automate entry into the
setup window. Local keys and hosted grants are separate; revoking a hosted
connection does not rotate or revoke a local key.

## Shared business workflow

Answer stat questions and game facts. Everything here is read only.

## Pick one route

| The member wants | Use |
|---|---|
| Team market screens or prop leads | `tonights-leads` skill |
| One team bet, player prop or price comparison | `check-this-bet` skill |
| Their Track results | `review-my-week` skill |
| NHL players or teams that fit several conditions, saved filters, tests, bookmarked or published shots | `research-handigraphs-filters` skill |
| A stat, ranking or team comparison | `query_stats` |
| Stored game odds only | `get_game_odds` |
| Tonight's starting goalies | `get_goalie_status` |
| Injuries | `get_injury_updates` |
| A GameCenter write-up | `list_gamecenter_games`, then `get_gamecenter_packet` with `format="compact"` |

Take one route and stop when the question is answered. If a tool here is missing,
ask the member to refresh or reconnect the same connection.

## Query stats

1. Call `describe_resource` once per resource, unless you already have its metric
   and split names. Use `list_resources` only when the sport or resource is unclear.
   If a sport is absent, say that it isn't available on this connection.
2. Call `query_stats` with one resource, one split and only the metrics you need.
3. For more rows, pass the returned cursor with the same filters and sort.

- Use the names and units that discovery returns, never guesses. A 20% share is
  usually `0.20`.
- Numeric filters take `eq`, `ne`, `gt`, `gte`, `lt` or `lte`, up to five.
- NHL accepts an eight-digit `season` such as `20262027`. Leave it out for the
  current default. Never fill a gap with another season.
- Ranks in `matchup` count 1 as most allowed.

## Answer

- Give the split, the sample and `data_as_of` with the figures.
- Mark small samples. Leave missing values missing.
- A hit rate describes past games. It is not the chance of winning.
- Not listed as injured is not medical clearance. Stored prices are not live.
- On `429` or `503`, report it and wait as told. Don't retry on your own.
