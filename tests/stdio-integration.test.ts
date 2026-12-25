import assert from "node:assert/strict";
import { resolve } from "node:path";
import test from "node:test";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { startMockApi, startAgentMockApi, startActionMockApi, MOCK_JOB_ID } from "./mock-api.js";
import { shotFixture, checkShotReads } from "./recheck.js";
import { teamFixture, checkTeamReads } from "./team-markets.js";
import { checkTrackReads, trackFixture } from "./track.js";
import { checkTennisQueries, tennisFixture } from "./tennis.js";

test("official stdio client reads team research on the same API-key connection", async t => {
  const api = await startMockApi(teamFixture);
  t.after(() => api.close());
  const transport = new StdioClientTransport({
    command: process.execPath, args: [resolve(".test-dist/src/index.js")],
    env: { HANDIGRAPHS_API_KEY: "hg_test_stdio", HANDIGRAPHS_API_BASE_URL: api.baseUrl }, stderr: "pipe",
  });
  let diagnostics = "";
  transport.stderr?.on("data", chunk => { diagnostics += String(chunk); });
  const client = new Client({ name: "stdio-teams", version: "1" });
  t.after(() => client.close());
  await client.connect(transport);
  await checkTeamReads(client, api);
  assert.ok(api.requests.every(req => !req.authorization || req.authorization === "Bearer hg_test_stdio"));
  assert.doesNotMatch(diagnostics, /hg_test_stdio|price_american|TOR/);
});

test("official stdio client checks saved and published shots with private read-only requests", async t => {
  const shots = shotFixture();
  const api = await startMockApi(shots.respond);
  t.after(() => api.close());
  const transport = new StdioClientTransport({
    command: process.execPath, args: [resolve(".test-dist/src/index.js")],
    env: { HANDIGRAPHS_API_KEY: "hg_test_stdio", HANDIGRAPHS_API_BASE_URL: api.baseUrl }, stderr: "pipe",
  });
  let diagnostics = "";
  transport.stderr?.on("data", chunk => { diagnostics += String(chunk); });
  const client = new Client({ name: "stdio-shots", version: "1" });
  t.after(() => client.close());
  await client.connect(transport);
  await checkShotReads(client, api, shots.state);
  assert.ok(api.requests.every(req => !req.authorization || req.authorization === "Bearer hg_test_stdio"));
  assert.doesNotMatch(diagnostics, /hg_test_stdio|Sam Rivers/);
});

test("official stdio client reads the member's own Track results with private read-only requests", async t => {
  const track = trackFixture();
  const api = await startMockApi(track.respond);
  t.after(() => api.close());
  const transport = new StdioClientTransport({
    command: process.execPath, args: [resolve(".test-dist/src/index.js")],
    env: { HANDIGRAPHS_API_KEY: "hg_test_stdio", HANDIGRAPHS_API_BASE_URL: api.baseUrl }, stderr: "pipe",
  });
  let diagnostics = "";
  transport.stderr?.on("data", chunk => { diagnostics += String(chunk); });
  const client = new Client({ name: "stdio-track", version: "1" });
  t.after(() => client.close());
  await client.connect(transport);
  await checkTrackReads(client, api, track.state);
  assert.ok(api.requests.every(req => !req.authorization || req.authorization === "Bearer hg_test_stdio"));
  assert.doesNotMatch(diagnostics, /hg_test_stdio|Sam Rivers|Shot volume/);
});

test("stdio Tennis queries respect discovery, tour, calendar dates and cursor scope", async (t) => {
  const api = await startMockApi(tennisFixture);
  t.after(() => api.close());
  const transport = new StdioClientTransport({
    command: process.execPath, args: [resolve(".test-dist/src/index.js")],
    env: { HANDIGRAPHS_API_KEY: "hg_test_stdio", HANDIGRAPHS_API_BASE_URL: api.baseUrl }, stderr: "pipe",
  });
  let diagnostics = "";
  transport.stderr?.on("data", chunk => { diagnostics += String(chunk); });
  const client = new Client({ name: "stdio-tennis", version: "1" });
  t.after(() => client.close());
  await client.connect(transport);
  await checkTennisQueries(client, api);
  assert.equal(diagnostics.includes("hg_test_stdio"), false);
  assert.ok(api.requests.every(req => !req.authorization || req.authorization === "Bearer hg_test_stdio"));
});

