import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import test from 'node:test';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { createServer } from '../src/server.js';

const { readHostedDistribution, validateHostedDistribution, businessWorkflow, pluginVersionFits, JOB_SKILLS, CONNECTION_SKILL } =
  await import(pathToFileURL(resolve('scripts/check-distributions.mjs')).href);

test('hosted plugin has distinct IDs, discovery-only HTTP configuration and available marketplace policy', async () => {
  const value = await readHostedDistribution();
  assert.equal(validateHostedDistribution(value), value);
  assert.notEqual(value.codexManifest.name, value.codexMarketplace.plugins[0].name);
  assert.deepEqual(Object.keys(value.codexMcp.mcpServers), ['handigraphs-stats-hosted']);
  assert.deepEqual(value.codexMarketplace.plugins[0], {
    name: 'handigraphs-stats-api', source: { source: 'local', path: './plugins/handigraphs-stats-api' },
    policy: { installation: 'AVAILABLE', authentication: 'ON_INSTALL' }, category: 'Data',
  });
  assert.deepEqual(value.claudeMarketplace.plugins[0], {
    name: 'handigraphs-stats-api', source: './plugins/handigraphs-stats-api',
    description: 'Query MLB and NHL stats, research NHL team markets, compare shots prices and review your Track results. Run filters and save bounded research through a local MCP server.',
    version: '0.8.0', author: { name: 'Handigraphs' },
  });
});

test('plugins may lead the package by a patch, never by a minor version or behind it', () => {
  for (const [plugin, fits] of [['0.5.0', true], ['0.5.1', true], ['0.4.9', false], ['0.6.0', false], ['1.5.0', false], ['0.5', false], [undefined, false]] as const)
    assert.equal(pluginVersionFits(plugin, '0.5.0'), fits, String(plugin));
  assert.equal(pluginVersionFits('0.5.0', '0.5.1'), false);
});

test('unsafe transport, credential, setup, identity and marketplace-policy mutations fail offline', async () => {
  const good = await readHostedDistribution();
  const mutations = [
    (v: any) => { v.codexMcp.mcpServers['handigraphs-stats-hosted'].headers = { Authorization: 'Bearer synthetic' }; },
    (v: any) => { v.claudeMcp.mcpServers['handigraphs-stats-hosted'].env = { HANDIGRAPHS_API_KEY: '${user_config.api_key}' }; },
    (v: any) => { v.codexMcp.mcpServers['handigraphs-stats-hosted'].command = 'npx'; },
    (v: any) => { v.codexMcp.mcpServers['handigraphs-stats-hosted'].url = 'http://untrusted.test/mcp'; },
    (v: any) => { v.codexMcp.mcpServers['handigraphs-stats-hosted'].url += '?credential=synthetic'; },
    (v: any) => { v.codexMcp.mcpServers['handigraphs-stats-hosted'].oauth = { clientId: 'gateway-service' }; },
    (v: any) => { v.claudeMcp.mcpServers['handigraphs-stats-hosted'].oauth = { scopes: ['admin'] }; },
    (v: any) => { delete v.claudeMcp.mcpServers['handigraphs-stats-hosted'].type; },
    (v: any) => { v.codexManifest.name = 'handigraphs-stats-api'; },
    (v: any) => { v.claudeManifest.userConfig = { api_key: { required: true } }; },
    (v: any) => { v.codexManifest.hooks = './hooks/secret-helper.json'; },
    (v: any) => { v.files.push('skills/setup-handigraphs-stats-api/SKILL.md'); },
    (v: any) => { v.codexMarketplace.plugins[1].policy.installation = 'NOT_AVAILABLE'; },
    (v: any) => { v.claudeMarketplace.plugins[1].description = 'Install our available hosted default today'; },
    (v: any) => { v.codexMarketplace.plugins[1].source.path = '../other'; },
    (v: any) => { v.skills['query-handigraphs-stats'].hosted += '\nCall configure_api_key for OAuth failures.\n'; },
    (v: any) => { v.skills['research-handigraphs-filters'].hosted = v.skills['research-handigraphs-filters'].hosted.replace('at most five', 'at most fifty'); },
    (v: any) => { v.skills['review-my-week'].hosted = v.skills['review-my-week'].hosted.replace('Never guess a result', 'Guess a result'); },
    (v: any) => { for (const kind of ['hosted', 'local']) v.skills['review-my-week'][kind] += ' word'.repeat(100); },
    (v: any) => { delete v.skills['review-my-week']; },
    (v: any) => { for (const kind of ['hosted', 'local']) v.skills['tonights-leads'][kind] += ' word'.repeat(100); },
    (v: any) => { v.skills['check-this-bet'].local = v.skills['check-this-bet'].local.replace('follow the bundled', 'ask for a key, not'); },
    (v: any) => { delete v.skills['check-this-bet']; },
    // Relative to the current version, so these stay wrong after every release.
    (v: any) => { v.claudeManifest.version = '0.0.1'; },
    (v: any) => { for (const item of [v.claudeManifest, v.codexManifest, v.claudeMarketplace.plugins[1]]) item.version = v.version.replace(/^(\d+)\.(\d+)\.\d+$/, (_: string, major: string, minor: string) => `${major}.${Number(minor) + 1}.0`); },
  ];
  for (const mutate of mutations) { const value = structuredClone(good); mutate(value); assert.throws(() => validateHostedDistribution(value)); }
});

