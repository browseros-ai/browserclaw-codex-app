import assert from 'node:assert/strict'
import { test } from 'node:test'

import { buildMcpRemoteArgs, messageForResult } from '../server/launch.js'

test('messageForResult is empty on the happy path', () => {
  assert.equal(messageForResult({ state: 'running', url: 'http://x' }), '')
})

test('messageForResult guides install when not installed', () => {
  const msg = messageForResult({ state: 'not-installed', url: null })
  assert.match(msg, /not appear to be installed/)
  assert.match(msg, /browseros\.com\/agents/)
})

test('messageForResult guides to open the app when installed-not-running', () => {
  const msg = messageForResult({ state: 'installed-not-running', url: null })
  assert.match(msg, /Is BrowserClaw open/)
  assert.match(msg, /BROWSERCLAW_URL_OVERRIDE/)
})

test('messageForResult reports a non-loopback override with the URL', () => {
  const msg = messageForResult({
    state: 'override-not-loopback',
    url: null,
    attempted: 'http://evil.example',
  })
  assert.match(msg, /http:\/\/evil\.example/)
  assert.match(msg, /loopback/)
})

test('messageForResult reports an unreachable override with the URL', () => {
  const msg = messageForResult({
    state: 'override-unreachable',
    url: null,
    attempted: 'http://127.0.0.1:1',
  })
  assert.match(msg, /http:\/\/127\.0\.0\.1:1/)
  assert.match(msg, /unreachable/)
})

test('buildMcpRemoteArgs pins the version, appends /mcp, and allows http', () => {
  assert.deepEqual(buildMcpRemoteArgs('http://127.0.0.1:9200'), [
    '-y',
    'mcp-remote@0.1.38',
    'http://127.0.0.1:9200/mcp',
    '--allow-http',
  ])
})
