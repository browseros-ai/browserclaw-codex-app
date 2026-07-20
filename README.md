# BrowserOS for the Codex Desktop App

Drive a real Chromium browser from the Codex desktop app. After installing BrowserOS and this plugin, Codex reaches for BrowserOS whenever it needs to browse, search a real site, click through a flow, scrape a page, or capture visual evidence.

## How it works

This plugin is a thin discovery wrapper. The real browser surface lives in the [BrowserOS](https://browseros.com) desktop app, which embeds an MCP server. The wrapper auto-detects the running BrowserOS instance on your machine and forwards Codex's tool calls to it over stdio.

```
Codex desktop app  <->  wrapper (stdio MCP)  <->  BrowserOS app (HTTP MCP)
```

## Prerequisites

1. **BrowserOS** from https://browseros.com.
2. **Codex desktop app** from https://developers.openai.com/codex/app.
3. **Node.js 18 or newer** on PATH. Codex does not bundle a Node runtime; the wrapper needs your system Node. Check with `node --version`.

## Install

OpenAI's curated plugin directory inside the Codex app does not accept third-party submissions yet, so installation is a one-time terminal command. After that everything is managed inside the desktop app's **Plugins** panel.

```bash
codex plugin marketplace add browseros-ai/browseros-codex-app
```

Restart the Codex desktop app. Open **Plugins** from the workspace dropdown. BrowserOS appears under **Created by you** (or **Shared with you** if a workspace member added it for you). Click it and select **Install**.

## Verify it works

Open BrowserOS, then in the Codex desktop app start a new chat and ask:

> Open browseros.com in a new tab and tell me the page title.

Codex should call BrowserOS's `navigate` and `read` tools (surfaced as `mcp__browseros__navigate` and `mcp__browseros__read`) and answer.

## Configuration

Most users do not need to configure anything. The wrapper reads `~/.browserclaw/runtime.json` to discover the live BrowserOS MCP URL, and falls back to common ports.

If BrowserOS runs on a non-default host or port, add an override to `~/.codex/config.toml`:

```toml
[plugins."browseros@browseros".mcp_servers.browseros.env]
BROWSERCLAW_URL_OVERRIDE = "http://127.0.0.1:9300"
```

The override must be a loopback address (`127.0.0.1`, `[::1]`, or `localhost`); a non-loopback URL is rejected so a misconfigured value cannot forward Codex's traffic to a public host. The older `BROWSEROS_URL_OVERRIDE` name is still accepted as a legacy alias.

Restart the Codex desktop app and the override takes effect on the next plugin spawn. (The Codex desktop app's Settings UI does not surface per-plugin env vars; `config.toml` is the documented path.)

## Update

Pull the latest published version with one terminal command, then restart the Codex desktop app.

```bash
codex plugin marketplace upgrade browseros
```

## Troubleshooting

**Codex says "BrowserOS is not running".**

Open the BrowserOS desktop app. The MCP server starts with the app. If you closed BrowserOS, reopen it and ask Codex again.

**Plugin installed but Codex is not using BrowserOS for browsing tasks.**

Tell Codex explicitly: "Use BrowserOS to do X." The bundled skill nudges this routing, but explicit prompting is the most reliable way to verify the wiring.

**Empty tool list.**

Confirm BrowserOS is installed and has been launched at least once (`ls ~/.browserclaw/runtime.json` should succeed). Restart the Codex desktop app after installing the plugin.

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

Unit tests cover the discovery logic (loopback guard, env-var precedence, and the on-disk source readers). They import the pure discovery modules directly, so no build or running BrowserOS is needed:

```bash
npm test
```

CI (.github/workflows/test.yml) runs them on every PR that touches `server/` or `test/`.

### Smoke test

The smoke harness spawns the bundled wrapper and drives it over stdio, asserting the disconnect, loopback-rejection, and (if BrowserOS is running) happy paths. It needs a fresh build and, for the happy path, a running BrowserOS:

```bash
bun run build && npm run smoke
```

To test a local clone end-to-end against the Codex desktop app, wire it in as a personal marketplace:

```bash
mkdir -p ~/.agents/plugins
cat > ~/.agents/plugins/marketplace.json <<'EOF'
{
  "name": "browseros-local",
  "interface": { "displayName": "BrowserOS (local)" },
  "plugins": [{
    "name": "browseros",
    "source": { "source": "local", "path": "/absolute/path/to/browseros-codex-app/plugins/browseros" },
    "policy": { "installation": "AVAILABLE", "authentication": "ON_USE" },
    "category": "Developer Tools"
  }]
}
EOF
```

Restart the Codex desktop app. BrowserOS shows up under your local marketplace; install from there.

## Repo layout

```
.
├── .agents/plugins/
│   └── marketplace.json          # makes this repo install-able as a Codex marketplace
├── README.md
├── LICENSE
├── .github/workflows/
│   └── build-check.yml           # fails PRs whose dist/ is out of date
└── plugins/
    └── browseros/
        ├── .codex-plugin/
        │   └── plugin.json       # Codex plugin manifest
        ├── .mcp.json             # stdio MCP server entry: node ./dist/wrapper.js
        ├── skills/
        │   └── browseros/        # SKILL.md (added in a follow-up)
        ├── server/               # source files: wrapper.js, discovery.js, transport.js
        ├── dist/
        │   └── wrapper.js        # committed bundle; what Codex actually spawns
        ├── assets/               # icons, screenshots (added in a follow-up)
        ├── package.json
        └── bun.lock
```

## Status

Pre-release. The repo is currently private during bring-up. Public release will track the first tagged version. Submission to OpenAI's official Codex plugin directory will follow once self-serve publishing opens up.

## License

MIT. See [LICENSE](./LICENSE).
