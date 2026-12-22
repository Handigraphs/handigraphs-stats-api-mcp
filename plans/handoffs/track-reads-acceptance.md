# Track reads sign-off

Claude Code on Windows is the sole writer on `codex/track-reads-acceptance`, from
`2616838a`. The branch changes only documents, the acceptance file and its test.

- **Status:** draft. It is not accepted until the owner merges it.
- **Before merging:** the app's production web deploy must be live, because the
  tools need the Track operations from contract 1.33.0.
- **Version:** the hosted server keeps 0.4.0 for now. `docs/releasing.md` verifies
  the hosted server in production first; the package version bump is a separate
  release change after that.
- **After merging:** dispatch the production workflow from current main with the
  accepted app SHA. The owner approves it in GitHub. Then check the live catalog.
