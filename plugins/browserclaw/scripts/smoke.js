#!/usr/bin/env node
/**
 * Smoke harness for the BrowserClaw Codex launcher.
 *
 * Spawns the SAME entry point Codex spawns in production: `server/launch.js`.
 * Dev-machine only; not wired into CI.
 *
 * The launcher discovers BrowserClaw, then hands off to `mcp-remote`. These
 * checks exercise the discovery -> exit wiring WITHOUT needing BrowserClaw
 * or an mcp-remote fetch: both cases resolve before any handoff.
 *
 *   1. Unreachable override: point BROWSERCLAW_URL_OVERRIDE at a dead port.
 *      Asserts the launcher exits non-zero with the "unreachable" guidance.
 *   2. Non-loopback override: point it at a public URL. Asserts the launcher
 *      exits non-zero with the loopback-rejection guidance.
 *
 * The happy path (mcp-remote connects to a running BrowserClaw) is a manual
 * check: with BrowserClaw open, run `node server/launch.js` and drive it from
 * Codex, or `npx mcp-remote@0.1.38 http://127.0.0.1:9200/mcp --allow-http`.
 *
 * Exit 0 on all assertions passing, non-zero on the first failure.
 */

import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const LAUNCH_PATH = join(__dirname, '..', 'server', 'launch.js')

/**
 * Spawn the launcher with an override and collect its exit code + stderr.
 * The launcher exits before spawning mcp-remote for every non-running state.
 */
async function runLauncher(overrideUrl) {
  const child = spawn(process.execPath, [LAUNCH_PATH], {
    stdio: ['ignore', 'ignore', 'pipe'],
    env: { ...process.env, BROWSERCLAW_URL_OVERRIDE: overrideUrl },
  })
  let stderr = ''
  child.stderr.setEncoding('utf8')
  child.stderr.on('data', (chunk) => {
    stderr += chunk
  })
  const [code] = await once(child, 'exit')
  return { code, stderr }
}

function assert(condition, message) {
  if (!condition) {
    console.error(`FAIL: ${message}`)
    process.exit(1)
  }
  console.log(`ok: ${message}`)
}

async function main() {
  const unreachable = await runLauncher('http://127.0.0.1:1')
  assert(unreachable.code !== 0, 'unreachable override exits non-zero')
  assert(
    /unreachable/i.test(unreachable.stderr),
    'unreachable override prints the unreachable guidance',
  )

  const nonLoopback = await runLauncher('http://browseros.com')
  assert(nonLoopback.code !== 0, 'non-loopback override exits non-zero')
  assert(
    /loopback/i.test(nonLoopback.stderr),
    'non-loopback override prints the loopback-rejection guidance',
  )

  console.log('\nsmoke passed')
}

main().catch((err) => {
  console.error('smoke crashed:', err)
  process.exit(1)
})
