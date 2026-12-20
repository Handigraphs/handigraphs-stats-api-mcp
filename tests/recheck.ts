import assert from "node:assert/strict";
import type { IncomingMessage, ServerResponse } from "node:http";
import type { Client } from "@modelcontextprotocol/sdk/client/index.js";
import type { MockApi } from "./mock-api.js";

const root = "/api/v1/nhl/recheck";
export const operations = {
  recheck_saves_read: { method: "GET", path: root + "/saves" },
  recheck_save_read: { method: "GET", path: root + "/saves/{save_id}" },
  recheck_publications_read: { method: "GET", path: root + "/publications" },
  recheck_publication_read: { method: "GET", path: root + "/publication" },
};
export const id = "c0ae715f-e446-4f0f-91cb-5bbab1aac272";
export const selector = { slate_date: "2026-12-20", candidate_id: "Under+2.5 & /?=# *~%", revision: "a".repeat(64) };
const { slate_date, candidate_id, revision } = selector;
const entry = { candidate_id, revision, player_id: "123", player_name: "Sam Rivers", matchup: "SEA @ COL",
  side: "under", published_at: slate_date + "T13:00:00Z" };
const source = { slate_date, candidate_id, player_id: entry.player_id, side: entry.side, game_pk: "2026020584",
  published_at: entry.published_at, board_run_id: "board" };
const published = { book: "DK", fixture_id: "8412503319565014468", feed_source_id: 28, line: 2.5,
  price_american: 140, fetched_at: slate_date + "T12:55:00Z" };
const saved = { ...published, price_american: 125, fetched_at: slate_date + "T15:57:00Z" };
const latest = { ...saved, price_american: 105, fetched_at: slate_date + "T22:55:00Z" };
const summary = { id, source, published, saved, market_key: "skater_shots_on_goal", player_name: entry.player_name,
  matchup: entry.matchup, scheduled_start_at: "2026-12-21T01:00:00Z", saved_at: slate_date + "T16:00:00Z",
  website_url: "/home#recheck=" + id };
const counts = { hits: 1, misses: 0, pushes: 0, observations: 1, sample_size: 1, missing: 0, hit_rate: 1 };
const comparable = { status: "comparable", latest, line_changed: false, price_changed: true,
  baseline_counts: counts, latest_counts: counts };
const packet = { ...summary, latest, state: "upcoming", quote_status: "available",
  question: "Sam Rivers under 2.5 shots on December 20?", sample: [{ date: "2026-12-18", game_id: "10", value: 2 }],
  evidence: ["Fewer attempts."], counterargument: "More power-play minutes.", unknowns: ["Line assignment."],
  comparisons: { since_save: comparable, since_publication: comparable } };
const link = "/home#shot=2026-12-20&candidate_id=Under%2B2.5+%26+%2F%3F%3D%23+%2A~%25&revision=" + revision;
const cursor = "page+two&limit=100";
const missing = { status: "missing_quote" };

export function shotFixture() {
  const state = { publicationLink: link, removed: false, denied: false, blocked: false, detail: { ...packet } as Record<string, unknown> };
  function respond(req: IncomingMessage, res: ServerResponse) {
    const { pathname, searchParams } = new URL(req.url!, "http://localhost");
    const send = (data: unknown, status = 200) => {
      res.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "private, no-store" });
      res.end(JSON.stringify(data)); return true;
    };
    if (pathname === "/api/v1") return send({ sports: [{ id: "mlb" }], agent: { operations }, contract_version: "1.30.0" });
    if (!pathname.startsWith(root)) return false;
    if (state.denied) return send({ code: "access_denied" }, 403);
    if (state.blocked) return send({ code: "rate_limited" }, 429);
    if (pathname === root + "/saves") {
      const period = searchParams.get("period") ?? "upcoming";
      const empty = state.removed || searchParams.has("cursor");
      return send({ period, items: empty ? [] : [summary], next_cursor: empty ? null : cursor });
    }
    if (pathname === root + "/saves/" + id && !state.removed) return send(state.detail);
    if (pathname === root + "/publications") return send({ slate_date, items: [entry] });
    if (pathname === root + "/publication") return send({ ...packet, id: null, saved: null, saved_at: null, revision,
      website_url: state.publicationLink, latest: null, quote_status: "missing_quote", comparisons: { since_publication: missing } });
    return send({ code: "not_found" }, 404);
  }
  return { state, respond };
}

