---
name: check-this-bet
description: Check one NHL bet or price, or compare two. Use for "Makar over 2.5 shots, thoughts?", "Eichel or Stone?", "is +104 fair" or a side or total.
---

# Check this bet

## Connection

Use only this plugin's `handigraphs-stats-hosted` connection and
never silently switch connections. If sign-in or access fails, follow Connection
in the bundled `query-handigraphs-stats` skill.

## Shared business workflow

Give the case for and against one NHL bet at its price. The member decides.
Never tell the member to bet, how much to stake, or that a bet is value.

## Team bet

For a moneyline, puck line, game total or team total use one
`get_team_market_research` call with `view="evidence"`, Eastern `date`,
`market` and `team`. Include `side` for totals. Keep the exact signed `line`
except on moneylines. Without a point, ask for one if no main line returns.
Send the member's `price_american` only for an exact bet. For Toronto −1.5 at +155,
send `team="TOR"`, `market="puck_line"`, `line=-1.5`, `price_american=155`.
Only Toronto gets that quote.

Show the member's break-even separately from the best fresh book and time.
Without a quote, omit break-even and Edge.
Give recent and season records with pushes, the grade or reason it's missing,
and a point for and against. Compare opposite puck lines, scoring versus allowed
for team totals, or both clubs' records separately for game totals. Edge compares
past results with the price. Don't force a verdict. If unavailable, say so.
Stop here.

## Player prop

1. Find unknown player IDs with `query_stats` using `sport="nhl"`, `resource="skaters"`
   or `"goalies"`, `day="today"`, `team` and one metric.
2. Use `get_player_prop_evidence` with market, ID, exact line, side,
   `include_season=true` and `sections=["hit_rates","odds","matchup","game_logs"]`.
   Compare two players in the same market together. Without a line use the main
   line returned. One evidence call is enough. It includes the last five games.
3. For saves, also call `get_goalie_status` using today's date and the odds
   `game_id` as `league_game_id`. Say first if the goalie isn't listed to start.

Markets include `skater_shots_on_goal`, `skater_points`, `skater_point_1plus`,
`skater_assists`, `skater_goals`, `skater_anytime_goalscorer`, `skater_blocks`,
`skater_power_play_points`, `skater_power_play_point_1plus`, `goalie_saves`.

If the evidence tool is missing, use `query_stats` figures and say that you can't
check the exact prop line or price.

Use the member's price or the returned price. +104 needs 49.0%, −130 needs 56.5%.
Compare season and recent records (ten games or five goalie starts). A small
sample matters and a hit rate is not the chance of winning.
`matchup.tier` already accounts for the side. Difficult hurts even an under.

Answer in under 150 words. Lead with counts and a verdict. Supported if both
clear break-even, Not supported if both fall short, Mixed if they disagree
or are within five points, Can't tell if line or price is missing or season
under ten games. Give the best point for it and a point against it. Compare
prices, book and time, noting missing or stale evidence.
