import assert from "node:assert/strict";
import type { IncomingMessage, ServerResponse } from "node:http";
import type { Client } from "@modelcontextprotocol/sdk/client/index.js";
import type { MockApi } from "./mock-api.js";

export const teamPath = "/api/v1/nhl/team-market-research";
export const teamDiscovery = { enabled: true, contract_version: 1, method: "POST", path: teamPath, max_bytes: 24576 };
export const date = "2026-12-26";
const row = {
  league_game_id: "2026020001", away: "TOR", home: "OTT", start: "2026-12-27T00:00:00Z",
  market: "puck_line", side: "team", team: "TOR", line: -1.5,
  matchup: { rank: 9, tier: "favorable", lean: "selected" },
  records: [{ team: "TOR", role: "selected", recent: { success_count: 6, graded_count: 10 },
    season: { success_count: 20, graded_count: 36 } }],
};
export const watchlist = {
  schema: "nhl-team-market-research-v1", date, view: "slate", status: "watchlist",
  coverage: { priced: 0 }, rows: [{ ...row, line: 1.5 }],
};
const screen = {
  ...watchlist, status: "screen",
  rows: [{ ...row, market: "game_total", team: null, side: "over", line: 6, records: [
    { team: "TOR", recent: { success_count: 6, graded_count: 10 } },
    { team: "OTT", recent: { success_count: 6, graded_count: 9, push_count: 1 } },
  ] }],
};
const shortlist = {
  ...watchlist, status: "shortlist", coverage: { priced: 1 },
  rows: [{ ...row, best: { price: 150, book: "DK", confirmed_at: "2026-12-26T23:15:00Z", expires_at: "2026-12-27T00:00:00Z" }, break_even: 0.4, edge_pp: 15.56 }],
};
export const evidence = {
  ...shortlist, view: "evidence", status: "evidence",
  rows: [{ ...shortlist.rows[0], price_american: 155, price_source: "member", records: [
    ...row.records, { team: "OTT", role: "opponent", line: 1.5, recent: { success_count: 5, graded_count: 10 } },
  ] }],
};

const cases = [
  [{ date }, shortlist],
  [{ date, market: "puck_line", line: 1.5 }, watchlist],
  [{ date, mode: "screen", market: "game_total", line: 6, side: "over", total_mode: "both",
    sample: "L10", min_hit_rate: 0.6, sort: "hit_rate" }, screen],
  [{ date, view: "evidence", market: "puck_line", team: "TOR", line: -1.5, price_american: 155 }, evidence],
  [{ date, view: "evidence", market: "game_total", league_game_id: "2026020001", side: "under" },
    { ...watchlist, view: "evidence", status: "empty", reason: "line_required", rows: [], available_lines: [6, 6.5] }],
] as const;

export function teamFixture(req: IncomingMessage, res: ServerResponse) {
  if (req.url === "/api/v1/nhl") {
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ team_market_research: teamDiscovery }));
    return true;
  }
  if (req.url !== teamPath) return false;
  let raw = "";
  req.on("data", chunk => { raw += String(chunk); });
  req.on("end", () => {
    const args = JSON.parse(raw);
    const reply = args.view === "evidence" ? (args.team ? evidence : cases[4][1])
      : args.mode === "screen" ? screen : args.line ? watchlist : shortlist;
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify(reply));
  });
  return true;
}

export async function checkTeamReads(client: Client, api: MockApi) {
  const tool = (await client.listTools()).tools.find(item => item.name === "get_team_market_research");
  assert.equal(tool?.annotations?.readOnlyHint, true);
  assert.equal(tool?.annotations?.destructiveHint, false);
  assert.equal(tool?.inputSchema.additionalProperties, false);
  for (const [args, expected] of cases) {
    const result = await client.callTool({ name: "get_team_market_research", arguments: args });
    assert.equal(result.isError, undefined, JSON.stringify(result));
    assert.equal(result.structuredContent, undefined);
    assert.deepEqual(result.content, [{ type: "text", text: JSON.stringify(expected) }]);
  }
  const calls = api.requests.filter(req => req.path.startsWith("/api/"));
  assert.deepEqual(calls.shift(), { path: "/api/v1/nhl", method: "GET" });
  assert.deepEqual(calls.map(item => [item.method, item.path, JSON.parse(item.body!)]),
    cases.map(([args]) => ["POST", teamPath, args]));
  assert.ok(calls.every(item => item.authorization && !item.idempotencyKey));
}
