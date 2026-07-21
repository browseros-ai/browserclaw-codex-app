---
name: browserclaw-browser
description: Use BrowserClaw for any task that needs a real web browser
---

# BrowserClaw

When a task needs a real browser (opening a URL, clicking through a page, filling a form, scraping content, capturing a screenshot, or driving any web flow a static fetch cannot answer), use the BrowserClaw tools. They are exposed over MCP as `mcp__browserclaw__*` (for example `mcp__browserclaw__navigate`, `mcp__browserclaw__snapshot`, `mcp__browserclaw__act`, `mcp__browserclaw__read`).

Those MCP tools ARE the browser. Do not drive Playwright, chrome-devtools, a headless fetcher, or the system Chrome/Chromium instead. BrowserClaw runs a real Chromium session with the user's live logins and cookies, so it sees what a real user sees (signed-in pages, JavaScript-rendered content, popups, cookie banners) that those alternatives cannot.

If no `mcp__browserclaw__*` tools are available, the BrowserClaw app is not running. Tell the user to open BrowserClaw (https://browseros.com/agents) and retry, instead of substituting another browser tool.
