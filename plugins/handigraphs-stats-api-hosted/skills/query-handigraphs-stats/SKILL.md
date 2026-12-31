---
name: query-handigraphs-stats
description: Look up MLB and NHL stats, splits, rankings, game odds, starting goalies, injuries and GameCenter write-ups on Handigraphs. Not for tonight's prop leads or checking a bet.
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
