import assert from 'node:assert/strict'
import test from 'node:test'
import { createPairing } from '../src/pairing.ts'
import { readConfig } from '../src/config.ts'

const endpoint = 'https://dsh.example.com'

test('one phone claims the link and only its approved device credential can redeem once', () => {
  const pairing = createPairing()
  const { ticket } = pairing.issue()
  const claim = pairing.claim(ticket)
  assert.ok(claim)
  const { device, code } = claim
  assert.match(code, /^\d{6}$/)
  assert.equal(pairing.claim(ticket), null)
  assert.equal(pairing.redeem(ticket), 'invalid')
  assert.equal(pairing.redeem(device), 'pending')
  assert.equal(pairing.approve(`${code}0`), false)
  assert.equal(pairing.approve(code), true)
  assert.equal(pairing.redeem(device), 'approved')
  assert.equal(pairing.redeem(device), 'invalid')
})

test('cancellation, replacement and expiry invalidate earlier permissions', () => {
  let now = 0
  const pairing = createPairing(() => now)
  const first = pairing.claim(pairing.issue().ticket)
  assert.ok(first)
  pairing.cancel()
  assert.equal(pairing.redeem(first.device), 'invalid')
  const previous = pairing.issue()
  const replaced = pairing.issue()
  assert.equal(pairing.claim(previous.ticket), null)
  const last = pairing.claim(replaced.ticket)
  assert.ok(last)
  assert.equal(pairing.approve(last.code), true)
  now = replaced.expiresAt
  assert.equal(pairing.redeem(last.device), 'invalid')
})

test('configuration accepts only a bare HTTPS origin and an absolute managed token file', () => {
  assert.equal(readConfig({}), null)
  assert.equal(readConfig({ DSH_CONNECT_URL: endpoint })?.endpoint.origin, endpoint)
  assert.throws(() => readConfig({ DSH_CONNECT_URL: 'http://dsh.example.com' }), /HTTPS/)
  assert.throws(() => readConfig({ DSH_CONNECT_URL: `${endpoint}/path` }), /HTTPS/)
  assert.throws(() => readConfig({ DSH_CONNECT_URL: endpoint, DSH_CONNECT_TUNNEL_TOKEN_FILE: './key' }), /absolute/)
})
