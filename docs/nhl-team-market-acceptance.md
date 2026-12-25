# NHL team market research acceptance

On December 25, 2026, cjbuskey accepted the sandbox results for
`get_team_market_research` and authorized merging this record. Production
deployment still requires a separate decision and GitHub environment approval.

| Component | Tested and accepted source | Contract |
| --- | --- | --- |
| Application | `af4d6c938f5e05b64ced763489aaf1674e895c08` | Stats API 1.44.0, team research v1 |
| Hosted MCP | `28011dbae6bc33bd6e3a82eb5e31cc512eaec671` | `team-markets-v1` |

The local stdio adapter used the same source tree as the merged MCP commit.
The record digest covers this complete UTF-8 document with LF line endings
and a final newline.

## Live sandbox observations

One disposable All Access account used a temporary sandbox API key and a
separate browser OAuth connection. The official MCP SDK discovered 32 hosted
tools, including the new read-only tool. All 12 cases matched across direct
REST, local stdio and hosted MCP after excluding the response timestamp.
Six selections also matched the website on line, best price, recent record
and matchup rank.

| Cases | Observed behavior |
| --- | --- |
| Default slate and an explicit game total screen | Favorable L10 matchup grades and positive season Edge returned five of seven qualifying selections. The screen required both teams to clear the L10 hit rate threshold. |
| Both puck line signs and a request without a point | The opponent had the opposite handicap. The supplied price applied only to the selected side. The request without a point resolved to a main line. |
| Moneyline, game total and exact team total | The moneyline had no point. The game total carried both records. The team total included the opponent's goals allowed. |
| Team total screen and missing consensus | An explicit point had prices for all 22 teams. Without a point, the evidence request returned `line_required`. Only one book marked team totals as main. |
| Unpriced game total and empty slate | The responses distinguished no favorable matchups from no games. |

The browser flow exercised consent, PKCE, state and issuer checks for
`stats:read`. Two refresh rotations each supported a read from a new connection.
After revocation in the account UI, the gateway returned HTTP 401 and refresh
failed with `invalid_grant`. The independent API key still worked. Cleanup
removed the account, client registration and credentials and restored the
original access lists.

## Price coverage and limits

An early capture for December 26 covered 11 games and seven books. A read-only
comparison of all 2,106 quotes against price history checked book, selection,
point, price and time. The default slate had 66 priced selections. Another
44 team total selections lacked main-line consensus.

A local clock simulation using those receipts removed prices at each game's
expiry. Once all expired, four matchups remained on the Watchlist without
prices or Edge. The live browser test used fresh prices.

This decision leaves automatic in-window coverage for the December 26 morning
check. It establishes no production, load, postgame settlement or package
publication results. The native client versions in the record describe
earlier tests. This run used the SDK and browser OAuth and did not repeat
native Codex Desktop, Codex CLI or Claude Code acceptance.
