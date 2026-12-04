import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { PassThrough } from 'node:stream'
import test from 'node:test'
import { runConnector } from '../src/connector.ts'

const config = { endpoint: new URL('https://dsh.example.com'), binary: 'cloudflared', tokenFile: '/run/secrets/connect' }
const loopback = 'http://127.0.0.1:3080'

test('managed connector checks readiness and the configured hostname and origin', async () => {
  const child = Object.assign(new EventEmitter(), {
    stdout: new PassThrough(),
    stderr: new PassThrough(),
    kill(signal: NodeJS.Signals) {
      assert.equal(signal, 'SIGTERM')
      child.emit('close')
    },
  })
  let service = loopback
  let metricsReachable = true
  const connector = runConnector(config, {
    spawnProcess(binary, args, options) {
      assert.equal(binary, 'cloudflared')
      assert.deepEqual(args.slice(-3), ['run', '--token-file', config.tokenFile])
      assert.equal(options.env?.TUNNEL_TOKEN, undefined)
      return child
    },
    async request(url, options) {
      assert.equal(options.redirect, 'error')
      assert.equal(new URL(url).host, '127.0.0.1:20241')
      if (!metricsReachable) return new Response('', { status: 503 })
      return Response.json(url.endsWith('/ready') ? { readyConnections: 1 } : {
        config: { ingress: [{ hostname: 'dsh.example.com', service }] },
      })
    },
  })
  try {
    assert.equal((await connector.status(loopback)).state, 'starting')
    child.stderr.write('INF Starting metrics server on 127.0.0.1:20241/metrics\n')
    assert.equal((await connector.status(loopback)).state, 'ready')
    service = 'http://127.0.0.1:9999'
    assert.equal((await connector.status(loopback)).state, 'check-ingress')
    metricsReachable = false
    assert.equal((await connector.status(loopback)).state, 'starting')
  } finally { connector.stop() }
})
