# NHL Recheck agent reads

Local review checkpoint for PR 9B on `codex/recheck-mcp`. Codex Desktop on
Windows, session `pr9_mcp`, is the sole writer. Base
`91aadd639741b10079ec32756ccf0da195026708`. The unrelated lockfile PR does
not affect this branch. Latest code checkpoint
`2608e0e63cf1fe858491e97dc56eb2d2be752467` precedes this note. The app
review used base `a8058711` with API code `c789bcec`.

## Interface and dependency

Depends on the application's PR 9A advertising the four exact Recheck GET
operations in REST 1.30.0 and supporting the corresponding Home links. Use
`src/discovery.ts`, `src/agent-read.ts` and `src/recheck.ts`. The tools are
`list_saved_shots`, `get_saved_shot`, `list_published_shots` and
`get_published_shot`. Each performs one private GET after public discovery.
The app owns access, rate limits, account-bound pagination and comparison
logic. No new cache, write, research job, tracking action or credential.
Both clients keep gated sports out of static tool metadata and follow live
resource discovery. Catalog revision `nhl-recheck-v1`. Package and plugin
versions are unchanged.

## Validation

Node 22.14.0, official MCP SDK 1.32.1. Ran the full `.agents/pipeline.yml`
profile with `npm ci`, tests, production audit, type checks, build, package,
distribution and MCPB checks. 234 tests passed and two macOS-only tests
skipped on Windows. Production audit clean. The existing unrestricted npm
audit still reports three high-severity development dependency entries.
No dependency or lockfile changes. Local packaging produces an unsigned
test artifact. `git diff --check` passed.

The committed synthetic cases cover both official clients, read-only scope,
selectors, discovery, missing prices, removal, rate limits, revocation,
past shots, no movement across books and enabled/disabled sport visibility.
Also replayed eight synthetic responses from the app implementation through
each client on loopback. All 16 checks passed, including both comparisons,
missing quote, past list and detail, and removed 404. Return links resolve
against the configured API origin. The revised code and both transports
passed the full profile and fixture replay again. Tests cover malformed,
duplicate, off-origin, mismatched and query-string selectors. A signed-out
website visit drops the private fragment. All tools returning links advise
signing in first and reopening the original link if prompted. No live
credentials or data were used.

## Review and release

Keep local pending owner approval. No push, PR, deployment, acceptance
update or publication. Sandbox prop evidence was disabled during app review.
Recheck discovery requires it. Enabling that gate needs separate approval.
Once the API advertises the operations, verify both transports separately
against sandbox, including old saves, deletion and missing quotes.
Record exact source commits and actual client versions. Follow repository
approval gates for any merge, hosted deployment, npm or MCPB release.
