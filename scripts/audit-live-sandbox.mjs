#!/usr/bin/env node
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const SANDBOX_BASE_URL = "https://handigraphs-sandbox-web-49829810d1bb.herokuapp.com/api/v1";
const EXPECTED_RESOURCES = {
  mlb: ["batters", "starters", "teams", "bullpens", "relievers"],
  nhl: ["goalies", "skaters", "teams", "teams_by_position"],
  tennis: ["players", "matchups"],
};

function record(value, label) {
  assert.ok(value && typeof value === "object" && !Array.isArray(value), `${label} must be an object`);
  return value;
}

function array(value, label) {
  assert.ok(Array.isArray(value), `${label} must be an array`);
  return value;
}

function resourceIds(resources) {
  return resources.map((item) => String(record(item, "resource descriptor").id)).sort();
}

function toolResponse(result, label, apiKey) {
  if (result.isError) {
    const status = result.structuredContent?.error?.status;
    throw new Error(`${label} returned an MCP error (${Number.isInteger(status) ? status : "unknown status"})`);
  }
  assert.ok(!JSON.stringify(result).includes(apiKey), "MCP tool exposed a credential");
  const structured = record(result.structuredContent, `${label}.structuredContent`);
  return record(structured.response, `${label}.structuredContent.response`);
}

function validateCompactPayload(payload, sport, resource, availableMetrics) {
  const data = array(payload.data, `${sport}.${resource}.data`);
  const meta = record(payload.meta, `${sport}.${resource}.meta`);
  assert.equal(meta.sport, sport);
  assert.equal(meta.resource, resource);
  assert.equal(meta.stat_format, "compact");
  assert.equal(meta.meta_format, "compact");
  const metricKeys = array(meta.metric_keys, `${sport}.${resource}.meta.metric_keys`).map(String);
  assert.ok(metricKeys.length > 0, `${sport}.${resource} returned no metric keys`);
  for (const metric of metricKeys) {
    assert.ok(Object.hasOwn(availableMetrics, metric), `${sport}.${resource} returned undiscovered metric '${metric}'`);
  }
  const pagination = record(meta.pagination, `${sport}.${resource}.meta.pagination`);
  assert.equal(typeof pagination.has_more, "boolean");
  assert.ok(Number.isInteger(pagination.page_size) && pagination.page_size > 0);
  for (const row of data) {
    const value = record(row, `${sport}.${resource} row`);
    record(value.entity, `${sport}.${resource} row.entity`);
    const stats = record(value.stats, `${sport}.${resource} row.stats`);
    for (const metric of metricKeys) {
      assert.ok(Object.hasOwn(stats, metric), `${sport}.${resource} row omitted '${metric}'`);
      const item = stats[metric];
      assert.ok(item === null || ["number", "string", "boolean"].includes(typeof item), `${sport}.${resource}.${metric} was not compact`);
    }
  }
  return { data, meta, pagination, metricKeys };
}

// Four bounded, read-only samples against the fixed sandbox fixtures. Return counts only.
export async function auditTennisReads(client, apiKey) {
  const counts = {};
  for (const resource of EXPECTED_RESOURCES.tennis) {
    const date = resource === "matchups" ? "2026-01-18" : undefined;
    const metrics = date ? ["hold_pct", "best_moneyline_american"] : ["hold_pct"];
    const available = Object.fromEntries(metrics.map(key => [key, true]));
    for (const tour of ["atp", "wta"]) {
      const label = "tennis." + resource + "." + tour;
      const result = await client.callTool({ name: "query_stats", arguments: {
        sport: "tennis", resource, tour, ...(date ? { date } : {}), split: "52w_hard", metrics, page_size: 2,
      } });
      const response = toolResponse(result, label, apiKey);
      const { data, meta, metricKeys } = validateCompactPayload(response, "tennis", resource, available);
      assert.ok(data.length > 0 && data.length <= 2, "Expected a populated sample for " + label);
      assert.deepEqual(metricKeys, metrics);
      assert.equal(meta.context.tour, tour);
      assert.equal(meta.context.split, "52w_hard");
      for (const row of data) {
        assert.equal(row.entity.attributes.tour, tour);
        if (date) {
          assert.equal(row.context.date, date);
          assert.equal(row.context.slate_date, date);
          assert.equal(row.stats.best_moneyline_american, null);
        }
      }
      counts[label] = data.length;
    }
  }
  return counts;
}

