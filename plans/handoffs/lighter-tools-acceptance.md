# Lighter tools and fewer calls sign-off

Claude Code on Windows is the sole writer on `codex/lighter-tools-acceptance`. The
branch started at `56944d49` and now includes main at `439f8d58`. It changes only
documents, the acceptance file and its test.

- **Status:** waiting for the owner to authorize the merge and the production release.
  An earlier version of this record named `56944d49` and never merged.
- **App in production:** commit `9843e1bd`, contract 1.37.0. It advertises the same
  leads, evidence, odds, goalie and injury features as the tested app. The one
  difference in shared service code is the website's bet-link helper.
- **Version:** the hosted server moves from 0.4.0 to 0.5.0. The npm and MCPB release
  of these changes needs a separate version bump after production.
- **After merging:** dispatch the production workflow from current main with the
  accepted app SHA. The owner approves it in GitHub. Then check the live catalog.
