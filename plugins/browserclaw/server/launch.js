#!/usr/bin/env node
/**
 * Entry point for the BrowserClaw Codex plugin.
 *
 * Codex spawns this over stdio. We discover the live BrowserClaw MCP URL
 * (the port is dynamic), then hand off to `mcp-remote`, which bridges
 * Codex's stdio to BrowserClaw's Streamable HTTP `/mcp` endpoint.
 * mcp-remote inherits our stdio, so once it starts it talks JSON-RPC
 * directly with Codex; this launcher only discovers, spawns, and forwards
 * the exit.
 *
 * Why mcp-remote instead of a bundled SDK proxy: the transport is generic
 * plumbing. Delegating it to mcp-remote lets this plugin ship plain source
 * with no build step and no committed dist bundle. Discovery still needs
 * doing, and discovery.js does it with only Node built-ins.
 */

import { spawn } from 'node:child_process'
import { constants } from 'node:os'
import { fileURLToPath } from 'node:url'
import { discoverBaseUrl } from './discovery.js'

// Pinned so the runtime `npx` fetch is reproducible and supply-chain-safe
// (a bare `mcp-remote` would pull an uncontrolled latest).
const MCP_REMOTE_SPEC = 'mcp-remote@0.1.38'

// ---------------------------------------------------------------------------
// User-facing messages keyed by discovery state. Printed to stderr before we
// exit so Codex surfaces them in the plugin logs.
// ---------------------------------------------------------------------------

const DOWN_MESSAGES = {
  'not-installed':
    'BrowserClaw does not appear to be installed on this machine. ' +
    'Install it from https://browseros.com/agents, then ask me again.',
  'installed-not-running':
    'BrowserClaw is installed but I could not reach it. I checked the ' +
    'running-port record and the default (http://127.0.0.1:9200), and ' +
    'got no response on either.\n\n' +
    '  1. Is BrowserClaw open? The MCP server runs while the app is running.\n' +
    '  2. If BrowserClaw runs on a custom port, set BROWSERCLAW_URL_OVERRIDE ' +
    'in ~/.codex/config.toml.',
}

/** Renders a discovery result into its user-facing message. */
export function messageForResult(result) {
  if (!result || result.state === 'running') return ''
  if (result.state === 'override-not-loopback') {
    return (
      `The configured BrowserClaw URL ${result.attempted} is not a ` +
      'loopback address. For security, only URLs on 127.0.0.1, [::1], ' +
      'or localhost are allowed. Update BROWSERCLAW_URL_OVERRIDE in ' +
      '~/.codex/config.toml, or remove it to auto-discover.'
    )
  }
  if (result.state === 'override-unreachable') {
    return (
      `The configured BrowserClaw URL ${result.attempted} is unreachable. ` +
      'Check BROWSERCLAW_URL_OVERRIDE in ~/.codex/config.toml, or remove ' +
      'it to auto-discover on the default port.'
    )
  }
  return DOWN_MESSAGES[result.state] ?? 'BrowserClaw is unavailable.'
}

/**
 * Build the argv for `npx` that launches mcp-remote against a discovered
 * base URL. `--allow-http` is required because BrowserClaw is a loopback
 * http endpoint and mcp-remote refuses plain http otherwise. Left on the
 * default transport (http-first) so a future SSE endpoint still connects.
 */
export function buildMcpRemoteArgs(baseUrl) {
  return ['-y', MCP_REMOTE_SPEC, `${baseUrl}/mcp`, '--allow-http']
}

function logInfo(msg, extra) {
  if (extra !== undefined) {
    process.stderr.write(`[browserclaw] ${msg} ${JSON.stringify(extra)}\n`)
  } else {
    process.stderr.write(`[browserclaw] ${msg}\n`)
  }
}

function logError(msg, err) {
  const detail = err instanceof Error ? err.message : String(err)
  process.stderr.write(`[browserclaw] error: ${msg}: ${detail}\n`)
}

async function main() {
  const result = await discoverBaseUrl()
  if (result.state !== 'running') {
    process.stderr.write(`[browserclaw] ${messageForResult(result)}\n`)
    process.exit(1)
  }

  logInfo('connecting via mcp-remote', {
    baseUrl: result.url,
    source: result.source,
  })

  const args = buildMcpRemoteArgs(result.url)
  const isWindows = process.platform === 'win32'
  // `npx` spawns mcp-remote as a grandchild, so a bare child.kill only hits
  // the npx wrapper and leaves mcp-remote (and us, waiting on it) alive. On
  // POSIX, `detached` puts the whole chain in its own process group we can
  // signal as a unit. Windows needs a shell to spawn npx.cmd
  // (CVE-2024-27980) and has no process groups; the force-exit timer below
  // is the backstop there. The discovered URL is loopback-validated, so no
  // untrusted input reaches the shell.
  const child = spawn('npx', args, {
    stdio: 'inherit',
    detached: !isWindows,
    shell: isWindows,
  })

  const exitCodeForSignal = (signal) => 128 + (constants.signals[signal] ?? 15)

  const killChildTree = (signal) => {
    try {
      if (!isWindows && child.pid) {
        process.kill(-child.pid, signal)
      } else {
        child.kill(signal)
      }
    } catch {
      // Already gone (ESRCH).
    }
  }

  let forceExitTimer = null
  let shuttingDown = false
  const shutdown = (signal) => {
    if (shuttingDown) return
    shuttingDown = true
    killChildTree(signal)
    // Never hang if the child tree ignores the signal: exit anyway shortly.
    forceExitTimer = setTimeout(() => {
      process.exit(exitCodeForSignal(signal))
    }, 2000)
    forceExitTimer.unref()
  }
  process.on('SIGTERM', () => shutdown('SIGTERM'))
  process.on('SIGINT', () => shutdown('SIGINT'))

  child.on('error', (err) => {
    logError('failed to spawn mcp-remote (is Node/npx on PATH?)', err)
    process.exit(1)
  })
  child.on('exit', (code, signal) => {
    if (forceExitTimer) clearTimeout(forceExitTimer)
    process.exit(signal ? exitCodeForSignal(signal) : (code ?? 0))
  })
  // Whatever path the launcher exits by, take the detached child group with
  // it so a force-exit can never orphan mcp-remote holding Codex's pipes.
  process.on('exit', () => killChildTree('SIGKILL'))
}

// Only run when spawned as the entry point; importing for tests must not
// trigger discovery or spawn mcp-remote.
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    logError('fatal', err)
    process.exit(1)
  })
}
