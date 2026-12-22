# Track reads acceptance

The owner accepted this bounded sandbox result on 2026-12-22. GitHub still
requires its native production approval before the hosted deployment.

| Evidence | Value |
|---|---|
| Application, contract 1.34.0 | eb1db6d41f678dd1e6a8432431015b0f5c7278ad |
| MCP, catalog track-reads-v1 | 2616838abb7b3cd5d236bb7008590b8355497c1b |
| Observation digest (SHA-256) | f3705fa502da5bd28f90b1c2447a25ae9df7ee2a941eba2775ebd23eadbd651c |
| Client | ChatGPT with browser OAuth |
| Calls | 5 rule lists, 5 single rules, 0 failed |

On 2026-12-22 the owner connected ChatGPT to the sandbox server, signed in and
approved access for one account that has tracked rules. The owner compared the
answers with figures read separately from the same data and reported that they
matched.

## Not counted as live evidence

- `list_tracked_entries`
- Passing a returned rule to `validate_filter`
- Revoking the connection

The owner also asked for one rule's last five losses, a filter check on that rule
and the history of rule 1, and reported that they worked. The connector log
records sizes, not tool names, and no later call matched the expected sizes. This
record therefore does not count those reads.

Automated tests cover the picks list on both transports and revocation on the
hosted one. Before the merge, the built server also read real sandbox data
through the app's own Track routes on loopback. It read 27 rules and 1,240
picks, and `validate_filter` accepted all 28 stored rule versions.

The native client versions in the record describe earlier tests. This run gives
no new evidence for native clients, production members or load.
