import assert from "node:assert/strict";
import type { IncomingMessage, ServerResponse } from "node:http";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import type { Client } from "@modelcontextprotocol/sdk/client/index.js";
import type { MockApi } from "./mock-api.js";

const { auditTennisReads } = await import(pathToFileURL(resolve("scripts/audit-live-sandbox.mjs")).href);
const root = "/api/v1/tennis";

export function tennisFixture(request: IncomingMessage, response: ServerResponse): boolean {
  const url = new URL(request.url!, "http://localhost");
  const send = (value: unknown) => {
    response.writeHead(200, { "Content-Type": "application/json" });
    response.end(JSON.stringify(value));
    return true;
  };
  if (url.pathname === "/api/v1") return send({ sports: [{ id: "tennis" }, { id: "mlb" }] });
  if (url.pathname === root) return send({ resources: ["players", "matchups"].map(id => ({
    id, href: root + "/" + id, metrics: root + "/metrics?resource=" + id, splits: root + "/splits?resource=" + id,
    filters: ["split", "metrics", "cursor", "tour", ...(id === "matchups" ? ["day", "date"] : [])],
  })) });
  if (url.pathname === root + "/metrics") return send({ metrics: { hold_pct: { scale: "0_to_1" }, best_moneyline_american: {} } });
  if (url.pathname === root + "/splits") return send({
    splits: [{ id: "52w_hard" }],
    filters: { tour: ["atp", "wta"], ...(url.searchParams.get("resource") === "matchups"
      ? { day: ["today", "tomorrow"], date: "YYYY-MM-DD" } : {}) },
  });
  if (url.pathname === root + "/players" || url.pathname === root + "/matchups") {
    if (url.searchParams.get("page_size") === "2") {
      const tour = url.searchParams.get("tour");
      const date = url.searchParams.get("date");
      const stats = { hold_pct: 0.78, ...(date ? { best_moneyline_american: null } : {}) };
      return send({
        data: [{ entity: { attributes: { tour } }, context: { date, slate_date: date }, stats }],
        meta: { sport: "tennis", resource: url.pathname.slice(root.length + 1), context: { tour, split: "52w_hard" },
          stat_format: "compact", meta_format: "compact", metric_keys: Object.keys(stats),
          pagination: { page_size: 2, has_more: false } },
      });
    }
    return send({ data: [], meta: { data_as_of: null } });
  }
  return false;
}

export async function checkTennisQueries(client: Client, api: MockApi) {
  const tool = (await client.listTools()).tools.find(item => item.name === "query_stats");
  assert.ok(tool?.inputSchema.properties?.tour && tool.inputSchema.properties.date);
  const query = (args: Record<string, unknown>) => client.callTool({
    name: "query_stats", arguments: { sport: "tennis", resource: "matchups", ...args },
  });
  const reads = () => api.requests.filter(req => req.path.startsWith("/api/") && req.authorization);
  for (const args of [
    { tour: "itf" }, { date: "2026-02-29" }, { date: "2026-1-18" }, { date: "2026-01-18", day: "today" },
    { day: "yesterday" }, { resource: "players", date: "2026-01-18" }, { resource: "players", day: "tomorrow" },
    { sport: "mlb", resource: "batters", tour: "atp" }, { sport: "mlb", resource: "batters", date: "2026-01-18" },
  ]) {
    assert.equal((await query(args)).isError, true, JSON.stringify(args));
  }
  assert.equal(reads().length, 0);

  const cases: Array<[string, Record<string, string>]> = [
    ["players", {}], ["players", { tour: "atp" }], ["players", { tour: "wta" }],
    ["matchups", { tour: "atp", day: "tomorrow" }],
    ["matchups", { tour: "wta", date: "2026-01-18" }],
    ["matchups", { tour: "wta", date: "2026-01-18", cursor: "same+query/2=" }],
  ];
  for (const [resource, selection] of cases) {
    const result = await query({ resource, split: "52w_hard", metrics: ["hold_pct"], ...selection });
    assert.equal(result.isError, undefined);
    assert.deepEqual((result.structuredContent as { response: unknown }).response, { data: [], meta: { data_as_of: null } });
    const read = reads().at(-1)!;
    assert.equal(read.method, "GET");
    const url = new URL(read.path, api.baseUrl);
    assert.equal(url.pathname, root + "/" + resource);
    assert.deepEqual(Object.fromEntries(url.searchParams), {
      split: "52w_hard", metrics: "hold_pct", stat_format: "compact", meta: "compact", ...selection,
    });
  }
  assert.equal(reads().length, cases.length);
  assert.deepEqual(await auditTennisReads(client, "synthetic-audit-key"), {
    "tennis.players.atp": 1, "tennis.players.wta": 1, "tennis.matchups.atp": 1, "tennis.matchups.wta": 1,
  });
  assert.equal(reads().length, cases.length + 4);
}
