# Changelog

## 0.8.0 - 2026-12-31

- One NHL filter can mix the player's own stats with their team, the opponent and the
  goalie they face, then rank who is left. `run_filter` answers in one call with how many
  players are left after each step and the numbers behind each player.
- `run_filter` takes `day`: `today`, which is the default, or `tomorrow` for NHL filters.
- NHL team filters work too. The table `hockey-team-stats` finds teams by their own stats,
  their goalie, the opponent and the goalie they face. A step can also count skaters on
  either team, such as at least 4 with one high-danger chance a game.
- `describe_filter_capabilities` lists the new steps under `connected_steps`, with the
  stats and splits for each and a working example.
- Past-game tests and Track take steps about a team, the opponent and the goalie, for
  skaters and goalies. They refuse team filters for now.
- `start_filter_research` can test an NHL average with no betting line, such as how many
  saves goalies made. Send null for both `side` and `line`. Saved ideas keep it.
- Testing a team filter now gives the API's reason, not advice about `game_type`.
- Update the Codex or Claude Code plugin for the new part of the
  `research-handigraphs-filters` skill. Refresh the tool list if `run_filter` has no `day`.
  Claude Desktop users can install the 0.8.0 extension from this release.
- This needs Stats API 1.53.0 or later. Before 1.53.0 there are no team filters. Before
  1.50.0 the API refuses `day` and the new steps.

## 0.7.0 - 2026-12-26

- Screen NHL moneylines, puck lines, game totals and team totals with
  `get_team_market_research` on the hosted or local server. The default
  shortlist combines a favorable last-ten matchup grade with positive season
  Edge. Game totals require both teams to qualify.
- Check one selection at an exact line and compare your price with the best
  available quote. If a main line is missing, specify the point to research it.
  Without fresh prices, the default slate can return a Matchup Watchlist.
- Update the Codex or Claude Code plugin for the new team workflows in
  `tonights-leads`, `check-this-bet` and `query-handigraphs-stats`. Refresh the
  tool list if the new tool is missing. Claude Desktop users can install the
  0.7.0 extension from this release.

## 0.6.0 - 2026-12-22

- The tool list an agent loads with every message is about half its old size. The tools
  are the same. Only `validate_filter` lists every rule condition; the other tools take
  the rule it accepted.
- Slate leads, the all-games injury report and the filter options are much shorter. They
  no longer repeat a team's details on every player or list a column twice. Lead,
  injury and filter-option field names changed, so read the new answer, not an old example.
- Asking for tonight's leads now takes one call instead of many. The server tells an agent
  when an answer is complete, the leads explain their matchup numbers, and
  `get_slate_brief` returns the ranked list by default.
- When there are no leads, the answer says why, such as old prices, and tells the agent to
  stop there. Checking one bet now includes recent games in the same call, and the answer
  tells the agent to give its opinion and offer a closer look. This check needs the hosted
  connection, and the local server tells the agent so.
- The `check-this-bet` skill reads recent games in its first call. Plugins move to 0.6.0 too.
- `query_stats` refuses an input it doesn't have, such as a name search. It used to ignore
  it and return other players. A split name works in any letter case.
- A bad rule, date or ID is now refused before any request, and the message names the
  field to fix.

## Plugins 0.5.2 - 2026-12-22

- Ask "anything good tonight?" The new `tonights-leads` skill gives a short table of NHL
  prop leads, each with its price, records and the best reason against it.
- Ask about one bet. The new `check-this-bet` skill shows what the price needs, what the
  player has done at that line, and the best point for and against.
- The stat lookup skill is less than a third of its old length and gives one route per question.
- The filter research skill is about 40% shorter and keeps every saving and testing safeguard.
  Plugins only: the npm package and Desktop extension stay at 0.5.0.

## Plugins 0.5.1 - 2026-12-22

- Ask your agent to review your week. The new `review-my-week` skill compares each
  tracked rule's week with its record since it started, points out picks that were
  never graded and rules that overlap, and suggests one next step. Plugins only:
  the npm package and Desktop extension stay at 0.5.0.

## 0.5.0 - 2026-12-22

- Read your own Track results: every tracked rule with its record and the win
  rate its prices needed, one rule by version, and the picks and bets behind them.
  Requires an API that advertises the Track operations.

## 0.4.0 - 2026-12-21

- Check an NHL shots pick from publication or from a personal bookmark.
  Compare the original and saved prices separately with the latest available
  quote at the same book. Open the exact idea on Home to save or remove it.
- Explore NHL shortlists, game odds, goalie status and injury updates when
  available. Shortlists report missing coverage and keep results stable across pages.
- Discover supported resources from the connected API. Refresh your client
  catalog if it still shows older tools.

- Hosted prop evidence includes matchup and recent opponent sections when enabled.

## Hosted plugin - 2026-10-25

- Released the browser sign-in plugin for Codex and Claude Code with a separate
  connection to https://mcp.handigraphs.com/mcp. Local key setup remains available.

## 0.3.0 - 2026-10-17

