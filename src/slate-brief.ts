import { z } from "zod";
import { compactSlate } from "./answer-compact.js";
import { object, type DiscoveryClient } from "./discovery.js";
import { ToolInputError, UpstreamError } from "./errors.js";
import type { StatsApiHttpClient } from "./http.js";
import { isoDate } from "./schemas.js";

const PATH = "/api/v1/nhl/slate-brief";
export const SLATE_BRIEF_BYTES = 32768;
export const SLATE_BRIEF_DESCRIPTION = "Start here for tonight's NHL prop leads, and answer from this one call. Each lead has its price, recent and season records, matchup and injury flag, so don't look leads up with other tools. For a top N, use candidate_limit=N: every eligible prop is ranked by season hit rate minus break-even, one per player. Name a stat with markets. view=\"research\" browses all markets. If the member wants more, follow next_cursor with the same arguments within 3 minutes. Tonight only, regular season. Hit rates describe past games, not the chance of winning. Injury not_listed is not medical clearance, and listed goalies are not confirmed. Never pad a short list. No leads is an answer: say why and stop.";
export const slateBriefSchema = z.object({
  sport: z.literal("nhl"), date: isoDate(),
  markets: z.array(z.string().regex(/^[a-z0-9_]{1,80}$/)).min(1).max(10)
    .refine(items => new Set(items).size === items.length, "Markets must be unique.").optional(),
  candidate_limit: z.number().int().min(1).max(12).optional().describe("The most leads on a page. coverage.remaining and next_cursor show whether there are more."),
  max_candidates_per_game: z.number().int().min(1).max(12).optional().describe("Shortlist only: the most leads from one game across the whole list."),
  view: z.enum(['research', 'shortlist']).optional().describe("Default shortlist, the best N. research browses every market."),
  price_min: z.number().int().min(-100000).max(100000).optional().describe("Lowest American price, default -250. Never loosen it to fill a list."),
  price_max: z.number().int().min(-100000).max(100000).optional().describe("Highest American price, default +300."),
  cursor: z.string().min(1).max(2048).optional().describe("next_cursor from the last page. Start again without it after it expires."),
  include_context: z.boolean().optional().describe("Adds every game's odds, goalies and injuries. Default false for a shortlist."),
  pregame_only: z.boolean().optional().describe("Default true: only games that have not started."),
}).strict();

