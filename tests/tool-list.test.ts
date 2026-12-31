import assert from "node:assert/strict";
import test, { type TestContext } from "node:test";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { createServer } from "../src/server.js";
import { startActionMockApi } from "./mock-api.js";

async function connect(t: TestContext) {
  const api = await startActionMockApi(); t.after(() => api.close());
  const server = createServer({ apiKey: "hg_test_tools", baseUrl: new URL(api.baseUrl), timeoutMs: 1000,
    discoveryTtlMs: 300000, maxResponseBytes: 1024 * 1024 }, { enablePropEvidence: true });
  const client = new Client({ name: "tool-list", version: "1" });
  const [a, b] = InMemoryTransport.createLinkedPair();
  t.after(async () => { await client.close(); await server.close(); });
  await Promise.all([server.connect(a), client.connect(b)]);
  return { api, client, tools: (await client.listTools()).tools };
}
const operation_id = "3600b508-8aa9-4148-be37-cbed6b6a1253";
const rule = { table: "nhl_skaters", split: "sea", criteria: [{ column: "stats.goals", condition: "gte", value: 3 }] };
const settings = { start_date: "2025-10-08", end_date: "2026-04-16", season: 20252026, game_type: 2,
  market: "skater_shots_on_goal", side: "over", line: 2.5, min_sample: 25 };

test("the tool list stays small enough to load with every message", async t => {
  const { tools } = await connect(t);
  assert.equal(tools.length, 32);
  const bytes = Buffer.byteLength(JSON.stringify(tools.map(({ name, description, inputSchema }) => ({ name, description, inputSchema }))));
  t.diagnostic(`tool_list_bytes=${bytes}`);
  // About 8,000 tokens. Before raising this, look for repeated text or a rule copied into a second tool.
  assert.ok(bytes <= 34000, `tool list is ${bytes} bytes`);
  for (const tool of tools) assert.ok((tool.description ?? "").length <= 700, `${tool.name} description is ${tool.description?.length} characters`);
});

test("an agent without the plugin skills is told to answer a leads question with one call", async t => {
  const { client, tools } = await connect(t);
  const instructions = client.getInstructions() ?? "";
  assert.match(instructions, /fewest calls/);
  assert.match(instructions, /team leads take one get_team_market_research call/);
  assert.match(instructions, /prop leads take one get_slate_brief call/);
  assert.match(instructions, /check one player prop, make one get_player_prop_evidence call/);
  assert.match(instructions, /No leads or no price is an answer/);
  assert.ok(instructions.length <= 500, `instructions are ${instructions.length} characters`);
  const description = (name: string) => tools.find(tool => tool.name === name)!.description!;
  assert.match(description("get_slate_brief"), /answer from this one call/);
  assert.match(description("get_slate_brief"), /No leads is an answer: say why and stop/);
  assert.match(description("query_stats"), /prop leads use get_slate_brief alone/);
  assert.match(description("get_player_prop_evidence"), /players the member names/);
  assert.match(description("get_game_odds"), /not to check prop leads/);
  assert.match(description("run_filter"), /Build it from connected_steps in describe_filter_capabilities/);
  assert.match(description("run_filter"), /in one call, not separate stat lookups/);
  assert.match(description("run_filter"), /table hockey-team-stats finds teams .* count skaters/);
});

test("a stats question with a made-up input is refused by name instead of returning other players", async t => {
  const { api, client, tools } = await connect(t);
  const tool = tools.find(item => item.name === "query_stats")!;
  assert.equal(tool.inputSchema.additionalProperties, false);
  assert.match(JSON.stringify(tool.inputSchema.properties!.entity_id), /no name search/);
  const before = api.requests.length;
  const result = await client.callTool({ name: "query_stats", arguments: { sport: "mlb", resource: "batters", player_search: "Judge" } });
  assert.equal(result.isError, true);
  assert.match(JSON.stringify(result), /player_search/);
  assert.equal(api.requests.length, before, "refused before any request");
});

test("only validate_filter publishes the full rule format, and the others say where it is", async t => {
  const { tools } = await connect(t);
  const full = tools.filter(tool => /"lineupOffset"/.test(JSON.stringify(tool.inputSchema))).map(tool => tool.name);
  assert.deepEqual(full, ["validate_filter"]);
  for (const name of ["run_filter", "save_filter", "update_saved_filter", "start_filter_research"]) {
    const published = JSON.stringify(tools.find(tool => tool.name === name)!.inputSchema.properties!.rule);
    assert.match(published, /validate_filter/, name);
    assert.match(published, /"required":\["table","split","criteria"\]/, name);
  }
  const definition = JSON.stringify(tools.find(tool => tool.name === "update_saved_research")!.inputSchema);
  for (const field of ["table", "criteria", "season", "game_type", "start_date", "end_date", "market", "side", "line", "min_sample"]) {
    assert.ok(definition.includes(field), field);
  }
});

test("dates and IDs publish a format, not a pattern, and are still checked", async t => {
  const { api, client, tools } = await connect(t);
  assert.doesNotMatch(JSON.stringify(tools), /02-29|\[0-9a-fA-F\]\{8\}/);
  assert.match(JSON.stringify(tools.find(tool => tool.name === "get_slate_brief")!.inputSchema.properties!.date), /"format":"date"/);
  for (const [name, args] of [["get_slate_brief", { sport: "nhl", date: "2026-02-30" }], ["get_game_odds", { date: "tonight" }],
    ["get_saved_research", { idea_id: "42" }], ["start_filter_research", { ...settings, operation_id: "again", rule }],
    ["start_filter_research", { ...settings, operation_id, rule, end_date: "2026-13-01" }]] as const) {
    assert.equal((await client.callTool({ name, arguments: args })).isError, true, name);
  }
  assert.equal(api.requests.length, 0);
});

test("a bad rule is refused before any request with the field to fix, in every tool that takes one", async t => {
  const { api, client } = await connect(t);
  const bad = { ...rule, criteria: [{ column: "stats.goals", condition: "at_least", value: 3 }] };
  const definition = { config: { ...bad, season: 20252026, game_type: 2, window: { start_date: settings.start_date, end_date: settings.end_date },
    market: settings.market, side: "over", line: 2.5, min_sample: 25 } };
  for (const [name, args, field] of [
    ["run_filter", { rule: bad }, /rule\.criteria\.0\.condition/],
    ["save_filter", { operation_id, name: "Goals", rule: bad }, /rule\.criteria\.0\.condition/],
    ["save_filter", { operation_id, name: "Goals", rule, research_idea: { name: "Goals", definition } }, /definition\.config\.criteria\.0\.condition/],
    ["update_saved_filter", { filter_id: 4, revision: 1, name: "Goals", rule: { ...rule, extra_key: "hg_test_tools" } }, /extra_key/],
    ["update_saved_research", { idea_id: operation_id, revision: 1, name: "Goals", definition }, /definition\.config\.criteria\.0\.condition/],
    ["start_filter_research", { ...settings, operation_id, rule: bad }, /rule\.criteria\.0\.condition/],
  ] as const) {
    const result = await client.callTool({ name, arguments: args });
    assert.equal(result.isError, true, name);
    const text = JSON.stringify(result.content);
    assert.match(text, field, name); assert.match(text, /invalid_tool_input/, name);
    assert.doesNotMatch(text, /at_least|hg_test_tools|mcp_internal_error/, name);
  }
  assert.equal(api.requests.length, 0);
});
