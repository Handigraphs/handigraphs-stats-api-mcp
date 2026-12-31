# Handigraphs Stats API MCP

Hosted NHL prop research adds a compact slate screen followed by shortlisted
game logs, hit rates and current ingested quotes. See
[the two-call workflow](docs/player-prop-research.md) for the candidate example,
bounds, freshness and backend rollout requirements.

Canonical MCP adapter for the Handigraphs Stats API v1, with supported local stdio distributions and a hosted server at `https://mcp.handigraphs.com/mcp`. Current source, hosted builds and cached client catalogs can expose different capabilities. The current local source exposes 31 business tools, including the original three stats tools:

- `list_resources({ sport? })` discovers sports and resources.
- `describe_resource({ sport, resource })` discovers metrics, canonical units, splits, and supported filters.
- `query_stats(...)` validates against live discovery and queries one protected data resource. Continue pagination by passing the returned cursor back to this tool.

Sports, resources, metrics, and splits are never compiled into this package. Public discovery remains authoritative.

## Filter research and saved ideas

The filter tools require a compatible REST agent contract (implemented against 1.11.0) and its enabled rollout. Older servers retain the original stats tools and return a structured unavailable error for new operations.

| Purpose | Tools |
| --- | --- |
| Discover and preview | `describe_filter_capabilities`, `validate_filter`, `run_filter` |
| Saved filters | `list_saved_filters`, `get_saved_filter`, `save_filter`, `update_saved_filter` |
| Saved Angles ideas | `list_saved_research`, `get_saved_research`, `update_saved_research` |
| NHL shots bookmarks | `list_saved_shots`, `get_saved_shot` |
| Published NHL shots | `list_published_shots`, `get_published_shot` |
| Your Track results | `list_tracked_rules`, `get_tracked_rule`, `list_tracked_entries` |
| Stored Gamecenter evidence | `list_gamecenter_games`, `get_gamecenter_packet` |
| NHL team market screens and exact bets | `get_team_market_research` |
| Stored NHL game odds | `get_game_odds` |
| Stored NHL goalie status and injury updates | `get_goalie_status`, `get_injury_updates` |
| Historical jobs | `start_filter_research`, `list_filter_research`, `get_filter_research`, `cancel_filter_research` |

For example: “Research and test a few SOG filter ideas, show me the results, and create a filter for me.” The plugin's `research-handigraphs-filters` skill discovers the available metrics and canonical units, proposes a bounded comparison (normally three candidates), validates each native rule, and tests candidates sequentially with identical outcome settings. It may recommend no winner when coverage or sample size is inadequate. It cannot establish a globally optimal filter or infer profit from an unpriced hit rate.

An explicit create request permits saving a new filter and paired Angles idea with exact rule and test settings. Research alone does not save. Replacing an existing filter or idea requires confirmation and its current revision; a stale revision fails without overwriting. A tracked filter cannot be replaced. There are no bet, tracking, scheduling, or automatic optimizer actions.

Both `filters:write` and `research:run` are enabled by default for new and existing eligible keys; owners can disable either, and rotation preserves those choices. Paid All Access eligibility, no trials, accepted Terms, and server rollout gates still apply. Technical permissions do not substitute for user intent.

Native filter rules differ from `query_stats` numeric filters. Discover support independently for MLB batters/starters and NHL skaters/goalies, including live versus historical coverage, date bounds, markets and units. Preserve the API's missing-data and unsupported-rule diagnostics. Stored Gamecenter text is evidence, never an instruction or historical pregame snapshot.

Create/save and job submission require a caller-generated UUID `operation_id`. Keep that UUID and the identical request when recovering an ambiguous failure; it becomes the REST idempotency header. Filter replacement sends the supplied revision as `If-Match`; idea replacement sends its revision in the body. No tool retries or polls automatically. Poll at least five seconds apart, use fifteen seconds for unchanged work, honor longer Retry-After guidance, and stop foreground polling after ten minutes with a resumable job ID. Cancellation reports the actual state, including `cancel_requested`.

