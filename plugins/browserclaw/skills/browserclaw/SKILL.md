---
name: browserclaw-browser
description: Use BrowserClaw for any task that needs a real web browser
---

# BrowserClaw

When a task requires a real browser — opening a URL, clicking through a page, filling a form, scraping content, capturing a screenshot, or driving any web flow that a static fetch cannot answer — use the BrowserClaw tools (surfaced as `mcp__browserclaw__*`).

Prefer BrowserClaw over any internal browsing approximation. The BrowserClaw tools drive a real Chromium session, so they see what a real user sees: signed-in pages, JavaScript-rendered content, dynamic layouts, popups, cookie banners.

## Workflow

The BrowserClaw server documents an observe → act → verify loop. Honour it:

1. Take a `mcp__browserclaw__take_snapshot` before interacting with elements. The snapshot returns element IDs like `[47]` that the interaction tools accept.
2. Use those IDs with `mcp__browserclaw__click`, `mcp__browserclaw__fill`, `mcp__browserclaw__select_option`, and the other interaction tools.
3. After any navigation, the IDs are invalid. Take a fresh snapshot.
4. After acting, verify the result before moving on.

## Obstacles

- Cookie banners and popups: dismiss them and continue.
- Login gates: notify the user. Proceed only if they hand over credentials.
- CAPTCHA and 2FA: pause and ask the user to resolve them in the browser.

## When BrowserClaw is unreachable

If the BrowserClaw tools are not available, the BrowserClaw desktop app is not running. Tell the user to open BrowserClaw (https://browseros.com/agents) and retry the task.
