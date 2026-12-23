# Lighter tools and fewer calls acceptance

The owner tested this on the sandbox on 2026-12-22. The acceptance takes effect
when the owner authorizes the merge. GitHub still requires its native production
approval before the hosted deployment.

| Evidence | Value |
|---|---|
| Application, contract 1.37.0 | a8186bee46994e0ebdaf12c3238306abcefe7427 |
| MCP, catalog stop-signals-v1 | 439f8d58868c8f9553284f7e56343f86282c27e3 |
| Observation digest (SHA-256) | eee8a060a95e5429e14704fe776b104870242fd0605ed1d9b454551583d80b0e |
| Client | One hosted client with browser OAuth |
| Calls on this build | 2, 0 failed |

Production moves from 2616838a to this build in one step. It brings the lighter
tool list and shorter answers (#75), one call for a leads question (#77), and
answers that say when to stop (#78).

## Owner tests

The owner asked these questions on three sandbox builds the same evening and
reported after each round that the answers matched. No call failed.

| Question | 56944d49 | 16cd4890 | 439f8d58, this build |
|---|---|---|---|
| Best shots-on-goal leads tonight | 19 | 16, old prices | 1, fresh prices |
| One bet, "thoughts?" | not asked | 13 | 1, asked after the leads |
| Injuries | 2, named games | 1, all games | not asked |
| Check a rule without saving it | 3 | not asked | not asked |

The connector log and the application's request log agree on the two calls on
this build. The code behind injury answers, filter options and rule checks has
not changed since 56944d49.

Claude also made four read-only checks on this build before the owner's test. They
returned leads, one bet with recent games, and the message for a page where
nothing qualified. The fourth asked for a date the brief doesn't cover and was
refused with a clear message.

## Not counted as live evidence

- An empty leads page because stored prices are too old. The owner's leads
  question on this build had fresh prices.
- Track reads. They were accepted on 2616838a, and their answers are shorter since.
- An invalid rule or ID refused before any request
- Revoking the connection

Automated tests cover all four. The old-prices page was also checked against a
local read-only copy with real stored data.

## Limits

One question of each kind on this build is a small sample. A client told to be
exhaustive about one bet still makes many calls. The native client versions in the
record describe earlier tests. This run gives no new evidence for native clients,
production members or load.
