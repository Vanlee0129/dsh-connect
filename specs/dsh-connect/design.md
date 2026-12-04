# Design

The T3 Connect connector design supplies outbound Cloudflare Tunnel, loopback metrics, route verification and bounded process restart. The Cloudflare hostname carries the browser's native DSH traffic. The DSH plugin owns link issuance and pairing. It exchanges an approved, one-use device credential for a native DSH cookie on the public HTTPS host. The browser never receives the DSH launch token. The named tunnel and its DNS are provisioned by the user. An externally managed tunnel is supported through the same HTTPS origin.

All pairing records expire in five minutes and live in the host process. The approval API uses DSH owner authentication and a local origin check. The public route limits body size, validates the exact host, accepts only HTTPS-origin browser POSTs and serves a self-contained pairing page. Deployments can put Cloudflare Access in front of all public routes. The normal DSH cookie lifetime starts after pairing.
