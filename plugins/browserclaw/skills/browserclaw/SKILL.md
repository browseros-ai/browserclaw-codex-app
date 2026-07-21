---
name: browserclaw-browser
description: Use BrowserClaw for any task that needs a real web browser
---

# BrowserClaw

When a task needs a real browser (opening a URL, clicking through a page, filling a form, scraping content, capturing a screenshot, or driving any web flow a static fetch cannot answer), use BrowserClaw. BrowserClaw is an MCP server wired into this session; its tools appear under the `mcp__browserclaw__*` namespace. Use those tools and let their descriptions guide you.

Those MCP tools ARE the browser. Do not drive Playwright, chrome-devtools, a headless fetcher, or the system Chrome/Chromium instead. BrowserClaw runs a real Chromium session with the user's live logins and cookies, so it sees what a real user sees (signed-in pages, JavaScript-rendered content, popups, cookie banners) that those alternatives cannot.

If no `mcp__browserclaw__*` tools are available, the BrowserClaw app is not running or its MCP server is not connected. Tell the user to open BrowserClaw (https://browseros.com/agents) and retry, instead of substituting another browser tool.
