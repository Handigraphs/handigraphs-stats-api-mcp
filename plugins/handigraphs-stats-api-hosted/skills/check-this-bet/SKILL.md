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

## Read a player prop

1. `query_stats` with `sport="nhl"`, `resource="skaters"` or `"goalies"`,
   `day="today"`, the player's `team` and one metric, to get the player's ID. Skip
   this when you have the ID.
2. `get_player_prop_evidence` with the market, the ID, the exact line and side,
   `include_season=true` and `sections=["hit_rates","odds","matchup","game_logs"]`.
   Send both IDs in one call to compare two players on the same market. Without a
   line, leave it out and use the main line returned. One evidence call is enough:
   it includes their last five games.
3. For saves, then `get_goalie_status` once, with today's date and `league_game_id` as
   the `game_id` in the evidence's `odds`. If the goalie isn't listed to start, say
   that first.

Markets: `skater_shots_on_goal`, `skater_points`, `skater_point_1plus`,
`skater_assists`, `skater_goals`, `skater_anytime_goalscorer`, `skater_blocks`,
`skater_power_play_points`, `skater_power_play_point_1plus`, `goalie_saves`.

If the evidence tool is missing, use `query_stats` figures and say that you can't
check the exact line or price.

## Read a side or total

`get_game_odds` with today's date and `include_price_math=true`, then
`get_goalie_status`. Handigraphs has no hit rate for these, so give the price, the
goalies and what is unknown. Don't force a verdict.

## Judge

- Work out what the price needs. At +104 that is 100 / 204 = 49.0%. At -130 it is
  130 / 230 = 56.5%. Use the member's price, or the returned one if they gave none.
- Compare that with the season record first, then the recent one: ten games, or five
  starts for a goalie. That is a small sample, and a hit rate is not the chance of
  winning.
- Say whether their price or the returned one is better, and name the book.
- `matchup.tier` already accounts for the side: difficult works against this bet,
  even an under. Use the word, not the rank.
- Verdict: Supported (season and recent both clear it), Mixed (they disagree, or
  are within 5 points of it), Not supported (both fall short) or Can't tell
  (no line, no price or under 10 games this season).

## Answer

Under 150 words:

1. The verdict and the numbers: "Mixed. +104 needs 49.0%. Over in 8 of the last
   10 games and 19 of 36 this season."
2. The best point for it and the best point against it, one line each.
3. The best price now, with its book and time, and anything missing or out of date.

Never tell the member to bet, how much to stake, or that a bet is value.