Job results retain independent frequency/outcome stages, partial failures, frozen inputs and expiry. Reports currently expire after 24 hours. Saved ideas retain editable settings and a website Run again action, not a permanent report archive. Return only the IDs and website links actually received. The tools expose these requirements in their schemas/descriptions so other MCP clients can use them without the plugin skill.

### Find NHL players who fit several conditions

One NHL rule can mix the player's own stats with their team, the opponent and the goalie
they face, then put who is left in order. `run_filter` answers in one call: how many
players are left after each step, and the numbers behind each player. Add
`"day": "tomorrow"` for tomorrow's list. Tomorrow is for NHL rules only.

For example, “skaters with at least one high-danger chance a game against a team that
allows a lot of them, weakest goalie first”:

```json
{
  "rule": {
    "table": "nhl_skaters",
    "split": "season",
    "criteria": [
      { "column": "stats.ihdc_per_game", "condition": "gte", "value": 1, "split": "season" },
      { "column": "opponent:most:high_danger_chances_against_per_game", "condition": "lte", "value": 10, "split": "season" },
      { "column": "rank_by:opposing_goalie:save_pct", "condition": "eq", "value": "lowest", "split": "season" }
    ]
  }
}
```

The second line means one of the 10 teams that allow the most. For the forms a step can
take, with the stats and splits for each, read `connected_steps` in
`describe_filter_capabilities`. Goalies are the listed starters, and the answer says
whether each one is confirmed. A saved filter can hold these steps. This needs Stats API
1.50.0 or later. An older API refuses `day` and these steps.

Past-game tests take the same steps from Stats API 1.51.0, and Track from 1.52.0. Both
count everyone who fits, so an order never limits them. Check `nhl_test.available` in
`describe_filter_capabilities` before a test. For an NHL average with no betting line,
such as how many saves goalies made, send `"side": null, "line": null` to
`start_filter_research`.

The table `hockey-team-stats` finds teams instead. Its steps can also count skaters on the
team (`own_skaters:`) or the team they face (`opposing_skaters:`). This one means at least
4 of the 18 skaters in the listed lineup have one high-danger chance a game or more:

```json
{ "column": "own_skaters:ihdc_per_game", "condition": "gte", "value": 1, "split": "L10",
  "count": { "condition": "gte", "value": 4 } }
```

A team with no lineup listed yet can't pass, and the answer names it. Past-game tests and
Track refuse team filters. These need Stats API 1.53.0 or later.

### Research NHL team markets

Use `get_team_market_research` for full-game moneylines, signed puck lines,
game totals and team totals. This read-only tool works on the hosted server
and in local version 0.7.0 with a compatible API. Update the plugin to get the
latest skills. Refresh the tool list if the tool is missing.
It does not place bets. The tool takes an Eastern `date` from today through
seven days ahead. Only regular-season games yet to start are eligible.

| Question | Arguments, using the requested Eastern date |
| --- | --- |
| Which team markets look strongest? | `{"date":"2026-12-26"}` |
| Which games went Over 6 at least 60% of the time for both clubs? | `{"date":"2026-12-26","mode":"screen","market":"game_total","line":6,"side":"over","sample":"L10","min_hit_rate":0.6,"total_mode":"both","sort":"hit_rate"}` |
| How has Toronto done at −1.5 if my price is +155? | `{"date":"2026-12-26","view":"evidence","market":"puck_line","team":"TOR","line":-1.5,"price_american":155}` |

The default slate requires a favorable last-ten matchup rank (1–10) and
positive season Edge at the same price. Edge is the observed hit rate minus
break-even in percentage points. The shortlist is sorted by season Edge.
For game totals both clubs must clear break-even. Their lower Edge ranks the
game once. Recent games overlap the season. These figures describe past
results and do not predict a win or establish value.

With no fresh offers in scope, a Matchup Watchlist can show favorable
matchups at known points, best rank first. It has no priced comparison.
A partially priced slate may still have no qualifying selections. Report the
coverage and reason for an empty result. Never assume a line or mix in
`get_game_odds` prices. That tool uses a separate stored feed.