async function main() {
  const args = process.argv.slice(2);
  assert.ok(!args.length || (args.length === 1 && ["--discovery-only", "--tennis-only"].includes(args[0])), "Unexpected audit arguments");
  const discoveryOnly = args[0] === "--discovery-only";
  // A noncredential placeholder prevents local keychain lookup in the stdio child.
  const apiKey = discoveryOnly ? "public-discovery-only" : process.env.HANDIGRAPHS_API_KEY?.trim() ?? "";
  if (!discoveryOnly) assert.ok(/^hg_test_[A-Za-z0-9_-]+$/.test(apiKey), "HANDIGRAPHS_API_KEY must be a temporary sandbox hg_test_ key");
  const explicitBaseUrl = process.env.HANDIGRAPHS_API_BASE_URL?.replace(/\/+$/, "");
  assert.ok(!explicitBaseUrl || explicitBaseUrl === SANDBOX_BASE_URL, "live launch audit refuses non-sandbox HANDIGRAPHS_API_BASE_URL");

  const packageManifest = JSON.parse(await readFile(new URL("../package.json", import.meta.url), "utf8"));
  const childEnv = Object.fromEntries(Object.entries(process.env).filter((entry) => typeof entry[1] === "string"));
  childEnv.HANDIGRAPHS_API_KEY = apiKey;
  childEnv.HANDIGRAPHS_API_BASE_URL = SANDBOX_BASE_URL;
  childEnv.HANDIGRAPHS_HTTP_TIMEOUT_MS = "30000";
  delete childEnv.HANDIGRAPHS_CODEX_SETUP;

  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [resolve("dist/index.js")],
    env: childEnv,
    stderr: "pipe",
  });
  let childStderr = "";
  transport.stderr?.on("data", (chunk) => { childStderr += String(chunk); });
  const client = new Client({ name: "handigraphs-launch-audit", version: "1.0.0" });
  let connected = false;

  try {
    await client.connect(transport);
    connected = true;
    assert.equal(client.getServerVersion()?.version, packageManifest.version, "MCP handshake version does not match package.json");
    const tools = (await client.listTools()).tools;
    const toolNames = tools.map((tool) => tool.name);
    const fields = tools.find(tool => tool.name === "query_stats")?.inputSchema.properties;
    assert.ok(fields?.tour && fields.date, "Missing Tennis query selectors");
    for (const name of ["list_resources", "describe_resource", "query_stats"]) {
      assert.ok(toolNames.includes(name), `Missing original stats tool: ${name}`);
    }

    if (args[0] === "--tennis-only") {
      const samples = await auditTennisReads(client, apiKey);
      assert.ok(!childStderr.includes(apiKey), "MCP child stderr exposed a credential");
      process.stdout.write(JSON.stringify({ passed: true, mode: "tennis-only", samples }) + "\n");
      return;
    }

    const allResources = toolResponse(
      await client.callTool({ name: "list_resources", arguments: {} }),
      "list_resources(all)",
      apiKey,
    );
    const sports = array(allResources.sports, "list_resources(all).sports");
    assert.deepEqual(sports.map((item) => String(record(item, "sport descriptor").sport)).sort(), Object.keys(EXPECTED_RESOURCES).sort());

    const summaries = [];
    for (const [sport, expected] of Object.entries(EXPECTED_RESOURCES)) {
      const listed = toolResponse(
        await client.callTool({ name: "list_resources", arguments: { sport } }),
        `list_resources(${sport})`,
        apiKey,
      );
      assert.equal(listed.sport, sport);
      assert.deepEqual(resourceIds(array(listed.resources, `${sport}.resources`)), [...expected].sort());

      for (const resource of expected) {
        const description = toolResponse(
          await client.callTool({ name: "describe_resource", arguments: { sport, resource, detail: "full" } }),
          `describe_resource(${sport}.${resource})`,
          apiKey,
        );
        assert.equal(description.sport, sport);
        assert.equal(record(description.resource, `${sport}.${resource}.resource`).id, resource);
        const metricsDocument = record(description.metrics, `${sport}.${resource}.metrics`);
        const metricDefinitions = record(metricsDocument.metrics, `${sport}.${resource}.metrics.metrics`);
        const defaultMetrics = array(metricsDocument.default_metrics, `${sport}.${resource}.metrics.default_metrics`).map(String);
        assert.ok(defaultMetrics.length > 0, `${sport}.${resource} has no advertised default metrics`);
        const splitsDocument = record(description.splits, `${sport}.${resource}.splits`);
        assert.ok(array(splitsDocument.splits, `${sport}.${resource}.splits.splits`).length > 0, `${sport}.${resource} has no advertised splits`);

        if (sport === "tennis") {
          const compact = await client.callTool({ name: "describe_resource", arguments: { sport, resource } });
          assert.ok(!compact.isError && compact.content.length === 1, "Expected compact Tennis discovery");
          const descriptor = JSON.parse(compact.content[0].text);
          assert.equal(descriptor.mcp.tool_catalog_revision, "connected-filters-v1");
          assert.equal(descriptor.detail, "compact");
          assert.ok(description.resource.filters.includes("tour"));
          assert.deepEqual(splitsDocument.filters.tour, ["atp", "wta"]);
          assert.ok(splitsDocument.splits.some(split => split.id === "52w_hard"));
          if (resource === "matchups") {
            assert.ok(description.resource.filters.includes("date"));
            assert.equal(splitsDocument.filters.date, "YYYY-MM-DD");
            assert.deepEqual(splitsDocument.filters.day, ["today", "tomorrow"]);
          }
        }
        if (discoveryOnly) {
          summaries.push({ sport, resource, metrics: Object.keys(metricDefinitions).length, splits: splitsDocument.splits.length });
          continue;
        }

        const result = await client.callTool({ name: "query_stats", arguments: { sport, resource } });
        const response = toolResponse(result, `query_stats(${sport}.${resource})`, apiKey);
        const validated = validateCompactPayload(response, sport, resource, metricDefinitions);
        const metadata = record(result.structuredContent, `${sport}.${resource}.structuredContent`).metadata;
        assert.equal(record(metadata, `${sport}.${resource}.metadata`).status, 200);
        summaries.push({
          sport,
          resource,
          metrics: Object.keys(metricDefinitions).length,
          splits: splitsDocument.splits.length,
          default_metrics: defaultMetrics.length,
          returned_metrics: validated.metricKeys.length,
          rows: validated.data.length,
        });
      }
    }

    if (discoveryOnly) {
      process.stdout.write(JSON.stringify({
        passed: true, mode: "discovery-only", protected_reads: 0, resources: summaries,
        catalog: allResources.mcp.tool_catalog_revision,
      }, null, 2) + "\n");
      return;
    }

    const tennisSamples = await auditTennisReads(client, apiKey);
    let paginationSummary;
    for (const [sport, resources] of Object.entries(EXPECTED_RESOURCES)) {
      for (const resource of resources) {
        const firstResult = await client.callTool({ name: "query_stats", arguments: { sport, resource, page_size: 1 } });
        const firstPayload = toolResponse(firstResult, `pagination(${sport}.${resource}).first`, apiKey);
        const firstMeta = record(firstPayload.meta, `pagination(${sport}.${resource}).first.meta`);
        const firstPage = record(firstMeta.pagination, `pagination(${sport}.${resource}).first.meta.pagination`);
        if (firstPage.has_more !== true || typeof firstPage.next_cursor !== "string") continue;

        const secondResult = await client.callTool({
          name: "query_stats",
          arguments: { sport, resource, page_size: 1, cursor: firstPage.next_cursor },
        });
        const secondPayload = toolResponse(secondResult, `pagination(${sport}.${resource}).second`, apiKey);
        const firstRows = array(firstPayload.data, `pagination(${sport}.${resource}).first.data`);
        const secondRows = array(secondPayload.data, `pagination(${sport}.${resource}).second.data`);
        assert.equal(firstRows.length, 1);
        assert.equal(secondRows.length, 1);
        const firstId = String(record(record(firstRows[0], "first row").entity, "first row.entity").id);
        const secondId = String(record(record(secondRows[0], "second row").entity, "second row.entity").id);
        assert.notEqual(firstId, secondId, "cursor pagination repeated the first entity");
        paginationSummary = { sport, resource, page_size: 1, second_page_verified: true };
        break;
      }
      if (paginationSummary) break;
    }
    assert.ok(paginationSummary, "no sandbox resource produced a cursor for a second page");
    assert.equal(childStderr.includes(apiKey), false, "MCP child stderr exposed the API key");

    process.stdout.write(`${JSON.stringify({
      passed: true,
      timestamp_utc: new Date().toISOString(),
      base_url: SANDBOX_BASE_URL,
      package_version: packageManifest.version,
      server_version: client.getServerVersion()?.version,
      tools: ["list_resources", "describe_resource", "query_stats"],
      resources: summaries,
      tennis_samples: tennisSamples,
      pagination: paginationSummary,
      child_stderr_bytes: Buffer.byteLength(childStderr),
      key_redacted: true,
    }, null, 2)}\n`);
  } finally {
    if (connected) await client.close();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main().catch((error) => {
  const key = process.env.HANDIGRAPHS_API_KEY?.trim() ?? "";
  const message = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
  const safe = key ? message.split(key).join("[REDACTED]") : message;
  process.stderr.write(`Stats API MCP sandbox live audit failed: ${safe}\n`);
  process.exitCode = 1;
});