- Add native saved-filter discovery, validation and current-slate execution, owned
  Angles ideas, and bounded stored MLB/NHL Gamecenter packets.
- Add idempotent new filter/idea saves, revision-guarded replacements, and explicit
  historical job submission, reads and cancellation with truthful MCP annotations.
- Add a public research skill for bounded comparisons, supported conclusions or
  abstention, exact saved settings, report expiry and explicit save/replace intent.
- Align plugin and Desktop tool manifests; add a read-only agent sandbox audit entry.
- Retain stats compatibility on older servers and update the MCP SDK to 1.31.0.

## 0.2.7 - 2026-10-06

- Add an optional, live-discovery-gated `season` field to `query_stats`, including validation and forwarding of NHL IDs such as `20262027`. Omitted season preserves the API default. Requires REST discovery to advertise support.
- Refresh the five vulnerable transitive lockfile resolutions (`fast-uri`, `hono`, `ip-address`, `proxy-addr`, `qs`) within existing dependency ranges. Direct requirements and the production audit gate are unchanged.

## 0.2.6 - 2026-08-07

- Require Windows Codex setup to launch the masked helper through the approved out-of-sandbox shell path on the first attempt.
- Document that a sandboxed PowerShell process can run on Codex's private desktop and remain invisible even when it has the expected window title.
- Add distribution assertions that preserve the visible-desktop launch requirements in the packaged setup skill.

## 0.2.5 - 2026-08-07

- Point production MCP requests at the canonical `https://www.handigraphs.com/api/v1` root instead of the non-`www` host, which returns `404` for Stats API discovery.
- Align packaged setup links, plugin metadata, release documentation, and configuration tests with the canonical `www.handigraphs.com` host.

## 0.2.4 - 2026-08-06

- Launch the Windows masked-key helper through Codex's approved local-shell path so the setup window is visible outside the MCP sandbox.
- Stop reporting Windows setup success until the helper survives an initial launch check, and return a launch failure when Windows terminates it immediately.
- Run the Windows helper in STA mode, make its platform check independent of the inherited `OS` environment variable, and distinguish cancellation from launch failure.

## 0.2.3 - 2026-08-04

- Report the package version consistently in both normal and setup-only MCP handshakes.
- Add a sandbox-only official-client launch audit covering both sports, all nine resources, compact/default metadata, and cursor pagination.
- Expand deterministic launch coverage for structured `400`, `401`, `429`, and `503` pass-through without retries, stderr redaction, and handshake version alignment.
- Refresh the locked `fast-uri`, Hono, and `ip-address` transitive releases to patched versions required by the production dependency audit.

## 0.2.2 - 2026-08-03

- Fix the macOS masked setup dialog so its AppleScript preserves valid statement boundaries and opens reliably.
- Give the macOS helper time to surface an immediate launch failure before reporting that its window opened, while leaving the dialog independent of the MCP call once it starts successfully.
- Compile-check the bundled setup AppleScript on macOS CI in addition to validating Keychain storage.

## 0.2.1 - 2026-08-02

- Start the Codex MCP server in setup-only mode when its key is missing and expose an argument-free `configure_api_key` tool that launches the password-masked setup window on Windows and macOS.
- Accept both `hg_test_` rollout keys and `hg_live_` production keys in the masked setup window.
- Route `hg_test_` keys to the sandbox Stats API automatically while keeping `hg_live_` keys on production.
- Add a dedicated Codex setup skill, expose **Connect my Handigraphs account** as a starter prompt, and explicitly forward `HANDIGRAPHS_API_KEY` to the plugin MCP process.
- Add a user-focused Codex setup guide covering install, update, rotation, and troubleshooting without requiring users to write shell setup code or edit Codex configuration.
- Require and document the latest Codex CLI before marketplace installation, with platform-specific credential guidance and restart behavior.
- Add the same argument-free, password-masked setup flow on macOS, store its credential in Apple Keychain without putting it in process arguments, and load that Keychain item automatically at MCP startup.
- Make npm package and MCPB validation portable across Linux, macOS, and Windows, and run all three platforms in CI.
- Resolve the transitive Hono static-serving advisory in the locked production tree and
  gate CI on a clean production dependency audit.

## 0.2.0 - 2026-07-17

- Add a public Codex marketplace plugin backed by the existing local stdio package.
- Add a Claude Code marketplace plugin with sensitive key configuration.
- Add a public, user-facing skill for resource discovery, focused queries, pagination, and safe result interpretation.
- Add a self-contained Claude Desktop MCPB manifest plus reproducible validation and packaging scripts.
- Build and attach the MCPB artifact during tagged GitHub releases.

## 0.1.0 - 2026-07-17

- Publish the stdio MCP package with live resource discovery under Apache-2.0.
- Add `list_resources`, `describe_resource`, and paginated `query_stats` tools.
- Add credential isolation, URL/redirect validation, recursive redaction, discovery caching, and safe problem-response mapping.
- Bound declared and streamed upstream JSON bodies before parsing.
- Add mocked REST, official MCP client/stdio, type, build, and package-content validation.
