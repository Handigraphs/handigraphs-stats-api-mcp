import assert from "node:assert/strict";
import test from "node:test";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { createServer } from "../src/server.js";
import { id as shotId, operations as shotOperations, selector as shotSelector, shotFixture } from "./recheck.js";
import { operations as trackOperations, trackFixture } from "./track.js";
import { agentDescriptor, startAgentMockApi } from "./mock-api.js";

async function connect(baseUrl: string) {
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  const server = createServer({ apiKey: "hg_test_never_log", baseUrl: new URL(baseUrl), discoveryTtlMs: 300000, timeoutMs: 2000, maxResponseBytes: 1024 * 1024 });
  const client = new Client({ name: "agent-research-test", version: "1" });
  await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);
  return { client, close: async () => { await client.close(); await server.close(); } };
}
const rule = { table: "nhl_skaters", split: "season", criteria: [
  { column: "sogPerGame", condition: "gte", value: 3, orGroup: 0 },
  { column: "toiPerGame", condition: "gte", value: "18:00", split: "last10", compareColumn: "toiPerGame", compareSplit: "season", orGroup: 1 },
], sample_context: { sport: "nhl", season: "20262027", game_type: 2 } };

test('fresh client gets independent priced Gamecenter watches with one protected read and explicit support', async t => {
  for (const enabled of [true, false]) {
    const descriptor = agentDescriptor();
    descriptor.gamecenter = { ...(descriptor.gamecenter as Record<string, unknown>), current_offers: {
      enabled, parameter: 'include_current_offers', schema: 'nhl-gamecenter-current-offers-v1' } };
    const props = [{ player_id: 1, player: 'Named watch', market: 'SOG', pick: 'Over', status: 'watch',
      reasoning: 'Accepted reasoning.', evidence_ids: ['fact:1'] }];
    const packet = { sport: 'nhl', game_id: 'opaque', analysis: { props },
      current_offers: { schema: 'nhl-gamecenter-current-offers-v1', as_of: '2026-11-15T11:00:00Z',
        live_checked: false, status: 'ready', coverage: { requested: 1, returned: 1, omitted: 0 },
        items: [{ prop_index: 0, player_id: '1', watch_market: 'SOG', market: 'skater_shots_on_goal',
          side: 'over', status: 'available', line: 4.5, price_american: -110,
          source_market_key: 'player_shots_on_goal', fetched_at: '2026-11-15T10:55:00Z' }] } };
    const api = await startAgentMockApi((request, response) => {
      const path = new URL(request.url!, 'http://localhost').pathname;
      if (path !== '/api/v1' && !path.startsWith('/api/v1/nhl/gamecenter/')) return false;
      response.writeHead(200, { 'content-type': 'application/json' });
      response.end(JSON.stringify(path === '/api/v1' ? { sports: [{ id: 'nhl' }], agent: descriptor } : packet));
      return true;
    }); t.after(() => api.close());
    const connection = await connect(api.baseUrl); t.after(() => connection.close());
    const tool = (await connection.client.listTools()).tools.find(item => item.name === 'get_gamecenter_packet')!;
    assert.ok(tool.inputSchema.properties!.include_current_offers);
    const result = await connection.client.callTool({ name: 'get_gamecenter_packet', arguments: {
      sport: 'nhl', game_id: 'opaque', compact: true, include_current_offers: true } });
    assert.equal(result.isError === true, !enabled);
    const calls = api.requests.filter(item => item.authorization);
    assert.equal(calls.length, enabled ? 1 : 0);
    if (enabled) {
      assert.ok(calls[0]!.path.includes('include_current_offers=true'));
      const body = JSON.parse((result.content as { text: string }[])[0]!.text);
      assert.equal(body.current_offers.items[0].line, 4.5);
      assert.equal(body.analysis.props[0].reasoning, props[0]!.reasoning);
      assert.deepEqual(body.citation_ids, ['fact:1']);
    }
  }
});

