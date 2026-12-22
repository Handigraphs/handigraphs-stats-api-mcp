# Review my week skill

One of the four job skills approved in the app's `nhl_test_agent_depth` brief.

- **Branch:** `codex/review-my-week-skill` from `3e736f0`. One writer: Claude Code on Windows.
- **Adds:** `review-my-week` in both plugins, under 500 words. It reads the week and the
  record since each rule started, then answers in one table and one next step.
- **Moves:** Track guidance leaves `research-handigraphs-filters`, which keeps only retesting.
- **Versions:** plugins go to 0.5.1, because installed plugins ignore skill changes until
  their version changes. The package, server and Desktop extension stay at 0.5.0.
- **Runtime:** unchanged. Every edited path is distribution-only, so hosted production
  needs no new acceptance for this change.

## Trials

Fresh agents answered "review my week" using the app's own Track calculations: a busy
sandbox test account and a made-up casual member. A small and a mid-size model both
got the figures right. The tools were a local stand-in; no live connection was used.

## Remaining

Merging to `main` publishes the plugins, so it needs the owner's explicit approval.
Members who connect by URL without a plugin do not get skills.
