# Lighter tool list acceptance

The owner tested this on the sandbox on 2026-12-22. The acceptance takes effect
when the owner authorizes the merge. GitHub still requires its native production
approval before the hosted deployment.

| Evidence | Value |
|---|---|
| Application, contract 1.37.0 | a8186bee46994e0ebdaf12c3238306abcefe7427 |
| MCP, catalog lighter-tools-v1 | 56944d49ab32cc066753c85222a7f0957004fc95 |
| Observation digest (SHA-256) | 8b5853d6624ae611dee838c9f137b986de9d6c1b87f71c3c3dd39d78f0e2d3d2 |
| Client | One hosted client with browser OAuth |
| Calls | 24, 0 failed |

The owner connected to the sandbox server and asked three questions. The owner
compared the answers with figures read separately from the same data and reported
that they all matched.

| Question | Calls | Answer changed by this release |
|---|---|---|
| Best shots-on-goal leads tonight | 19 | Yes, the leads answer |
| Injuries in two named games | 2 | No, single-game reads are unchanged |
| Check a rule without saving it | 3 | Yes, the filter options |

The log records sizes, not tool names. The connector log and the application's
request log agree on the calls. The tool list was 36,887 bytes. The application
received no request to save a filter.

## Not counted as live evidence

- The shortened all-games injury answer
- An invalid rule, date or ID refused with a clear message
- Revoking the connection

Automated tests cover all three. In offline trials, two models read the shortened
all-games injury answer correctly. The same shortening code was also run on that
evening's real sandbox report: 71 players in 11 games.

## Observation

The leads question led to 17 or more follow-up reads. One leads answer already
holds the price, record, matchup and injury flag for each lead, so a client
without the `tonights-leads` skill still reads more than it needs.

The native client versions in the record describe earlier tests. This run gives
no new evidence for native clients, production members or load.
