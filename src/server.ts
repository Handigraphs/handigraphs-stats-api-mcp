import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { z } from "zod";
import type { Config } from "./config.js";
import { DiscoveryClient } from "./discovery.js";
import { ToolInputError, UpstreamError, type SafeProblem } from "./errors.js";
import { StatsApiHttpClient } from "./http.js";
import { FILTER_OPERATORS, validateAndBuildQuery, type QueryInput } from "./query.js";
import { redact, redactCredentialEchoes, safeStderr } from "./redaction.js";
import { registerApiKeySetupTool, type SetupLauncher } from "./setup.js";
import { SERVER_VERSION } from "./version.js";
import { inputProblem, isoDate } from "./schemas.js";
import { readSlateBrief, slateBriefSchema, SLATE_BRIEF_BYTES, SLATE_BRIEF_DESCRIPTION } from "./slate-brief.js";
import { AgentReadClient, agentReadTools } from "./agent-read.js";
import { AgentActionClient, agentActionTools } from "./agent-actions.js";
import { object } from "./discovery.js";
import { compactPropScreen, invocablePropEvidenceSections, propEvidenceSchema, readPropEvidence, withNextStep } from "./prop-evidence.js";
import { GAMECENTER_PAGE_BYTES } from "./gamecenter-compact.js";
import { GAME_ODDS_DESCRIPTION, GAME_ODDS_PAGE_BYTES, GAME_ODDS_PAGE_HELP, gameOddsSchema, readGameOdds } from "./game-odds.js";
import { TEAM_MARKET_DESCRIPTION, TEAM_MARKET_BYTES, teamMarketSchema, readTeamMarketResearch } from "./team-market-research.js";
import { NHL_AVAILABILITY_PAGE_BYTES, nhlAvailabilityTools, readNhlAvailability } from "./nhl-availability.js";
import { compactResource, nhlRecipes } from "./resource-compact.js";

const sportSchema = z.string().trim().min(1).max(32);
const resourceSchema = z.string().trim().min(1).max(64);

function success(response: Record<string, unknown>, metadata: Record<string, unknown> = {}): CallToolResult {
  return {
    content: [{ type: "text", text: JSON.stringify(response) }],
    structuredContent: { response, metadata },
  };
}

function errorResult(problem: SafeProblem, apiKey: string | readonly string[]): CallToolResult {
  const safe = redact(problem, apiKey) as Record<string, unknown>;
  return {
    isError: true,
    content: [{ type: "text", text: JSON.stringify(safe) }],
    structuredContent: { error: safe },
  };
}

function handler(secrets: readonly string[], callback: () => Promise<CallToolResult>): Promise<CallToolResult> {
  const started = performance.now();
  return callback().then((result) => redactCredentialEchoes(result, secrets)).catch((error: unknown) => {
    if (error instanceof UpstreamError) return errorResult(error.problem, secrets);
    if (error instanceof ToolInputError) return errorResult({ status: 400, code: error.code, detail: error.message }, secrets);
    if (error instanceof z.ZodError) return errorResult({ status: 400, code: "invalid_tool_input", detail: inputProblem(error) }, secrets);
    safeStderr("Handigraphs Stats API MCP error:", error, secrets);
    return errorResult({ status: 500, code: "mcp_internal_error", detail: "The MCP server could not complete the request." }, secrets);
  }).then(result => {
    // Only aggregate dimensions: never arguments, account IDs, bodies or traces.
    const problem = object(object(result.structuredContent).error);
    safeStderr("Handigraphs tool result", { duration_ms: Math.ceil(performance.now() - started),
      bytes: Buffer.byteLength(JSON.stringify(result)), failed: result.isError === true,
      status: typeof problem.status === "number" ? problem.status : 200,
      code: typeof problem.code === "string" && /^[a-z_]{1,64}$/.test(problem.code) ? problem.code : null }, secrets);
    return result;
  });
}

export interface ServerDependencies {
  fetchImpl?: typeof fetch;
  now?: () => number;
  enableLocalSetup?: boolean;
  setupLauncher?: SetupLauncher;
  publicDiscovery?: DiscoveryClient;
  redactionSecrets?: readonly string[];
  signal?: AbortSignal;
  maxToolInputElements?: number;
  enablePropEvidence?: boolean;
}

// Clients show this once per connection. It is the only guidance an agent without the plugin skills gets
// before it picks a tool, so keep it to how many calls a question needs.
const instructions = (propEvidence: boolean) => [
  "Use the fewest calls that answer the question, then stop.",
  "NHL sides, totals and team leads take one get_team_market_research call. Use evidence for one bet, slate for a list.",
  "Tonight's NHL prop leads take one get_slate_brief call.",
  propEvidence
    ? "To check one player prop, make one get_player_prop_evidence call."
    : "For one player prop, use query_stats and say you can't check the exact line or price here.",
  "No leads or no price is an answer. Say why and don't rebuild the list.",
  "Use discovery only for unknown names.",
].join(" ");