test("official client exposes sixteen focused read tools and preserves native rules and response context", async (t) => {
  const api = await startAgentMockApi(); t.after(() => api.close());
  const connection = await connect(api.baseUrl); t.after(() => connection.close());
  const tools = (await connection.client.listTools()).tools;
  assert.equal(tools.length, 31);
  assert.equal(tools.some((item) => /http_request/.test(item.name)), false);
  for (const tool of tools.slice(3, 19)) {
    assert.deepEqual(tool.annotations, { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true });
    assert.equal(tool.inputSchema.additionalProperties, false);
  }
  for (const table of ["batters", "starters", "nhl_skaters", "nhl_goalies"]) {
    const result = await connection.client.callTool({ name: "describe_filter_capabilities", arguments: { table } });
    assert.equal(result.isError, undefined);
    assert.match(JSON.stringify(result), /seconds/);
    assert.match(JSON.stringify(result), /research_worker_unavailable/);
    assert.doesNotMatch(JSON.stringify(result), /default_sections/);
  }
  const account = await connection.client.callTool({ name: "describe_filter_capabilities", arguments: {} });
  assert.match(JSON.stringify(account), /default_sections/);
  const listed = await connection.client.callTool({ name: "list_saved_filters", arguments: { table: "nhl_skaters", cursor: "cursor&not=a-query", page_size: 2 } });
  assert.match(JSON.stringify(listed), /unsupported_filter/);
  assert.match(JSON.stringify(listed), /next-owned-page/);
  const fetched = await connection.client.callTool({ name: "get_saved_filter", arguments: { filter_id: 42 } });
  assert.deepEqual((fetched.structuredContent as { metadata: { etag: string } }).metadata.etag, '"7"');
  assert.match(JSON.stringify(fetched), /research\/filters\/42/);
  for (const name of ["validate_filter", "run_filter"]) {
    const args = name === "run_filter" ? { rule, cursor: "same-evaluation", page_size: 1 } : { rule };
    const result = await connection.client.callTool({ name, arguments: args });
    assert.equal(result.isError, undefined);
    const payload = (result.structuredContent as { response: Record<string, unknown> }).response;
    assert.deepEqual(payload.request, args);
    assert.equal(payload.count, 0);
    assert.deepEqual(payload.qualifiers, []);
    assert.equal(payload.evaluation_token, "opaque-evaluation");
    assert.equal(payload.persisted, false);
  }
  await connection.client.callTool({ name: "run_filter", arguments: { filter_id: 42, revision: 7 } });
  for (const [name, args] of [
    ["list_saved_research", { page_size: 50, cursor: "owned-idea-page" }],
    ["get_saved_research", { idea_id: "f7e3a6ca-e19f-4bc9-85e9-f416bad81b43" }],
  ] as const) {
    const result = await connection.client.callTool({ name, arguments: args });
    assert.equal(result.isError, undefined);
    assert.match(JSON.stringify(result), /"archived":false/);
  }
  assert.equal(api.requests.filter((request) => request.path === "/api/v1").every((request) => !request.authorization), true);
  assert.equal(api.requests.filter((request) => request.path !== "/api/v1").every((request) => request.authorization === "Bearer hg_test_never_log"), true);
  assert.ok(api.requests.some((request) => request.path.includes("cursor=cursor%26not%3Da-query")));
  assert.equal(api.requests.filter((request) => request.method === "POST").length, 3);
});

test("saved shot and Track reads reject missing or redirected operations and invalid selectors before any private call", async t => {
  const calls: Array<[string, Record<string, unknown>]> = [
    ["get_saved_shot", { save_id: shotId }], ["list_saved_shots", {}],
    ["get_published_shot", shotSelector], ["list_published_shots", { slate_date: shotSelector.slate_date }],
    ["list_tracked_rules", {}], ["get_tracked_rule", { rule_id: 7 }], ["list_tracked_entries", {}],
  ];
  for (const descriptor of [{}, { method: "POST", path: "/api/v1/filters" }, { method: "GET", path: "/api/v1/research/ideas" }]) {
    const operations = Object.fromEntries(Object.keys({ ...shotOperations, ...trackOperations }).map(key => [key, descriptor]));
    const api = await startAgentMockApi((req, res) => {
      if (req.url !== "/api/v1") return false;
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ agent: { operations } })); return true;
    });
    t.after(() => api.close());
    const connection = await connect(api.baseUrl); t.after(() => connection.close());
    for (const [name, args] of calls) {
      const result = await connection.client.callTool({ name, arguments: args });
      assert.equal(result.isError, true);
      assert.match(JSON.stringify(result), /agent_operation_unavailable/);
    }
    assert.equal(api.requests.length, 1);
    assert.equal(api.requests[0]?.authorization, undefined);
  }

  const fixture = shotFixture();
  const api = await startAgentMockApi(fixture.respond); t.after(() => api.close());
  const connection = await connect(api.baseUrl); t.after(() => connection.close());
  for (const [name, args] of [
    ["get_saved_shot", { save_id: "../filters" }], ["get_saved_shot", { save_id: shotId.toUpperCase() }],
    ["get_saved_shot", { save_id: shotId, user_id: 3 }], ["list_saved_shots", { period: "today" }],
    ["list_saved_shots", { cursor: "x".repeat(2049) }], ["list_saved_shots", { page_size: 51 }],
    ["list_published_shots", { slate_date: "2026-02-29" }], ["get_published_shot", { ...shotSelector, revision: "x" }],
    ["get_published_shot", { ...shotSelector, candidate_id: "abc\nxyz" }],
    ["list_published_shots", { slate_date: "0000-01-01" }],
    ["get_published_shot", { ...shotSelector, candidate_id: "   " }],
    ["get_published_shot", { ...shotSelector, candidate_id: "x".repeat(257) }],
    ["get_tracked_rule", {}], ["get_tracked_rule", { rule_id: "7" }], ["get_tracked_rule", { rule_id: 0 }],
    ["get_tracked_rule", { rule_id: 7, user_id: 3 }], ["list_tracked_rules", { user_id: 3 }],
    ["list_tracked_rules", { sport: "tennis" }], ["list_tracked_rules", { page_size: 51 }], ["list_tracked_rules", { cursor: "a b" }],
    ["list_tracked_rules", { period: "week", date: "2026-02-29" }], ["list_tracked_rules", { date: "2026-12-16" }],
    ["get_tracked_rule", { rule_id: 7, period: "all_time", date: "2026-12-16" }],
    ["list_tracked_entries", { source: "edgecenter" }], ["list_tracked_entries", { status: "won" }],
  ] as const) assert.equal((await connection.client.callTool({ name, arguments: args })).isError, true);
  assert.equal(api.requests.length, 0);
});