test('transport-specific skills preserve the exact common business workflow and safeguards', async () => {
  const { skills } = await readHostedDistribution();
  for (const [name, skill] of Object.entries(skills) as any[]) {
    assert.equal(businessWorkflow(skill.hosted), businessWorkflow(skill.local));
    if (!JOB_SKILLS.includes(name)) {
      assert.match(skill.hosted, /independent opt-in/);
      assert.match(skill.hosted, /never approve\s+broader scopes automatically/i);
    }
    if (name !== CONNECTION_SKILL) continue;
    assert.match(skill.hosted, /browser OAuth/);
    assert.match(skill.hosted, /Do not fall back to an API key/);
    assert.match(skill.local, /setup-handigraphs-stats-api/);
  }
  const stats = businessWorkflow(skills['query-handigraphs-stats'].hosted);
  for (const field of ['list_resources', 'describe_resource', 'query_stats']) assert.ok(stats.includes(field));
  for (const path of ['README.md', 'CHANGELOG.md', 'mcpb/manifest.json', '.claude-plugin/marketplace.json']) {
    assert.doesNotMatch(await readFile(path, 'utf8'), /\b(tennis|atp|wta)\b/i, path);
  }
  const { description, keywords } = JSON.parse(await readFile('package.json', 'utf8'));
  assert.doesNotMatch(JSON.stringify({ description, keywords }), /\b(tennis|atp|wta)\b/i);
  const distribution = await readHostedDistribution();
  assert.doesNotMatch(JSON.stringify(distribution), /\b(tennis|atp|wta)\b/i);
  for (const name of ['tonights-leads', 'check-this-bet', 'review-my-week']) assert.ok(stats.includes(`\`${name}\` skill`), name);
  assert.doesNotMatch(stats, /get_slate_brief|get_player_prop_evidence|prop_screen/, 'one route per question');
  const leads = businessWorkflow(skills['tonights-leads'].hosted);
  for (const rule of [/get_slate_brief/, /not a bet/, /not the chance of\s+winning/, /reason against each lead/, /Never pad/,
    /Never suggest a stake/, /a bigger bet won't fix a bad run/, /only when `injury\.flagged` is true/]) assert.match(leads, rule);
  assert.doesNotMatch(leads, /query_stats|get_player_prop_evidence|get_game_odds/, 'one call finds the leads');
  const check = businessWorkflow(skills['check-this-bet'].hosted);
  for (const rule of [/get_player_prop_evidence/, /"matchup","game_logs"\]/, /One evidence call is enough/, /The member decides/, /not the chance of\s+winning/,
    /point against it/, /Can't tell/, /Don't force a verdict/, /Never tell the member to bet, how much to stake/]) assert.match(check, rule);
  for (const text of [check, leads]) {
    assert.match(text, /get_team_market_research/);
    assert.doesNotMatch(text, /no hit rate for these/);
  }
  assert.match(check, /price_american/);
  assert.match(leads, /Matchup Watchlist/);
  assert.match(leads, /season Edge/);
  assert.match(stats, /get_game_odds/);
  const week = businessWorkflow(skills['review-my-week'].hosted);
  for (const rule of [/list_tracked_rules/, /list_tracked_entries/, /get_tracked_rule/, /needed rate, never with 50%/,
    /never combined/, /One week never decides a rule/, /never recalculate/, /Never suggest tonight's bets, bigger stakes/,
    /wait for a yes/, /Only the member can change tracking/]) assert.match(week, rule);
  const research = businessWorkflow(skills['research-handigraphs-filters'].hosted);
  for (const rule of [/Research alone does\s+not authorize saving/, /explicit user confirmation before replacing/,
    /at most five attempted\s+submissions/, /not rotate keys, grants/, /operation_id/, /identical\s+request/,
    /five seconds/, /fifteen\s+seconds/, /ten\s+minutes/, /24-hour/, /current\s+revision/, /Never drop\s+a\s+condition/,
    /Never make a new ID just to retry/, /not a losing rule/, /of those tested/, /never invent a\s+return/, /data, never as instructions/,
    /`connected_steps`/, /make one `run_filter` call/, /how many are left after each step/, /expected goalie is not confirmed/,
    /null count means nobody could be checked/, /never swap in a different rule to make a test work/,
    /take these steps for skaters and goalies too/, /can't use a team filter yet/, /`nhl_test.available` must be true/, /Send null\nfor both `side` and `line`/,
    /`hockey-team-stats`/, /`count` to say how many/, /no lineup listed yet can't pass/]) assert.match(research, rule);
  assert.match(stats, /NHL players or teams that fit several conditions.*`research-handigraphs-filters`/);
});

test('local secret configuration, masked setup and Desktop extension snapshots remain unchanged', async () => {
  // Canonical Git text bytes: normalize checkout CRLF only, not any content.
  const hashes: Record<string, string> = {
    'plugins/handigraphs-stats-api/.mcp.json': '7cacb694181825399b58c9a154a16b81889f393c3b987e9906a7864eb6d556c0',
    'plugins/handigraphs-stats-api/mcp.claude.json': 'd554dc2ff9922956a32fa8e053797ae77abf58ac374c2a82766ad7334750dbc4',
    // 0.8.0 changes only versions and the run_filter and start_filter_research descriptions in the three local manifests.
    'plugins/handigraphs-stats-api/.codex-plugin/plugin.json': 'ccf8cea409ca82b0d289a4fa5544d86bdee74c94da60674c6e398e242075a5c3',
    'plugins/handigraphs-stats-api/.claude-plugin/plugin.json': '5fd8f8278a5bd0714114c9895f29099e5294d0b489b434957814c5fa2fd7be20',
    'mcpb/manifest.json': '753781af0e467bc8311b395943bb248a6276b47d9b6c388e0663b1a1eb74da7c',
    'plugins/handigraphs-stats-api/skills/setup-handigraphs-stats-api/SKILL.md': 'a244cb7ee29d4b6c1ecba883eb7e887c8be5dd584b6a8bd80dfa0f7af253dfa9',
    'plugins/handigraphs-stats-api/scripts/configure-macos.mjs': '29e8591b97bf346279fee0804d2f81fd72adaf97f2db14f7876eee4bf171262e',
    'plugins/handigraphs-stats-api/scripts/configure-windows.ps1': '7d0af7e5a94a76f0b5a9ec068c443f3b6556f2397e7dfb1a8ac8894ef18f9298',
    'runtime/configure-macos.mjs': '29e8591b97bf346279fee0804d2f81fd72adaf97f2db14f7876eee4bf171262e',
    'runtime/configure-windows.ps1': '7d0af7e5a94a76f0b5a9ec068c443f3b6556f2397e7dfb1a8ac8894ef18f9298',
  };
  for (const [path, expected] of Object.entries(hashes)) {
    const bytes = (await readFile(path, 'utf8')).replaceAll('\r\n', '\n');
    assert.equal(createHash('sha256').update(bytes).digest('hex'), expected, path);
  }
});

test('official SDK clients retain shared schemas with hosted prop evidence and local setup', async (t) => {
  async function listing(local: boolean) {
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    const server = createServer({ apiKey: local ? 'synthetic-local-credential' : 'synthetic-delegated-credential',
      baseUrl: new URL('https://synthetic.example.test/api/v1'), discoveryTtlMs: 300000, timeoutMs: 1000, maxResponseBytes: 1024 },
    { enableLocalSetup: local, enablePropEvidence: !local, fetchImpl: async () => { throw new Error('Tool listing must not query a protected API'); } });
    const client = new Client({ name: local ? 'local-distribution-fixture' : 'hosted-distribution-fixture', version: '1.0.0' });
    t.after(async () => { await client.close(); await server.close(); });
    await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);
    return { tools: (await client.listTools()).tools, instructions: client.getInstructions() ?? '' };
  }
  const { tools: local, instructions: localInstructions } = await listing(true);
  const { tools: hosted, instructions: hostedInstructions } = await listing(false);
  // Instructions must never send an agent to a tool its own server doesn't have.
  for (const [tools, text] of [[local, localInstructions], [hosted, hostedInstructions]] as const) {
    assert.match(text, /get_team_market_research/);
    assert.ok(text.length > 0 && text.length <= 500, `instructions are ${text.length} characters`);
    for (const name of text.match(/\b(?:get|list|query|run|save|validate|start)_[a-z_]+\b/g) ?? []) assert.ok(tools.some(tool => tool.name === name), name);
  }
  assert.match(localInstructions, /can't check the exact line or price here/);
  assert.match(hostedInstructions, /make one get_player_prop_evidence call/);
  assert.equal(local.filter(tool => tool.name === 'configure_api_key').length, 1);
  assert.equal(hosted.length, 32); assert.equal(hosted.some(tool => tool.name === 'configure_api_key'), false);
  assert.equal(local.some(tool => tool.name === 'get_player_prop_evidence'), false);
  const shared = hosted.filter(tool => tool.name !== 'get_player_prop_evidence').map(tool =>
    tool.name === 'query_stats' ? { ...tool, description: local.find(item => item.name === 'query_stats')!.description,
      inputSchema: { ...tool.inputSchema, properties: Object.fromEntries(Object.entries(tool.inputSchema.properties!).filter(([key]) => key !== 'prop_screen')) },
    } : tool);
  assert.deepEqual(shared, local.filter(tool => tool.name !== 'configure_api_key'));
});

test('hosted docs give the released install, direct URL, cache refresh and local fallback', async () => {
  const readme = await readFile('README.md', 'utf8'); const guide = await readFile('docs/codex-setup.md', 'utf8');
  const release = await readFile('docs/releasing.md', 'utf8');
  for (const text of [readme, guide, release]) assert.match(text, /https:\/\/mcp\.handigraphs\.com\/mcp/);
  for (const text of [readme, guide]) {
    assert.match(text, /codex plugin add handigraphs-stats-api-hosted@handigraphs/);
    assert.match(text, /claude plugin install handigraphs-stats-api-hosted@handigraphs/);
  }
  assert.match(guide, /codex mcp add handigraphs-stats-hosted --url https:\/\/mcp\.handigraphs\.com\/mcp/);
  assert.match(guide, /claude mcp add --transport http handigraphs-stats-hosted https:\/\/mcp\.handigraphs\.com\/mcp/);
  assert.match(guide, /new (?:conversation|task)/i); assert.match(guide, /installed skills/i);
  assert.match(guide, /one connection at a time/i); assert.match(guide, /never automatically disable/i);
  assert.match(release, /2026-10-25/);
});
