# Recheck hosted release

Codex Desktop on Windows, session 01a28f0d, is the sole writer on
`codex/nhl-recheck-acceptance`. Base `f27055f8360d80e78a89ef63e6718c0685220bd0`
contains the 0.4.0 release preparation and all four reads. The acceptance
checkpoint `c778d767077689605e42e079f29fdcd843381e07` precedes this handoff.
No dependency on other open branches.

The owner accepted [the bounded results](../../docs/nhl-recheck-acceptance.md)
and authorized merge on green, then hosted dispatch. The prior record is
archived. The production comparison permits only non-runtime paths.
Node 22 passed the complete profile, with 235 tests passing, two platform
skips and a clean runtime audit. No current sandbox offer was present.

Require CI, runtime comparison and native production review. Check the
hosted catalog and visibility before publishing v0.4.0 on the validated
commit. Confirm npm and Desktop artifacts independently. No production
configuration changes or access expansion.
