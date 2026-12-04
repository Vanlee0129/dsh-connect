import { createHash, randomBytes, randomInt, timingSafeEqual } from 'node:crypto'
import type { PendingPairing, PhoneClaim } from './protocol.js'

const ttl = 5 * 60_000
const secret = () => randomBytes(32).toString('base64url')
const digest = (value: string) => createHash('sha256').update(value).digest()
const tokenPattern = /^[A-Za-z0-9_-]{43}$/

interface PairingRecord {
  ticket: Buffer
  expiresAt: number
  device?: Buffer
  code?: string
  approved?: boolean
}

export function createPairing(now = Date.now) {
  // One pending pairing per DSH host keeps the code shown on both devices unambiguous.
  let pending: PairingRecord | undefined
  function current() {
    if (pending && pending.expiresAt > now()) return pending
    pending = undefined
  }
  return {
    issue() {
      const ticket = secret()
      pending = { ticket: digest(ticket), expiresAt: now() + ttl }
      return { ticket, expiresAt: pending.expiresAt }
    },
    status(): PendingPairing | null {
      const record = current()
      return record ? { expiresAt: record.expiresAt, code: record.code ?? null, approved: record.approved ?? false } : null
    },
    claim(ticket: unknown): PhoneClaim | null {
      const record = current()
      if (!record || record.device || typeof ticket !== 'string' ||
          !tokenPattern.test(ticket) || !timingSafeEqual(record.ticket, digest(ticket))) return null
      const device = secret()
      record.device = digest(device)
      record.code = String(randomInt(0, 1_000_000)).padStart(6, '0')
      return { device, code: record.code, expiresAt: record.expiresAt }
    },
    approve(code: unknown) {
      const record = current()
      if (!record?.device || record.code !== code) return false
      record.approved = true
      return true
    },
    cancel() { pending = undefined },
    redeem(device: unknown) {
      const record = current()
      if (!record?.device || typeof device !== 'string' ||
          !tokenPattern.test(device) || !timingSafeEqual(record.device, digest(device))) return 'invalid'
      if (!record.approved) return 'pending'
      pending = undefined
      return 'approved'
    },
  }
}