export function createServer(config: Config, dependencies: ServerDependencies = {}): McpServer {
  const http = new StatsApiHttpClient(config, dependencies.fetchImpl, dependencies.signal);
  const discovery = dependencies.publicDiscovery ?? new DiscoveryClient(http, config.discoveryTtlMs, dependencies.now);
  const secrets = Object.freeze([config.apiKey, ...(dependencies.redactionSecrets ?? [])]);
  const agent = new AgentReadClient(http, discovery, secrets);
  const actions = new AgentActionClient(http, discovery);
  const revision = process.env.HEROKU_SLUG_COMMIT ?? process.env.SOURCE_VERSION;
  const runtime = { adapter_version: SERVER_VERSION, tool_catalog_revision: "connected-filters-v1",
    build_sha: revision && /^[a-f0-9]{40}$/.test(revision) ? revision : null,
    prop_evidence_tool: dependencies.enablePropEvidence === true, slate_brief_tool: true, team_market_research_tool: true,
    catalog_refresh: "If discovery advertises sections missing from your tool schema, refresh tools or reconnect this same connection." };
  const server = new McpServer({ name: "handigraphs-stats-api", version: SERVER_VERSION }, { instructions: instructions(dependencies.enablePropEvidence === true),
    ...(dependencies.maxToolInputElements === undefined ? {} : { maxToolInputElements: dependencies.maxToolInputElements }) });

  server.registerTool("list_resources", {
    title: "List Handigraphs Stats API resources",
    description: "Discover sports and stats resources.",
    inputSchema: { sport: sportSchema.optional() },
    annotations: { readOnlyHint: true, openWorldHint: true },
  }, ({ sport }) => handler(secrets, async () => {
    if (sport) {
      try { return success({ sport, resources: await discovery.resources(sport), mcp: runtime }); }
      catch (error) {
        if (!(error instanceof ToolInputError)) throw error;
        return success({ sport, resources: await discovery.resources(sport, true) });
      }
    }
    const sports = await discovery.sports();
    const resources = await Promise.all(sports.map(async (id) => ({ sport: id, resources: await discovery.resources(id) })));
    return success({ sports: resources, mcp: runtime });
  }));

  server.registerTool("describe_resource", {
    title: "Describe a Handigraphs Stats API resource",
    description: "Get query_stats metrics, units, splits and filters. Narrow with metrics. Use detail=full for benchmarks.",
    inputSchema: { sport: sportSchema, resource: resourceSchema,
      detail: z.enum(["compact", "full"]).optional(),
      metrics: z.array(z.string().trim().min(1).max(80)).min(1).max(100).optional() },
    annotations: { readOnlyHint: true, openWorldHint: true },
  }, ({ sport, resource, detail, metrics }) => handler(secrets, async () => {
    let description: Record<string, unknown>;
    try {
      description = await discovery.describe(sport, resource);
    } catch (error) {
      if (!(error instanceof ToolInputError)) throw error;
      description = await discovery.describe(sport, resource, true);
    }
    if (dependencies.enablePropEvidence && sport === "nhl") {
      const evidence = object((await discovery.get("nhl")).prop_evidence);
      if (evidence.contract_version === 1) description.prop_evidence = evidence;
    }
    description.mcp = { ...runtime, api_contract_version: (await discovery.get("")).contract_version ?? null };
    if (sport === "nhl") {
      const api = await discovery.get(sport);
      description.slate_brief = api.slate_brief ?? { enabled: false };
      description.mcp = { ...object(description.mcp), api_prop_evidence_sections: object(api.prop_evidence).sections ?? [],
        invocable_prop_evidence_sections: dependencies.enablePropEvidence
          ? invocablePropEvidenceSections(object(api.prop_evidence)) : [] };
    }
    if (detail === "full") return success(description);
    // The two-call screen is only a fallback. get_slate_brief answers a leads question in one call.
    const recipe = sport === "nhl" && dependencies.enablePropEvidence && object(description.slate_brief).enabled !== true
      ? nhlRecipes(resource) : undefined;
    const result = { content: [{ type: "text" as const,
      text: JSON.stringify({ ...compactResource(description, metrics), ...(recipe ? { research_recipe: recipe } : {}) }) }] };
    if (Buffer.byteLength(JSON.stringify(result), "utf8") > 16384) {
      throw new UpstreamError({ status: 413, code: "resource_description_too_large",
        detail: "Narrow definitions with metrics=[...] or request detail=full. No definitions were truncated." });
    }
    return result;
  }));

  const filterSchema = z.object({
    metric: z.string().trim().min(1).max(80),
    operator: z.enum(FILTER_OPERATORS),
    value: z.number().finite(),
  }).strict();
  server.registerTool("query_stats", {
    title: "Query Handigraphs stats",
    description: "Player or team stats, rankings and splits. Get names from describe_resource. Page with cursor."
      + (dependencies.enablePropEvidence ? " For tonight's prop leads use get_slate_brief alone. For exact props use get_player_prop_evidence." : ""),
    // Strict: a dropped input, such as an invented name search, returns other players as if it had worked.
    inputSchema: z.object({
      sport: sportSchema,
      resource: resourceSchema,
      split: z.string().trim().min(1).max(80).optional(),
      season: z.string().trim().min(1).max(8).optional()
        .describe("From discovery. NHL uses 8 digits, e.g. 20262027."),
      metrics: z.array(z.string().trim().min(1).max(80))
        .min(1)
        .max(100)
        .refine((metrics) => new Set(metrics).size === metrics.length, { message: "metrics must not contain duplicates" })
        .optional(),
      filters: z.array(filterSchema).max(5).optional(),
      sort: z.string().trim().min(1).max(81).optional()
        .describe("Ascending by default. Prefix - for descending, e.g. -sog_per_game."),
      team: z.string().trim().min(1).max(20).optional(),
      opponent: z.string().trim().min(1).max(20).optional(),
      entity_id: z.string().trim().min(1).max(100).optional()
        .describe("There is no name search. To find a player's ID, send their team and metrics=[\"games_played\"]."),
      day: z.string().trim().min(1).max(32).optional(),
      // Keep disabled sports out of the static catalog. Discovery supplies the options.
      tour: z.string().refine(value => value === "atp" || value === "wta", "Choose a tour from live discovery.").optional()
        .describe("Only if advertised."),
      date: isoDate().optional()
        .describe("If advertised, 2025-01-01 through ET today +7, or day=today|tomorrow."),
      page_size: z.number().int().min(1).max(250).optional(),
      cursor: z.string().trim().min(1).max(4096).optional(),
      stat_format: z.enum(["standard", "compact", "rich"]).optional(),
      meta: z.enum(["compact", "full"]).optional(),
      category: z.string().trim().min(1).max(40).optional(),
      duration: z.string().trim().min(1).max(40).optional(),
      location: z.string().trim().min(1).max(40).optional(),
      matchup_market: z.string().trim().min(1).max(32).optional(),
      matchup_window: z.string().trim().min(1).max(32).optional(),
      ...(dependencies.enablePropEvidence ? { prop_screen: z.boolean().optional()
        .describe("Compact NHL player screen, at most 12 rows.") } : {}),
    }).strict(),
    annotations: { readOnlyHint: true, openWorldHint: true },
  }, (input) => handler(secrets, async () => {
    if (input.prop_screen && (input.sport !== "nhl" || !["skaters", "goalies"].includes(input.resource)
        || (input.stat_format !== undefined && input.stat_format !== "compact")
        || (input.meta !== undefined && input.meta !== "compact") || (input.page_size ?? 12) > 12)) {
      throw new ToolInputError("prop_screen requires NHL skaters/goalies, compact stats/meta and at most 12 rows.");
    }
    if (input.prop_screen && input.page_size === undefined) input.page_size = 12;
    const query = await validateAndBuildQuery(discovery, input as QueryInput);
    const response = await http.get(query.url, { protectedData: true });
    if ("notModified" in response) throw new Error("Protected data unexpectedly returned 304.");
    return success(input.prop_screen ? compactPropScreen(response.json) : response.json, response.metadata);
  }));

  if (dependencies.enablePropEvidence) {
    server.registerTool("get_player_prop_evidence", {
      description: "Check NHL props for up to five players the member names in one market. For records, stored price and matchup send line, side, include_season=true and sections [\"hit_rates\",\"odds\",\"matchup\",\"game_logs\"], then answer from that one call. Skater logs include ice time and attempts. matchup ranks the opponent for that side. opponent_recent shows recent results by position. If the answer is too large, use fewer players or sections. For goalie_saves also check get_goalie_status. A hit rate is not the chance of winning.",
      inputSchema: propEvidenceSchema,
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    }, (input) => handler(secrets, async () => {
      const response = await readPropEvidence(http, discovery, input);
      return success(withNextStep(response.json), response.metadata);
    }));
  }

  const tools = [
    ...agentReadTools.map((tool) => ({ ...tool, annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true }, execute: (input: unknown) => agent.execute(tool.name, input) })),
    ...agentActionTools.map((tool) => ({ ...tool, execute: (input: unknown) => actions.execute(tool.name, input) })),
  ];
  for (const tool of tools) {
    server.registerTool(tool.name, {
      description: tool.description,
      inputSchema: tool.inputSchema,
      annotations: tool.annotations,
    }, (input: unknown) => handler(secrets, async () => {
      const response = await tool.execute(input);
      // Preserve opaque evaluation/cursor tokens while removing exact credential
      // echoes from arbitrary stored text as well as structured metadata.
      const removeKey = (_key: string, value: unknown) => typeof value === "string" && config.apiKey ? value.split(config.apiKey).join("[REDACTED]") : value;
      const safeResponse = JSON.parse(JSON.stringify(response.json, removeKey)) as Record<string, unknown>;
      const paged = object(input).format === "compact_page";
      if (tool.name === "get_gamecenter_packet" && (paged || object(input).format === "compact" || object(input).compact === true)) {
        const text = JSON.stringify(safeResponse);
        if (paged && Buffer.byteLength(redactCredentialEchoes(text, secrets), "utf8") > GAMECENTER_PAGE_BYTES) {
          throw new ToolInputError("Gamecenter page exceeds 3.5 KiB. Use compact=true for the full packet.");
        }
        return { content: [{ type: "text", text }] };
      }
      const safeMetadata = JSON.parse(JSON.stringify(response.metadata, removeKey)) as Record<string, unknown>;
      return success(safeResponse, safeMetadata);
    }));
  }

  server.registerTool("get_slate_brief", {
    description: SLATE_BRIEF_DESCRIPTION,
    inputSchema: slateBriefSchema,
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
  }, input => handler(secrets, async () => {
    const payload = redactCredentialEchoes(await readSlateBrief(http, discovery, input), secrets);
    const result = { content: [{ type: "text" as const, text: JSON.stringify(payload) }] };
    if (Buffer.byteLength(JSON.stringify(result), "utf8") > SLATE_BRIEF_BYTES) {
      throw new UpstreamError({ status: 413, code: "slate_brief_too_large", detail: "With v4 request view=shortlist for global top N, include_context=false or fewer candidates per page. Research continuation preserves all selections. No content was truncated or retried." });
    }
    return result;
  }));

  server.registerTool("get_team_market_research", {
    description: TEAM_MARKET_DESCRIPTION,
    inputSchema: teamMarketSchema,
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
  }, input => handler(secrets, async () => {
    const payload = redactCredentialEchoes(await readTeamMarketResearch(http, discovery, input), secrets);
    const result = { content: [{ type: "text" as const, text: JSON.stringify(payload) }] };
    if (Buffer.byteLength(JSON.stringify(result)) > TEAM_MARKET_BYTES) {
      throw new UpstreamError({ status: 413, code: "team_market_research_too_large",
        detail: "Reduce limit for a slate or log_limit for evidence. No record was truncated." });
    }
    return result;
  }));

  server.registerTool("get_game_odds", {
    description: GAME_ODDS_DESCRIPTION,
    inputSchema: gameOddsSchema,
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
  }, (input) => handler(secrets, async () => {
    const page = await readGameOdds(http, discovery, input);
    const text = redactCredentialEchoes(JSON.stringify(redactCredentialEchoes(page, secrets)), secrets);
    const result = { content: [{ type: "text" as const, text }] };
    if (page.price_math === true ? Buffer.byteLength(JSON.stringify(result), "utf8") > 16384
        : Buffer.byteLength(text, "utf8") > GAME_ODDS_PAGE_BYTES) {
      throw new UpstreamError({ status: 413, code: "game_odds_too_large", detail: GAME_ODDS_PAGE_HELP });
    }
    return result;
  }));

  for (const tool of nhlAvailabilityTools) {
    server.registerTool(tool.name, {
      description: tool.description,
      inputSchema: tool.inputSchema,
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    }, (input: unknown) => handler(secrets, async () => {
      const page = await readNhlAvailability(http, discovery, tool, input);
      const text = redactCredentialEchoes(JSON.stringify(redactCredentialEchoes(page, secrets)), secrets);
      const result = { content: [{ type: "text" as const, text }] };
      if (page.schema === "nhl-injury-slate-v1" ? Buffer.byteLength(JSON.stringify(result), "utf8") > 32768
          : Buffer.byteLength(text, "utf8") > NHL_AVAILABILITY_PAGE_BYTES) {
        throw new UpstreamError({ status: 413, code: `${tool.discoveryKey}_too_large`, detail: tool.sizeHelp });
      }
      return result;
    }));
  }

  if (dependencies.enableLocalSetup) {
    registerApiKeySetupTool(server, dependencies.setupLauncher);
  }

  return server;
}
