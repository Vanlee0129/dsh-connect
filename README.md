<p align="center">
  <img src="./docs/images/logo.png" width="72" height="72" alt="DSH Connect logo">
</p>

<h1 align="center">DSH Connect</h1>

<p align="center">Use the DeepSeek Harness running on your computer or NAS from your phone.</p>

<p align="center">
  <a href="#install"><strong>Install</strong></a> ·
  <a href="./docs/setup.md">Setup guide</a> ·
  <a href="https://github.com/Vanlee0129/dsh-connect/releases">Releases</a> ·
  <a href="./README.zh-CN.md">简体中文</a>
</p>

<p align="center">Inspired by <a href="https://t3.codes/docs/remote-access">T3 Connect</a>.</p>

![DSH Connect on a computer and phone, showing the same six-digit code before the computer approves the connection](./docs/images/connect-en.webp)

## Keep working from your phone

- **Pick up the same conversations.** Read replies, send messages, and handle tool approvals in DSH Web while DeepSeek Harness keeps running on your host.
- **Pair once.** Scan a one-time QR code or open a link, compare six digits, and approve on your computer. Your phone opens DSH in its browser and uses the normal DSH session.
- **Choose your HTTPS route.** Use Cloudflare Tunnel, an existing HTTPS reverse proxy, or a VPS relay you run with Caddy and OpenSSH. DSH stays bound to loopback.

## Install

DSH Web requires DSH `0.2.2-rc.5`, Node.js 24.9 or newer, and pnpm.

```sh
dsh plugin --profile web add github:Vanlee0129/dsh-connect#v0.3.0-beta.5
```

For the official DSH Desktop app, use the bundled `dsh` command and the `desktop` profile. [Native Desktop setup](./docs/setup.md#use-the-native-desktop-app)

Paired phones have been tested with DSH Web on macOS and Debian 12 (x86_64 and ARM64), and with the official native Desktop app on Apple Silicon macOS. Windows has launch instructions and is pending end-to-end verification.

You can also add the [DSH Discover index](https://raw.githubusercontent.com/Vanlee0129/dsh-connect/main/market/index.json) under **Custom plugin indexes**, or download the [beta package](https://github.com/Vanlee0129/dsh-connect/releases/tag/v0.3.0-beta.5).

## Connect your phone

1. Choose an HTTPS address your phone can reach and start DSH Web or Desktop with that address. [Connection options](./docs/setup.md#choose-a-connection) · [Self-host a relay](./docs/self-hosted-relay.md)
2. Open **DSH Connect** in the local Web or native Desktop sidebar. Select **Generate QR code** and scan it with your phone, or use **Copy link**.
3. On your phone, select **Request access**. Check that both screens show the same six digits, then select **Approve device** on the computer. The phone opens DSH Web.

The illustrations show a test pairing. Your QR code and link are valid for five minutes and can be claimed by one device.

## Project credits

DSH Connect is an independent, MIT-licensed plugin for DeepSeek Harness. T3 Connect inspired the remote access experience and informed how the connector checks readiness and retries. [T3 Connect](https://t3.codes/docs/remote-access) · [Source attribution](./NOTICE) · [License](./LICENSE)
