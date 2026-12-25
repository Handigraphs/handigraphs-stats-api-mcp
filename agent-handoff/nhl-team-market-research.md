# NHL team market research

The Codex adapter session on Windows owns `codex/nhl-team-market-research`.
The branch starts at `origin/main` commit `5facb849f89b70b2f1f905c7044906da582f6a1f`.
Code checkpoint `13eac4e6759e3d9167c786275514c0d2bed604ec` precedes this handoff.
The implementation is ready for review. No other adapter branch is required.

## Delivered

- `src/team-market-research.ts` and `src/server.ts` share one read-only tool
  across local stdio and hosted HTTP. The API must advertise enabled contract
  1 for `POST /api/v1/nhl/team-market-research` under NHL discovery before a
  protected read. It owns grades, statistical records, offers and the ranking.
- Both plugin bundles route team questions separately from player props.
  The MCPB manifest, catalog checks, regression tests, README and hosted
  guidance cover the new tool. Catalog revision is `team-markets-v1`.
- No package or plugin versions were changed. No live account, publication,
  deployment or runtime switch was used.

## Verification

Use Node 22 and the full mcp profile in `.agents/pipeline.yml` with mock
endpoints. On Windows, 266 tests passed and the two macOS-only setup checks
skipped. The catalog is 33,801 bytes. Initial catalog and skill copy checks
failed during editing and passed after shortening and adjusting the guidance.
Type checks, build, package contents, both distributions, unsigned MCPB build
and whitespace checks passed. The existing lock reports one low production
advisory below the audit threshold and three high development advisories.
Dependency updates are separate work.

## Remaining

Review the source and CI. Confirm the contract with a compatible API and
obtain new owner acceptance and hosted approval before deployment. Follow
`docs/releasing.md` for separately authorized plugin updates and local package
and bundle publication. Existing installations need refreshed skills and
tool lists. Mock clients establish no live acceptance.