test("official MCP client communicates with the built server over stdio", async (t) => {
  const path = "/api/v1/nhl/goalie-status";
  const schema = "nhl-goalie-status-v1";
  const date = "2026-11-09";
  const api = await startMockApi((request, response) => {
    const target = new URL(request.url!, "http://localhost").pathname;
    if (target !== "/api/v1/nhl" && target !== path) return false;
    response.writeHead(200, { "content-type": "application/json" });
    response.end(JSON.stringify(target === path
      ? { schema, sport: "nhl", date, games: [], next_cursor: null }
      : { goalie_status: { enabled: true, contract_version: 1, method: "GET", path, schema } }));
    return true;
  });
  t.after(() => api.close());
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [resolve(".test-dist/src/index.js")],
    env: { HANDIGRAPHS_API_KEY: "hg_test_stdio", HANDIGRAPHS_API_BASE_URL: api.baseUrl, HANDIGRAPHS_HTTP_TIMEOUT_MS: "2000" },
    stderr: "pipe",
  });
  let stderr = ""; transport.stderr?.on("data", (chunk) => { stderr += String(chunk); });
  const client = new Client({ name: "stdio-test", version: "1.0.0" });
  t.after(async () => { await client.close(); });
  await client.connect(transport);
  assert.equal(client.getServerVersion()?.version, "0.6.0");
  const listed = await client.callTool({ name: "list_resources", arguments: { sport: "mlb" } });
  assert.equal(listed.isError, undefined);
  assert.match(((listed as { content: Array<{ text: string }> }).content[0]?.text ?? ""), /batters/);
  const goalies = await client.callTool({ name: "get_goalie_status", arguments: { date } });
  assert.equal(goalies.isError, undefined);
  assert.equal(goalies.structuredContent, undefined);
  assert.match(JSON.stringify(goalies.content), /nhl-goalie-status-v1/);
  assert.equal(api.requests.find(request => request.path.startsWith(path))?.authorization, "Bearer hg_test_stdio");
  assert.equal(stderr.includes("hg_test_stdio"), false);
});

test("official stdio client validates and runs a saved filter without saving or leaking credentials", async (t) => {
  const api = await startAgentMockApi(); t.after(() => api.close());
  const transport = new StdioClientTransport({
    command: process.execPath, args: [resolve(".test-dist/src/index.js")],
    env: { HANDIGRAPHS_API_KEY: "hg_test_stdio", HANDIGRAPHS_API_BASE_URL: api.baseUrl, HANDIGRAPHS_HTTP_TIMEOUT_MS: "2000" }, stderr: "pipe",
  });
  let stderr = ""; transport.stderr?.on("data", (chunk) => { stderr += String(chunk); });
  const client = new Client({ name: "stdio-agent-test", version: "1" });
  t.after(() => client.close());
  await client.connect(transport);
  assert.equal((await client.listTools()).tools.length, 31);
  for (const name of ["validate_filter", "run_filter"]) {
    const result = await client.callTool({ name, arguments: { filter_id: 42, revision: 7 } });
    assert.equal(result.isError, undefined);
    assert.equal(JSON.stringify(result).includes("hg_test_stdio"), false);
    assert.match(JSON.stringify(result), /"persisted":false/);
  }
  assert.equal(api.requests.filter((request) => request.method === "POST").length, 2);
  assert.equal(api.requests.some((request) => request.path === "/api/v1/filters"), false);
  assert.equal(stderr.includes("hg_test_stdio"), false);
});

test("Codex setup mode starts without a key and exposes only setup", async (t) => {
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [resolve(".test-dist/src/index.js")],
    env: { HANDIGRAPHS_CODEX_SETUP: "1" },
    stderr: "pipe",
  });
  const client = new Client({ name: "stdio-setup-test", version: "1.0.0" });
  t.after(async () => { await client.close(); });
  await client.connect(transport);
  assert.deepEqual((await client.listTools()).tools.map((tool) => tool.name), ["configure_api_key"]);
});

test("official stdio client saves once, submits research, resumes partial results and cancels with an empty body", async (t) => {
  const api = await startActionMockApi(); t.after(() => api.close());
  const transport = new StdioClientTransport({
    command: process.execPath, args: [resolve(".test-dist/src/index.js")],
    env: { HANDIGRAPHS_API_KEY: "hg_test_stdio", HANDIGRAPHS_API_BASE_URL: api.baseUrl, HANDIGRAPHS_HTTP_TIMEOUT_MS: "2000" },
    stderr: "pipe",
  });
  let stderr = ""; transport.stderr?.on("data", (chunk) => { stderr += String(chunk); });
  const client = new Client({ name: "stdio-actions-test", version: "1" });
  t.after(() => client.close()); await client.connect(transport);
  const rule = { table: "nhl_skaters", split: "season", criteria: [{ column: "stats.shotsPerGame", condition: "gte", value: 3 }] };
  const save = { operation_id: "3600b508-8aa9-4148-be37-cbed6b6a1253", name: "SOG candidate", rule };
  for (let attempt = 0; attempt < 2; attempt++) {
    const result = await client.callTool({ name: "save_filter", arguments: save });
    assert.equal(result.isError, undefined); assert.equal(JSON.stringify(result).includes("hg_test_stdio"), false);
  }
  assert.equal(api.effects.filters, 1);
  const job = await client.callTool({ name: "start_filter_research", arguments: {
    operation_id: "3600b508-8aa9-4148-be37-cbed6b6a1254", rule,
    season: 20252026, game_type: 2, start_date: "2025-10-01", end_date: "2026-04-15",
    market: "sog", side: "over", line: 2.5, min_sample: 25,
  } });
  assert.equal(job.isError, undefined); assert.equal(api.effects.jobs, 1);
  const result = await client.callTool({ name: "get_filter_research", arguments: { job_id: MOCK_JOB_ID, mode: "result" } });
  assert.equal(result.isError, undefined); assert.match(JSON.stringify(result), /"status":"partial"/);
  const cancel = await client.callTool({ name: "cancel_filter_research", arguments: { job_id: MOCK_JOB_ID } });
  assert.equal(cancel.isError, undefined); assert.equal(api.requests.at(-1)?.body, undefined);
  assert.equal(api.effects.cancels, 1); assert.equal(stderr.includes("hg_test_stdio"), false);
});