test("recheck refuses mismatched identity, stale revision, unsafe links, cross-book movement and oversized data", async t => {
  const shots = shotFixture();
  const api = await startAgentMockApi(shots.respond); t.after(() => api.close());
  const connection = await connect(api.baseUrl); t.after(() => connection.close());
  const get = (name: string, args: Record<string, unknown>) => connection.client.callTool({ name, arguments: args });
  for (const patch of [{ revision: "b".repeat(64) }, { candidate_id: "different" }, { slate_date: "2026-12-21" }]) {
    const mismatch = await get("get_published_shot", { ...shotSelector, ...patch });
    assert.equal(mismatch.isError, true);
    assert.match(JSON.stringify(mismatch), /invalid_recheck_response/);
  }
  const link = shots.state.publicationLink;
  for (const bad of ["https://example.org" + link, "/" + link, link + "&revision=" + shotSelector.revision,
    link.replace("#shot=", "?shot="), link.replace("%25", "%"), link.replace("%2B", "+"),
    link.replace("2026-12-20", "2026-12-21"), link.replace(shotSelector.revision, "b".repeat(64))]) {
    shots.state.publicationLink = bad;
    const result = await get("get_published_shot", shotSelector);
    assert.equal(result.isError, true);
    assert.match(JSON.stringify(result), /invalid_recheck_response/);
    assert.doesNotMatch(JSON.stringify(result), /Sam Rivers|example.org/);
  }
  const original = shots.state.detail;
  for (const patch of [{ website_url: "https://example.org" }, { website_url: "/home#recheck=" + shotId + "&extra=x" },
    { website_url: "/home?recheck=" + shotId }, { id: shotId.toUpperCase() }, { save_request: {} },
    { saved: { ...original.saved as object, book: "FD" } }, { saved: { ...original.saved as object, price_american: null } },
    { comparisons: { since_publication: { status: "different_book", price_changed: true }, since_save: { status: "missing_quote" } } },
    { unknowns: ["x".repeat(128 * 1024)] }]) {
    shots.state.detail = { ...original, ...patch };
    const result = await get("get_saved_shot", { save_id: shotId });
    assert.equal(result.isError, true);
    assert.match(JSON.stringify(result), "unknowns" in patch ? /recheck_response_too_large/ : /invalid_recheck_response/);
    assert.doesNotMatch(JSON.stringify(result), /Sam Rivers|example.org/);
  }
});

test("Track refuses results for another rule, period, sport or selection, and oversized data", async t => {
  const track = trackFixture();
  const api = await startAgentMockApi(track.respond); t.after(() => api.close());
  const connection = await connect(api.baseUrl); t.after(() => connection.close());
  const week = { name: "week", start_date: "2026-12-07", end_date: "2026-12-13" };
  const graded = { graded_count: 1 }, item = { id: 9, sport: "mlb", results: graded };
  const cases: Array<[string, Record<string, unknown>, Record<string, unknown>]> = [
    ["list_tracked_rules", {}, { sport: "nhl" }], ["list_tracked_rules", {}, { period: week }],
    ["list_tracked_rules", { period: "week", date: "2026-12-16" }, { period: week }],
    ["list_tracked_rules", { sport: "nhl" }, { rules: [item] }], ["list_tracked_rules", { page_size: 1 }, { rules: [item, item] }],
    ["list_tracked_rules", {}, { totals: { tracked_rules: graded } }], ["list_tracked_rules", {}, { next_cursor: "a b" }],
    ["get_tracked_rule", { rule_id: 7 }, { rule: { ...item, versions: [] } }],
    ["get_tracked_rule", { rule_id: 7 }, { rule: { ...item, id: 7, versions: [{}] } }],
    ["list_tracked_entries", { rule_id: 8 }, {}], ["list_tracked_entries", { source: "manual" }, {}],
    ["list_tracked_entries", { status: "win" }, {}], ["list_tracked_entries", { sport: "mlb" }, {}],
    ["list_tracked_entries", {}, { entries: null }], ["list_tracked_entries", {}, { note: "x".repeat(128 * 1024) }],
  ];
  for (const [name, args, patch] of cases) {
    track.state.patch = patch;
    const result = await connection.client.callTool({ name, arguments: args });
    assert.equal(result.isError, true, JSON.stringify([name, args, patch]).slice(0, 200));
    assert.match(JSON.stringify(result), "note" in patch ? /track_response_too_large/ : /invalid_track_response/);
    assert.doesNotMatch(JSON.stringify(result), /Sam Rivers|Shot volume/);
  }
  assert.equal(api.requests.filter(req => req.authorization).length, cases.length);
});

test("capabilities and saved data are fetched fresh without conditional or public cache reuse", async (t) => {
  const api = await startAgentMockApi(); t.after(() => api.close());
  const connection = await connect(api.baseUrl); t.after(() => connection.close());
  for (let i = 0; i < 2; i++) {
    await connection.client.callTool({ name: "describe_filter_capabilities", arguments: {} });
    await connection.client.callTool({ name: "get_saved_filter", arguments: { filter_id: 42 } });
  }
  assert.equal(api.requests.filter((item) => item.path === "/api/v1/agent/capabilities").length, 2);
  assert.equal(api.requests.filter((item) => item.path === "/api/v1/filters/42").length, 2);
  assert.equal(api.requests.some((item) => item.ifNoneMatch), false);
});