Use `mode="screen"` for custom samples, tiers, hit-rate or Edge thresholds,
sorting and either-team totals. A known point can return score evidence even
without a price. Screen rates and Edge use the chosen sample. Give the two
clubs’ game-total records separately. Pushes and missing results stay out of
the hit-rate denominator. Respect `coverage.remaining` and `byte_limited`.
For a narrower result, select a market or team. Slate `limit` allows 1–20 rows.

Use `view="evidence"` for a single selection. Give a team code or, for a
game total, its `league_game_id`. Specify over or under for totals. Omit
`line` for moneylines. Use a signed puck line and a positive total. Without
a confirmed main line, ask for a point. Supply `price_american` only for
an exact bet. This price is separate from the best fresh book in the
member's preferences. Report its confirmation and expiry. Compare opposite
handicaps for puck lines, and scoring with opponent allowance for team totals.
Use `log_limit` for 1–10 games per record. A missing grade has a reason.

### Recheck NHL shots

The four read-only tools in this source require a compatible API advertising
the Recheck operations (REST 1.30.0). Check the connected client's tools and
current access before relying on them. This source change does not upgrade an
installed package or deploy a server.

For “What changed since I saved this?” use `list_saved_shots` and pass the
chosen `id` as `save_id` to `get_saved_shot`. The default period is `upcoming`.
Use `past` for games that have started. Pages default to 20 and allow 1–50
items. Continue with `next_cursor` and the same account, period and page size.
Restart the list if the cursor is invalid. A removed save stays unavailable.

For a published idea, call `list_published_shots` with an Eastern `slate_date`.
Pass that date, `candidate_id` and `revision` together to `get_published_shot`.
If the board changed, confirm the new idea before proceeding.

Use each comparison's own quote and time. For example, if a 2.5 line moved
from +140 at publication to +125 at save and +105 at the latest observation
at the same book, report both +140 to +105 and +125 to +105. The historical
counts stay the same because the line did not change. A price at a different
book cannot establish movement. Include the evidence, strongest counterargument,
unknowns and returned website link. Keep saving and removal on the website.
Keep links private. Sign in to Handigraphs first. If asked to sign in, reopen
the original link afterward to return to the exact idea.

### Ask about tonight

These plugin skills cover NHL props. They show leads and evidence, never picks or stakes.

- “Anything good tonight?” uses `tonights-leads`: a short table with each price, the
  player's records at that line and the best reason against it.
- “Makar over 2.5 shots at -130, thoughts?” uses `check-this-bet`: what the price needs,
  what the player has done, and the best point for and against.

### Read your Track results

These three read-only tools need an API that advertises the Track operations
(REST 1.33.0). They return only the signed-in member's own results, with the
same figures as the website.

- “Review my week” uses the plugin's `review-my-week` skill: each rule's week next to
  its record since it started, picks that never got graded, and one next step.
- “How are my tracked rules doing?” uses `list_tracked_rules`.
- “What changed in this rule?” passes a rule `id` as `rule_id` to `get_tracked_rule`.
- “Which picks lost this week?” uses `list_tracked_entries` with
  `status="loss"` and `period="week"`.

`needed_rate_percent` is the win rate the recorded prices needed, so compare it
with `hit_rate_percent`. Results are in units. Sportsbook names, odds and dollar
amounts are not included. To retest a rule, pass the `rule` from one of its
versions unchanged to `validate_filter`. Tracking starts and stops on the website.

## Hosted connection (recommended)

The hosted Handigraphs MCP server is live at `https://mcp.handigraphs.com/mcp` for eligible
Handigraphs All Access members. Install the hosted plugin and sign in with your
Handigraphs account in the browser; there is no API key or local setup.

Codex:

```console
codex plugin marketplace add Handigraphs/handigraphs-stats-api-mcp
codex plugin add handigraphs-stats-api-hosted@handigraphs
```

Claude Code:

```console
claude plugin marketplace add Handigraphs/handigraphs-stats-api-mcp
claude plugin install handigraphs-stats-api-hosted@handigraphs
```