export async function checkShotReads(client: Client, api: MockApi, state: ReturnType<typeof shotFixture>["state"]) {
  const tools = (await client.listTools()).tools;
  for (const name of ["list_saved_shots", "get_saved_shot", "get_published_shot"]) {
    assert.match(tools.find(tool => tool.name === name)?.description ?? "", /Keep links private.*Sign in.*reopen the original link/);
  }
  const origin = new URL(api.baseUrl).origin;
  const details = { name: "get_saved_shot", arguments: { save_id: id } };
  const read = async (name: string, args: Record<string, unknown>, expected: unknown) => {
    const result = await client.callTool({ name, arguments: args });
    assert.equal(result.isError, undefined);
    assert.deepEqual((result.structuredContent as { response: unknown }).response, expected);
  };
  const page = { period: "upcoming", page_size: 1 };
  await read("list_saved_shots", page, { period: page.period, items: [{ ...summary, website_url: origin + summary.website_url }], next_cursor: cursor });
  await read("list_saved_shots", { ...page, cursor }, { period: page.period, items: [], next_cursor: null });
  assert.deepEqual(Object.fromEntries(new URL(api.requests.at(-1)!.path, origin).searchParams), { ...page, page_size: "1", cursor });
  await read(details.name, details.arguments, { ...packet, website_url: origin + summary.website_url });
  await read("list_published_shots", { slate_date }, { slate_date, items: [entry] });
  await read("get_published_shot", selector, { ...packet, id: null, saved: null, saved_at: null, revision,
    website_url: origin + link, latest: null, quote_status: "missing_quote", comparisons: { since_publication: missing } });
  assert.deepEqual(Object.fromEntries(new URL(api.requests.at(-1)!.path, origin).searchParams), selector);

  const unpriced = { ...latest, price_american: null };
  const threshold = { ...comparable, latest: unpriced, status: "missing_price", price_changed: null };
  state.detail = { ...packet, latest: unpriced, comparisons: { since_publication: threshold, since_save: threshold } };
  await read(details.name, details.arguments, { ...state.detail, website_url: origin + summary.website_url });
  const other = { status: "different_book" };
  state.detail = { ...packet, latest: { ...latest, book: "FD" }, comparisons: { since_publication: other, since_save: other } };
  await read(details.name, details.arguments, { ...state.detail, website_url: origin + summary.website_url });
  const past = { status: "game_started" };
  state.detail = { ...packet, latest: null, state: "past", quote_status: past.status, comparisons: { since_publication: past, since_save: past } };
  await read("list_saved_shots", { period: "past" }, { period: "past", items: [{ ...summary, website_url: origin + summary.website_url }], next_cursor: cursor });
  await read(details.name, details.arguments, { ...state.detail, website_url: origin + summary.website_url });
  for (const [key, code] of [["removed", "not_found"], ["blocked", "rate_limited"], ["denied", "access_denied"]] as const) {
    state[key] = true;
    const result = await client.callTool(details);
    assert.equal(result.isError, true);
    assert.match(JSON.stringify(result), new RegExp(code));
    assert.doesNotMatch(JSON.stringify(result), /Sam Rivers/);
    if (key === "removed") await read("list_saved_shots", {}, { period: "upcoming", items: [], next_cursor: null });
    state[key] = false;
  }
  const reads = api.requests.filter(r => r.path.startsWith(root));
  assert.equal(reads.length, 13);
  assert.ok(reads.every(req => req.method === "GET" && req.authorization && !req.body && !req.ifNoneMatch));
  assert.ok(api.requests.every(req => req.path === "/oauth/token" || req.path.startsWith(root)
    || (req.path === "/api/v1" && !req.authorization)));
}
