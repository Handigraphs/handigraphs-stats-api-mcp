import assert from "node:assert/strict";
import test from "node:test";
import { compactCapabilities, compactInjurySlate, compactSlate } from "../src/answer-compact.js";

const size = (value: unknown) => Buffer.byteLength(JSON.stringify(value), "utf8");

function lead(rank: number, extra: Record<string, unknown> = {}) {
  return { player_id: String(rank), name: `Skater ${rank}`, league_game_id: "2026020597", team: "DAL", opponent: "CGY",
    gamecenter: { sport: "nhl", game_id: "opaque-597", compact: true, include_current_offers: true }, side: "under", line: 1.5,
    quote: { price_american: -175, book: "MGM", fetched_at: "2026-12-22T23:40:49+00:00", source_market_key: "player_shots_on_goal",
      status_at_read: "snapshot_quote", live_checked: false },
    recent: { hits: 9, misses: 1, pushes: 0, sample_size: 10, observations: 10, missing: 0, hit_rate: 0.9 },
    season: { hits: 16, misses: 2, pushes: 1, sample_size: 19, observations: 21, missing: 2, hit_rate: 0.8421 },
    comparison: { break_even: 0.6364, recent_minus_break_even_pp: 26.36, season_minus_break_even_pp: 20.57 },
    history: { data_as_of: null, last_game_date: "2026-12-20", sample_unit: "games" },
    matchup: { status: "available", opponent: "CGY", value: 30.18918918918919, sample_size: 37, orientation: "under", rank: 30, tier: "difficult" },
    warnings: ["small_sample", "overlapping_windows"], evidence: { market: "skater_shots_on_goal", player_ids: [String(rank)], line: 1.5, side: "under" },
    rank, alternative_market_keys: [], candidate_id: `c${rank}`, relationships: { game_group: "a", player_group: "b", statistical_outcome_group: "c" },
    market: "skater_shots_on_goal", team_context_ref: "2026020597:DAL",
    injury: { match: "not_listed", flagged: false, matched_known_entry: false }, ...extra };
}
const slate = { schema: "nhl-slate-brief-v4", games: [], context_included: false, next_cursor: "next",
  coverage: { eligible: 36, returned: 2, remaining: 34, input_cache: { context: "miss" }, issues: [], selection_reason: null },
  groups: [{ market: "skater_shots_on_goal", eligible: 36, side_exclusions: { game_started: 276 } }],
  snapshot: { expires_at: "2026-12-23T00:21:29+00:00", read_at: "x", refresh: "y" }, relationship_meaning: "x", report_meaning: "y",
  candidates: [lead(1), lead(2, { warnings: ["small_sample", "injury_report_stale"], future_field: "kept",
    matchup: { status: "unavailable", reason: "no_sample" }, injury: { match: "listed", flagged: true, matched_known_entry: true } })],
  team_contexts: { "2026020597:DAL": { league_game_id: "2026020597", team: "DAL", side: "home", coverage: "complete", source_freshness: "stale",
    omitted_reported_players: 0, unresolved_names: [], drill_down: {}, reported_players: [
      { player_name: "Key Teammate", nhl_player_id: "9", status: "out", game_time_decision: false, importance: "key", role: "F" },
      { player_name: "Doubtful Teammate", nhl_player_id: "8", status: null, game_time_decision: true, importance: "unknown", role: null }] } } };

