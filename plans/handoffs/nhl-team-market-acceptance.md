# NHL team market owner acceptance

Codex on Windows is the sole writer on `codex/nhl-team-market-acceptance`.
The base and accepted MCP runtime are `28011dbae6bc33bd6e3a82eb5e31cc512eaec671`
(#81). The accepted application source is `af4d6c938f5e05b64ced763489aaf1674e895c08`.
The record and test checkpoint is `557430566df757bb337eb6ee2b7f6fb3d03bf0bc`.
This handoff follows that commit.

The owner approved the sandbox findings and this merge on December 25, 2026.
See [the evidence and limits](../../docs/nhl-team-market-acceptance.md).
The change archives the previous record, updates the current record and
operations guide, and pins the accepted pair and evidence digest in the
deployment test. No runtime files, package versions or deployment rules change.

The full Node 22 profile in `.agents/pipeline.yml` passed on Windows with
267 tests passing and two skips. The locked dependencies still report one
low production advisory and three high development advisories. The hosted
comparison accepted the changed paths and the archived record matched the
previous Git blob.

Before merge, require the three platform checks and their aggregate. After
merge, verify the comparison against the tested runtime and the automatic
sandbox workflow. Check automatic prices on December 26 before recommending
a launch. Production deployment, its human GitHub review and publication
remain separate decisions.
