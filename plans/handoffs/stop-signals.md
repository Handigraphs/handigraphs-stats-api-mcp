# Say why there are no leads, and when one bet is answered

After `one-call-leads` reached the sandbox, the owner asked the same questions again. Leads took 16
calls and one bet took 13. This change makes both answers say when to stop. No tool is added, merged
or removed.

- **Branch:** `codex/stop-signals` from `main` at `16cd489`. One writer: Claude Code on Windows.
- **Runtime:** changed. `src/` is hosted code, so this needs a sandbox deploy, the owner's test, a new
  acceptance record and the owner's production approval. The open acceptance branch
  `codex/lighter-tools-acceptance` records an older runtime and must be redone after this.
- **Versions:** package, server, plugins and Desktop extension keep their versions. The catalog
  revision is `stop-signals-v1`.
- **REST API:** unchanged.

## Causes and changes

1. The leads question was asked while every stored price was too old. The API said so, but the
   connector removed that detail and returned an empty page with no explanation. The agent then
   rebuilt a list from other tools. An empty page now starts with `next_step`: the reason (no games,
   all started, old prices, a source that didn't load, or nothing qualified), and to tell the member
   that instead of building a list. The API can report `no_qualifiers` when the real reason is old
   prices, so the reason comes from the counts of rejected sides.
2. An evidence answer had nothing that said it was complete. It now starts with `next_step`: give the
   case for and against, and offer a closer look. A side without a price says not to hunt for one.
3. The tool told agents to leave the game log for a second call, so they fetched ice time and attempts
   split by split. The first call now includes `game_logs`, about 600 bytes more.

## Calls, before and after

Fresh agents on one stored evening, not told that calls were counted. "Before" is `main` at `16cd489`.
Few runs per cell, so read these as a direction, not an average.

| Setup | Question | Before | After |
|---|---|---|---|
| Ordinary chat, server instructions shown | Leads, old prices | 2 | 1, 1 |
| Ordinary chat | One bet, "thoughts?" | 1 | 3, 3 |
| Told to be thorough, no server instructions | Leads, old prices | 43, 38 | 2, 3, 2 |
| Told to be thorough | Leads, fresh prices | not run | 1 |
| Told to be thorough | One bet, second question in the same chat | 9 | 3, 7, 3 |
| Told to be thorough | One bet, first question | 39 | 8, 24, 21, 19 |
| Ordinary chat | One bet, "full breakdown" | not run | 19 |

- The leads fix is clear. The before runs also listed players with no price, on lines they picked.
- The one-bet fix is weaker. Ordinary chats were already short and did not improve. An agent told to
  be thorough still pulls split after split when the bet is the first question.
- Wording changed between runs: the last two "first question" runs and the second ordinary one use
  the final note, apart from its last conditional sentence about the game log.

## Checks

259 tests: 257 pass, 0 fail, 2 skipped as before. Typecheck, production audit, build, package,
distribution and Desktop extension checks pass. The tool list is 32,754 bytes for 31 tools. Not tested
on the hosted sandbox yet.

## Owner's sandbox test

Merged as `439f8d58`. On 2026-12-22 the owner asked both questions in a new chat. Each took one call,
none failed, and the owner reported that both answers matched. Prices were fresh, so the old-prices
message has not been seen live. The sign-off is in `docs/fewer-calls-acceptance.md`.

## Left

- The `check-this-bet` skill still asks for three sections. Add `game_logs` with the next plugin version.
- Most calls in a thorough one-bet answer are one player's splits, one call each. Fewer calls there
  needs an answer that returns several splits at once, which is a REST change.
- There is no name search in the REST API, so finding one player's ID costs a call.
