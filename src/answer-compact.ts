import { object } from "./discovery.js";

// These shorten three large API answers before an agent reads them. They remove
// repeats, zero counts and server details that no tool accepts. Values are never
// changed, except that matchup values are rounded to two decimals. A field this
// file does not know is kept, so new API fields still reach the agent.

type Row = Record<string, unknown>;
const omit = (value: unknown, ...keys: string[]): Row =>
  Object.fromEntries(Object.entries(object(value)).filter(([key]) => !keys.includes(key)));
/** Drop only the listed keys, and only while they hold the expected value. */
const omitWhen = (value: unknown, expected: Row): Row =>
  Object.fromEntries(Object.entries(object(value)).filter(([key, item]) =>
    !(key in expected && JSON.stringify(item) === JSON.stringify(expected[key]))));
const rows = (value: unknown): Row[] => Array.isArray(value) ? value.map(object) : [];

function record(value: unknown): Row {
  const row = object(value);
  const settled = [row.hits, row.misses, row.pushes].every(item => typeof item === "number")
    && Number(row.hits) + Number(row.misses) + Number(row.pushes) === row.sample_size;
  return omitWhen(omit(row, ...(settled ? ["misses"] : [])), { pushes: 0, missing: 0, observations: row.sample_size });
}

/** Why a slate page has no leads, from the outcome and the counts of rejected sides. */
function noLeads(page: Row): string {
  const outcome = object(page.coverage).outcome;
  let stale = 0, checked = 0;
  for (const group of rows(page.groups)) {
    for (const [reason, count] of Object.entries(object(group.side_exclusions))) {
      if (typeof count !== "number" || reason === "game_started") continue;
      if (reason === "stale_quote") stale += count; else checked += count;
    }
  }
  const tell = "ell the member that instead of building a list from other tools, which can't show what clears its price.";
  const later = " Offer to look again later, or to check one player they name.";
  if (outcome === "no_games") return `No leads: there are no NHL games on this date. T${tell}`;
  if (outcome === "games_started") return `No leads: every game on this date has started. T${tell}`;
  // The API can call this no_qualifiers, so go by the counts.
  if (stale && !checked) return `No leads: the stored prices are too old to use, and calling again now won't help. T${tell}${later}`;
  if (outcome === "source_unavailable") {
    return `No leads yet: Handigraphs couldn't load what it needs to rank props. Make this same call once more. If it is still empty, t${tell}${later}`;
  }
  const reason = stale || outcome === "partial" ? "nothing that could be checked qualified, and some prices or records are missing or too old"
    : "nothing cleared the price and record rules";
  return `No leads: ${reason}. T${tell}${later}`;
}

