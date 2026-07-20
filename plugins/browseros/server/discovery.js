/**
 * Resolve a BrowserOS base URL or return null.
 *
 * Priority (first match wins):
 *   1. BROWSERCLAW_URL_OVERRIDE env var (populated from user config).
 *      BROWSEROS_URL_OVERRIDE is still accepted as a legacy alias.
 *   2. runtime URL (`~/.browserclaw/runtime.json`) — written atomically by
 *      claw-server on every successful bind. Primary on-disk source.
 *   3. manifest URL (`~/.browserclaw/mcp-manager/manifest.json`) — populated
 *      once a harness has been linked. Backup source.
 *   4. log URL (last `claw-server listening` line in
 *      `~/.browserclaw/claw-server.log`). Final on-disk fallback.
 *   5. default `http://127.0.0.1:9200`.
 *
 * Each candidate is probe-tested against `<base>/system/health` before it is
 * accepted, so a stale record for a dead port is skipped rather than returned.
 *
 * Pure module: no SDK imports, no caching, no shared mutable state.
 */

import { homedir } from 'node:os'
import { join } from 'node:path'

import {
  readLogUrl,
  readManifestUrl,
  readRuntimeUrl,
} from './on-disk-discovery.js'

const DEFAULT_URL = 'http://127.0.0.1:9200'
const HEALTH_PATH = '/system/health'
const CONFIG_DIR = join(homedir(), '.browserclaw')
const PROBE_TIMEOUT_MS = 1000

/**
 * Strip trailing slashes, validate scheme. Returns the cleaned URL or null.
 */
function normalizeUrl(raw) {
  if (typeof raw !== 'string' || raw.length === 0) return null
  let trimmed = raw.trim().replace(/\/+$/, '')
  // Forgive a paste of the full transport endpoint. openInnerClient appends
  // "/mcp" when it opens the transport, and probeHealth appends
  // "/system/health"; either would 404 with no diagnostic if the trailing
  // "/mcp" or "/sse" from the manifest was left in place. Strip both so a
  // manifest-recorded sse or http URL is normalised to the base.
  trimmed = trimmed.replace(/\/(mcp|sse)$/i, '')
  try {
    const parsed = new URL(trimmed)
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null
    return trimmed
  } catch {
    return null
  }
}

/**
 * Read the user's URL override. Prefers BROWSERCLAW_URL_OVERRIDE; accepts
 * BROWSEROS_URL_OVERRIDE as a legacy alias so existing ~/.codex/config.toml
 * entries keep working. Returns the raw string or undefined.
 */
function readOverrideEnv() {
  const primary = process.env.BROWSERCLAW_URL_OVERRIDE
  if (typeof primary === 'string' && primary.trim().length > 0) return primary
  const legacy = process.env.BROWSEROS_URL_OVERRIDE
  if (typeof legacy === 'string' && legacy.trim().length > 0) return legacy
  return undefined
}

async function probeHealth(baseUrl) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), PROBE_TIMEOUT_MS)
  try {
    const res = await fetch(`${baseUrl}${HEALTH_PATH}`, {
      method: 'GET',
      signal: controller.signal,
    })
    return res.ok
  } catch {
    return false
  } finally {
    clearTimeout(timer)
  }
}

/**
 * @returns {Promise<string | null>} The resolved base URL or null if BrowserOS
 *   does not appear to be reachable.
 */
export async function discoverBaseUrl() {
  const override = normalizeUrl(readOverrideEnv())
  if (override) {
    return (await probeHealth(override)) ? override : null
  }

  const runtimeUrl = normalizeUrl(await readRuntimeUrl(CONFIG_DIR))
  if (runtimeUrl && (await probeHealth(runtimeUrl))) {
    return runtimeUrl
  }

  const manifestUrl = normalizeUrl(await readManifestUrl(CONFIG_DIR))
  if (
    manifestUrl &&
    manifestUrl !== runtimeUrl &&
    (await probeHealth(manifestUrl))
  ) {
    return manifestUrl
  }

  const logUrl = normalizeUrl(await readLogUrl(CONFIG_DIR))
  if (
    logUrl &&
    logUrl !== runtimeUrl &&
    logUrl !== manifestUrl &&
    (await probeHealth(logUrl))
  ) {
    return logUrl
  }

  // Only probe the default if none of the on-disk sources already pointed
  // at it. When any of them recorded 9200 and the earlier probe reported
  // `not healthy`, probing 9200 again would only waste a round trip.
  if (
    runtimeUrl !== DEFAULT_URL &&
    manifestUrl !== DEFAULT_URL &&
    logUrl !== DEFAULT_URL &&
    (await probeHealth(DEFAULT_URL))
  ) {
    return DEFAULT_URL
  }

  return null
}
