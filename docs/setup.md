# Set up DSH Connect

[Back to README](../README.md) · [简体中文](./setup.zh-CN.md)

## Install or upgrade

Install DSH Connect in the DSH web profile. [Install](../README.md#install)

For an older installation, run `dsh plugin --profile web remove dsh-connect-nas` before installing the new version. Restart DSH after the upgrade.

## Configure Cloudflare

1. Create a remotely managed Cloudflare Tunnel. Route a public hostname such as `dsh.example.com` to `http://127.0.0.1:3080`. Preserve the original HTTP Host header and enable HTTPS and WebSocket support. [Cloudflare Tunnel setup](https://developers.cloudflare.com/tunnel/get-started/)
2. Install `cloudflared` 2025.4.0 or later on the DSH host. Save the tunnel token in a local file with permissions set to `0600`. When using containers, give the connector and DSH the same network namespace so the connector can reach the loopback origin. [Cloudflare token file option](https://developers.cloudflare.com/tunnel/reference/run-parameters/#token-file)
3. Start DSH on the host.

```sh
export DSH_CONNECT_URL=https://dsh.example.com
export DSH_CONNECT_TUNNEL_TOKEN_FILE=/absolute/path/cloudflared-token
dsh web --host 127.0.0.1 --port 3080 --trusted-host dsh.example.com --no-open
```

Use `DSH_CONNECT_CLOUDFLARED` to specify a custom connector binary path. If a system service already runs the tunnel, omit `DSH_CONNECT_TUNNEL_TOKEN_FILE` and `DSH_CONNECT_CLOUDFLARED` and keep `DSH_CONNECT_URL` set.

## Open the local control panel

Use the local sign-in URL printed by DSH, including the original port. For a NAS, open an SSH port forward first, then use that same local URL on your computer.

```sh
ssh -N -L 3080:127.0.0.1:3080 nas-host
```

```mermaid
flowchart LR
    phone["Phone browser"] -->|HTTPS| edge["Cloudflare"]
    connector["cloudflared on host"] -->|Outbound tunnel| edge
    connector --> dsh["DSH Web · 127.0.0.1:3080"]
    desktop["Desktop browser"] -->|Pair and approve locally| dsh
```

The phone connects to the Cloudflare HTTPS hostname. Traffic passes through Cloudflare and follows its trust model. For team deployments, you can apply Cloudflare Access to the whole hostname. Grant pairing access to people authorized to use the DSH instance. [DSH reverse proxy guide](https://deepseek-harness.github.io/deepseek-harness/en/guide/public-deployments)

## About pairing

- A pairing link expires after five minutes. If it expires or the code differs, cancel the request and create a new link.
- The desktop panel follows the DSH language setting. The phone pairing page follows the phone browser’s preferred language. Other languages fall back to English.
- The desktop panel uses the current DSH appearance and fonts. The standalone phone page uses DSH's default light and dark palettes and follows the phone's color scheme. [DSH Web UI styles](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/web-styling.md)
- DSH controls authenticated sessions and tool permissions. Canceling a pairing invalidates the unused link. A phone that has already signed in follows DSH's normal session policy.

The beta pairing flow was verified with DSH and a local HTTPS endpoint. To deploy through Cloudflare, set up your own hostname and tunnel.

## Develop

```sh
npm ci
npm run typecheck
npm run build
npm test
npm pack
```

Edit the TypeScript in `src/` and run the build before committing. The generated `dist/` is tracked so GitHub and Discover can install the plugin without running a build on the DSH host.
