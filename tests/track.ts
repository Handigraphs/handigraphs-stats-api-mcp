import assert from "node:assert/strict";
import type { IncomingMessage, ServerResponse } from "node:http";
import type { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { filterRuleSchema } from "../src/agent-read.js";
import type { MockApi } from "./mock-api.js";

const root = "/api/v1/track";
export const operations = {
  track_rules_read: { method: "GET", path: root + "/rules" },
  track_rule_read: { method: "GET", path: root + "/rules/{rule_id}" },
  track_entries_read: { method: "GET", path: root + "/entries" },
};
const allTime = { name: "all_time", start_date: null, end_date: null };
const week = { name: "week", start_date: "2026-12-14", end_date: "2026-12-20" };
const results = { wins: 20, losses: 9, pushes: 0, graded_count: 29, sample_state: "standard", hit_rate_percent: 68.97,
  needed_rate_percent: 71.62, net_units: -1.1, risked_units: 29, roi_percent: -3.79, average_clv_percent: 0.4,
  clv_coverage_percent: 96.55, pricing_coverage_percent: 100, pending_count: 2, void_count: 0, unpriced_count: 0, unresolved_count: 0 };
const none = { ...results, wins: 0, losses: 0, graded_count: 0, sample_state: "early", hit_rate_percent: null, needed_rate_percent: null };
const rule = { id: 7, name: "Shot volume", sport: "nhl", is_active: true, saved_filter_id: 42, market_key: "skater_shots_on_goal",
  side: "over", version_number: 2, version_count: 2, effective_from: "2026-12-01T15:00:00+00:00", results_scope: "current_version", results };
const definition = { table: "nhl_skaters", split: "sea", criteria: [{ column: "stats.sog_per_game", condition: "gte", value: 3, split: "L10" }],
  sample_context: { sport: "nhl", season: "20262027", game_type: 2 } };
const version = { version_number: 2, name: rule.name, market_key: rule.market_key, side: "over",
  effective_from: rule.effective_from, effective_to: null, rule: definition, results };
const detail = { ...rule, all_versions_results: results, manual_bets_results: none,
  last_check: { slate_date: "2026-12-21", status: "completed", matches: 2, message: "2 players matched." },
  versions: [version, { ...version, version_number: 1, effective_to: rule.effective_from, results: none }] };
const entry = { slate_date: "2026-12-20", scheduled_start_at: "2026-12-21T00:00:00+00:00", sport: "nhl", source: "tracked_filter",
  rule_id: 7, version_number: 2, entity_type: "skater", entity_id: "8480000", entity_name: "Sam Rivers", team: "SEA", opponent: "COL",
  market_key: rule.market_key, side: "over", line: 2.5, status: "loss", status_reason: null, actual_value: 1,
  needed_rate_percent: 58.33, stake_units: 1, net_units: -1, closing_line: 2.5, clv_percent: 0.4 };
const cursor = "page+two&limit=100";

export function trackFixture() {
  const state = { patch: {} as Record<string, unknown>, problem: null as null | [number, string] };
  function respond(req: IncomingMessage, res: ServerResponse) {
    const { pathname, searchParams } = new URL(req.url!, "http://localhost");
    const send = (data: unknown, status = 200) => {
      res.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "private, no-store" });
      res.end(JSON.stringify(data)); return true;
    };
    if (pathname === "/api/v1") return send({ sports: [{ id: "nhl" }], agent: { operations }, contract_version: "1.33.0" });
    if (!pathname.startsWith(root)) return false;
    if (state.problem) return send({ code: state.problem[1] }, state.problem[0]);
    const period = searchParams.has("period") ? week : allTime, sport = searchParams.get("sport") ?? "all";
    const last = searchParams.has("cursor"), next_cursor = last ? null : cursor;
    if (pathname === root + "/rules") return send({ sport, period, totals: { tracked_rules: results, manual_bets: none },
      rules: last ? [] : [rule], next_cursor, ...state.patch });
    if (pathname === root + "/rules/7") return send({ period, rule: detail, ...state.patch });
    if (pathname === root + "/entries") return send({ sport, period, entries: last ? [] : [entry], next_cursor, ...state.patch });
    return send({ code: "track_rule_not_found" }, 404);
  }
  return { state, respond };
}

export async function checkTrackReads(client: Client, api: MockApi, state: ReturnType<typeof trackFixture>["state"]) {
  const origin = new URL(api.baseUrl).origin;
  const read = async (name: string, args: Record<string, unknown>, expected: unknown) => {
    const result = await client.callTool({ name, arguments: args });
    assert.equal(result.isError, undefined, JSON.stringify(result));
    assert.deepEqual((result.structuredContent as { response: unknown }).response, expected);
    const sent = new URL(api.requests.at(-1)!.path, origin);
    const { rule_id, ...query } = args;
    assert.deepEqual(Object.fromEntries(sent.searchParams), Object.fromEntries(
      Object.entries(name === "get_tracked_rule" ? query : args).map(([key, value]) => [key, String(value)])));
  };
  const totals = { tracked_rules: results, manual_bets: none };
  await read("list_tracked_rules", {}, { sport: "all", period: allTime, totals, rules: [rule], next_cursor: cursor });
  await read("list_tracked_rules", { sport: "nhl", period: "week", date: "2026-12-16", page_size: 5, cursor },
    { sport: "nhl", period: week, totals, rules: [], next_cursor: null });
  await read("get_tracked_rule", { rule_id: 7 }, { period: allTime, rule: detail });
  await read("get_tracked_rule", { rule_id: 7, period: "week", date: "2026-12-20" }, { period: week, rule: detail });
  await read("list_tracked_entries", { rule_id: 7, source: "tracked_filter", status: "loss", sport: "nhl", page_size: 50 },
    { sport: "nhl", period: allTime, entries: [entry], next_cursor: cursor });
  // A version's rule goes straight back into the filter tools.
  assert.deepEqual(filterRuleSchema.parse(definition), definition);

  const missing = await client.callTool({ name: "get_tracked_rule", arguments: { rule_id: 8 } });
  assert.match(JSON.stringify(missing), /track_rule_not_found/);
  for (const [status, code] of [[403, "track_disabled"], [429, "rate_limited"], [400, "invalid_cursor"]] as const) {
    state.problem = [status, code];
    const result = await client.callTool({ name: "list_tracked_rules", arguments: {} });
    assert.equal(result.isError, true);
    assert.match(JSON.stringify(result), new RegExp(code));
    assert.doesNotMatch(JSON.stringify(result), /Shot volume/);
    state.problem = null;
  }
  const reads = api.requests.filter(req => req.path.startsWith(root));
  assert.equal(reads.length, 9);
  assert.ok(reads.every(req => req.method === "GET" && req.authorization && !req.body && !req.ifNoneMatch));
  assert.ok(api.requests.every(req => req.path === "/oauth/token" || req.path.startsWith(root)
    || (req.path === "/api/v1" && !req.authorization)));
}
