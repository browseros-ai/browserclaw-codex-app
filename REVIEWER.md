# Notes for Codex plugin reviewers

This document walks a reviewer end-to-end from a clean machine to a working test of the plugin.

## What the plugin is

A small stdio MCP server that the Codex desktop app spawns as a subprocess. It has no tools of its own. It discovers a running BrowserOS instance on the same machine and forwards Codex's tool calls to BrowserOS's local MCP endpoint. Every tool Codex sees in `tools/list` comes from BrowserOS.

The only shipped runtime file is `plugins/browseros/dist/wrapper.js`, a single Bun-produced bundle of `plugins/browseros/server/*.js`. CI (`.github/workflows/build-check.yml`) fails any PR where the committed bundle drifts from source, so the bundle always corresponds to the reviewable source.

## What you need

1. **Codex desktop app**: from https://developers.openai.com/codex/app.
2. **BrowserOS**: from https://browseros.com. Open it once after installing so it initialises its local state.
3. **Node.js 18 or newer** on PATH. Codex does not bundle a Node runtime; the wrapper needs your system Node. Check with `node --version`.

No accounts, no API keys, no credentials needed. BrowserOS runs entirely on the reviewer's machine and uses whatever browser sessions the reviewer already has.

## Install

Installation is a one-time terminal command; after that the plugin is managed inside the Codex desktop app's **Plugins** panel.

```bash
codex plugin marketplace add browseros-ai/browseros-codex-app
```

Restart the Codex desktop app. Open **Plugins**, find **BrowserOS**, and select **Install**.

## Verify

With BrowserOS open in the background, in a new Codex conversation ask:

> Open browseros.com in a new tab and tell me the page title.

Expected behaviour:
- Codex calls BrowserOS's `navigate` tool (surfaced as `mcp__browseros__navigate`) to open a new page.
- BrowserOS opens a real Chromium tab.
- Codex calls `read` or `take_snapshot`.
- Codex answers with the page title.

If Codex answers "BrowserOS is not running", confirm the BrowserOS app is open. The plugin only works while BrowserOS is running.

## Tool surface

The plugin adds no tools of its own; it forwards BrowserOS's `tools/list` verbatim. The exact set reflects the running BrowserOS version. A current install exposes the browser-automation surface below:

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

The wrapper forwards BrowserOS's tool definitions verbatim; it does not add, validate, or override tools or their annotations.

## Debugging

The wrapper logs to stderr, prefixing every line with `[browseros]`. Codex captures plugin stderr in its logs directory (under `~/.codex/`; the exact filename depends on the Codex app version).

A successful connection logs a line like:

```
[browseros] connected to BrowserOS {"baseUrl":"http://127.0.0.1:9200","source":"runtime","serverInfo":{...}}
```

The `source` field indicates how the plugin discovered BrowserOS's URL: `override` (an explicitly configured `BROWSERCLAW_URL_OVERRIDE` in `~/.codex/config.toml`; loopback only), `runtime` (preferred automatic discovery via `~/.browserclaw/runtime.json`), `manifest`, `log`, or `default`.

When BrowserOS is unreachable the wrapper logs the discovery state instead (`discovery: not-installed`, `discovery: installed-not-running`, `discovery: override-unreachable`, or `discovery: override-not-loopback`), and returns the matching guidance to the user on the next tool call.

## Configuration

Most users configure nothing. If BrowserOS runs on a custom loopback port, add an override to `~/.codex/config.toml`:

```toml
[plugins."browseros@browseros".mcp_servers.browseros.env]
BROWSERCLAW_URL_OVERRIDE = "http://127.0.0.1:9300"
```

The override is restricted to loopback hostnames (`127.0.0.1`, `[::1]`, `localhost`); a non-loopback value is rejected so a misconfigured URL cannot forward Codex's traffic to a public host. The legacy `BROWSEROS_URL_OVERRIDE` name is still accepted.

## Uninstall

Codex desktop app → **Plugins** → **BrowserOS** → **Uninstall**. BrowserOS itself is unaffected.
