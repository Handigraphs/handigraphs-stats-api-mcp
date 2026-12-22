# Track reads sign-off

Claude Code on Windows is the sole writer on `codex/track-reads-acceptance`, from
`2616838a`. The branch changes only documents, the acceptance file and its test.

- **Status:** draft. It is not accepted until the owner merges it.
- **Before merging:** the app's production web deploy must be live, because the
  tools need the Track operations from contract 1.33.0.
- **Open choice:** a version bump touches the runtime. If the package release
  should ship with the hosted one, merge the bump first, repeat the sandbox test
  on that commit and regenerate this record.
- **After merging:** dispatch the production workflow from current main with the
  accepted app SHA. The owner approves it in GitHub. Then check the live catalog.
