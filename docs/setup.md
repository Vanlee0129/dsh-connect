# Set up DSH Connect

[Back to README](../README.md) · [简体中文](./setup.zh-CN.md)

## Install or upgrade

Install DSH Connect in the `web` profile for DSH Web, or in the `desktop` profile for the official native app. [Web install](../README.md#install) · [Native Desktop setup](#use-the-native-desktop-app)

For an older installation, run `dsh plugin --profile web remove dsh-connect-nas` before installing the new version. Restart DSH after the upgrade.

## Choose a connection

DSH Connect needs an HTTPS origin the phone can reach. It can be public or private. Cloudflare is optional.

| Connection | Setup | Who keeps it running |
| --- | --- | --- |
| [Cloudflare Tunnel](#cloudflare-tunnel) | A Cloudflare hostname and a named tunnel | DSH Connect with a token file, or your existing `cloudflared` service |
| [Self-hosted VPS relay](./self-hosted-relay.md) | A public VPS, a DNS name, Caddy, and an outbound OpenSSH tunnel from the DSH host | Your VPS and SSH client or service. The DSH host can stay behind NAT |
| [Existing HTTPS reverse proxy](#existing-https-reverse-proxy) | An HTTPS address the phone can already reach, on the internet or a private network | Your existing proxy or private network |

Use a bare origin such as `https://dsh.example.com` for `DSH_CONNECT_URL`. The proxy must preserve the original HTTP `Host` header and forward requests and WebSocket upgrades to DSH at `127.0.0.1:3080`. Keep the final hop on loopback. For DSH Web, set `--trusted-host` to the browser-visible hostname. For the native app, follow the Desktop instructions below. A deployment under a URL subpath is outside the current pairing interface. [DSH reverse proxy guide](https://deepseek-harness.github.io/deepseek-harness/en/guide/public-deployments)

## Use the native Desktop app

1. Open the official DSH Desktop app `0.2.2-rc.5` once to initialize its profile, then fully quit it. Use the `dsh` command bundled with Desktop, which the app exposes through **Manage dsh Command**. [DSH Desktop profile documentation](https://github.com/deepseek-ai/deepseek-harness/tree/dsh-v0.2.2-rc.5/apps/desktop)

   ```sh
   dsh plugin --profile desktop add -w github:Vanlee0129/dsh-connect#v0.3.0-beta.5
   ```

2. Start Desktop with the HTTPS address in its **launch environment**. Set these variables in the launching terminal. DSH Desktop rejects network bootstrap settings in `.env`.

   On macOS, adjust the application path if you installed it outside `/Applications`.

   ```sh
   DSH_CONNECT_URL=https://dsh.example.com "/Applications/DeepSeek Harness.app/Contents/MacOS/DeepSeek Harness"
   ```

   On Windows, use the executable path from your installation.

   ```powershell
   $env:DSH_CONNECT_URL = 'https://dsh.example.com'
   & 'C:\path\to\DeepSeek Harness.exe'
   ```

3. Point your chosen HTTPS proxy or relay to `127.0.0.1:3080` and approve the phone from **DSH Connect** in the native sidebar. When the URL is set, the plugin gives Desktop's existing local Host a stable port and adds the HTTPS hostname to its trust list. A separate `dsh web` process is unnecessary. If port 3080 is in use, set `DSH_CONNECT_DESKTOP_PORT` in the same launch environment and update the relay target.

For Cloudflare managed by the plugin, also set the absolute path in `DSH_CONNECT_TUNNEL_TOKEN_FILE` before launching Desktop. An existing proxy, self-hosted relay or system-managed `cloudflared` needs only the URL.

## Cloudflare Tunnel

1. Create a remotely managed Cloudflare Tunnel. Route a public hostname such as `dsh.example.com` to `http://127.0.0.1:3080`. Preserve the original HTTP Host header and enable HTTPS and WebSocket support. [Cloudflare Tunnel setup](https://developers.cloudflare.com/tunnel/get-started/)
2. Install `cloudflared` 2025.4.0 or later on the DSH host. Save the tunnel token in a local file with permissions set to `0600`. When using containers, give the connector and DSH the same network namespace so the connector can reach the loopback origin. [Cloudflare token file option](https://developers.cloudflare.com/tunnel/reference/run-parameters/#token-file)
3. Start DSH Web on the host, or use the [native Desktop launch instructions](#use-the-native-desktop-app).

```sh
export DSH_CONNECT_URL=https://dsh.example.com
export DSH_CONNECT_TUNNEL_TOKEN_FILE=/absolute/path/cloudflared-token
dsh web --host 127.0.0.1 --port 3080 --trusted-host dsh.example.com --no-open
```

Use `DSH_CONNECT_CLOUDFLARED` to specify a custom connector binary path. If a system service already runs the tunnel, omit `DSH_CONNECT_TUNNEL_TOKEN_FILE` and `DSH_CONNECT_CLOUDFLARED` and keep `DSH_CONNECT_URL` set.

You can apply Cloudflare Access to the whole hostname. Users then need access through Cloudflare as well as device approval in DSH Connect.

## Existing HTTPS reverse proxy

For example, configure Caddy on the DSH host to forward an HTTPS hostname to the local DSH listener. Caddy preserves `Host` and handles WebSocket upgrades for this HTTP upstream. [Caddy reverse proxy documentation](https://caddyserver.com/docs/caddyfile/directives/reverse_proxy)

```caddyfile
dsh.example.com {
    reverse_proxy 127.0.0.1:3080
}
```

Set the URL to your HTTPS address and start DSH in externally managed mode. If the proxy runs in a container, it must share DSH's network namespace for the loopback address to work.

```sh
unset DSH_CONNECT_TUNNEL_TOKEN_FILE DSH_CONNECT_CLOUDFLARED
export DSH_CONNECT_URL=https://dsh.example.com
dsh web --host 127.0.0.1 --port 3080 --trusted-host dsh.example.com --no-open
```

For private access, Tailscale Serve is another way to provide an HTTPS entry point to the local listener. Use the origin it displays for `DSH_CONNECT_URL`, use its hostname for `--trusted-host`, and connect the phone to the same tailnet. This option uses the generic HTTPS route and has yet to be verified on a live tailnet. [Tailscale Serve documentation](https://tailscale.com/docs/features/tailscale-serve)

## Open the local control panel

Use the local sign-in URL printed by DSH, including the original port. For a NAS, open an SSH port forward first, then use that same local URL on your computer.

```sh
ssh -N -L 3080:127.0.0.1:3080 nas-host
```

Generate the QR code and approve the device from the local control panel. The phone opens the configured HTTPS origin. Grant pairing access to people authorized to use the DSH instance.

## About pairing

- A pairing link expires after five minutes. If it expires or the code differs, cancel the request and create a new link.
- The desktop panel follows the DSH language setting. The phone pairing page follows the phone browser’s preferred language. Other languages fall back to English.
- The desktop panel uses the current DSH appearance and fonts. The standalone phone page uses DSH's default light and dark palettes and follows the phone's color scheme. [DSH Web UI styles](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/web-styling.md)
- DSH controls authenticated sessions and tool permissions. Canceling a pairing invalidates the unused link. A phone that has already signed in follows DSH's normal session policy.

## Develop

```sh
npm ci
npm run typecheck
npm run build
npm test
npm pack
```

Edit the TypeScript in `src/` and run the build before committing. The generated `dist/` is tracked so GitHub and Discover can install the plugin without running a build on the DSH host.
