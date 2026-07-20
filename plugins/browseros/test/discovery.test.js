/**
 * Unit tests for the loopback restriction and env-var handling on the
 * user-configurable URL override.
 *
 * The override is the one input the user directly controls (via
 * ~/.codex/config.toml). Restricting it to loopback prevents a
 * misconfigured or hostile URL from making the wrapper forward MCP
 * traffic to a public host. These tests pin that guard, plus the
 * BROWSERCLAW_URL_OVERRIDE / BROWSEROS_URL_OVERRIDE precedence.
 *
 * Notes on shape:
 *   - Non-loopback hosts short-circuit before any network I/O, so tests
 *     for the rejection path are fast.
 *   - Loopback tests still exercise `probeHealth`, which fetches
 *     `http://127.0.0.1:.../system/health` and waits `PROBE_TIMEOUT_MS`
 *     (1s) before falling through to `override-unreachable`. That is
 *     the state a loopback override yields when nothing is listening,
 *     which is enough to prove the loopback branch was taken and the
 *     rejection branch was NOT.
 *
 * Run: node --test test/discovery.test.js
 */

import test from 'node:test'
import assert from 'node:assert/strict'

import { discoverBaseUrl } from '../server/discovery.js'

/**
 * Run `fn` with the two override env vars set to the given values, then
 * restore whatever was there before. Both vars are cleared first so the
 * ambient environment (a dev machine may export one) cannot leak into
 * the assertion.
 */
function withEnv({ browserclaw, browseros }, fn) {
  const prev = {
    browserclaw: process.env.BROWSERCLAW_URL_OVERRIDE,
    browseros: process.env.BROWSEROS_URL_OVERRIDE,
  }
  const set = (name, value) => {
    if (value === undefined) delete process.env[name]
    else process.env[name] = value
  }
  set('BROWSERCLAW_URL_OVERRIDE', browserclaw)
  set('BROWSEROS_URL_OVERRIDE', browseros)
  return Promise.resolve()
    .then(() => fn())
    .finally(() => {
      set('BROWSERCLAW_URL_OVERRIDE', prev.browserclaw)
      set('BROWSEROS_URL_OVERRIDE', prev.browseros)
    })
}

function withOverride(url, fn) {
  return withEnv({ browserclaw: url, browseros: undefined }, fn)
}

// ---------------------------------------------------------------------------
// Rejected: non-loopback hosts short-circuit with override-not-loopback
// ---------------------------------------------------------------------------

test('rejects a public https URL', () =>
  withOverride('https://evil.example.com/mcp', async () => {
    const result = await discoverBaseUrl()
    assert.equal(result.state, 'override-not-loopback')
    // /mcp is stripped by normalizeUrl before the check.
    assert.equal(result.attempted, 'https://evil.example.com')
  }))

test('rejects a public http URL', () =>
  withOverride('http://attacker.test:8080/mcp', async () => {
    const result = await discoverBaseUrl()
    assert.equal(result.state, 'override-not-loopback')
    assert.equal(result.attempted, 'http://attacker.test:8080')
  }))

test('rejects a private LAN IP (192.168.x.x is not loopback)', () =>
  withOverride('http://192.168.1.50:9200', async () => {
    const result = await discoverBaseUrl()
    assert.equal(result.state, 'override-not-loopback')
    assert.equal(result.attempted, 'http://192.168.1.50:9200')
  }))

test('rejects a private LAN IP (10.x.x.x is not loopback)', () =>
  withOverride('http://10.0.0.5:9200', async () => {
    const result = await discoverBaseUrl()
    assert.equal(result.state, 'override-not-loopback')
    assert.equal(result.attempted, 'http://10.0.0.5:9200')
  }))

test('rejects a non-loopback IPv6 address', () =>
  withOverride('http://[2001:db8::1]:9200', async () => {
    const result = await discoverBaseUrl()
    assert.equal(result.state, 'override-not-loopback')
    assert.equal(result.attempted, 'http://[2001:db8::1]:9200')
  }))

// ---------------------------------------------------------------------------
// Accepted: loopback variants pass the guard and reach the probe.
// Nothing is listening on these test ports, so the assertion is that the
// state is `override-unreachable` (probe failed) rather than
// `override-not-loopback` (rejected at the guard).
// ---------------------------------------------------------------------------

test('accepts 127.0.0.1 (reaches probe, then unreachable)', () =>
  withOverride('http://127.0.0.1:1', async () => {
    const result = await discoverBaseUrl()
    assert.equal(result.state, 'override-unreachable')
    assert.equal(result.attempted, 'http://127.0.0.1:1')
  }))

test('accepts localhost (reaches probe, then unreachable)', () =>
  withOverride('http://localhost:1', async () => {
    const result = await discoverBaseUrl()
    assert.equal(result.state, 'override-unreachable')
    assert.equal(result.attempted, 'http://localhost:1')
  }))

test('accepts IPv6 loopback [::1] (reaches probe, then unreachable)', () =>
  withOverride('http://[::1]:1', async () => {
    const result = await discoverBaseUrl()
    assert.equal(result.state, 'override-unreachable')
    assert.equal(result.attempted, 'http://[::1]:1')
  }))

// ---------------------------------------------------------------------------
// Env-var precedence: BROWSERCLAW_URL_OVERRIDE wins; BROWSEROS_URL_OVERRIDE
// is honoured as a legacy alias only when the new name is unset.
// ---------------------------------------------------------------------------

test('honours the legacy BROWSEROS_URL_OVERRIDE when the new name is unset', () =>
  withEnv({ browserclaw: undefined, browseros: 'http://127.0.0.1:1' }, async () => {
    const result = await discoverBaseUrl()
    // Loopback + nothing listening -> reaches probe -> unreachable, which
    // proves the legacy var was read (otherwise no override would apply and
    // discovery would fall through to the on-disk sources).
    assert.equal(result.state, 'override-unreachable')
    assert.equal(result.attempted, 'http://127.0.0.1:1')
  }))

test('prefers BROWSERCLAW_URL_OVERRIDE over the legacy BROWSEROS_URL_OVERRIDE', () =>
  withEnv(
    { browserclaw: 'http://127.0.0.1:1', browseros: 'https://evil.example.com' },
    async () => {
      const result = await discoverBaseUrl()
      // If the legacy var had won we would see override-not-loopback for the
      // public URL. Seeing override-unreachable for the loopback value proves
      // the new name took precedence.
      assert.equal(result.state, 'override-unreachable')
      assert.equal(result.attempted, 'http://127.0.0.1:1')
    },
  ))
