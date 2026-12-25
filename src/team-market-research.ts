import { z } from "zod";
import { object, type DiscoveryClient } from "./discovery.js";
import { ToolInputError, UpstreamError } from "./errors.js";
import type { StatsApiHttpClient } from "./http.js";
import { isoDate } from "./schemas.js";

const PATH = "/api/v1/nhl/team-market-research";
const API_BYTES = 24576;
export const TEAM_MARKET_BYTES = 32768;
export const TEAM_MARKET_DESCRIPTION = "Screen NHL team markets or check one bet on an Eastern date. Slate default: favorable L10 matchup and positive season Edge (both clubs for game totals), or an unpriced Matchup Watchlist. For specific filters use mode=screen, sample and min_hit_rate as a fraction. For view=evidence send market, team, signed line (none for moneyline), side for totals and any member price_american. Keep that price separate from the best book. Missing lines stay unknown. Edge compares past records with break-even, not a forecast.";

const market = z.enum(["moneyline", "puck_line", "game_total", "team_total"]);
const side = z.enum(["team", "over", "under"]);
const price = z.number().int().min(-100000).max(100000).refine(n => Math.abs(n) >= 100, "Use American odds.");
const line = z.number().min(-1000).max(1000).multipleOf(0.5).refine(n => n !== 0, "Use a nonzero line.");
const team = z.string().regex(/^[A-Z]{2,3}$/);
const gameId = z.string().regex(/^[1-9][0-9]{0,9}$/);

const screen = {
  sort: z.enum(["edge", "hit_rate", "matchup"]).optional(),
  total_mode: z.enum(["both", "either"]).optional(),
  min_hit_rate: z.number().min(0).max(1).optional(),
  min_edge_pp: z.number().min(-100).max(100).optional(),
  matchup_tier: z.enum(["favorable", "neutral", "difficult"]).optional(),
};
const slate = {
  ...screen,
  mode: z.enum(["shortlist", "screen"]).optional(),
  price_min: price.optional(), price_max: price.optional(),
  limit: z.number().int().min(1).max(20).optional(),
};
export const teamMarketSchema = z.object({
  date: isoDate(),
  view: z.enum(["slate", "evidence"]).optional(),
  market: market.optional(),
  team: team.optional(),
  league_game_id: gameId.optional(),
  side: side.optional(),
  line: line.optional(),
  sample: z.enum(["L5", "L10", "L15", "L20", "season", "prior", "H2H"]).optional(),
  venue: z.enum(["home", "away"]).optional(),
  price_american: price.optional(),
  log_limit: z.number().int().min(1).max(10).optional(),
  ...slate,
}).strict();

type Request = z.infer<typeof teamMarketSchema>;

function checkSelection(args: Request) {
  const total = args.market?.endsWith("_total");
  if (args.line !== undefined && (!args.market || args.market === "moneyline" || (total && args.line < 0))) {
    throw new ToolInputError("Use a signed line for puck_line, a positive line for totals and no line for moneyline.");
  }
  if (args.side && (!args.market || total === (args.side === "team"))) {
    throw new ToolInputError("Use over or under for totals, team for moneylines and puck lines.");
  }
  if (args.view === "evidence") {
    if (Object.keys(slate).some(key => Object.hasOwn(args, key))) {
      throw new ToolInputError("Omit slate filters, mode, sort and limit for evidence.");
    }
    if (!args.market || (!args.team && !(args.market === "game_total" && args.league_game_id)) || (total && !args.side)) {
      throw new ToolInputError("Evidence needs market and team (or league_game_id for game_total), plus side for totals.");
    }
    if (args.price_american !== undefined && args.market !== "moneyline" && args.line === undefined) {
      throw new ToolInputError("Include the exact line with price_american.");
    }
  } else if (args.price_american !== undefined || args.log_limit !== undefined) {
    throw new ToolInputError("Use view=evidence for price_american or log_limit.");
  } else if (args.price_min !== undefined && args.price_max !== undefined && args.price_min > args.price_max) {
    throw new ToolInputError("price_min must not exceed price_max.");
  } else if (args.total_mode && args.market && args.market !== "game_total") {
    throw new ToolInputError("Use total_mode only when screening game totals.");
  } else if (args.mode !== "screen" && (args.sample || Object.keys(screen).some(key => Object.hasOwn(args, key)))) {
    throw new ToolInputError("Use mode=screen for a custom sample, filters or sorting.");
  }
}