test("a slate lead keeps every fact a member sees and drops repeats and server details", () => {
  const answer = compactSlate(structuredClone(slate)) as any;
  const [first, second] = answer.candidates;
  assert.deepEqual(first.quote, { price_american: -175, book: "MGM", fetched_at: "2026-12-22T23:40:49+00:00" });
  assert.deepEqual(first.recent, { hits: 9, sample_size: 10, hit_rate: 0.9 });
  assert.deepEqual(first.comparison, slate.candidates[0]!.comparison);
  assert.deepEqual(first.matchup, { value: 30.19, sample_size: 37, orientation: "under", rank: 30, tier: "difficult" });
  assert.deepEqual(first.injury, { match: "not_listed", flagged: false });
  assert.equal(first.warnings.join(), "overlapping_windows");
  assert.deepEqual(answer.shared_candidate_warnings, ["small_sample"]);
  assert.deepEqual(answer.gamecenter_game_ids, { "2026020597": "opaque-597" });
  assert.deepEqual([answer.next_cursor, answer.coverage], ["next", { eligible: 36, returned: 2, remaining: 34 }]);
  // Anything unusual stays: pushes, missing games, an unavailable matchup, a flag, an unknown new field.
  assert.deepEqual(first.season, { hits: 16, pushes: 1, sample_size: 19, observations: 21, missing: 2, hit_rate: 0.8421 });
  assert.deepEqual(second.matchup, { status: "unavailable", reason: "no_sample" });
  assert.deepEqual(second.injury, { match: "listed", flagged: true, matched_known_entry: true });
  assert.deepEqual([second.warnings, second.future_field], [["injury_report_stale"], "kept"]);
  assert.deepEqual(answer.team_contexts["2026020597:DAL"], { venue: "home", coverage: "complete", source_freshness: "stale", reported_players: [
    { player_name: "Key Teammate", status: "out", importance: "key", role: "F" },
    { player_name: "Doubtful Teammate", status: null, game_time_decision: true, importance: "unknown" }] });
  assert.doesNotMatch(JSON.stringify(answer), /relationships|candidate_id|input_cache|side_exclusions|"evidence"/);
  // The guidance is a fixed cost, so judge the leads themselves.
  const { next_step, how_to_read, ...facts } = answer;
  assert.ok(size(facts) < size(slate) * 0.65, `${size(facts)} of ${size(slate)}`);
  assert.ok(size({ next_step, how_to_read }) < 400);
});

