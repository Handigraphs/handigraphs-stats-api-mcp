# NHL matchup filter release 0.8.0

## Hosted acceptance · December 31, 2026

Codex on Windows owns `codex/hosted-acceptance-080` from `cb3682018f147383fcda9847b8bbd37219e926a6`.
The acceptance checkpoint is `c5d76550a90a57eb7a6963da3d7545f07287a5ee`. This handoff follows that commit.
Release 0.8.0 is published and both artifacts returned the same 31-tool catalog.
See the [accepted pair and results](../../docs/nhl-matchup-filter-acceptance.md)
for sandbox counts, the two research jobs, revocation and cleanup. The earlier
record is archived. No runtime or approval logic changed. The full Node 22
profile passed with 276 tests and two macOS skips on Windows. All 29 deployment
tests passed again after preserving the operations guide's UTF-8 encoding.
Next, verify PR checks, the merge and runtime comparison, then use the normal
production workflow with the human environment gate and check the native clients.

## Release checkpoint · 2026-12-31

Codex on Windows is preparing `codex/release-mcp-080` from `a26223c`.
It carries the three NHL adapter commits through `416842a`. The code checkpoint
is `dc4a392a76f009f767916ee506f5b631f7adb978`. The following commit dates the
changelog and records this handoff. The only lockfile differences from the
prepared work are the two dependency updates already on main.

The production API reports 1.54.0. A hosted capabilities read confirmed NHL
connected steps, today and tomorrow Eastern, NHL Test availability and the
Team Stats count rule. Node 22 on Windows passed 275 tests with two macOS
skips. The production audit was clean. Type checks, build, package,
distributions and unsigned Desktop bundle checks passed. The development
audit reported three high findings in the MCPB tooling dependency tree.

The owner requested publication. Verify all platform checks on the PR and
merge commit, then publish and verify npm and the Desktop extension.
Hosted production needs separate runtime acceptance and environment approval.
Earlier preparation notes below describe the state before this checkpoint.

## Original preparation

Claude on Windows owns `codex/nhl_connected_filters-pr10`. The base is
`cb726e1`. The branch is local and has not been pushed. It is PR-10 of the
`nhl_connected_filters` plan in the app repository, and the last one.

One NHL filter can now mix the player's own stats with their team, the opponent
and the goalie they face, then rank who is left. The API does all of it. This
release adds the `day` input to `run_filter`, tells agents the steps exist, and
updates the two filter skills. No tool is new. The package, lockfile, adapter
version, four plugin manifests, Claude marketplace and Desktop extension move to
0.8.0, and the catalog is `connected-filters-v1`.

On 2026-12-30 the owner approved adding skater counts to this release, without releasing
it. A step takes one more optional key, `count`, which only the table `hockey-team-stats`
uses. The skills and tool text now say that team filters exist. This moved the API version
it needs from 1.50.0 to 1.53.0, which merged in the app repository the same day (PR 1174)
and is not in production.

On 2026-12-31 the owner approved two more fixes for this release, again without releasing it:

- The changelog, README, both filter skills and the notes below said past-game tests and
  Track refuse steps about a team, the opponent or the goalie. That stopped being true with
  API 1.51.0 (tests) and 1.52.0 (Track). Only team filters are still refused.
- `start_filter_research` and saved ideas take null for both `side` and `line`, for an NHL
  average with no betting line. One null alone, or an MLB test without a line, is refused
  before any request. Saved ideas also take the `nhl_test_version` the API adds to them, so
  an agent can edit one it read. Testing a team filter now returns the API's reason.

## Wait for the API first

Do not merge or publish before Stats API 1.53.0 is live in production. Merging
updates the plugins at once, and their skill would send agents to steps that
production still refuses. The check is step 2 of
[the release guide](../../docs/releasing.md).

## Validation

- The full Node 22 profile passes on Windows (2026-12-31): 275 tests, and two macOS-only skips.
  The production audit, type check, build, package, distribution and Desktop
  extension checks pass.
- The built package ran over stdio against the app's PR-08 code on a local
  loopback address, with sandbox data read only and no real key. Three example
  filters matched the API's own answers, paging kept the order, and tomorrow's
  list, wrong stats and wrong days came back in clear words.
- The same check was repeated on 2026-12-30 for team filters, against the app's merged
  1.53.0 code. Three filters that count skaters, one of them the API's own example,
  matched the API's answers for today and tomorrow. A count on a team stat, a
  skater step without one and a count on `nhl_skaters` were refused.
- The average test and saved idea this package sends were put through the app's own code
  (`prepare` and `idea_payload`, branch `codex/agent-capability-size`). Both were accepted,
  and the package took the stored idea back. No average has been run through a server with
  this package yet.
- Against the API before 1.50.0, `day` gets a clear message, filters without it
  work as before, and the new steps are refused, never ignored.
- Eight member questions were asked to two models with only the tool list, no
  skills. Every question about tonight's or tomorrow's players took one
  capabilities read and one `run_filter` call. The two questions that need other
  tools went to those tools.
- That test found two snags, both fixed in the API: agents wrote
  `rank_by:player:stats.<stat>`, which is now accepted, and an unpublished list
  for tomorrow now says so and to stop. Before, one agent made 17 calls.
- The tool list is 33,999 of the 34,000 bytes the test allows. Six descriptions were
  shortened to fit `count`, and `start_filter_research` to fit averages. Shorten another
  before adding to it.
- The member questions above were not asked again after the wording changed, and no
  question about teams has been tried with a model.

## Remaining

1. The owner approves the merge and public release.
2. Confirm the API check above, date the changelog entry, push, open the PR and
   require the three platform jobs and the aggregate.
3. Merge, publish the GitHub release at that exact commit, and verify npm, the
   Desktop asset and the plugins as in the release guide.
4. Hosted production needs a new owner acceptance for this runtime. What to check
   is under "NHL matchup filters" in [hosted operations](../../docs/hosted-operations.md).
5. Afterwards, update the published version in the app repository:
   `MCP_PACKAGE_VERSION` in `web/backend/services/stats_api_openapi.py`,
   `AGENTS.md`, `CLAUDE.md` and `.agents/skills/stats-api/SKILL.md`. In the first file,
   also remove "MCP 0.7.0 requires a line and side" from `availability`, with its test.

## Draft release notes

> **One NHL filter for the player, both teams and the goalie**
>
> Ask your agent things like “which skaters with a lot of high-danger chances face a
> team that allows a lot of them, weakest goalie first?” It now takes one filter instead
> of several lookups. The answer says how many players are left after each step and shows
> the numbers behind each one.
>
> - It works for tonight and for tomorrow's list, for skaters and goalies.
> - It finds teams too, and can count skaters: “teams with at least 4 skaters who average
>   a high-danger chance a game”.
> - You can save the filter and open it on the website.
> - Goalies are the listed starters, with their status. An expected goalie can change.
> - Test skater and goalie filters on past games, with a betting line or for a plain
>   average: “how many saves did goalies average against teams that shoot a lot?”
> - Team filters can't be tested on past games or tracked yet.
>
> Hosted connection: update the plugin, then start a new conversation. Local connection:
> update to 0.8.0. Claude Desktop: install the 0.8.0 extension below.
