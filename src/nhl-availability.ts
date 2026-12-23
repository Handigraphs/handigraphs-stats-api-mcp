import { z } from "zod";
import { compactInjurySlate } from "./answer-compact.js";
import { object, type DiscoveryClient } from "./discovery.js";
import { ToolInputError, UpstreamError } from "./errors.js";
import type { StatsApiHttpClient } from "./http.js";
import { isoDate } from "./schemas.js";

export const NHL_AVAILABILITY_PAGE_BYTES = 3584;

const date = isoDate();
const leagueGameId = z.string().regex(/^[1-9][0-9]{0,9}$/);
const cursor = z.string().min(1).max(2048);

export const nhlAvailabilityTools = [
  {
    name: "get_goalie_status",
    discoveryKey: "goalie_status",
    path: "/api/v1/nhl/goalie-status",
    responseSchema: "nhl-goalie-status-v1",
    items: "games",
    sizeHelp: "Reduce page_size or request one league_game_id.",
    description: "Read tonight's listed NHL starting goalies for an Eastern date. Confirmed means the provider said so; otherwise say listed. The frozen GameCenter projection and the latest RotoWire report have separate times. Use league_game_id for one game. Otherwise follow next_cursor with the same date and page_size (1 to 4, default 2); a page may hold fewer games.",
    inputSchema: z.object({
      date,
      league_game_id: leagueGameId.optional(),
      page_size: z.number().int().min(1).max(4).optional(),
      cursor: cursor.optional(),
    }).strict(),
  },
  {
    name: "get_injury_updates",
    discoveryKey: "injury_updates",
    path: "/api/v1/nhl/injury-updates",
    responseSchema: "nhl-injury-updates-v1",
    items: "players",
    sizeHelp: "Reduce page_size or request one side.",
    description: "Read NHL injury flags from Daily Faceoff team pages. Send only the date for the whole slate in one call, goalies and key players first (page_size 1 to 100). In teams, a report marked stale, partial or unavailable means a missing player there proves nothing. Use league_game_id, and side if needed, for one game (page_size up to 12). Follow next_cursor with the same arguments. These are team-page reports, never clearance to play.",
    inputSchema: z.object({
      date,
      league_game_id: leagueGameId.optional(),
      side: z.enum(["away", "home"]).optional(),
      page_size: z.number().int().min(1).max(100).optional(),
      cursor: cursor.optional(),
    }).strict(),
  },
] as const;

export async function readNhlAvailability(
  http: StatsApiHttpClient,
  discovery: DiscoveryClient,
  tool: (typeof nhlAvailabilityTools)[number],
  input: unknown,
) {
  const args = tool.inputSchema.parse(input);
  if (tool.name === "get_goalie_status" && args.league_game_id !== undefined &&
      (args.cursor !== undefined || args.page_size !== undefined)) {
    throw new ToolInputError("Use league_game_id by itself with date, or omit it for slate pagination.");
  }
  const slate = tool.name === 'get_injury_updates' && args.league_game_id === undefined;
  if (tool.name === 'get_injury_updates') {
    const injury = args as { side?: string; page_size?: number };
    if ((slate && injury.side !== undefined) || (!slate && (injury.page_size ?? 8) > 12)) {
      throw new ToolInputError('Slate mode omits side; game-specific injury pages allow at most 12 flags.');
    }
  }
  const descriptor = object((await discovery.get("nhl"))[tool.discoveryKey]);
  if (slate && (object(descriptor.slate).enabled !== true || object(descriptor.slate).schema !== 'nhl-injury-slate-v1')) {
    throw new ToolInputError('This API does not advertise slate injury reads; use one league_game_id for focused legacy evidence.');
  }
  if (descriptor.enabled !== true || descriptor.contract_version !== 1 ||
      descriptor.method !== "GET" || descriptor.path !== tool.path || descriptor.schema !== tool.responseSchema) {
    throw new UpstreamError({
      status: 503, code: `${tool.discoveryKey}_unavailable`,
      detail: `The server must advertise enabled ${tool.discoveryKey} contract 1 in GET /api/v1/nhl. Check the Stats API rollout or ask your operator.`,
    });
  }
  const url = http.resolve(tool.path);
  for (const [key, value] of Object.entries(args)) {
    if (value !== undefined) url.searchParams.set(key, String(value));
  }
  const result = await http.get(url.href, { protectedData: true });
  const page = "notModified" in result ? {} : result.json;
  const next = page.next_cursor;
  if (page.schema !== (slate ? 'nhl-injury-slate-v1' : tool.responseSchema) || page.sport !== "nhl" || page.date !== args.date ||
      !Array.isArray(page[tool.items]) || (next !== null && (typeof next !== "string" || !next || next.length > 2048))) {
    throw new UpstreamError({
      status: 503, code: `${tool.discoveryKey}_invalid_response`,
      detail: "The Stats API did not return a compatible NHL availability page.",
    });
  }
  if (tool.name === 'get_goalie_status' && descriptor.adaptive_pages === true) {
    const coverage = object(page.coverage), games = page.games as unknown[];
    const requested = args.league_game_id === undefined ? args.page_size ?? 2 : 1;
    if (coverage.requested_page_size !== requested || coverage.returned !== games.length || games.length > requested
        || ![coverage.offset, coverage.total_games, coverage.remaining].every(n =>
          typeof n === 'number' && Number.isSafeInteger(n) && n >= 0)
        || Number(coverage.offset)+games.length+Number(coverage.remaining) !== coverage.total_games
        || typeof coverage.byte_limited !== 'boolean' || (next !== null) !== (Number(coverage.remaining) > 0)
        || (games.length === 0 && next !== null)) {
      throw new UpstreamError({ status: 503, code: 'goalie_status_invalid_response',
        detail: 'The adaptive goalie page has inconsistent counts or continuation. No retry occurred.' });
    }
  }
  return slate ? compactInjurySlate(page) : page;
}
