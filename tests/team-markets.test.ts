import assert from "node:assert/strict";
import test, { type TestContext } from "node:test";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { createServer } from "../src/server.js";
import { startMockApi } from "./mock-api.js";
import { date, evidence, teamDiscovery, teamPath, watchlist } from "./team-markets.js";

async function connect(t: TestContext, descriptor: unknown, response: unknown = watchlist, status = 200) {
  const api = await startMockApi((req, res) => {
    const publicRead = req.url === "/api/v1/nhl";
    if (!publicRead && req.url !== teamPath) return false;
    res.writeHead(publicRead ? 200 : status, { "content-type": "application/json", "Retry-After": "24" });
    res.end(JSON.stringify(publicRead ? { team_market_research: descriptor } : response));
    return true;
  });
  t.after(() => api.close());
  const [ct, st] = InMemoryTransport.createLinkedPair();
  const server = createServer({ apiKey: "hg_test_synthetic_teams", baseUrl: new URL(api.baseUrl),
    discoveryTtlMs: 300000, timeoutMs: 2000, maxResponseBytes: 1048576 });
  const client = new Client({ name: "teams", version: "1" });
  t.after(async () => { await client.close(); await server.close(); });
  await Promise.all([server.connect(st), client.connect(ct)]);
  return { api, read: (args: Record<string, unknown> = {}) => client.callTool({
    name: "get_team_market_research", arguments: { date, ...args },
  }) };
}

test("legacy, disabled and forged team discovery cannot trigger a protected request", async t => {
  for (const change of [null, { enabled: false }, { enabled: 1 }, { contract_version: 2 }, { method: "GET" },
    { path: "/api/v1/filters" }, { path: "https://untrusted.invalid/research" }, { max_bytes: 999999 }]) {
    const { api, read } = await connect(t, change && { ...teamDiscovery, ...change });
    const result = await read();
    assert.equal(result.isError, true);
    assert.match(JSON.stringify(result), /team_market_research_unavailable/);
    assert.deepEqual(api.requests, [{ path: "/api/v1/nhl", method: "GET" }]);
  }
});

test("malformed team selections fail before discovery, even when a real point would be available", async t => {
  const { api, read } = await connect(t, teamDiscovery);
  const check = { view: "evidence", market: "puck_line", team: "TOR" };
  for (const invalid of [{ date: "2026-02-30" }, { side: "over" }, { market: "moneyline", line: 1 },
    { ...check, line: 0 }, { ...check, line: -1.25 }, { ...check, line: 1001 }, { ...check, side: "under" },
    { ...check, price_american: 110 }, { ...check, line: 1.5, price_american: 99 }, { ...check, team: "tor" },
    { ...check, mode: "shortlist" }, { ...check, limit: 1 }, { ...check, log_limit: 11 },
    { view: "evidence", market: "team_total", side: "over" }, { ...check, market: "game_total" },
    { market: "game_total", line: -6 }, { league_game_id: "../1" }, { price_american: 100 }, { log_limit: 1 },
    { mode: "screen", min_hit_rate: 60 }, { sample: "L5" }, { sort: "edge" }, { price_min: -100, price_max: -110 },
    { mode: "screen", market: "moneyline", total_mode: "both" }, { limit: 21 }, { replay: true }]) {
    assert.equal((await read(invalid)).isError, true, JSON.stringify(invalid));
  }
  assert.deepEqual(api.requests, []);
});

test("incompatible responses, switched sides and priced watchlists fail closed", async t => {
  const [row] = watchlist.rows;
  for (const change of [{ simulation: {} }, { rows: [{ ...row, link: "https://untrusted.invalid" }] }, { schema: "older" }, { date: "2026-12-23" }, { status: "short" }, { view: "evidence" },
    { rows: [{ ...row, line: -1.5 }] }, { rows: [{ ...row, records: [{ team: "TOR", season: { edge_pp: 15 } }] }] },
    { rows: [{ ...row, best: { book: "DK" } }] }, { rows: Array(2).fill(row) }, { rows: [] }]) {
    const { read } = await connect(t, teamDiscovery, { ...watchlist, ...change });
    const result = await read({ market: "puck_line", line: 1.5, limit: 1 });
    assert.equal(result.isError, true);
    assert.match(JSON.stringify(result), /team_market_research_invalid_response/);
  }
});

test("a member quote and opposite handicap must match the exact selection", async t => {
  const row = evidence.rows[0]!;
  for (const changes of [{ price_american: 150 }, { price_source: "book" },
    { records: [row.records[0], { team: "OTT", line: -1.5 }] }]) {
    const { read } = await connect(t, teamDiscovery, { ...evidence, rows: [{ ...row, ...changes }] });
    const result = await read({ view: "evidence", market: "puck_line", team: "TOR", line: -1.5, price_american: 155 });
    assert.equal(result.isError, true);
  }
});

test("complete result includes JSON escaping in its limit and never clips or retries", async t => {
  const { api, read } = await connect(t, teamDiscovery, { ...watchlist, note: '"'.repeat(9500) });
  const result = await read();
  assert.equal(result.isError, true);
  assert.match(JSON.stringify(result), /team_market_research_too_large/);
  assert.ok(Buffer.byteLength(JSON.stringify(result)) < 32768);
  assert.equal(api.requests.length, 2);
  const large = await connect(t, teamDiscovery, { ...watchlist, note: "é".repeat(12400) });
  assert.equal((await large.read()).isError, true);
});

test("quota errors retain retry guidance without credentials or automatic replay", async t => {
  const { api, read } = await connect(t, teamDiscovery, { code: "quota_exhausted", detail: "hg_test_synthetic_teams" }, 429);
  const result = await read();
  assert.equal(result.isError, true);
  assert.match(JSON.stringify(result), /quota_exhausted.*24/);
  assert.doesNotMatch(JSON.stringify(result), /hg_test_synthetic_teams/);
  assert.equal(api.requests.length, 2);
});