test("a page of leads tells the agent it can answer now", () => {
  const answer = compactSlate(structuredClone(slate)) as any;
  assert.deepEqual(Object.keys(answer).slice(0, 2), ["next_step", "how_to_read"], "read before the leads");
  assert.match(answer.next_step, /Answer from this page/);
  assert.match(answer.next_step, /don't look leads up one by one/);
  assert.match(answer.how_to_read, /1 helps it most, 32 least/);
});

test("a page without leads says why and tells the agent to stop, not to search elsewhere", () => {
  const empty = (outcome: string, side_exclusions: Record<string, number> = {}, extra = {}) => compactSlate({ ...structuredClone(slate),
    candidates: [], team_contexts: {}, next_cursor: null, groups: [{ market: "skater_shots_on_goal", eligible: 0, side_exclusions }],
    coverage: { eligible: 0, returned: 0, outcome }, ...extra }) as any;
  // Counts the API returned on 2026-12-22, when every price for the two games left was 50 minutes old.
  const old = { game_started: 418, stale_quote: 94 };
  for (const outcome of ["source_unavailable", "no_qualifiers"]) {
    const answer = empty(outcome, old);
    assert.match(answer.next_step, /^No leads: the stored prices are too old to use, and calling again now won't help\./, outcome);
    assert.doesNotMatch(answer.next_step, /once more/, "a repeat finds the same old prices");
    assert.equal(answer.coverage.outcome, outcome, "the API's own words stay");
    assert.equal(answer.how_to_read, undefined);
  }
  assert.match(empty("source_unavailable").next_step, /couldn't load .* Make this same call once more\. If it is still empty, tell/);
  assert.match(empty("no_qualifiers", { below_break_even: 60 }).next_step, /nothing cleared the price and record rules\./);
  assert.match(empty("no_qualifiers", { below_break_even: 60, stale_quote: 2 }).next_step, /some prices or records are missing or too old/);
  assert.match(empty("partial", { below_break_even: 60 }).next_step, /some prices or records are missing or too old/);
  assert.match(empty("games_started", { game_started: 512 }).next_step, /every game on this date has started/);
  assert.match(empty("no_games").next_step, /no NHL games on this date/);
  for (const outcome of ["source_unavailable", "no_qualifiers", "partial", "games_started", "no_games", "a_new_outcome"]) {
    const { next_step } = empty(outcome);
    assert.match(next_step, /instead of building a list from other tools/, outcome);
    assert.equal(Object.keys(empty(outcome))[0], "next_step", "read first");
    assert.ok(size(next_step) <= 340, `${outcome} is ${size(next_step)}`);
  }
  // A page that only carries game context has its leads on the next page.
  assert.equal(empty("ready", {}, { next_cursor: "more" }).next_step, undefined);
});

const report = (league_game_id: string, side: string, extra: Record<string, unknown> = {}) => ({ league_game_id, side, source: "dailyfaceoff",
  source_url: "https://example.test/team", observed_at: "2026-12-22T02:31:04+00:00", observation_freshness: "fresh",
  source_updated_at: "2026-12-21T23:51:52+00:00", source_freshness: "fresh", coverage: "complete", player_count: 1, ...extra });
const injuries = { schema: "nhl-injury-slate-v1", sport: "nhl", date: "2026-12-22", next_cursor: "more",
  games: [{ league_game_id: "1", away_team: "STL", home_team: "TBL", read_context: "pregame", reports: { away: 0, home: 1 } },
    { league_game_id: "2", away_team: "SJS", home_team: "SEA", read_context: "historical_pregame", reports: { away: 2, home: 3 } }],
  reports: [report("1", "away"), report("1", "home", { source_freshness: "stale" }), report("2", "away", { coverage: "partial" }),
    { league_game_id: "2", side: "home", coverage: "unavailable", source_freshness: "unknown", player_count: null }],
  players: [{ side: "home", source_player_id: "5", nhl_player_id: "50", player_name: "Listed Goalie", status: "day_to_day",
    game_time_decision: true, league_game_id: "1", report: 1, importance: "key", role: "G" },
  { side: "away", source_player_id: "6", nhl_player_id: "60", player_name: "Late Skater", status: "out",
    game_time_decision: false, league_game_id: "2", report: 2, importance: "other", role: "F" }],
  coverage: { games: 2, players: 9, returned: 2, unavailable_reports: 1 } };

test("an injury answer names each player's team and keeps every report that can't be trusted visible", () => {
  const answer = compactInjurySlate(structuredClone(injuries)) as any;
  assert.deepEqual(answer.players, [
    { team: "TBL", nhl_player_id: "50", player_name: "Listed Goalie", status: "day_to_day", game_time_decision: true, importance: "key", role: "G" },
    { team: "SJS", nhl_player_id: "60", player_name: "Late Skater", status: "out", role: "F" }]);
  const updated_at = "2026-12-21T23:51:52+00:00";
  assert.deepEqual(answer.teams, {
    STL: { opponent: "TBL", league_game_id: "1", updated_at, flagged: 1 },
    TBL: { opponent: "STL", league_game_id: "1", updated_at, freshness: "stale", flagged: 1 },
    SJS: { opponent: "SEA", league_game_id: "2", updated_at, report: "partial", past_start_time: true, flagged: 1 },
    SEA: { opponent: "SJS", league_game_id: "2", updated_at: null, report: "unavailable", freshness: "unknown",
      check_freshness: undefined, past_start_time: true, flagged: null } });
  assert.deepEqual([answer.source, answer.next_cursor, answer.coverage], ["dailyfaceoff", "more", injuries.coverage]);
  assert.match(answer.how_to_read, /no report or freshness mark has a complete, fresh report/);
  assert.deepEqual(answer.reports_checked, { first: "2026-12-22T02:31:04+00:00", last: "2026-12-22T02:31:04+00:00" });
});

test("an injury page that does not join up is returned whole instead of guessing a team", () => {
  for (const change of [{ report: 9 }, { side: "away" }, { league_game_id: "2" }]) {
    const page = structuredClone(injuries); Object.assign(page.players[0]!, change);
    assert.deepEqual(compactInjurySlate(page), page);
  }
  const twice = structuredClone(injuries); twice.games[1]!.home_team = "TBL";
  assert.deepEqual(compactInjurySlate(twice), twice);
});

const unit = (column: string, name: string, extra: Record<string, unknown> = {}) => ({ column, metric: column.replace("stats.", ""),
  unit: name, canonical_unit: name, canonical_multiplier: 1, ...extra });
const percent = { canonical_unit: "proportion", canonical_multiplier: 0.01 };
const windows = [{ season: 20262027, coverage_start_date: "2026-09-30", coverage_end_date: "2026-12-20" }];
const options = { table: "nhl_skaters", permissions: ["filters:write"], gamecenter: { sports: ["nhl"] },
  operations: { filters_live: { available: true, method: "POST", path: "/x", reason: null },
    jobs_submit: { available: false, method: "POST", path: "/y", reason: "worker_unavailable" } },
  coverage: { available: true, windows }, dates: { completed_through: "2026-12-20", windows },
  markets: { items: [{ key: "skater_shots_on_goal", fixed_line: null }, { key: "skater_anytime_goalscorer", fixed_line: 0.5 }] },
  rule: { splits: ["L10", "sea"], schema: "#/x", value_format: "old", units: [unit("goals", "count"), unit("stats.goals", "count"),
    unit("stats.shooting_pct", "percent_points", percent), unit("stats.toi_seconds", "seconds", { clock_input: "m:ss" }),
    { column: "team", metric: null, unit: "text", canonical_multiplier: null }],
  historical: { splits: ["sea"], metrics: ["stats.goals", "stats.shooting_pct", "stats.toi_seconds"] } } };

test("filter options list each column once by unit and name only the tools that are unavailable", () => {
  const answer = compactCapabilities(structuredClone(options)) as any;
  assert.deepEqual(answer.unavailable_tools, { start_filter_research: "worker_unavailable" });
  assert.deepEqual(answer.rule.columns_by_unit, { count: ["stats.goals"], percent_points: ["stats.shooting_pct"],
    seconds: ["stats.toi_seconds"], text: ["team"] });
  assert.match(answer.rule.value_format, /12 means 12%.*18:00 is 1080/);
  assert.deepEqual(answer.rule.historical, { splits: ["sea"], columns: "Every listed column except not_on_past_games.", not_on_past_games: ["team"] });
  assert.deepEqual([answer.coverage, answer.dates], [options.coverage, { completed_through: "2026-12-20" }]);
  assert.deepEqual(answer.markets.items, [{ key: "skater_shots_on_goal" }, { key: "skater_anytime_goalscorer", fixed_line: 0.5 }]);
  assert.equal(answer.gamecenter, undefined);
  assert.deepEqual(answer.rule.splits, ["L10", "sea"]);
});

test("filter options pass on how one NHL rule uses the teams and the goalie", () => {
  const connected_steps = { columns: ["own_team:<stat>", "opponent:most:<stat>", "rank_by:opposing_goalie:<stat>"], max_who_and_split_pairs: 10,
    teams: { stats: ["pk_pct"], splits: ["sea", "L10"] }, example: [{ column: "opponent:most:pk_pct", condition: "lte", value: 10, split: "season" }] };
  const no_numbers = [{ stats: ["saves_per_game"], splits: ["L60"] }];
  const answer = compactCapabilities({ ...structuredClone(options), rule: { ...structuredClone(options.rule), connected_steps, no_numbers } }) as any;
  assert.deepEqual([answer.rule.connected_steps, answer.rule.no_numbers], [connected_steps, no_numbers]);
});

test("filter options keep a different stats name, and keep the full unit list when one unit converts two ways", () => {
  const renamed = structuredClone(options);
  renamed.rule.units.push(unit("avg_ev", "miles_per_hour", { metric: "avg_exit_velocity" }));
  assert.deepEqual((compactCapabilities(renamed) as any).rule.query_stats_names, { avg_ev: "avg_exit_velocity" });
  const mixed = structuredClone(options);
  mixed.rule.units.push(unit("stats.odd_pct", "percent_points", { canonical_multiplier: 1 }));
  const answer = compactCapabilities(mixed) as any;
  assert.deepEqual(answer.rule.units, mixed.rule.units);
  assert.deepEqual([answer.rule.value_format, answer.rule.historical], ["old", mixed.rule.historical]);
});
