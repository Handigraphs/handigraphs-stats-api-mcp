# Track reads acceptance

Merging this record is the owner's acceptance of the bounded sandbox result
below. GitHub still requires its native production approval before the hosted
deployment.

| Evidence | Value |
|---|---|
| Application, contract 1.34.0 | eb1db6d41f678dd1e6a8432431015b0f5c7278ad |
| MCP, catalog track-reads-v1 | 2616838abb7b3cd5d236bb7008590b8355497c1b |
| Observation digest (SHA-256) | dc6020b304d9c2492fba10674a0fc85f550bca3a169b2eca1fad7b8b8a29fec8 |
| Client | ChatGPT with browser OAuth |
| Calls | 5 rule lists, 5 single rules, 0 failed |

On 2026-12-22 the owner connected ChatGPT to the sandbox server, signed in and
approved access for one account that has tracked rules. The owner compared the
answers with figures read separately from the same data and reported that they
matched.

## Not repeated live on this build

- `list_tracked_entries`
- Passing a returned rule to `validate_filter`
- Revoking the connection

Automated tests cover the picks list on both transports and revocation on the
hosted one. Before the merge, the built server also read real sandbox data through the app's own Track routes on
loopback. It read 27 rules and 1,240 picks, and all 28 stored rule versions were
accepted by `validate_filter`.

The native client versions in the record describe earlier tests. This run gives
no new evidence for native clients, production members or load.
