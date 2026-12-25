---
name: tonights-leads
description: Find NHL player props or screen team markets, including moneylines, puck lines, game totals and team totals.
---

# Tonight's leads

## Connection

Use only this plugin's `handigraphs-stats-hosted` connection and
never silently switch connections. If sign-in or access fails, follow Connection
in the bundled `query-handigraphs-stats` skill.

## Shared business workflow

Give a short research list. A lead is a place to start, not a bet.
Never pad. If fewer qualify, say why. Never suggest a stake or call a lead
a lock or value. If the member wants to win back losses, say that a bigger bet won't fix a bad run. Flag leads from the same game. A hit rate is not the chance of winning.

## NHL team markets

For team leads, sides, puck lines or totals use one `get_team_market_research`
call with Eastern `date`, `view="slate"` and `limit` if requested. Omit `market`
for all four. A shortlist needs a favorable L10 matchup and positive season Edge at the same price, ordered by season Edge. Both clubs must
clear a game total. The smaller Edge ranks it once.

For custom filters or sorting use `mode="screen"`. For example, both clubs
Over 6 in at least 60% of L10 decisions means `market="game_total"`,
`side="over"`, `line=6`, `total_mode="both"`, `sample="L10"`, `min_hit_rate=0.60`.
Keep pushes separate. Unpriced records can qualify here.

Report coverage, recent and season records, grade, price with book and time
and any disagreements. When no fresh prices exist, label the returned
Matchup Watchlist separately. It has no price, break-even or Edge.
Explain missing grades or points. No qualifiers despite prices is an empty
list. Never fill it with unpriced rows. If team research is unavailable, say so. Stop after the team answer.

## NHL player props

For prop leads or an unspecified “anything good tonight?” call `get_slate_brief`
once with `sport="nhl"`, today's Eastern `date`, `view="shortlist"` and
`candidate_limit` as requested or 5. For a named stat send `markets`.
Use only `skater_shots_on_goal` for shots. Respect `price_min` or `price_max`.

Other markets include `skater_points`, `skater_point_1plus`, `skater_assists`,
`skater_goals`, `skater_anytime_goalscorer`, `skater_blocks`,
`skater_power_play_points`, `skater_power_play_point_1plus` and `goalie_saves`.

For more, pass `next_cursor` with the same arguments. After three minutes
restart with a higher limit up to 12. If missing, reconnect the same server.

Report games left, `coverage.eligible` players and Eastern storage time.
Show player, side, line, price, book, recent and season counts and
`break_even`. Leads rank by season hit rate minus break-even. Show a reason against each lead,
such as a difficult matchup, short sample or steep price. Difficult works
against either side. Mention injury only when `injury.flagged` is true.

Stay under 200 words. Offer to check one lead with `check-this-bet`.
