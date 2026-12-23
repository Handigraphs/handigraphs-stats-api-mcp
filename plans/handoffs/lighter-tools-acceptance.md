# Lighter tool list sign-off

Claude Code on Windows is the sole writer on `codex/lighter-tools-acceptance`, from
`56944d49`. The branch changes only documents, the acceptance file and its test.

- **Status:** waiting for the owner to authorize the merge and the production release.
- **App in production:** commit `9843e1bd`. Its Stats API code is identical to the
  tested app commit, and it advertises the same leads and injury answers.
- **Version:** the hosted server moves from 0.4.0 to 0.5.0. The npm and MCPB release
  of these changes needs a separate version bump after production.
- **After merging:** dispatch the production workflow from current main with the
  accepted app SHA. The owner approves it in GitHub. Then check the live catalog.
