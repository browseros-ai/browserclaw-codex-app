# Notes for Codex plugin reviewers

This document walks a reviewer end-to-end from a clean machine to a working test of the plugin.

## What the plugin is

A small stdio MCP server that the Codex desktop app spawns as a subprocess. It has no tools of its own. It discovers a running BrowserClaw instance on the same machine and forwards Codex's tool calls to BrowserClaw's local MCP endpoint. Every tool Codex sees in `tools/list` comes from BrowserClaw.

The plugin runs its source directly: no build step and no committed bundle. Codex spawns `plugins/browserclaw/server/launch.js`, which discovers the live BrowserClaw URL (pure Node, `server/discovery.js`) and then hands the connection to [`mcp-remote`](https://github.com/geelen/mcp-remote), fetched at runtime via `npx`, which bridges Codex's stdio to BrowserClaw's HTTP MCP endpoint. There is no artifact to keep in sync with source.

## What you need

1. **Codex desktop app**: from https://developers.openai.com/codex/app.
2. **BrowserClaw**: from https://browseros.com/agents (a Chromium-based browser). Open it once after installing so it initialises its local state.
3. **Node.js 18 or newer on PATH (required).** Codex does not bundle a Node runtime for third-party plugins, so the plugin cannot run without your system Node. It uses `npx` (bundled with Node) to fetch and run `mcp-remote` on first use. Check with `node --version` and `npx --version`.

No accounts, no API keys, no credentials needed. BrowserClaw runs entirely on the reviewer's machine and uses whatever browser sessions the reviewer already has.

## Install

Register this repo as a plugin marketplace, then install the plugin from it:

```bash
codex plugin marketplace add browseros-ai/browserclaw-codex-app
codex plugin add browserclaw@browserclaw
```

Start a new Codex thread so it picks up the plugin's skill and tools. (The plugin also appears as **BrowserClaw** in the `/plugins` menu, where it can be installed from the UI instead.)

## Verify

With BrowserClaw open in the background, in a new Codex conversation ask:

> Open browseros.com in a new tab and tell me the page title.

Expected behaviour:
- Codex calls BrowserClaw's `navigate` tool (surfaced as `mcp__browserclaw__navigate`) to open a new page.
- BrowserClaw opens a real Chromium tab.
- Codex calls `read` or `take_snapshot`.
- Codex answers with the page title.

If Codex answers "BrowserClaw is not running", confirm the BrowserClaw app is open. The plugin only works while BrowserClaw is running.

## Tool surface

The plugin adds no tools of its own; it forwards BrowserClaw's `tools/list` verbatim. The exact set reflects the running BrowserClaw version. A current install exposes the browser-automation surface below:

| Tool | Purpose | Hint |
|---|---|---|
| `tabs` | Manage browser tabs (list, new, close, active) | destructive |
| `windows` | Manage browser windows | destructive |
| `tab_groups` | Manage tab groups | destructive |
| `navigate` | Load a URL, go back/forward, reload | destructive |
| `snapshot` | Capture the page as an indented accessibility tree with element refs | read-only |
| `diff` | Show what changed since the last snapshot | read-only |
| `read` | Extract page content as markdown / text / links | read-only |
| `grep` | Search page content by regex | read-only |
| `screenshot` | Capture a JPEG/PNG/WebP of the page | read-only |
| `pdf` | Save the page as a PDF file | read-only |
| `act` | Click / type / fill / press keys against elements from the snapshot | destructive |
| `upload` | Set file paths on `<input type="file">` | destructive |
| `download` | Trigger a file download from a snapshot ref | destructive |
| `evaluate` | Run JavaScript in a page context | destructive |
| `wait` | Pause for time / text appearance / selector match | read-only |
| `run` | Execute a server-side script against the browser SDK | destructive |

The plugin forwards BrowserClaw's tool definitions verbatim through mcp-remote; it does not add, validate, or override tools or their annotations.

## Debugging

The launcher logs to stderr, prefixing every line with `[browserclaw]`. Codex captures plugin stderr in its logs directory (under `~/.codex/`; the exact filename depends on the Codex app version).

On a successful discovery the launcher logs the base URL and how it found it, then hands off to mcp-remote:

```
[browserclaw] connecting via mcp-remote {"baseUrl":"http://127.0.0.1:9200","source":"runtime"}
```

The `source` field indicates how the launcher discovered BrowserClaw's URL: `override` (an explicitly configured `BROWSERCLAW_URL_OVERRIDE` in `~/.codex/config.toml`; loopback only), `runtime` (preferred automatic discovery via `~/.browserclaw/runtime.json`), `manifest`, `log`, or `default`.

When BrowserClaw is unreachable the launcher prints the matching guidance (not-installed, installed-not-running, override-unreachable, or override-not-loopback) and exits, so open BrowserClaw before starting the session.

## Configuration

Most users configure nothing. If BrowserClaw runs on a custom loopback port, add an override to `~/.codex/config.toml`:

```toml
[plugins."browserclaw@browserclaw".mcp_servers.browserclaw.env]
BROWSERCLAW_URL_OVERRIDE = "http://127.0.0.1:9300"
```

The override is restricted to loopback hostnames (`127.0.0.1`, `[::1]`, `localhost`); a non-loopback value is rejected so a misconfigured URL cannot forward Codex's traffic to a public host.

## Uninstall

Codex desktop app → **Plugins** → **BrowserClaw** → **Uninstall**. BrowserClaw itself is unaffected.
