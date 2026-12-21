# MCP 0.4.0 release preparation

Codex Desktop, Windows, release session 01a28f0d, is the sole writer on
`codex/recheck-release-040` from `0e0c91f1db618c03df7efc7ece6c2d0b93573ff7`.
Code checkpoint `9705136dbca3907d282d7dea35c30b79052e2ab2` precedes this note.
No dependency on the lockfile PR or other task branches.

Align the package, source version, plugins, marketplace, Desktop manifest,
release notes and distribution tests. Preserve runtime discovery and require
REST 1.30.0 for Recheck. The owner approved the release PR after checks.
Node 22.14.0 passed npm ci, tests (two macOS skips), production audit,
typecheck, build, pack, distribution and unsigned Desktop bundle checks.
A historical changelog entry was restored and checks repeated before push.

After merge, verify the exact sandbox pair using a disposable owner on
both transports. Record the results for a separate owner decision before
hosted production. Publish v0.4.0 via GitHub only after hosted verification.
No credentials, customer data or environment details belong in this repository.
