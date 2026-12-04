export type ConnectorState = 'starting' | 'reconnecting' | 'connector-error' | 'check-ingress' | 'checking' | 'ready'

export interface PendingPairing {
  expiresAt: number
  code: string | null
  approved: boolean
}

export interface DesktopStatus {
  state: ConnectorState | 'external' | 'unconfigured' | 'unavailable'
  hostname?: string
  pending?: PendingPairing | null
}

export type DesktopAction = 'issue' | 'approve' | 'cancel'

export interface PairingLink {
  url: string
  expiresAt: number
  qr: string
}

export type PhoneAction = { action: 'claim'; ticket: string } | { action: 'redeem'; device: string }

export interface PhoneClaim {
  device: string
  code: string
  expiresAt: number
}
