# NHL Recheck acceptance for 0.4.0

The owner accepted this bounded sandbox result on 2026-12-21. GitHub still requires
its native production approval before hosted deployment. Package publication
and the Desktop extension follow hosted verification.

| Evidence | Value |
|---|---|
| Application 1.30.0 | 27bcd5c09c0f63562bcad213a23e3eb27397cc3b |
| MCP 0.4.0 | f27055f8360d80e78a89ef63e6718c0685220bd0 |
| Observation digest (SHA-256) | ec448ea45a4e74cfaa3759ca57308e93b05146b8d065d8c1baa9170015002d8d |
| Client | MCP SDK 1.32.1, Chromium 147.0.7727.15 |
| Calls | 12 hosted, 10 stdio, 10 website checks |

Browser sign-in and consent granted read access to one disposable sandbox
member. A temporary read-only key for that same member exercised the local
server. Both transports returned all four NHL shots tools. The published list,
published detail, saved pages and saved details matched the website, including
the two comparison states, missing baseline, missing offer, past game and links.

Deleting one test save on the website made the record unavailable through
both transports. Two refresh rotations succeeded. Revocation in Account led
to a gateway 401 and a rejected refresh. Cleanup verified removal of the
temporary identity, credentials, registration and saves, restoration of the
cohort lists and unchanged feature settings.

Sandbox had no current offer. Same-book price movement, line changes and
different-book handling were tested with isolated fixtures. No shared odds
were inserted. The native client versions in the record describe prior tests.
This run provides no new native client, production member or load evidence.

An earlier attempt stopped before credential issuance while the sandbox
configuration was pending. The temporary account and delayed list entry
were removed and verified before the successful run. The counts above
refer only to the completed run.