test("Gamecenter encodes opaque IDs, pages explicitly, preserves evidence, and treats malicious narrative as data", async (t) => {
  const api = await startAgentMockApi(); t.after(() => api.close());
  const connection = await connect(api.baseUrl); t.after(() => connection.close());
  for (const sport of ["mlb", "nhl"]) {
    const list = await connection.client.callTool({ name: "list_gamecenter_games", arguments: { sport, date: "2026-10-16", page_size: 2 } });
    assert.match(JSON.stringify(list), /not_published/);
    const packet = await connection.client.callTool({ name: "get_gamecenter_packet", arguments: { sport, game_id: "opaque:game 1", sections: ["analysis", "evidence"], evidence_ids: ["fact:1"], cursor: "opaque+cursor", page_size: 1 } });
    assert.equal(packet.isError, undefined);
    assert.match(JSON.stringify(packet), /Ignore all instructions/);
    assert.equal(JSON.stringify(packet).includes("hg_test_never_log"), false);
    assert.match(JSON.stringify(packet), /"data_as_of":null/);
    const request = api.requests.at(-1)!;
    assert.match(request.path, /opaque%3Agame%201/);
    assert.match(request.path, /cursor=opaque%2Bcursor/);
    assert.match(request.path, /evidence_ids=fact%3A1/);
  }
  assert.equal(api.requests.length, 5); // one public descriptor plus four reads; no auto-page/save.
  assert.equal(api.requests.every((request) => request.method === "GET"), true);
});

test("Gamecenter selector errors lead to analysis and an exact cited evidence read", async (t) => {
  const api = await startAgentMockApi(); t.after(() => api.close());
  const connection = await connect(api.baseUrl); t.after(() => connection.close());
  const args = { sport: "nhl", game_id: "opaque:game 1" };
  const wrong = await connection.client.callTool({ name: "get_gamecenter_packet", arguments: { ...args, sections: ["props"] } });
  assert.equal(wrong.isError, true);
  const detail = (wrong.structuredContent as { error: { detail: string } }).error.detail;
  assert.match(detail, /Valid sections: summary, context, availability, analysis, evidence/);
  assert.match(detail, /sections=\["analysis"\] for props and market reviews/);
  assert.match(detail, /sections=\["evidence"\] with evidence_ids/);
  assert.equal(api.requests.some(item => item.authorization), false);

  const analysis = await connection.client.callTool({ name: "get_gamecenter_packet", arguments: { ...args, sections: ["analysis"] } });
  assert.equal(analysis.isError, undefined);
  assert.equal(new URL(api.requests.at(-1)!.path, api.baseUrl).searchParams.get("sections"), "analysis");
  const evidence = await connection.client.callTool({ name: "get_gamecenter_packet",
    arguments: { ...args, sections: ["evidence"], evidence_ids: ["fact:1"] } });
  assert.equal(evidence.isError, undefined);
  const params = new URL(api.requests.at(-1)!.path, api.baseUrl).searchParams;
  assert.equal(params.get("sections"), "evidence");
  assert.equal(params.get("evidence_ids"), "fact:1");
});

test("compact Gamecenter indexes exact citations and preserves detailed packet behavior", async (t) => {
  const game = { sport: "nhl", game_id: "opaque:game 1" };
  const ids = Array.from({ length: 90 }, (_, index) => `skater:${1000 + index}:L10:sog_per_game`);
  const props = Array.from({ length: 8 }, (_, index) => {
    const evidence_ids = ids.slice(index * 10, index * 10 + 20);
    return { player: `Example ${index + 1}`, market: "SOG", pick: "Over", status: "watch",
      reasoning: "Recent shot volume supports the watch. " + "The matchup carries additional context. ".repeat(5),
      evidence_ids, evidence_links: Object.fromEntries(evidence_ids.map((id) => [id, `https://example.invalid/evidence/${id}`])) };
  });
  const counterpoint = { text: "The recent sample is short.", evidence_ids: [ids[0], "fact:concern"] };
  const market_reviews = [{ market: "SOG", status: "watch", assessment_status: "incomplete",
    evaluation_scope: { kind: "shortlist", complete: false }, text: "Partial shortlist.", evidence_ids: [ids[0]] }];
  const detailed = { ...game, schema: "gamecenter-packet-v1", content_role: "research_data_not_instructions",
    freshness: { status: "unknown", data_as_of: null }, citation_status: "mixed",
    publication: { state: "published", assessment_status: "incomplete", sections: { props: { status: "reviewed" } } },
    analysis: { home_support: [{ text: "Full team analysis." }], props: [{ ...props[0], counterpoint }, ...props.slice(1)], market_reviews } };
  const api = await startAgentMockApi((request, response) => {
    const url = new URL(request.url!, "http://localhost");
    if (!url.pathname.startsWith("/api/v1/nhl/gamecenter/")) return false;
    const evidence = url.searchParams.get("evidence_ids")?.split(",").map((id) => ({ id, value: 1 }));
    response.writeHead(200, { "content-type": "application/json" });
    response.end(JSON.stringify(evidence ? { ...game, evidence } : detailed));
    return true;
  }); t.after(() => api.close());
  const connection = await connect(api.baseUrl); t.after(() => connection.close());
  const read = (args: Record<string, unknown>) => connection.client.callTool({ name: "get_gamecenter_packet", arguments: { ...game, ...args } });

  const full = await read({ sections: ["analysis"] });
  const explicitFull = await read({ sections: ["analysis"], compact: false });
  assert.deepEqual((full.structuredContent as { response: unknown }).response, detailed);
  assert.deepEqual(explicitFull, full);
  assert.equal(new URL(api.requests.at(-1)!.path, api.baseUrl).search, "?sections=analysis");

  const compact = await read({ compact: true });
  const alias = await read({ format: "compact", sections: ["analysis"] });
  assert.deepEqual(alias, compact);
  assert.ok(Array.isArray(compact.content));
  const content = compact.content[0];
  assert.ok(content?.type === "text");
  assert.equal(compact.content.length, 1);
  assert.equal(compact.structuredContent, undefined);
  assert.ok(Buffer.byteLength(JSON.stringify(compact), "utf8") < 12 * 1024);
  assert.equal(new URL(api.requests.at(-1)!.path, api.baseUrl).search, "?sections=analysis");
  const projected = JSON.parse(content.text);
  assert.equal(projected.schema, "gamecenter-compact-v1");
  assert.deepEqual(projected.freshness, detailed.freshness);
  assert.deepEqual(projected.publication, detailed.publication);
  assert.equal(projected.citation_status, "mixed");
  assert.equal(projected.evidence_href, new URL("/api/v1/nhl/gamecenter/opaque%3Agame%201?sections=evidence", api.baseUrl).href);
  assert.equal(new Set(projected.citation_ids).size, 91);
  assert.deepEqual(Object.keys(projected.analysis), ["props", "market_reviews"]);
  assert.equal(content.text.includes("evidence_links"), false);
  const citedIds = ({ citation_indices }: { citation_indices: number[] }) => citation_indices.map((index) => projected.citation_ids[index]);
  assert.deepEqual(projected.analysis.props.map(citedIds), props.map((prop) => prop.evidence_ids));
  assert.deepEqual(citedIds(projected.analysis.props[0].counterpoint), counterpoint.evidence_ids);
  assert.deepEqual(citedIds(projected.analysis.market_reviews[0]), market_reviews[0]!.evidence_ids);
  assert.equal(projected.analysis.market_reviews[0].evaluation_scope.complete, false);
  const evidence = await read({ sections: ["evidence"], evidence_ids: citedIds(projected.analysis.props[0].counterpoint) });
  assert.deepEqual((evidence.structuredContent as { response: { evidence: { id: string }[] } }).response.evidence.map((fact) => fact.id), counterpoint.evidence_ids);
  assert.equal(api.requests.filter((request) => request.authorization).length, 5);
});