export async function readSlateBrief(http: StatsApiHttpClient, discovery: DiscoveryClient, input: unknown) {
  const { sport, ...args } = slateBriefSchema.parse(input);
  const descriptor = object((await discovery.get(sport)).slate_brief);
  if (descriptor.enabled !== true || descriptor.contract_version !== 1 || descriptor.method !== "GET"
      || descriptor.path !== PATH) {
    throw new UpstreamError({ status: 503, code: "slate_brief_unavailable",
      detail: "The API does not advertise an enabled compatible slate brief. Use the existing stats/evidence tools and retain coverage limitations." });
  }
  if (args.markets?.some(key => !Array.isArray(descriptor.markets) || !descriptor.markets.includes(key))) {
    throw new ToolInputError("Use market keys from slate_brief.markets in NHL discovery.");
  }
  const url = http.resolve(PATH);
  const v2 = Array.isArray(descriptor.formats) && descriptor.formats.includes('compact_v2');
  const v3 = Array.isArray(descriptor.formats) && descriptor.formats.includes('compact_v3')
    && object(descriptor.pagination).schema === 'nhl-slate-brief-v3';
  const v4 = Array.isArray(descriptor.formats) && descriptor.formats.includes('compact_v4')
    && object(descriptor.shortlist).schema === 'nhl-slate-brief-v4'
    && Array.isArray(object(descriptor.shortlist).views)
    && ['research', 'shortlist'].every(view => (object(descriptor.shortlist).views as unknown[]).includes(view));
  if (!v4 && args.view !== undefined) throw new ToolInputError('This API does not advertise v4 ranked views. Explicit view was not ignored; use supported research tools and disclose partial coverage.');
  // The API browses every market by default. A leads question wants the ranked list.
  if (v4) args.view ??= 'shortlist';
  const cap = object(object(descriptor.shortlist).max_candidates_per_game);
  if (args.max_candidates_per_game !== undefined && (!v4 || args.view !== 'shortlist'
      || cap.minimum !== 1 || cap.maximum !== 12 || cap.scope !== 'whole_shortlist_after_player_dedup')) {
    throw new ToolInputError('Per-game caps require advertised v4 shortlist support and explicit view=shortlist. No selector was ignored or data request sent.');
  }
  if (!v4 && !v3 && (args.cursor !== undefined || args.include_context !== undefined || args.pregame_only !== undefined)) {
    throw new ToolInputError('This API does not advertise v3 pagination/context controls. Use the available unpaged brief or focused evidence; no selectors were silently ignored.');
  }
  if ((args.price_min !== undefined || args.price_max !== undefined) && ((!v2 && !v3 && !v4) || descriptor.price_controls !== true)) {
    throw new ToolInputError('This API does not advertise v2 price controls. Use the available evidence tools.');
  }
  if ((args.price_min ?? -250) > (args.price_max ?? 300)) throw new ToolInputError('price_min must not exceed price_max.');
  if (v4 || v3 || v2) url.searchParams.set('format', v4 ? 'compact_v4' : v3 ? 'compact_v3' : 'compact_v2');
  for (const [key, value] of Object.entries(args)) {
    if (value !== undefined) url.searchParams.set(key, Array.isArray(value) ? value.join(",") : String(value));
  }
  const response = await http.get(url.href, { protectedData: true });
  if ("notModified" in response || response.json.schema !== (v4 ? 'nhl-slate-brief-v4' : v3 ? 'nhl-slate-brief-v3' : v2 ? "nhl-slate-brief-v2" : "nhl-slate-brief-v1")
      || response.json.slate_date !== args.date || response.json.sport !== sport
      || response.json.game_type !== 2 || !Array.isArray(response.json.games)
      || response.json.games.length > 16 || !Array.isArray(response.json.groups)) {
    throw new UpstreamError({ status: 503, code: "slate_brief_invalid_response",
      detail: "The API returned an incompatible slate brief; retain the request date and report the error." });
  }
  const groups = response.json.groups;
  const count = v4 ? (Array.isArray(response.json.candidates) ? response.json.candidates.length : 1000) : groups.reduce((total: number, group: unknown) => {
    const candidates = object(group).candidates;
    return total + (Array.isArray(candidates) ? candidates.length : 1000);
  }, 0);
  if (groups.length > 10 || count > (args.candidate_limit ?? 12)
      || object(response.json.coverage).returned !== count) {
    throw new UpstreamError({ status: 503, code: "slate_brief_invalid_response",
      detail: "The API slate brief violates its candidate or coverage bounds." });
  }
  if (v4 || v3) {
    const page = response.json;
    const coverage = object(page.coverage);
    const next = page.next_cursor;
    const expectedContext = args.include_context ?? (args.cursor === undefined && (!v4 || args.view !== 'shortlist'));
    const numeric = [coverage.eligible, coverage.offset, coverage.remaining];
    const candidates = v4 ? page.candidates as unknown[] : groups.flatMap((group: unknown) => object(group).candidates as unknown[]);
    const ids = candidates.map((item: unknown) => object(item).candidate_id);
    const players = candidates.map((item: unknown) => object(item).player_id);
    if (page.context_included !== expectedContext || object(page.scope).pregame_only !== (args.pregame_only ?? true)
        || (!expectedContext && (page.games as unknown[]).length !== 0)
        || object(page.snapshot).live_availability_checked !== false
        || !numeric.every(value => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0)
        || Number(coverage.offset) + count + Number(coverage.remaining) !== coverage.eligible
        || (Number(coverage.remaining) > 0 ? typeof next !== 'string' || next.length < 1 || next.length > 2048 : next !== null)
        || (count === 0 && next !== null && !(expectedContext && !args.cursor && coverage.context_only === true))
        || ids.some(id => typeof id !== 'string' || !id) || new Set(ids).size !== count
        || players.some(id => typeof id !== 'string' || !id) || new Set(players).size !== count) {
      throw new UpstreamError({ status: 503, code: 'slate_brief_invalid_response',
        detail: 'The API returned inconsistent pagination, scope or candidate identities. No automatic retry or restart occurred.' });
    }
    if (v4) {
      const contexts = object(page.team_contexts), ranking = object(page.ranking);
      const view = args.view ?? 'research';
      const sum = (key: string) => groups.reduce((total: number, group: unknown) => {
        const n = object(group)[key];
        return total + (typeof n === 'number' && Number.isSafeInteger(n) && n >= 0 ? n : 1000000);
      }, 0);
      if (page.view !== view || sum('eligible') !== coverage.eligible || sum('returned') !== count
          || sum('remaining') !== coverage.remaining || sum('pool_eligible') !== coverage.eligible_player_markets
          || ranking.candidate_pool_count !== coverage.eligible_player_markets
          || candidates.some((candidate: unknown, index: number) => {
            const item = object(candidate), ref = item.team_context_ref;
            const context = typeof ref === 'string' && Object.hasOwn(contexts, ref) ? object(contexts[ref]) : {};
            return context.league_game_id !== item.league_game_id || context.team !== item.team
              || !groups.some((group: unknown) => object(group).market === item.market)
              || (view === 'shortlist' && item.rank !== Number(coverage.offset)+index+1);
          })
          || (view === 'shortlist' && (ranking.basis !== 'season_minus_break_even_pp'
            || ranking.one_market_per_player !== true || ranking.unique_player_count !== coverage.eligible))) {
        throw new UpstreamError({ status: 503, code: 'slate_brief_invalid_response',
          detail: 'The ranked pool, global ranks or page-local team references are inconsistent.' });
      }
      if (args.max_candidates_per_game !== undefined) {
        const before = ranking.unique_players_before_game_cap, excluded = ranking.game_cap_excluded;
        const gameCounts = new Map<string, number>();
        let previousPoolRank = 0;
        const invalid = candidates.some(candidate => {
          const item = object(candidate), game = String(item.league_game_id), poolRank = item.pool_rank;
          gameCounts.set(game, (gameCounts.get(game) ?? 0)+1);
          if (typeof poolRank !== 'number' || !Number.isSafeInteger(poolRank) || poolRank < Number(item.rank)
              || poolRank <= previousPoolRank || (typeof before === 'number' && poolRank > before)) return true;
          previousPoolRank = poolRank;
          return gameCounts.get(game)! > args.max_candidates_per_game!;
        });
        if (ranking.max_candidates_per_game !== args.max_candidates_per_game
            || typeof before !== 'number' || !Number.isSafeInteger(before)
            || typeof excluded !== 'number' || !Number.isSafeInteger(excluded) || excluded < 0
            || before !== Number(coverage.eligible)+excluded || invalid) {
          throw new UpstreamError({ status: 503, code: 'slate_brief_invalid_response',
            detail: 'The API game cap, excluded population or uncapped ranks are inconsistent.' });
        }
      }
    }
  }
  return v4 ? compactSlate(response.json) : response.json;
}
