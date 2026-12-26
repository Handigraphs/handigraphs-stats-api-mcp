# NHL team market release 0.7.0

Codex on Windows owns `codex/release-070`. The base is
`bc57eab75b6d8f923b13a83223dc48f0859092ed`. The code checkpoint is
`b2ac1434e6ff1c197c95a8d188cc63e8c81feb89`. This handoff follows it.
The release builds on merged PRs #81 and #82 with no open branch dependency.

The package, lockfile, adapter version, local and hosted plugins, Claude
marketplace and Desktop extension move to 0.7.0. The release adds team
research to local installations and updates the bundled skills. The hosted
production server already advertises `team-markets-v1` on the accepted
0.6.0 build. Leave that deployment in place.

## Validation

The full Node 22 profile in `.agents/pipeline.yml` passed on Windows with
267 tests passing and two macOS-only skips. The first run caught stale
manifest snapshots. A field comparison against the base confirmed only
versions and descriptions changed in those three manifests. The rerun
passed with updated snapshots. The production audit passed with one low
advisory. The Desktop extension is unsigned as in prior releases.

## Remaining checks

The owner approved the merge and public release after checks pass.
Require the three platform jobs and aggregate on the PR and merged commit.
Merging updates both plugin listings and can deploy the sandbox. Check npm
and the tag before publishing the GitHub release at that exact commit.
Verify the publish workflow, npm package, Desktop asset and updated skills
following [the release guide](../../docs/releasing.md). Use the loopback
fixtures to test installed artifacts without a live key.