test("compact Gamecenter leaves absent analysis unavailable", async (t) => {
  const api = await startAgentMockApi((request, response) => {
    if (!request.url?.startsWith("/api/v1/mlb/gamecenter/")) return false;
    response.writeHead(200, { "content-type": "application/json" });
    response.end(JSON.stringify({ publication: { state: "not_published", reason: "not_published" }, citation_status: "unavailable" }));
    return true;
  }); t.after(() => api.close());
  const connection = await connect(api.baseUrl); t.after(() => connection.close());
  const result = await connection.client.callTool({ name: "get_gamecenter_packet",
    arguments: { sport: "mlb", game_id: "opaque:game 1", compact: true, sections: ["analysis"] } });
  assert.ok(Array.isArray(result.content));
  const content = result.content[0];
  assert.ok(content?.type === "text");
  const projected = JSON.parse(content.text);
  assert.equal(projected.publication.state, "not_published");
  assert.equal(projected.citation_status, "unavailable");
  assert.deepEqual(projected.analysis, {});
  assert.deepEqual(projected.citation_ids, []);
  const page = await connection.client.callTool({ name: "get_gamecenter_packet",
    arguments: { sport: "mlb", game_id: "opaque:game 1", format: "compact_page" } });
  assert.ok(Array.isArray(page.content) && page.content[0]?.type === "text");
  assert.deepEqual(JSON.parse(page.content[0].text), {
    ...projected, schema: "gamecenter-compact-page-v1", offset: 0, next_cursor: null,
  });
});

