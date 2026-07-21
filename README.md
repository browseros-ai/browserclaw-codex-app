# BrowserClaw for Codex

Give Codex a real browser. After installing BrowserClaw and this plugin, Codex reaches for BrowserClaw whenever it needs to open a site, log in, click through a flow, scrape a page, or capture visual evidence.

BrowserClaw is BrowserOS's Chromium-based browser for agents. This plugin is the bridge that lets the Codex desktop app drive it.

## How it works

BrowserClaw runs on your machine and exposes a local MCP endpoint (by default `http://127.0.0.1:9200/mcp`). This plugin is a thin stdio-to-HTTP proxy: the Codex desktop app spawns it as a stdio MCP server, it auto-detects the running BrowserClaw instance, and it forwards every tool call to BrowserClaw's `/mcp` endpoint. It has no tools of its own; everything Codex sees comes from BrowserClaw.

```
Codex desktop app  <->  wrapper (stdio MCP)  <->  BrowserClaw (HTTP MCP)
```

## Prerequisites

1. **BrowserClaw** from https://browseros.com/agents (a Chromium-based browser). Open it once after installing so it initialises its local state.
2. **Codex desktop app** from https://developers.openai.com/codex/app.
3. **Node.js 18 or newer** on PATH. Codex does not bundle a Node runtime; the wrapper needs your system Node. Check with `node --version`.

## Install the plugin

OpenAI's curated plugin directory does not accept third-party submissions yet, so you install this plugin by pointing Codex at this repo as a marketplace. Two one-time steps:

```bash
# 1. Register this repo as a plugin marketplace
codex plugin marketplace add browseros-ai/browseros-codex-app

# 2. Install the plugin from it (<plugin>@<marketplace>, both named "browseros")
codex plugin add browseros@browseros
```

Then start a **new Codex thread** so it picks up the plugin's skill and tools.

To pin a specific published version, add a Git ref:

```bash
codex plugin marketplace add browseros-ai/browseros-codex-app --ref v0.2.0
```

Prefer the UI? In the Codex CLI or desktop app, run `/plugins`, choose **Add Marketplace**, enter `browseros-ai/browseros-codex-app`, then install **BrowserClaw** from the list. Start a new thread afterward.

## Verify it works

Open BrowserClaw, then in the Codex desktop app start a new chat and ask:

> Open browseros.com in a new tab and tell me the page title.

Codex should call BrowserClaw's `navigate` and `read` tools (surfaced as `mcp__browseros__navigate` and `mcp__browseros__read`) and answer.

## Configuration

Most users do not need to configure anything. The wrapper discovers the live BrowserClaw MCP URL from `~/.browserclaw/runtime.json` (with the manifest and server log as fallbacks), then the default port.

If BrowserClaw runs on a non-default port, add a loopback override to `~/.codex/config.toml`:

```toml
[plugins."browseros@browseros".mcp_servers.browseros.env]
BROWSERCLAW_URL_OVERRIDE = "http://127.0.0.1:9300"
```

The override must be a loopback address (`127.0.0.1`, `[::1]`, or `localhost`); a non-loopback URL is rejected so a misconfigured value cannot forward Codex's traffic to a public host. The older `BROWSEROS_URL_OVERRIDE` name is still accepted as a legacy alias.

Restart the Codex desktop app and the override takes effect on the next plugin spawn. (The Codex desktop app's Settings UI does not surface per-plugin env vars; `config.toml` is the documented path.)

## Update

Refresh the marketplace snapshot, reinstall, and start a new thread:

```bash
codex plugin marketplace upgrade browseros
codex plugin add browseros@browseros
```

## Troubleshooting

**Codex says "BrowserClaw is not running".**

Open the BrowserClaw app. The MCP server starts with the app. If you closed BrowserClaw, reopen it and ask Codex again.

**Plugin installed but Codex is not using BrowserClaw for browsing tasks.**

Tell Codex explicitly: "Use BrowserClaw to do X." The bundled skill nudges this routing, but explicit prompting is the most reliable way to verify the wiring.

**Empty tool list.**

Confirm BrowserClaw is installed and has been launched at least once (`ls ~/.browserclaw/runtime.json` should succeed). Restart the Codex desktop app after installing the plugin.

## Local development

The runtime artifact is a single bundled file at `plugins/browseros/dist/wrapper.js`. Source lives at `plugins/browseros/server/*.js`. The bundle is produced by Bun.

```bash
# One-time setup
cd plugins/browseros
bun install

# After editing server/*.js:
bun run build
```

`bun run build` runs `bun build server/wrapper.js --outfile dist/wrapper.js --target node --format esm --external 'node:*'`. The dist file is committed to the repo; CI (.github/workflows/build-check.yml) fails any PR where `dist/` does not match the source.

### Tests

Unit tests cover the discovery logic (loopback guard, env-var precedence, and the on-disk source readers). They import the pure discovery modules directly, so no build or running BrowserClaw is needed:

```bash
npm test
```

CI (.github/workflows/test.yml) runs them on every PR that touches `server/` or `test/`.

### Smoke test

The smoke harness spawns the bundled wrapper and drives it over stdio, asserting the disconnect, loopback-rejection, and (if BrowserClaw is running) happy paths. It needs a fresh build and, for the happy path, a running BrowserClaw:

```bash
bun run build && npm run smoke
```

To test a local clone end-to-end against the Codex desktop app, wire it in as a personal marketplace:

```bash
mkdir -p ~/.agents/plugins
cat > ~/.agents/plugins/marketplace.json <<'EOF'
{
  "name": "browseros-local",
  "interface": { "displayName": "BrowserClaw (local)" },
  "plugins": [{
    "name": "browseros",
    "source": { "source": "local", "path": "/absolute/path/to/browseros-codex-app/plugins/browseros" },
    "policy": { "installation": "AVAILABLE", "authentication": "ON_USE" },
    "category": "Developer Tools"
  }]
}
EOF
```

Restart the Codex desktop app. BrowserClaw shows up under your local marketplace; install from there.

## Repo layout

```
.
├── .agents/plugins/
│   └── marketplace.json          # makes this repo install-able as a Codex marketplace
├── README.md
├── REVIEWER.md                   # clean-machine-to-working-test walkthrough for reviewers
├── LICENSE
├── .github/workflows/
│   ├── build-check.yml           # fails PRs whose dist/ is out of date
│   ├── test.yml                  # runs the discovery unit tests
│   └── release.yml               # cuts a GitHub Release on a version tag
└── plugins/
    └── browseros/
        ├── .codex-plugin/
        │   └── plugin.json       # Codex plugin manifest
        ├── .mcp.json             # stdio MCP server entry: node ./dist/wrapper.js
        ├── skills/
        │   └── browseros/        # SKILL.md: teaches Codex to reach for BrowserClaw
        ├── server/               # source: wrapper.js, discovery.js, on-disk-discovery.js, transport.js
        ├── test/                 # unit tests for discovery + on-disk-discovery
        ├── scripts/
        │   └── smoke.js          # dev-machine stdio E2E harness
        ├── dist/
        │   └── wrapper.js        # committed bundle; what Codex actually spawns
        ├── assets/               # icon + logo
        ├── package.json
        └── bun.lock
```

## Status

Pre-release. Public release will track the first tagged version. Submission to OpenAI's official Codex plugin directory will follow once self-serve publishing opens up.

## License

MIT. See [LICENSE](./LICENSE).