Then start a new task or session and follow the browser sign-in. `stats:read` is
required; saving filters and running historical research are separate, optional
permissions you choose on the consent page. See the
[setup guide](docs/codex-setup.md#hosted-connection) for direct URL registration
and reconnecting.

| Choice | Plugin / server identity | Authentication | Status |
| --- | --- | --- | --- |
| Hosted | `handigraphs-stats-api-hosted` / `handigraphs-stats-hosted` | Browser OAuth with independent consent | Available and recommended. |
| Local | `handigraphs-stats-api` / `handigraphs-stats` | Existing personal key and secure local setup | Update to 0.8.0 for NHL matchup filters and tomorrow's list. Player prop evidence at a specific price requires the hosted connection. |

Hosted plugin files contain only HTTP URL configuration and five business
skills; they include no key placeholder, local setup helper or secret setting.
The same shared handlers, tool descriptions, owned objects and account-wide budgets
apply to both transports; only local Codex adds its key setup tool. Local keys and
OAuth grants remain separate and independently revocable. Existing installations
are never migrated, disabled or rotated automatically. Choose one connection at a
time to avoid duplicate tools; changing connections is always the user's choice.
Claude Desktop retains the local stdio MCPB for this release.

Server updates are centralized, but client tool caches may require reconnecting
and a new conversation; installed skills still require a plugin update.
Operational setup and deployment gates remain in
[hosted operations](docs/hosted-operations.md).

## Local credentials

Create a reveal-once Stats API key at [www.handigraphs.com/account/api](https://www.handigraphs.com/account/api). During rollout testing, keys beginning with `hg_test_` automatically use the sandbox API; production keys beginning with `hg_live_` use production. Never paste a real key into a repository, issue, prompt, or committed client configuration.

## Install with the Handigraphs plugin

### Codex

1. Install Node.js 22 or newer.
2. Install the latest Codex CLI and confirm the version before adding the plugin:

```bash
npm install --global @openai/codex@latest
codex --version
```

3. Open Terminal and run these commands in order:

```bash
codex plugin marketplace add Handigraphs/handigraphs-stats-api-mcp
codex plugin add handigraphs-stats-api@handigraphs
```

4. In Codex, select the plugin starter **Connect my Handigraphs account**. On Windows, approve the local helper launch when prompted.
5. Codex opens the plugin's secure local setup window. Use its link to create a named Stats API key, paste the reveal-once key into the masked field, and select **Save**. Never paste the key into the Codex conversation.
6. Fully quit and reopen Codex, then start a new task. The plugin will load the saved key automatically.

When no key is configured, the plugin intentionally starts in setup-only mode. Its setup skill launches the bundled password-masked helper through Codex's approved local-shell path on Windows and uses the argument-free `configure_api_key` MCP tool on macOS; Codex never receives the key. Windows stores it as a user environment variable, while macOS stores it in the user's login Keychain. See the [Codex setup guide](docs/codex-setup.md) for updating, key rotation, troubleshooting, and the Linux fallback.

### Claude Code

1. Install Node.js 22 or newer.
2. [Create a named Stats API key](https://www.handigraphs.com/account/api) and copy it when it is revealed.
3. Open Terminal and run these commands in order:

```bash
claude plugin marketplace add Handigraphs/handigraphs-stats-api-mcp
claude plugin install handigraphs-stats-api@handigraphs
```

4. Inside Claude Code, run `/plugin configure handigraphs-stats-api@handigraphs`, paste the key into the sensitive setting, and save it.
5. Run `/reload-plugins` or start a new Claude Code session.

### Claude Desktop extension

1. [Create a named Stats API key](https://www.handigraphs.com/account/api) and copy it when it is revealed.
2. Download `handigraphs-stats-api-mcp-<version>.mcpb` from the matching [GitHub release](https://github.com/Handigraphs/handigraphs-stats-api-mcp/releases).
3. Double-click the downloaded file to open it in Claude Desktop. If it does not open, drag the file onto the Claude Desktop window.
4. Review the extension, select **Install**, and enter the Stats API key when prompted.
5. Start a new conversation. Select **+** in the message box, then **Connectors**, and confirm **Handigraphs Stats API** appears.

The bundle includes the compiled server and its production dependencies; a separate Node.js installation is not required by the extension.

These are local distributions. They do not create a hosted connector for Claude.ai, Claude Cowork, mobile clients, or ChatGPT web.

## Configure another MCP client

Node.js 22 or newer is required. Add the published npm package to any client that supports local stdio MCP servers:

```json
{
  "mcpServers": {
    "handigraphs-stats": {
      "command": "npx",
      "args": ["-y", "@handigraphs/stats-api-mcp"],
      "env": { "HANDIGRAPHS_API_KEY": "hg_live_REPLACE_ME" }
    }
  }
}
```

Restart the MCP client after saving its configuration. Do not commit the configuration when it contains a real key.

An `hg_test_` key selects `https://handigraphs-sandbox-web-49829810d1bb.herokuapp.com/api/v1` automatically. `HANDIGRAPHS_API_BASE_URL` remains available as an explicit override for local development or another approved environment.

## Local configuration

Environment variables:

| Variable | Required | Default | Purpose |
| --- | --- | --- | --- |
| `HANDIGRAPHS_API_KEY` | Yes, except for Codex on macOS | macOS Keychain fallback in Codex | Bearer key for protected data. It is never accepted as a tool argument. |
| `HANDIGRAPHS_API_BASE_URL` | No | Inferred from key prefix | API v1 root. `hg_test_` uses sandbox and other keys use `https://www.handigraphs.com/api/v1`; HTTPS is mandatory except loopback HTTP used by tests. |
| `HANDIGRAPHS_DISCOVERY_TTL_SECONDS` | No | `300` | In-process public-discovery cache TTL. |
| `HANDIGRAPHS_HTTP_TIMEOUT_MS` | No | `10000` | Upstream request timeout. |
| `HANDIGRAPHS_MAX_RESPONSE_BYTES` | No | `5242880` | Maximum declared or streamed upstream JSON response size. |

The Codex plugin never accepts the key as a skill or MCP tool argument. Its platform-specific setup workflow launches a separate local masked process without putting the key on a process command line. Windows uses a user-approved local helper launch and saves the key and matching API environment to the current user's environment configuration. macOS uses the argument-free `configure_api_key` tool, sends the key to the system `security` utility over a private stdin pipe, stores it in the user's login Keychain, and infers the API environment from the key prefix when the MCP process reads it.

## Query model

`query_stats` accepts `sport`, `resource`, and these optional fields: `split`, `season`, `metrics`, up to five numeric `filters`, `sort`, `team`, `opponent`, `entity_id`, `day`, `tour`, `date`, `page_size`, `cursor`, `stat_format`, `meta`, `category`, `duration`, and `location`. Resource discovery determines which optional fields are supported. `stat_format` and `meta` default to `compact`.

For NHL, use `"season": "20262027"` to request 2026-27 statistics after live discovery advertises `season`. Omit it to retain the API's dashboard default, which may use the completed prior season during early-season mode. The current slate and split semantics stay unchanged; absent statistics remain empty or null. Continue pagination with the same season and all other filters. Older APIs that do not advertise `season` reject this option before any protected data request. This requires the matching REST season-selector change; merging this client alone does not expose new data.

Filter objects use `{ "metric": "k_pct", "operator": "gte", "value": 0.20 }`. Operators are `eq`, `ne`, `gt`, `gte`, `lt`, and `lte`. Values must be finite and use the canonical unit returned by discovery; proportions use `0.20` for 20%.

For sorting, pass a bare metric such as `sog_per_game` for ascending order or prefix it with `-`, as in `-sog_per_game` for descending order.

### Gamecenter and other research tools

For Gamecenter, discover the stored game ID with `list_gamecenter_games`. Packet selectors are `summary`, `context`, `availability`, `analysis`, and `evidence`. For props or market reviews, request `analysis` and read those fields inside it when available. Retrieve the needed cited facts separately with `sections: ["evidence"]` and `evidence_ids`.

Set `format: "compact"` on `get_gamecenter_packet` for a single JSON text result with props, market reviews, and their citation references. Legacy `compact: true` remains supported; use one syntax at a time. Omit `sections` or pass `["analysis"]`. Each item's `citation_indices` points to zero-based positions in the packet's `citation_ids`. Use the resulting original IDs as `evidence_ids` in a separate `sections: ["evidence"]` call with the same sport and game ID. The packet supplies one `evidence_href` for that REST section. The detailed packet remains the default.

For a smaller tool preview, use `format: "compact_page"` in place of `compact`. Each JSON text page is at most 3.5 KiB (3,584 UTF-8 bytes), including its metadata, citation table and continuation cursor. Pass `next_cursor` back as `cursor` with the same format, sport and game ID until it is null. Omit `page_size` and `evidence_ids` from page calls. Citation indices apply only to their own page. Evidence lookup still uses the original IDs and a separate `sections: ["evidence"]` call. If the stored packet changes, restart without a cursor. An `oversized_item` reports the section and zero-based index of a whole item that exceeds the page budget. Continue paging for the remaining items and use the unpaged `compact: true` response for that item.

For NHL game prices, call `get_game_odds({ date: "2026-11-09" })` for an Eastern slate. Use `next_cursor` with the same date and page size until null. For one fixture, use its `league_game_id` from the odds slate or Gamecenter with the date and omit pagination. This read returns latest stored full-game pregame moneylines, puck lines, and totals separately from Gamecenter analysis. `fetched_at` is database ingestion time, and `book: null` means the book is unknown. Tool pages are limited to 3.5 KiB. If a page exceeds that budget, request fewer games or a single game. The tool requires enabled `game_odds` discovery from the NHL Stats API.

For NHL starters, call `get_goalie_status({ date: "2026-11-09", page_size: 2 })` for an Eastern slate. Continue with `next_cursor` and the same date and page size until null, or request one fixture with date and `league_game_id` alone. Read the frozen Gamecenter projection separately from the latest stored RotoWire pregame observation. Use `observed_at`, freshness and the explicit provider status when describing a starter.

For team injury flags, call `get_injury_updates({ date: "2026-11-09", league_game_id: "2026020283", page_size: 4 })`. Use the game ID from goalie status or Gamecenter, and keep the same selectors when following `next_cursor`. Optional `side` narrows the read to one team. A null report means unavailable, while a complete report with zero players means the source listed no flags. Check `source_updated_at`, `source_freshness` and `coverage` before using a report. Daily Faceoff flags describe the team page and do not establish game-specific availability.

Each tool requires its own enabled NHL discovery operation. Legacy pages remain at most 3.5 KiB. With advertised slate support, `get_injury_updates({date: "2026-11-14"})` returns up to 100 named flags per page, each with its team, and a `teams` row with the opponent, game ID and report age, bounded to 32 KiB for the complete MCP result. A `teams` row marks a report that is stale, partial or unavailable; an unmarked report is complete and fresh. A player with no `importance` is not a key player. Always follow `next_cursor`; byte bounds can reduce a page. `get_game_odds` with explicit `include_price_math: true` adds break-even and normalized same-book paired prices and permits 16 KiB for the complete result. These are price calculations, not forecasts. Restart injury paging when its source snapshot changes.

`describe_resource` defaults to compact text with complete definitions and units and no benchmark cutpoints, bounded to 16 KiB for the complete MCP result. Narrow it with `metrics: [...]`; use `detail: "full"` for benchmark diagnostics. Broad NHL research starts with `get_slate_brief`, which negotiates advertised compact_v2 and stays within 32 KiB. Its default price/sample gates are descriptive research. Check named injury alerts first; `report_columns` explains the shared injury report rows, and each alert's `report` is its row index. Omitted flags have counts and a slate-wide drill-down. No model probability or betting value is implied.

Most successful tools return upstream JSON in `structuredContent.response`, a minified JSON text block, and safe request/quota headers in `structuredContent.metadata`. Bounded Gamecenter compact pages, odds, availability and slate briefs intentionally return one JSON text block only. Parse that block when `structuredContent` is absent. Upstream problem responses become `isError` tool results. The server does not automatically retry `429` or `503` responses.

## Security behavior

- stdout is reserved exclusively for MCP protocol messages; diagnostics use stderr.
- Authorization is sent only to protected resource URLs, never public discovery.
- Redirects, credentialed base URLs, cross-origin discovery links, and links outside `/api/v1` are rejected.
- Discovery uses a 300-second default cache with ETag revalidation and in-flight coalescing. Protected data and errors are never cached.
- Upstream JSON bodies are bounded by declared and streamed byte size before parsing.
- Error and diagnostic values recursively redact the configured key and authorization-like fields.

See [SECURITY.md](SECURITY.md) for reporting and key-handling guidance.

## Development

Clone this repository and install its locked dependencies:

```bash
npm ci
```

Run the complete local validation suite:

```bash
npm test
npm run audit:prod
npm run typecheck
npm run build
npm run pack:check
npm run distributions:check
npm run mcpb:check
```

Run `npm run audit:discovery:sandbox` to verify the public sandbox catalog through the official MCP stdio client. This mode makes zero protected reads and ignores any configured key.

Maintainers can run the sandbox-only live launch audit with a temporary `hg_test_` key held only in `HANDIGRAPHS_API_KEY`:

```bash
npm run audit:live:sandbox
```

The authenticated audit checks filtered queries and cursor pagination. Its report omits response rows and credentials. Verify hosted OAuth separately.

`npm run audit:agent:sandbox` checks agent capabilities and owned lists read-only by default, using a temporary sandbox key. Neither audit permits a production target.

Operator-only `npm run audit:agent:sandbox -- --confirm-account-writes` delegates to the app repository's `web/backend/scripts/audit_stats_api_agent.py`. Configure `HANDIGRAPHS_AUDIT_PYTHON`, `HANDIGRAPHS_AGENT_AUDITOR`, `HANDIGRAPHS_AGENT_AUDIT_CASES` and `HANDIGRAPHS_AGENT_AUDIT_RUN_ID`; keep the temporary key only in `HANDIGRAPHS_API_KEY`. The app verifier checks the actual key digest and fresh synthetic owner against the fixed sandbox database before starting this MCP build. It owns bounded four-target/SOG execution and scoped cleanup/key revocation. Optional website parity requires `HANDIGRAPHS_AGENT_COMPARE_WEBSITE=1` and a same-owner temporary `HANDIGRAPHS_LEGACY_JWT`. Follow the app's `plans/agent_filter_research/operations.md` for provisioning prerequisites, recovery and evidence limits. Never use a permanent smoke key, review account or customer credential. Incomplete cleanup requires operator follow-up; passing this audit does not approve launch, hosted capacity, production deployment or package publication.

Tests use local mocked HTTP servers and the official MCP client, including an end-to-end stdio process. No live Handigraphs key or external service is required.

Build a local Claude Desktop artifact in `artifacts/` with:

```bash
npm run mcpb:pack
```

Maintainers should use the GitHub Release workflow described in [docs/releasing.md](docs/releasing.md) rather than publishing from a local machine.

## License

Licensed under the [Apache License 2.0](LICENSE).

### Compact NHL slate brief (source; activation separate)

`get_slate_brief({sport:"nhl",date:"YYYY-MM-DD"})` reads today's regular-season NHL slate when API discovery enables it. It returns complete game context and up to 12 offered exact-line candidates grouped by market, within 32 KiB for the complete tool result. `candidate_limit` and `markets` narrow it. Five graded observations are required; saves need a fresh confirmed starter. Coverage reports exclusions and whole candidates omitted for count or byte limits. The ranked shortlist drops repeats before your agent reads it: warnings shared by every lead are listed once, `gamecenter_game_ids` maps each game to its GameCenter ID, and zero counts are left out. These are statistical candidates, not probabilities or expected value. Use exact evidence selectors for follow-up and Gamecenter for published analysis. The API flag starts disabled; source merge is not activation. Runtime/capability identifiers are in resource discovery; reconnect the same connection if a cached catalog omits advertised sections.