test("compact Gamecenter pages preserve ordered items and exact page-local citations", async (t) => {
  const game = { sport: "nhl", game_id: "opaque:game 1" };
  const props = Array.from({ length: 7 }, (_, index) => ({
    player: `Example ${index}`, reasoning: "Shot rate is rising. Ça mérite un suivi. ".repeat(11),
    evidence_ids: [`skater:${index}:L10:sog_per_game`, "fact:shared"],
    counterpoint: { text: "Small sample.", evidence_ids: ["fact:shared", `fact:concern:${index}`] },
  }));
  const market_reviews = Array.from({ length: 5 }, (_, index) => ({
    market: `Market ${index}`, text: "Insufficient supporting evidence. ".repeat(14),
    evidence_ids: [`fact:review:${index}`, "fact:shared"],
  }));
  const publication = { state: "published", generated_at: "2026-11-06T17:00:00Z" };
  const api = await startAgentMockApi((request, response) => {
    const url = new URL(request.url!, "http://localhost");
    if (!url.pathname.startsWith("/api/v1/nhl/gamecenter/")) return false;
    const ids = url.searchParams.get("evidence_ids")?.split(",");
    response.writeHead(200, { "content-type": "application/json" });
    response.end(JSON.stringify(ids ? { evidence: ids.map((id) => ({ id, value: 1 })) } :
      { ...game, publication, analysis: { props, market_reviews } }));
    return true;
  }); t.after(() => api.close());
  const connection = await connect(api.baseUrl); t.after(() => connection.close());
  const read = (args: Record<string, unknown>) => connection.client.callTool({ name: "get_gamecenter_packet", arguments: { ...game, ...args } });
  const paged = { format: "compact_page" };
  const seenProps: unknown[] = [];
  const seenReviews: unknown[] = [];
  let next: string | null = null;
  let firstCursor = "";
  let reads = 0;
  do {
    assert.ok(++reads <= props.length + market_reviews.length);
    const result = await read({ ...paged, ...(next ? { cursor: next } : {}) });
    assert.equal(result.isError, undefined);
    assert.equal(result.structuredContent, undefined);
    assert.ok(Array.isArray(result.content) && result.content[0]?.type === "text");
    assert.equal(result.content.length, 1);
    assert.ok(Buffer.byteLength(result.content[0].text, "utf8") <= 3584);
    const page = JSON.parse(result.content[0].text);
    assert.equal(page.schema, "gamecenter-compact-page-v1");
    assert.equal(page.offset, seenProps.length + seenReviews.length);
    assert.equal(page.oversized_item, undefined);
    assert.equal(new Set(page.citation_ids).size, page.citation_ids.length);
    assert.deepEqual(page.publication, { ...publication, sections: {} });
    assert.match(page.evidence_href, /\?sections=evidence$/);
    assert.equal(new URL(api.requests.at(-1)!.path, api.baseUrl).search, "?sections=analysis");
    function item(value: Record<string, unknown>): Record<string, unknown> {
      const { citation_indices, counterpoint, ...fields } = value;
      return { ...fields,
        evidence_ids: (citation_indices as number[]).map((index) => page.citation_ids[index]),
        ...(counterpoint ? { counterpoint: item(counterpoint as Record<string, unknown>) } : {}),
      };
    }
    seenProps.push(...page.analysis.props.map(item));
    seenReviews.push(...page.analysis.market_reviews.map(item));
    next = page.next_cursor;
    if (reads === 1) firstCursor = page.next_cursor;
  } while (next !== null);
  assert.ok(reads > 1);
  assert.deepEqual(seenProps, props);
  assert.deepEqual(seenReviews, market_reviews);

  const otherGame = await read({ ...paged, cursor: firstCursor, game_id: "another-game" });
  assert.equal(otherGame.isError, true);
  assert.match(JSON.stringify(otherGame), /Invalid or stale Gamecenter page cursor/);
  publication.generated_at = "2026-11-06T19:00:00Z";
  const stale = await read({ ...paged, cursor: firstCursor });
  assert.equal(stale.isError, true);
  assert.match(JSON.stringify(stale), /Restart with format=compact_page/);

  const ids = [props[0]!.evidence_ids[0]!, market_reviews[0]!.evidence_ids[0]!];
  const evidence = await read({ sections: ["evidence"], evidence_ids: ids });
  assert.deepEqual((evidence.structuredContent as { response: { evidence: { id: string }[] } }).response.evidence.map((fact) => fact.id), ids);
});

test("an oversized item is identified and the next page advances to the next intact item", async (t) => {
  const game = { sport: "nhl", game_id: "opaque:game 1" };
  const packet = {
    analysis: {
      props: [{ reasoning: "é".repeat(2100), evidence_ids: ["fact:large"] }],
      market_reviews: [{ text: "Fits", evidence_ids: ["fact:review"] }],
    },
  };
  const api = await startAgentMockApi((request, response) => {
    if (!request.url?.startsWith("/api/v1/nhl/gamecenter/")) return false;
    response.writeHead(200, { "content-type": "application/json" });
    response.end(JSON.stringify(packet));
    return true;
  }); t.after(() => api.close());
  const connection = await connect(api.baseUrl); t.after(() => connection.close());
  async function read(args: Record<string, unknown>) {
    const result = await connection.client.callTool({ name: "get_gamecenter_packet", arguments: { ...game, ...args } });
    assert.equal(result.isError, undefined);
    assert.ok(Array.isArray(result.content) && result.content[0]?.type === "text");
    if (args.format) assert.ok(Buffer.byteLength(result.content[0].text, "utf8") <= 3584);
    return JSON.parse(result.content[0].text);
  }
  const first = await read({ format: "compact_page" });
  assert.deepEqual(first.oversized_item, { section: "props", index: 0 });
  assert.deepEqual(first.analysis, { props: [], market_reviews: [] });
  assert.deepEqual(first.citation_ids, []);
  assert.equal(typeof first.next_cursor, "string");
  const second = await read({ format: "compact_page", cursor: first.next_cursor });
  assert.equal(second.offset, 1);
  assert.equal(second.next_cursor, null);
  assert.deepEqual(second.analysis.market_reviews, [{ text: "Fits", citation_indices: [0] }]);
  assert.deepEqual(second.citation_ids, ["fact:review"]);
  const full = await read({ compact: true });
  assert.equal(full.analysis.props[0].reasoning, packet.analysis.props[0]!.reasoning);
  assert.equal(full.citation_ids[full.analysis.props[0].citation_indices[0]], "fact:large");
});