/** V4 slate page, after its counts, ranks and identities have been checked. */
export function compactSlate(page: Row): Row {
  const candidates = rows(page.candidates);
  const listed = candidates.map(item => Array.isArray(item.warnings) ? item.warnings : []);
  const shared = (listed[0] ?? []).filter(item => listed.every(list => list.includes(item)));
  const gamecenterIds = Object.fromEntries(candidates.flatMap(item => {
    const id = object(item.gamecenter).game_id;
    return typeof id === "string" ? [[String(item.league_game_id), id]] : [];
  }));
  const compact = candidates.map(item => {
    const matchup = omitWhen(object(item.matchup), { status: "available", opponent: item.opponent });
    if (typeof matchup.value === "number") matchup.value = Math.round(matchup.value * 100) / 100;
    const warnings = (Array.isArray(item.warnings) ? item.warnings : []).filter(warning => !shared.includes(warning));
    const history = omitWhen(item.history, { data_as_of: null, sample_unit: "games" });
    return {
      ...omit(item, "gamecenter", "evidence", "relationships", "candidate_id", "warnings", "history", "quote", "recent",
        "season", "matchup", "injury", ...(JSON.stringify(item.alternative_market_keys) === "[]" ? ["alternative_market_keys"] : [])),
      quote: omitWhen(omit(item.quote, "source_market_key"), { status_at_read: "snapshot_quote", live_checked: false }),
      recent: record(item.recent), season: record(item.season), matchup,
      injury: omitWhen(item.injury, { matched_known_entry: false }),
      ...(Object.keys(history).length ? { history } : {}),
      ...(warnings.length ? { warnings } : {}),
    };
  });
  return {
    ...(candidates.length ? {
      next_step: "Answer from this page. Each lead already has its price, records, matchup and injury flag, so don't look leads up one by one. Then offer to check one player.",
      how_to_read: "matchup.value is what the opponent allows per game this season (for saves, the shots it takes). matchup.rank is out of 32 for the lead's own side: 1 helps it most, 32 least.",
    } : page.next_cursor ? {} : { next_step: noLeads(page) }),
    ...omit(page, "relationship_meaning", "report_meaning", "groups", "coverage", "selection_policy", "ranking", "scope",
      "snapshot", "candidates", "team_contexts"),
    groups: rows(page.groups).map(item => omit(item, "side_exclusions")),
    coverage: omitWhen(omit(page.coverage, "input_cache"), { context_warnings: [], issues: [], selection_reason: null }),
    selection_policy: omit(page.selection_policy, "id", "samples_overlap", "meaning"),
    ranking: omit(page.ranking, "scope", "meaning"),
    scope: omit(page.scope, "exclusion_counts_scope", "as_of"),
    snapshot: omit(page.snapshot, "read_at", "refresh"),
    ...(Object.keys(gamecenterIds).length ? { gamecenter_game_ids: gamecenterIds } : {}),
    ...(shared.length ? { shared_candidate_warnings: shared } : {}),
    candidates: compact,
    team_contexts: Object.fromEntries(Object.entries(object(page.team_contexts)).map(([key, value]) => [key, {
      ...(typeof object(value).side === "string" ? { venue: object(value).side } : {}),
      ...omitWhen(omit(value, "drill_down", "league_game_id", "team", "side", "reported_players"),
        { omitted_reported_players: 0, unresolved_identities: 0, unresolved_names: [], omitted_unresolved_names: 0 }),
      reported_players: rows(object(value).reported_players).map(player =>
        omitWhen(omit(player, "nhl_player_id"), { game_time_decision: false, importance: "other", role: null })),
    }])),
  };
}

/** Date-only injury page: name each player's team, and keep one short row per team instead of a full report. */
export function compactInjurySlate(page: Row): Row {
  const games = new Map(rows(page.games).map(game => [String(game.league_game_id), game]));
  const reports = rows(page.reports).map(report => {
    const game = object(games.get(String(report.league_game_id))), home = report.side === "home";
    return { report, game, team: game[home ? "home_team" : "away_team"], opponent: game[home ? "away_team" : "home_team"] };
  });
  const players = rows(page.players).map(player => ({ player, source: reports[player.report as number] }));
  // Never guess a team. If the page does not join up, the agent gets all of it.
  if (reports.some(item => typeof item.team !== "string") || new Set(reports.map(item => item.team)).size !== reports.length
      || players.some(({ player, source }) => !source || source.report.league_game_id !== player.league_game_id
        || source.report.side !== player.side)) return page;
  const checked = reports.map(item => item.report.observed_at).filter((item): item is string => typeof item === "string").sort();
  return {
    ...omit(page, "games", "reports", "players"),
    source: reports.find(item => item.report.source)?.report.source ?? null,
    ...(checked.length ? { reports_checked: { first: checked[0], last: checked.at(-1) } } : {}),
    how_to_read: "A team with no report or freshness mark has a complete, fresh report. A player with no importance is not a key player.",
    players: players.map(({ player, source }) => ({ team: source!.team,
      ...omitWhen(omit(player, "report", "side", "source_player_id", "league_game_id"),
        { game_time_decision: false, importance: "other", role: null }) })),
    teams: Object.fromEntries(reports.map(({ report, game, team, opponent }) => [team as string, {
      opponent, league_game_id: report.league_game_id, updated_at: report.source_updated_at ?? null,
      ...omitWhen({ report: report.coverage, freshness: report.source_freshness, check_freshness: report.observation_freshness,
        ...(game.read_context === "historical_pregame" ? { past_start_time: true } : { read_context: game.read_context }) },
      { report: "complete", freshness: "fresh", check_freshness: "fresh", read_context: "pregame" }),
      flagged: report.player_count,
    }])),
  };
}

