# Requirements

1. When an owner starts DSH with an HTTPS tunnel hostname, the plugin shall serve a mobile pairing flow while DSH listens on loopback.
2. When a phone claims a short-lived link, the desktop owner shall verify its code before the phone receives a DSH session. An expired, denied or redeemed link shall grant no new session.
3. When configured to manage a named tunnel, the plugin shall start and supervise cloudflared and report readiness without printing its token.
4. After local integration succeeds, publish source, a versioned install bundle, and an installable DSH Discover index on GitHub. Submit to a community index if it accepts the repository.
5. When the official Desktop app starts with a configured HTTPS origin, the native panel shall pair the phone to Desktop's existing Host on a stable loopback port.
6. When an owner uses the native panel, approval shall require the authenticated Desktop bridge. A phone or a request from the remote HTTPS origin may never approve a device.
