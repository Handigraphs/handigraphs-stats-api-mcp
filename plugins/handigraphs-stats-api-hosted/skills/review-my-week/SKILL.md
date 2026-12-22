---
name: review-my-week
description: Review the member's own Handigraphs Track results. Use for "review my week", "how did my rules do", "how are my bets doing" or a question about one tracked rule. Read only.
---

# Review my week

## Connection

Use only this plugin's `handigraphs-stats-hosted` connection and
never silently switch connections. If sign-in or access fails, follow Connection
in the bundled `query-handigraphs-stats` skill.

## Shared business workflow

Cover a week of the member's own Track results, or the rule or period they name.

## Read

1. `list_tracked_rules` with `period="week"`. Weeks run Monday to Sunday, Eastern.
   On a Monday or Tuesday, or when nothing is graded yet, review the week before:
   pass a `date` seven days earlier and name the week.
2. `list_tracked_rules` with no period, for each rule's record since it started.
3. `list_tracked_entries` for the same week, `page_size=50`, up to four pages.
4. `get_tracked_rule` for a rule you single out, or one with nothing graded.

If these tools are missing, ask the member to reconnect. Never guess a result.

## Judge

- Compare the hit rate with the needed rate, never with 50%. Take profit or loss
  only from `net_units`; one large stake can outweigh a good record.
- One week never decides a rule. Judge its record since it started. Luck alone
  explains a gap of about 20 points at 25 graded picks, 10 at 100 and 5 at 400.
  Under 25 is too early.
- Look for picks that never got graded (`status_reason`), a failed `last_check`,
  the same players counted in several rules, Over and Under on the same line, and
  results from one night.
- Positive `average_clv_percent` means the picks beat the closing price. Skip it
  when `clv_coverage_percent` is under 50.
- Round to one decimal but never recalculate. A changed rule lists its current
  version only, so rows may not add up to the total. Never work out a win rate for
  part of a week.

## Answer

Under 200 words, in this order:

1. One line for tracked rules and one for the member's own bets, never combined:
   "Nov 9–15: 20-9. Won 69.0%. Needed 71.6%. Down 1.4 units."
2. A table: Rule, This week (record, units), Since it started (record, won,
   needed), Verdict. Show the six rules that moved the most units and say how many
   others had picks. Use the market and side when names repeat. Verdicts: Ahead or Behind (gap bigger than luck), Slightly
   ahead or Slightly behind (could be luck), Too early, Not graded.
3. Up to three things that stood out, each with its count.
4. One next step, as a question. Take the first that fits: fix a rule that isn't
   being graded, drop one of two rules that overlap, retest a rule that is behind,
   or change nothing.

Never suggest tonight's bets, bigger stakes or winning losses back. To retest,
wait for a yes, then pass that version's `rule` unchanged to `validate_filter` and
follow `research-handigraphs-filters`. Only the member can change tracking, on
the website.