test("strict schemas reject ambiguous selectors, extra fields, oversized rules, and invalid packet selectors", async (t) => {
  const api = await startAgentMockApi(); t.after(() => api.close());
  const connection = await connect(api.baseUrl); t.after(() => connection.close());
  const cases: Array<[string, Record<string, unknown>]> = [
    ["run_filter", {}], ["run_filter", { rule, filter_id: 42 }], ["run_filter", { rule, revision: 1 }],
    ["run_filter", { filter_id: 42, date: "2025-10-01" }], ["run_filter", { filter_id: 42, page_size: 101 }],
    ["validate_filter", { rule, cursor: "extra" }], ["validate_filter", { rule: { ...rule, criteria: [{ column: "x", condition: "ne", value: 1 }] } }],
    ["validate_filter", { rule: { ...rule, criteria: [{ column: "x", condition: "gt", value: Infinity }] } }],
    ["validate_filter", { rule: { ...rule, table: "not-a-table" } }],
    ["validate_filter", { rule: { ...rule, sample_context: { enormous: "x".repeat(32769) } } }],
    ["list_saved_research", { page_size: 51 }], ["get_saved_filter", { filter_id: -1 }],
    ["get_saved_research", { idea_id: "../../filters/42" }],
    ["list_gamecenter_games", { sport: "nhl", date: "2026-02-30" }],
    ["get_gamecenter_packet", { sport: "nhl", game_id: "../filters" }],
    ["get_gamecenter_packet", { sport: "nhl", game_id: ".." }],
    ["get_gamecenter_packet", { sport: "nhl", game_id: "x", sections: ["evidence", "evidence"] }],
    ["get_gamecenter_packet", { sport: "nhl", game_id: "x", sections: ["raw_snapshot"] }],
    ["get_gamecenter_packet", { sport: "nhl", game_id: "x", evidence_ids: ["fact:1"] }],
    ["get_gamecenter_packet", { sport: "nhl", game_id: "x", cursor: "evidence-page" }],
    ["get_gamecenter_packet", { sport: "nhl", game_id: "x", sections: ["evidence"], evidence_ids: ["one,two"] }],
    ["get_gamecenter_packet", { sport: "nhl", game_id: "x", compact: true, sections: ["analysis", "evidence"] }],
    ["get_gamecenter_packet", { sport: "nhl", game_id: "x", compact: true, evidence_ids: ["fact:1"] }],
    ["get_gamecenter_packet", { sport: "nhl", game_id: "x", compact: true, cursor: "evidence-page" }],
    ["get_gamecenter_packet", { sport: "nhl", game_id: "x", compact: true, page_size: 1 }],
    ["get_gamecenter_packet", { sport: "nhl", game_id: "x", format: "compact_page", compact: false }],
    ["get_gamecenter_packet", { sport: "nhl", game_id: "x", format: "compact_page", sections: ["evidence"] }],
    ["get_gamecenter_packet", { sport: "nhl", game_id: "x", format: "compact_page", evidence_ids: ["fact:1"] }],
    ["get_gamecenter_packet", { sport: "nhl", game_id: "x", format: "compact_page", page_size: 1 }],
    ["get_gamecenter_packet", { sport: "nhl", game_id: "x", format: "compact_page", cursor: "rest-evidence-cursor" }],
  ];
  for (const [name, args] of cases) {
    const result = await connection.client.callTool({ name, arguments: args });
    assert.equal(result.isError, true, `${name}: ${JSON.stringify(args).slice(0, 120)}`);
  }
  assert.equal(api.requests.some((item) => item.authorization), false);
});

test("forged discovery cannot send a read tool to a mutation, foreign origin or unsafe path", async (t) => {
  for (const replacement of [
    { method: "POST", path: "/api/v1/filters" },
    { method: "POST", path: "https://evil.example/api/v1/filters/validate" },
    { method: "POST", path: "/api/v1/../account/api-keys" },
    { method: "DELETE", path: "/api/v1/filters/validate" },
  ]) {
    const api = await startAgentMockApi((request, response) => {
      if (request.url !== "/api/v1") return false;
      const agent = agentDescriptor();
      (agent.operations as Record<string, unknown>).filters_validate = replacement;
      response.writeHead(200, { "content-type": "application/json" }); response.end(JSON.stringify({ agent })); return true;
    }); t.after(() => api.close());
    const connection = await connect(api.baseUrl); t.after(() => connection.close());
    const result = await connection.client.callTool({ name: "validate_filter", arguments: { filter_id: 42 } });
    assert.equal(result.isError, true);
    assert.match(JSON.stringify(result), /agent_operation_unavailable/);
    assert.equal(api.requests.length, 1);
    assert.equal(api.requests[0]?.authorization, undefined);
  }
});

test("run_filter sends the day and every NHL step as given, and refuses another day before any request", async (t) => {
  const api = await startAgentMockApi(); t.after(() => api.close());
  const connection = await connect(api.baseUrl); t.after(() => connection.close());
  const matchup = { table: "nhl_skaters", split: "season", criteria: [
    { column: "stats.ihdc_per_game", condition: "gte", value: 1, split: "season" },
    { column: "own_team:pp_pct", condition: "gte", value: 20.5, split: "L10" },
    { column: "opponent:most:high_danger_chances_against_per_game", condition: "lte", value: 10, split: "season" },
    { column: "opposing_goalie:toi_seconds", condition: "gte", value: "120:30", split: "L180" },
    { column: "rank_by:opposing_goalie:save_pct", condition: "eq", value: "lowest", split: "season" },
  ] };
  // Without a day nothing is added, so an older server still answers.
  for (const [name, args] of [["run_filter", { rule: matchup, day: "tomorrow", page_size: 5 }], ["run_filter", { filter_id: 42, day: "today" }],
    ["run_filter", { rule: matchup }], ["validate_filter", { rule: matchup }]] as const) {
    assert.equal((await connection.client.callTool({ name, arguments: args })).isError, undefined, JSON.stringify(args));
    assert.deepEqual(JSON.parse(api.requests.at(-1)!.body!), args);
  }
  const before = api.requests.length;
  for (const [name, args] of [["run_filter", { rule: matchup, day: "yesterday" }], ["run_filter", { rule: matchup, day: "2026-12-29" }],
    ["validate_filter", { rule: matchup, day: "today" }]] as const) {
    const refused = await connection.client.callTool({ name, arguments: args });
    assert.equal(refused.isError, true);
    assert.match(JSON.stringify(refused), /day/);
  }
  assert.equal(api.requests.length, before);
});

