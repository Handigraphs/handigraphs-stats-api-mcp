# NHL matchup filter acceptance

On December 31, 2026, cjbuskey accepted the following pair for the hosted MCP release. GitHub production environment approval remains a separate human decision.

| Component | Tested and accepted source | Version |
| --- | --- | --- |
| Application | `d7482292f1925ee50265cca73ee88ee19a1c5404` | Stats API 1.54.0 |
| Hosted gateway | `cb3682018f147383fcda9847b8bbd37219e926a6` | 0.8.0 · `connected-filters-v1` |

The digest covers the complete UTF-8 file with LF line endings and one final newline.

## Sandbox results

A fresh disposable All Access owner used a temporary sandbox key and browser OAuth. The official MCP SDK 1.32.1 found 31 tools in the published local package and 32 on the deployed sandbox gateway. Both advertised the day selector, connected rules, Team Stats counts and NHL Test availability.

For skaters, the rule required at least 2.5 shots per game over the last ten games, an opponent allowing at least 24 shots per game this season and an opposing goalie below 93% for the season. It ranked the lowest save percentage first. Team Stats required at least four skaters averaging one individual high-danger chance per game over the last ten games.

| Eastern slate | Skaters after each step | Teams |
| --- | --- | --- |
| December 31 | 35, 32, 28 | 11 |
| January 1 | 31, 31, 31 | 6 |

REST, local stdio and hosted OAuth returned the same counts and ordered results for both days. The December 31 website panels independently matched the skaters, teams, order and counts. Both MCP transports returned the first six skaters in order across two three-player pages and returned valid alternatives for an unknown goalie stat.

The skater rule ran over December 14–20, 2026. Local stdio submitted the over 2.5 shots test. Hosted OAuth submitted the average with null side and line. Both jobs completed both stages, and both connections returned identical stage results for each job.

Two refresh rotations allowed reads on new connections. Revoking the grant in the website returned a gateway 401 on the next connection and invalid_grant on refresh. The separate API key remained usable. Both terminal jobs, the key, grant, client, temporary account and access-list entries were removed. An earlier setup attempt encountered a 403 before the access list took effect and was cleaned up separately.

## Scope

This record covers the sandbox pair and the published package. It uses historical native client versions from the previous record. It makes no claim of native ChatGPT or Claude production results or of load testing. The two product clients require their own checks after deployment.