const OPERATION_TOOLS: Record<string, string> = {
  filters_read: "list_saved_filters", filter_read: "get_saved_filter", filters_validate: "validate_filter",
  filters_live: "run_filter", filters_save: "save_filter", filters_replace: "update_saved_filter",
  ideas_read: "list_saved_research", idea_read: "get_saved_research", ideas_update: "update_saved_research",
  jobs_submit: "start_filter_research", historical_frequency: "start_filter_research", historical_outcomes: "start_filter_research",
  jobs_read: "list_filter_research", job_read: "get_filter_research", job_result: "get_filter_research",
  jobs_cancel: "cancel_filter_research", gamecenter_games: "list_gamecenter_games", gamecenter_read: "get_gamecenter_packet",
};

function compactColumns(units: unknown): Row | undefined {
  const listed = rows(units), names = new Set(listed.map(item => item.column));
  const groups: Record<string, string[]> = {}, meaning: Record<string, string> = {}, statsNames: Row = {};
  for (const item of listed) {
    const { column, metric, unit } = item;
    if (typeof column !== "string" || typeof unit !== "string") return undefined;
    const signature = JSON.stringify([item.canonical_unit, item.canonical_multiplier, item.clock_input]);
    // One unit must always convert the same way, or the full list is safer.
    if ((meaning[unit] ??= signature) !== signature) return undefined;
    if (names.has(`stats.${column}`)) continue; // An alias. The stats. form works live and on past games.
    (groups[unit] ??= []).push(column);
    if (typeof metric === "string" && metric !== column.replace(/^stats\./, "")) statsNames[column] = metric;
  }
  return { columns_by_unit: groups,
    ...(Object.keys(statsNames).length ? { query_stats_names: statsNames } : {}),
    value_format: "Thresholds use the unit each column is listed under."
      + (groups.percent_points ? " percent_points: 12 means 12%, which query_stats returns as 0.12." : "")
      + (groups.seconds ? " seconds: 18:00 is 1080." : "") };
}

/** Filter options for one table, or the short account view without a table. */
export function compactCapabilities(value: Row): Row {
  const rule = object(value.rule), columns = Array.isArray(rule.units) ? compactColumns(rule.units) : undefined;
  const known = columns ? Object.values(object(columns.columns_by_unit)).flat() as string[] : [];
  const historical = { ...object(rule.historical) };
  if (columns && Array.isArray(historical.metrics)) {
    const allowed = new Set(historical.metrics), excluded = known.filter(column => !allowed.has(column));
    if (historical.metrics.every(column => known.includes(column as string)) && excluded.length < allowed.size) {
      delete historical.metrics;
      historical.columns = excluded.length ? "Every listed column except not_on_past_games." : "Every listed column.";
      if (excluded.length) historical.not_on_past_games = excluded;
    }
  }
  const unavailable = Object.fromEntries(Object.entries(object(value.operations))
    .filter(([, operation]) => object(operation).available !== true)
    .map(([name, operation]) => [OPERATION_TOOLS[name] ?? name, object(operation).reason ?? "unavailable"]));
  const coverage = object(value.coverage), dates = object(value.dates), markets = object(value.markets);
  const repeated = dates.windows !== undefined && JSON.stringify(dates.windows) === JSON.stringify(coverage.windows);
  return {
    ...omit(value, "operations", "rule", "dates", "markets", ...(value.table ? ["gamecenter"] : [])),
    unavailable_tools: unavailable,
    ...(value.dates === undefined ? {} : { dates: repeated ? omit(dates, "windows") : dates }),
    ...(value.markets === undefined ? {} : { markets: Array.isArray(markets.items)
      ? { ...markets, items: rows(markets.items).map(item => omitWhen(item, { fixed_line: null })) } : value.markets }),
    ...(value.rule === undefined ? {} : { rule: {
      ...omit(rule, "schema", "stats_metrics_reference", "historical", ...(columns ? ["units", "value_format"] : [])),
      ...(rule.hit_rate === undefined ? {} : { hit_rate: omit(rule.hit_rate, "schema") }),
      ...(rule.historical === undefined ? {} : { historical }), ...columns,
    } }),
  };
}