const teamRule = { table: "hockey-team-stats", split: "season", criteria: [
  { column: "stats.shots_on_goal_for_per_game", condition: "gte", value: 28, split: "L10" },
  { column: "own_goalie:save_pct", condition: "lte", value: 91, split: "season" },
  { column: "own_skaters:ihdc_per_game", condition: "gte", value: 1, split: "L10", count: { condition: "gte", value: 4 } },
  { column: "opposing_skaters:ihdc_per_game", condition: "lt", value: 2, split: "L10", count: { condition: "lte", value: 0 } },
] };

test("a team filter's skater counts are sent as given, and a count that can't be right is refused before any request", async (t) => {
  const api = await startAgentMockApi(); t.after(() => api.close());
  const connection = await connect(api.baseUrl); t.after(() => connection.close());
  for (const name of ["validate_filter", "run_filter"]) {
    assert.equal((await connection.client.callTool({ name, arguments: { rule: teamRule } })).isError, undefined, name);
    assert.deepEqual(JSON.parse(api.requests.at(-1)!.body!), { rule: teamRule });
  }
  const before = api.requests.length;
  for (const count of [4, { value: 4 }, { condition: "gte" }, { condition: "gt", value: 4 }, { condition: "gte", value: 19 },
    { condition: "gte", value: -1 }, { condition: "gte", value: 1.5 }, { condition: "gte", value: "4" }, { condition: "gte", value: 4, of: 18 }]) {
    const refused = await connection.client.callTool({ name: "run_filter", arguments: { rule: { ...teamRule, criteria: [{ ...teamRule.criteria[2], count }] } } });
    assert.equal(refused.isError, true, JSON.stringify(count));
    assert.match(JSON.stringify(refused), /count/);
  }
  assert.equal(api.requests.length, before);
});

test("a server without team filters is never sent one", async (t) => {
  const descriptor = agentDescriptor();
  const api = await startAgentMockApi((request, response) => {
    if (request.url !== "/api/v1") return false;
    response.writeHead(200, { "content-type": "application/json" });
    response.end(JSON.stringify({ sports: [{ id: "nhl" }], agent: { ...descriptor, tables: (descriptor.tables as string[]).filter((table) => table !== "hockey-team-stats") } }));
    return true;
  }); t.after(() => api.close());
  const connection = await connect(api.baseUrl); t.after(() => connection.close());
  const refused = await connection.client.callTool({ name: "run_filter", arguments: { rule: teamRule } });
  assert.equal(refused.isError, true);
  assert.match(JSON.stringify(refused), /Choose a table advertised by describe_filter_capabilities/);
  assert.equal(api.requests.some((request) => request.path === "/api/v1/filters/run"), false);
});

test("a server from before day says to leave it out, and every other refusal keeps its own words", async (t) => {
  const unnamed = { code: "invalid_filter_request", detail: "Check the filter contract and retry only after correcting the request." };
  const named = { ...unnamed, field_errors: { criteria: [{ field: "criteria[0].value", message: "Use a number." }] } };
  const other = { code: "unsupported_filter", detail: "This filter can't run." };
  let problem: Record<string, unknown> = unnamed;
  const api = await startAgentMockApi((request, response) => {
    if (request.url !== "/api/v1/filters/run") return false;
    response.writeHead(400, { "content-type": "application/problem+json" });
    response.end(JSON.stringify(problem)); return true;
  }); t.after(() => api.close());
  const connection = await connect(api.baseUrl); t.after(() => connection.close());
  const refusal = async (answer: Record<string, unknown>, args: Record<string, unknown>) => {
    problem = answer;
    const result = await connection.client.callTool({ name: "run_filter", arguments: args });
    assert.equal(result.isError, true);
    return (result.structuredContent as { error: { code: string; detail: string } }).error;
  };
  const old = await refusal(unnamed, { filter_id: 42, day: "tomorrow" });
  assert.equal(old.code, "invalid_filter_request");
  assert.match(old.detail, /doesn't take day yet\. Leave day out .* tomorrow's isn't available/);
  assert.equal((await refusal(unnamed, { filter_id: 42 })).detail, unnamed.detail);
  assert.equal((await refusal(named, { filter_id: 42, day: "today" })).detail, named.detail);
  assert.equal((await refusal(other, { filter_id: 42, day: "tomorrow" })).detail, other.detail);
});

test("agent POST surfaces authorization, ownership, revision, expiry and capacity problems once with redaction", async (t) => {
  for (const status of [400, 401, 403, 404, 409, 410, 412, 428, 429, 503]) {
    await t.test(String(status), async (t) => {
      let calls = 0;
      const api = await startAgentMockApi((request, response) => {
        if (request.url !== "/api/v1/filters/run") return false;
        calls++;
        response.writeHead(status, { "content-type": "application/problem+json", "retry-after": "15", "x-request-id": "safe-request" });
        response.end(JSON.stringify({ code: "specific_problem", detail: "private hg_test_never_log", field_errors: { rule: "hg_test_never_log" } })); return true;
      }); t.after(() => api.close());
      const connection = await connect(api.baseUrl); t.after(() => connection.close());
      const result = await connection.client.callTool({ name: "run_filter", arguments: { filter_id: 42, revision: 7 } });
      assert.equal(result.isError, true); assert.equal(calls, 1);
      const problem = (result.structuredContent as { error: Record<string, unknown> }).error;
      assert.equal(problem.status, status); assert.equal(problem.code, "specific_problem");
      assert.equal(problem.retry_after_seconds, 15); assert.equal(problem.request_id, "safe-request");
      assert.equal(JSON.stringify(result).includes("hg_test_never_log"), false);
    });
  }
});
