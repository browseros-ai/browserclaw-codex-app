# BrowserOS for OpenAI Codex

Drive a real Chromium browser from Codex. After installing BrowserOS and this plugin, Codex reaches for BrowserOS whenever it needs to browse, search a real site, click through a flow, scrape a page, or capture visual evidence.

## How it works

This plugin is a thin discovery wrapper. The real browser surface lives in the [BrowserOS](https://browseros.com) desktop app, which embeds an MCP server. The wrapper auto-detects the running BrowserOS instance on the user's machine and forwards Codex's tool calls to it over stdio.

```
Codex  <->  wrapper (stdio MCP)  <->  BrowserOS app (HTTP MCP)
```

## Prerequisites

Three one-time installs:

1. **BrowserOS** from https://browseros.com (a Chromium-based browser with an embedded MCP server).
2. **Codex CLI** from https://developers.openai.com/codex.
3. **Node.js 18 or newer** on PATH. Codex does not bundle a Node runtime; the wrapper needs your system Node. Check with `node --version`.

## Install

Add this repo as a Codex marketplace, then install the plugin from it.

```bash
codex plugin marketplace add browseros-ai/browseros-codex-app
codex /plugins
```

In the `/plugins` browser, find **BrowserOS** under "Developer Tools" and select **Install plugin**.

## Verify it works

Open BrowserOS, then in Codex ask:

> Open browseros.com in a new tab and tell me the page title.

Codex should call BrowserOS's `navigate` and `read` tools (surfaced as `mcp__browseros__navigate` and `mcp__browseros__read`) and answer.

## Configuration

Most users do not need to configure anything. The wrapper reads `~/.browseros/server.json` to find the live BrowserOS MCP URL, and falls back to common ports.

If BrowserOS runs on a non-default host or port, set the override before launching Codex:

```bash
export BROWSEROS_URL_OVERRIDE=http://127.0.0.1:9300
codex
```

Codex's plugin model does not surface a UI field for this value; the shell environment variable is the supported override.

## Troubleshooting

**Codex says "BrowserOS is not running".**

Open the BrowserOS desktop app. The MCP server starts with the app. If you closed BrowserOS, reopen it and ask Codex again.

**Plugin installed but Codex is not using BrowserOS for browsing tasks.**

Tell Codex explicitly: "Use BrowserOS to do X." The bundled skill nudges this routing, but explicit prompting is the most reliable way to verify the wiring.

**Empty tool list.**

Confirm BrowserOS is installed and has been launched at least once (`ls ~/.browseros/server.json` should succeed). Restart Codex after installing the plugin.

## Sideload a local build

For developing or testing changes without going through the public marketplace add:

```bash
# 1. Clone this repo somewhere convenient.
git clone https://github.com/browseros-ai/browseros-codex-app ~/code/browseros-codex-app

# 2. Wire it into your personal marketplace.
cat > ~/.agents/plugins/marketplace.json <<'EOF'
{
  "name": "browseros-local",
  "interface": { "displayName": "BrowserOS (local)" },
  "plugins": [{
    "name": "browseros",
    "source": { "source": "local", "path": "/Users/you/code/browseros-codex-app/plugins/browseros" },
    "policy": { "installation": "AVAILABLE", "authentication": "ON_FIRST_USE" },
    "category": "Developer Tools"
  }]
}
EOF

# 3. Restart Codex, open /plugins, install BrowserOS from "browseros-local".
```

## Repo layout

```
.
├── marketplace.json              # makes this repo install-able as a Codex marketplace
├── README.md
├── LICENSE
└── plugins/
    └── browseros/                # the plugin itself
        ├── .codex-plugin/        # plugin.json lives here (added in a follow-up PR)
        ├── skills/browseros/     # SKILL.md (added in a follow-up PR)
        ├── server/               # wrapper.js, discovery.js, transport.js (added in a follow-up PR)
        ├── assets/               # icon, logo, screenshots (added in a follow-up PR)
        ├── package.json          # @modelcontextprotocol/sdk dep (added in a follow-up PR)
        ├── .mcp.json             # stdio MCP server config (added in a follow-up PR)
        └── README.md
```

## Status

Pre-release. The repo is currently private during bring-up. Public release will track the first tagged version. Distribution via OpenAI's official Codex plugin directory will follow once self-serve publishing opens up.

## License

MIT. See [LICENSE](./LICENSE).
