# Release the Handigraphs Stats API MCP

Releases are published from GitHub Actions. Publishing a GitHub Release whose tag
matches `v<package.json version>` validates and publishes npm, builds the Claude
Desktop MCPB, and attaches it. Merging source does not publish a package.

## Prepare 0.8.0

1. Confirm maintainer approval for the merge and public release. Merging updates
   the plugin marketplaces immediately and can trigger the sandbox deployment.
2. Confirm production serves Stats API 1.53.0 or later. In
   `describe_filter_capabilities` for `nhl_skaters`, `limits.live.date` must be
   `today_or_tomorrow_eastern` and `rule.connected_steps` must be present. For
   `hockey-team-stats`, `rule.connected_steps.count` must be present. For
   `nhl_skaters`, `nhl_test.available` must be true, which needs the full-season
   Test setting in production. Without them, members who update would be told
   about steps the API refuses.
3. This release changes `src/`, so the next hosted production deployment requires
   fresh runtime acceptance. Follow the [hosted release gates](hosted-operations.md).
4. Align the package, lockfile, adapter, MCPB, four plugin manifests and both
   Claude marketplace entries. The Codex marketplace has no version field.
   Check catalog `connected-filters-v1` and 31 shared tools. No tool is new. Hosted
   adds player prop evidence. Local Codex setup adds its key setup tool.
5. Date the 0.8.0 changelog entry for publication.
6. Run the complete profile on Node 22:

   ```console
   npm ci
   npm test
   npm run audit:prod
   npm run typecheck
   npm run build
   npm run pack:check
   npm run distributions:check
   npm run mcpb:check
   ```

7. Merge the release PR with explicit approval and confirm CI passes on that commit.
   Confirm the npm version is still available and select that exact validated SHA.

## Publish only after approval

From an authenticated CLI session, substitute the full validated SHA:

```console
gh release create v0.8.0 --repo Handigraphs/handigraphs-stats-api-mcp --target <validated-sha> --title "v0.8.0" --notes-file <reviewed-release-notes>
```

This creates the tag and triggers `.github/workflows/publish.yml`. Do not run
`npm publish` locally for the normal release path. Watch the workflow, then verify:

```console
npm view @handigraphs/stats-api-mcp version
gh release view v0.8.0 --repo Handigraphs/handigraphs-stats-api-mcp
```

The npm result must be 0.8.0 and the release must contain
`handigraphs-stats-api-mcp-0.8.0.mcpb`. Verify plugin installation and client tool
listing against that published version. Do not describe publication as complete
until both the workflow and artifact checks succeed.

## Hosted plugin availability

`handigraphs-stats-api-hosted` was released on 2026-10-25 by making its Codex
marketplace entry `AVAILABLE` and updating both manifests, the Claude marketplace
description and the skills. It needs no npm, MCPB or tag: Codex and Claude Code
read the marketplace from this repository's `main`. Its server is the production
gateway at `https://mcp.handigraphs.com/mcp`, deployed separately under the owner-acceptance
gate in [hosted operations](hosted-operations.md); plugin, marketplace, skill and
README changes are distribution-only and never change the gateway runtime.

Installed plugins keep their cached skills until the plugin version changes. For a
skill-only change, raise the patch version in all four plugin manifests and both
Claude marketplace entries. Leave the package, server and MCPB versions alone;
`distributions:check` allows plugins to lead the package by a patch. Merging to
`main` is the release, so it needs explicit owner approval.

Keep the local plugin, sensitive-key setup and stdio MCPB supported, without
automatic migration or a remote Claude Desktop bundle. Client caches may require
reconnect or a new conversation, and installed skills need a plugin update after
skill changes. One chosen connection at a time avoids duplicate tools, and
switching to local remains the user's choice.
