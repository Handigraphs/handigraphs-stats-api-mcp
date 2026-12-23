---
name: tonights-leads
description: Find tonight's NHL prop leads. Use for "anything good tonight", "best shots plays" or "give me 3 plays".
---

# Tonight's leads

## Connection

Use only this plugin's `handigraphs-stats-hosted` connection and
never silently switch connections. If sign-in or access fails, follow Connection
in the bundled `query-handigraphs-stats` skill.

## Shared business workflow

Give the member a short list of NHL props worth a closer look. A lead is a place
to start, not a bet.

## Read

Make one call: `get_slate_brief` with `sport="nhl"`, today's Eastern `date`,
`view="shortlist"` and `candidate_limit` set to the number they asked for, or 5.
When they name a stat, always send `markets`: "shots props" means only
`skater_shots_on_goal`. Use `price_min` or `price_max` for a price limit.

Markets: `skater_shots_on_goal`, `skater_points`, `skater_point_1plus`,
`skater_assists`, `skater_goals`, `skater_anytime_goalscorer`, `skater_blocks`,
`skater_power_play_points`, `skater_power_play_point_1plus`, `goalie_saves`.

That call already has prices, recent and season records, matchups and injury
flags. Don't call the stats, odds, goalie or injury tools as well. For more leads,
pass `next_cursor` with the same arguments. It expires after three minutes; then
call again with a higher `candidate_limit`, up to 12. If the tool is missing, ask
the member to reconnect.

## Judge

- Leads are ranked by season hit rate minus what the price needs. That is the
  website's Edge, but on the season; the website starts on the last ten games. It
  compares past games with the price. It is not the chance of winning.
- Find the strongest reason against each lead: a difficult matchup, a hot streak
  the season doesn't back up, a small sample, a steep price or an injury.
- `matchup.tier` already accounts for the side: difficult works against this lead,
  even an under. Mention an injury only when `injury.flagged` is true.
- Point out leads from the same game, since they can lose together.
- Never pad. If fewer qualify, give fewer and say so. If none qualify, say that.

## Answer

Under 200 words:

1. One line: games still to start (`scope.pregame_games`), how many players
   qualified (`coverage.eligible`) and when prices were stored, in Eastern time.
2. A table: Lead (player, side, line), Price (with book), Recent, Season, Needs,
   Watch out. Show records as counts, such as 8 of 10. Needs is `break_even`.
   Watch out is the reason against, in a few words.
3. One line on what links them, if anything does.
4. End with a question: which one should we check? Then use `check-this-bet`.

Never call a lead a pick, a lock or value. Never suggest a stake. If the member
wants to win back losses, say plainly that a bigger bet won't fix a bad run, then
give the list they asked for as on any other night.