const responseSchema = z.object({
  schema: z.literal("nhl-team-market-research-v1"),
  date: isoDate(),
  view: z.enum(["slate", "evidence"]),
  status: z.enum(["shortlist", "watchlist", "screen", "evidence", "empty"]),
  coverage: z.object({}),
  rows: z.array(z.object({
    league_game_id: gameId, away: team, home: team, market, side, team: team.nullish(), line: line.nullable(),
    records: z.array(z.object({ team, line: line.nullish() })).min(1).max(2),
    price_american: z.number().int().nullish(),
    price_source: z.enum(["member", "book"]).nullish(),
    matchup: z.object({}),
  })).max(20),
});

// No links or simulations are part of this contract. Watchlist records are unpriced.
function unexpectedFields(value: unknown, unpriced: boolean): boolean {
  if (!value || typeof value !== "object") return false;
  return Object.entries(value).some(([key, child]) =>
    ["link", "bet_link", "simulation", "replay", "private_model"].includes(key)
    || (unpriced && child != null && ["best", "price", "price_american", "break_even", "edge_pp"].includes(key))
    || unexpectedFields(child, unpriced));
}

function compatible(payload: Record<string, unknown>, args: Request) {
  const parsed = responseSchema.safeParse(payload);
  if (!parsed.success || unexpectedFields(payload, payload.status === "watchlist")) return false;
  const { date, rows, status, view } = parsed.data;
  if (date !== args.date || view !== (args.view ?? "slate") || rows.length > (view === "evidence" ? 1 : args.limit ?? 20)) return false;
  if (status === "empty") return rows.length === 0;
  const expected = view === "evidence" ? ["evidence"] : args.mode === "screen" ? ["screen"] : ["shortlist", "watchlist"];
  if (!rows.length || !expected.includes(status)) return false;
  return rows.every(row => {
    const clubs = [row.away, row.home];
    const gameTotal = row.market === "game_total";
    if (gameTotal ? row.team != null : !row.team || !clubs.includes(row.team)) return false;
    if (row.market === "moneyline" ? row.line !== null : row.line === null) return false;
    if (row.market.endsWith("_total") ? row.side === "team" || (row.line ?? 0) <= 0 : row.side !== "team") return false;
    if (args.price_american !== undefined
        ? row.price_source !== "member" || row.price_american !== args.price_american
        : row.price_source === "member") return false;
    if ((view === "evidence" || gameTotal) && !clubs.every(club => row.records.some(r => r.team === club))) return false;
    if (view === "evidence" && row.market === "puck_line" &&
        row.records.find(r => r.team !== row.team)?.line !== -(row.line ?? 0)) return false;
    return (!args.league_game_id || row.league_game_id === args.league_game_id)
      && (!args.market || row.market === args.market)
      && (!args.team || (gameTotal ? clubs.includes(args.team) : row.team === args.team))
      && (!args.side || row.side === args.side)
      && (args.line === undefined || row.line === args.line);
  });
}

export async function readTeamMarketResearch(http: StatsApiHttpClient, discovery: DiscoveryClient, args: Request) {
  checkSelection(args);
  const descriptor = object((await discovery.get("nhl")).team_market_research);
  if (descriptor.enabled !== true || descriptor.contract_version !== 1 || descriptor.method !== "POST"
      || descriptor.path !== PATH || descriptor.max_bytes !== API_BYTES) {
    throw new UpstreamError({ status: 503, code: "team_market_research_unavailable",
      detail: "This server does not advertise compatible NHL team research. Keep stored game odds separate." });
  }
  const response = await http.request(PATH, { method: "POST", protectedData: true, body: args });
  if ("notModified" in response || Buffer.byteLength(JSON.stringify(response.json)) > API_BYTES ||
      !compatible(response.json, args)) {
    throw new UpstreamError({ status: 503, code: "team_market_research_invalid_response",
      detail: "The API returned incompatible team evidence. No selection was substituted." });
  }
  return response.json;
}
