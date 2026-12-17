# Tennis in the Handigraphs MCP

- Branch `codex/tennis-query-support` from `ccc2ad94a456e4897e105d2a193ff3486e22b1ff`
- Writer Codex Desktop, Windows, isolated worktree, 2026-12-17
- Code checkpoint `82e5074686f2fa77986f55c98266897d592a1251`. The following commit adds this handoff.
- Runtime audit prerequisite `edb0b419d618331a8d7afc48842c30c3569986ae` independently updates the cross-spawn lock entry. The change matches #65 exactly. No unfinished branch is required.

`src/server.ts` and `src/query.ts` share optional `tour` and `date` inputs across stdio and hosted HTTP. The tool catalog is `tennis-query-v1`. Resource and split discovery control availability. The API owns the rolling date window. Both query skills and the package descriptions reflect the same scope. Native filters, Angles and tracking are unchanged.

## Validation

Use Node 22 and the full `.agents/pipeline.yml` MCP profile. The original production audit failed on cross-spawn. After the lock update, the production audit, type checks, build, package, distribution and MCPB checks passed. Windows passed 229 tests with two macOS-only skips. The unrestricted npm audit still flags three development dependency entries. Official-client tests exercised both transports against synthetic data and a loopback OAuth issuer, including four populated samples, unsupported options, conflicting dates, empty results and cursor forwarding.

`npm run audit:discovery:sandbox` verified the public catalog of 11 resources, full and compact Tennis descriptions, 41 player metrics, 43 matchup metrics and 12 splits each. The sandbox advertised contract 1.28.2. A local probe validated four query URLs against public discovery and intercepted the protected requests. Use the named npm scripts because Windows PowerShell can drop forwarded flags.

## Remaining work

A temporary sandbox key was unavailable. Run `npm run audit:tennis:sandbox` with a user-supplied temporary sandbox key in the process environment only. This checks each tour's players and historical 2026-01-18 matchups, including missing historical moneylines. Review hosted browser OAuth on the intended sandbox build separately. No live protected acceptance, hosted deployment, owner acceptance update, version bump or publication occurred. Merge, deployment and release remain separate decisions.
