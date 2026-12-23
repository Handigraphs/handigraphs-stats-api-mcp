import { z } from "zod";
import { object, type DiscoveryClient } from "./discovery.js";
import { ToolInputError, UpstreamError } from "./errors.js";
import type { StatsApiHttpClient, JsonResponse } from "./http.js";

export const PROP_MARKET_HELP = 'Use prop_evidence.markets[].key from describe_resource({ sport: "nhl", resource: "skaters" }). For example, skater_shots_on_goal.';

export const propEvidenceSchema = z.object({
  market: z.string().trim().min(1).max(80).describe("A market key such as skater_shots_on_goal or goalie_saves. An unknown key returns the full list."),
  player_ids: z.array(z.string().regex(/^[1-9][0-9]{0,9}$/)).min(1).max(5)
    .refine((ids) => new Set(ids).size === ids.length, "Player IDs must be unique."),
  line: z.number().finite().min(0).max(1000).optional(),
  side: z.enum(["over", "under", "both"]).optional(),
  sections: z.array(z.string().regex(/^[a-z_]{1,40}$/).describe("hit_rates, odds, matchup, game_logs or opponent_recent.")).min(1).max(5)
    .refine((items) => new Set(items).size === items.length, "Sections must be unique.").optional(),
  log_limit: z.number().int().min(1).max(10).optional()
    .describe("Default five."),
  include_season: z.boolean().optional()
    .describe("Adds the season record at the same line. It includes the recent games."),
}).strict();

// Servers before REST contract 1.22.0 advertise only these sections.
const LEGACY_SECTIONS = ["hit_rates", "game_logs", "odds"];

export function compatiblePropEvidence(descriptor: Record<string, unknown>): boolean {
  return descriptor.contract_version === 1 && descriptor.method === "POST"
    && descriptor.path === "/api/v1/nhl/prop-evidence" && descriptor.enabled === true;
}

export function invocablePropEvidenceSections(descriptor: Record<string, unknown>): string[] {
  if (!compatiblePropEvidence(descriptor)) return [];
  const advertised = Array.isArray(descriptor.sections) ? descriptor.sections : LEGACY_SECTIONS;
  return [...new Set(advertised.filter((key): key is string =>
    typeof key === "string" && /^[a-z_]{1,40}$/.test(key)))];
}

export function compactPropScreen(response: Record<string, unknown>): Record<string, unknown> {
  const rows = Array.isArray(response.data) ? response.data : [];
  const matchups = rows.map(row => object(object(object(row).context).matchup));
  const basisFields = ["market", "window", "season", "game_type", "metric", "league_size", "model_version", "source", "as_of_date", "requested_sample_size"];
  const basis = Object.fromEntries(basisFields.flatMap(key =>
    matchups.length && matchups[0]![key] !== undefined && matchups.every(item => item[key] === matchups[0]![key])
      ? [[key, matchups[0]![key]]] : []));
  const attempts = matchups.map(item => object(item.attempts));
  const attemptBasis = Object.fromEntries(["metric", "source"].flatMap(key =>
    attempts.length && attempts[0]![key] !== undefined && attempts.every(item => item[key] === attempts[0]![key])
      ? [[key, attempts[0]![key]]] : []));
  return { ...response, meta: { ...object(response.meta), matchup_basis: { ...basis, attempts: attemptBasis } },
    data: rows.map((value, index) => {
      const row = object(value), context = object(row.context), matchup = { ...matchups[index] };
      for (const key of Object.keys(basis)) delete matchup[key];
      if (Object.keys(attempts[index]!).length) {
        matchup.attempts = Object.fromEntries(Object.entries(attempts[index]!).filter(([key]) => !(key in attemptBasis)));
      }
      const { matchup_market: _market, matchup_window: _window, ...perPlayer } = context;
      return { ...row, context: { ...perPlayer, ...(Object.keys(matchup).length ? { matchup } : {}) } };
    }),
  };
}

/** Lead a record check with when to stop. Without it, agents go on to pull every split. */
export function withNextStep(response: Record<string, unknown>): Record<string, unknown> {
  const rows = (Array.isArray(response.data) ? response.data : []).map(object);
  if (!rows.some(row => row.hit_rates !== undefined)) return response;
  const goalie = response.market === "goalie_saves", games = rows.some(row => row.game_logs !== undefined);
  const unpriced = rows.some(row => Object.values(object(row.odds)).some(side => object(side).status !== "available"));
  return { next_step: [
    goalie ? "Check once with get_goalie_status that the goalie is listed to start, then answer." : "Answer now.",
    "Give the case for and against, and offer a closer look.",
    "Other splits only re-cut these same games, so don't pull them one by one unless the member asked for a full breakdown.",
    ...(goalie || games ? [] : ["If the member asks about recent ice time or attempts, add game_logs here."]),
    ...(unpriced ? ["Where odds has no price, say why, use the member's price if they gave one, and don't look for another."] : []),
  ].join(" "), ...response };
}

export async function readPropEvidence(http: StatsApiHttpClient, discovery: DiscoveryClient, input: unknown): Promise<JsonResponse> {
  const args = propEvidenceSchema.parse(input);
  const descriptor = object((await discovery.get("nhl")).prop_evidence);
  if (!compatiblePropEvidence(descriptor)) {
    throw new UpstreamError({ status: 503, code: "prop_evidence_unavailable",
      detail: "This API server does not advertise enabled NHL prop evidence. Keep available stats and report the missing capability." });
  }
  const markets = Array.isArray(descriptor.markets) ? descriptor.markets : [];
  if (!markets.some((item) => object(item).key === args.market)) {
    const keys = [...new Set(markets.map((item) => object(item).key).filter(
      (key): key is string => typeof key === "string" && /^[a-z0-9_]{1,80}$/.test(key),
    ))].slice(0, 20);
    const choices = keys.length ? " Advertised market keys: " + keys.join(", ") + "." : "";
    throw new ToolInputError("Unknown NHL prop market. " + PROP_MARKET_HELP + choices);
  }
  const advertised = invocablePropEvidenceSections(descriptor);
  const missing = (args.sections ?? []).filter((section) => !advertised.includes(section));
  if (missing.length) {
    throw new ToolInputError("This API server does not offer the " + missing.join(" and ") + " section"
      + (missing.length > 1 ? "s" : "") + ". Request " + LEGACY_SECTIONS.join(", ")
      + " and read the matchup rank from a query_stats screen.");
  }
  const response = await http.request("/api/v1/nhl/prop-evidence", { method: "POST", protectedData: true, body: args });
  if ("notModified" in response) throw new Error("Prop evidence unexpectedly returned 304.");
  if (Buffer.byteLength(JSON.stringify(response.json), "utf8") > 8192) {
    throw new UpstreamError({ status: 413, code: "prop_evidence_too_large", detail: "Request fewer players, sections or game logs." });
  }
  return response;
}
