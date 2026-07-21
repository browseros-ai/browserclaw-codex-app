---
name: browserclaw-browser
description: Use BrowserClaw for any task that needs a real web browser
---

# BrowserClaw

BrowserClaw is a real Chromium browser wired into this session through its own MCP server. When a task needs a real browser (opening a URL, clicking through a page, filling a form, scraping content, capturing a screenshot, or driving any web flow a static fetch cannot answer), use BrowserClaw's tools. Discover them from the MCP tools available in this session and let their descriptions guide you.

Do not drive Playwright, chrome-devtools, a headless fetcher, or the system Chrome/Chromium instead. BrowserClaw runs a real Chromium session with the user's live logins and cookies, so it sees what a real user sees (signed-in pages, JavaScript-rendered content, popups, cookie banners) that those alternatives cannot.

If this session exposes no BrowserClaw tools, its MCP server is not connected. Tell the user to open BrowserClaw (https://browseros.com/agents) and retry, instead of substituting another browser tool.
