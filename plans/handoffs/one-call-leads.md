# One call for a leads question

In the owner's sandbox test of 2026-12-22, "What are the best shots on goal leads tonight?" set off
19 tool calls. The first answer already held everything a member needs. The owner asked for no
unnecessary calls. No tool is added, merged or removed.

- **Branch:** `codex/one-call-leads` from `main` at `56944d4`. One writer: Claude Code on Windows.
- **Runtime:** changed. `src/` is hosted code, so this needs a sandbox deploy, the owner's test, a new
  acceptance record and the owner's production approval. It replaces the runtime that the open
  acceptance branch `codex/lighter-tools-acceptance` records, so redo that record after this ships.
- **Versions:** package, server and Desktop extension stay at 0.5.0. The catalog revision is `one-call-leads-v1`.
- **REST API:** unchanged.

## Causes and changes

1. `describe_resource` still returned a recipe from before the slate brief: screen with `query_stats`,
   then check up to five players. It now appears only when the slate brief is off.
2. Nothing said an answer was complete. The server now sends short instructions, and a page of leads
   starts with `next_step` and `how_to_read`. An empty or failed page has neither.
3. Leads didn't explain the matchup number or say who is at home. `how_to_read` and `venue` do.
4. `get_slate_brief` without `view` listed every market. It now asks for the ranked shortlist.
5. `query_stats` dropped inputs it doesn't have. An invented name search returned 25 other players,
   28 KB, as if it had worked. It is now strict and refuses by name before any request.
6. A split such as `l5` was refused. Letter case no longer matters, and an unknown split lists the real names.

## Calls, before and after

Fresh agents without the plugin skills, one question each, on the same stored evening. They saw the
hosted tool list and were not told that calls were counted. Runs per cell are few, so read these as a
direction, not an average. "Before" is `main` at `56944d4`.

| Question | Before | After |
|---|---|---|
| Best shots on goal leads tonight | 12, 8 and 6 calls; 19 in the owner's test | 1 and 1 |
| One bet, "thoughts?" | 23 calls, 65 KB | 4 calls, 5 KB |
| One bet, "the full picture" | 46 calls, 165 KB | 15 calls, 43 KB |
| Top five props, any market | not measured | 2 calls, one refused for a missing date |

Two of the after runs had the server instructions removed, because some clients don't show them. Both
made one useful call. The leads were the same players, lines and prices before and after. What a
one-call answer leaves out is recent ice time and what the position did against that opponent, which
the member gets by asking about one player.

**Correction, same evening:** the owner's own agent made 16 calls for the leads question and 13 for one
bet on the merged version, not 1 and 4. The stored prices were too old when the leads question was
asked, which these runs never covered. `stop-signals.md` has the causes and the fix.

## Checks

257 tests: 255 pass, 0 fail, 2 skipped as before. Typecheck, production audit, build, package,
distribution and Desktop extension checks pass. Not tested on the hosted sandbox yet.

## Left

- Merge deploys the sandbox. The owner then asks the same question there and the log is counted.
- There is no name search in the REST API, so finding one player's ID costs a call.
- "The full picture" still takes many small calls. One combined answer would need a REST change.
