# Changelog

## Unreleased

- Add read-only NHL Recheck tools for saved and published shots on both transports.
  They require the new API operations and preserve separate quote comparisons.
  Keep gated sport names and tour values out of static tool discovery.

- Add discovery-gated ATP and WTA selectors and dated Tennis matchups to `query_stats` on both transports. Extend the sandbox audit with public discovery and filtered Tennis checks.

- Negotiate advertised compact_v3 slate pages with context/pregame controls, frozen
  bounded snapshots, candidate report-match/freshness and shared relationship IDs.
  Preserve v1/v2 compatibility, current ranking/gates and one protected GET/call.

- Add discovery-gated NHL `get_slate_brief` on both transports, with one protected read, exact-line grouped evidence and a 32 KiB complete-result limit.
- Expose safe adapter/build/catalog and effective API section diagnostics; validate section names against compatible live discovery.
- Clarify text-only compact results, partial coverage and batch-size guidance. No activation or publication is implied.

## Unreleased — 0.3.0 candidate

- Let `get_player_prop_evidence` request the `matchup` and `opponent_recent` sections
  added in REST contract 1.22.0, so one call returns hit rates, quotes, the opponent's
  side-aware season rank and its recent results by position. A section the server does
  not advertise is rejected before any protected request. No version or release bump.
- Release the hosted plugin `handigraphs-stats-api-hosted` (2026-10-25): the Codex
  marketplace entry is `AVAILABLE`, and the manifests, skills and docs describe the live
  `https://mcp.handigraphs.com/mcp` server with browser sign-in. Supersedes the earlier unavailable-candidate
  state below. The production gate treats marketplace, plugin and README paths as
  distribution-only.
- Add distinct hosted OAuth candidate plugin/server identities for Codex and
  Claude Code, with shared query/research behavior and no local key setup.
- Keep hosted unavailable and unrecommended pending hosted_mcp_oauth PR-09 real
  acceptance and explicit launch approval; add conditional direct sandbox URL
  instructions and preserve existing local configurations, setup and stdio MCPB.
- Check candidate transport, identity, credential boundaries and business parity
  alongside canonical local-distribution snapshots. No version or release bump.
- Add native saved-filter discovery, validation and current-slate execution, owned
  Angles ideas, and bounded stored MLB/NHL Gamecenter packets.
- Add idempotent new filter/idea saves, revision-guarded replacements, and explicit
  historical job submission, reads and cancellation with truthful MCP annotations.
- Add a public research skill for bounded comparisons, supported conclusions or
  abstention, exact saved settings, report expiry and explicit save/replace intent.
- Align plugin and Desktop tool manifests; add a read-only agent sandbox audit entry.
- Retain stats compatibility on older servers and update the MCP SDK to 1.31.0.
- This is prepared source, not a published release or live launch sign-off.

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
