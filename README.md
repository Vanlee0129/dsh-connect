# DSH Connect

**[English](./README.md)** · [简体中文](./README.zh-CN.md)

Open the DeepSeek Harness running on your computer or NAS from your phone. Scan a QR code, confirm the same six-digit code on both screens, and approve the phone from your computer. Your phone opens the standard DSH Web interface, where you can view conversations, send messages, and handle approvals.

| On your computer · Approve the device | On your phone · Check the code |
| :---: | :---: |
| <img src="./docs/images/desktop-approval.png" width="400" alt="DSH Connect desktop dialog showing the six-digit code and Approve device button"> | <img src="./docs/images/phone-pairing.png" width="300" alt="DSH Connect phone page showing the same six-digit code while waiting for approval"> |

_Screenshots from a test pairing. The current plugin interface uses Simplified Chinese._

## How the connection works

The phone connects over HTTPS through your own Cloudflare Tunnel. DSH can stay bound to the loopback interface on the host.

```mermaid
flowchart LR
    phone["Phone browser"] -->|HTTPS| edge["Cloudflare"]
    connector["cloudflared on host"] -->|Outbound tunnel| edge
    connector --> dsh["DSH Web · 127.0.0.1:3080"]
    desktop["Desktop browser"] -->|Pair and approve locally| dsh
```

DSH Connect adapts T3 Connect's outbound tunnel design, readiness checks, and restart backoff. [Source and license credits](./NOTICE) · [T3 Connect architecture](https://github.com/pingdotgg/t3code/blob/0ccc538df5376d612b7294485a6ee224c2870855/docs/internals/06_t3-connect.md)

## Install

You need Node.js 24.9 or later, DSH `0.2.2-rc.5`, and pnpm. In DSH Discover, add this URL under **Custom plugin indexes**, then install **DSH Connect**.

```text
https://raw.githubusercontent.com/Vanlee0129/dsh-connect/main/market/index.json
```

You can also install the beta directly from GitHub.

```sh
dsh plugin --profile web add github:Vanlee0129/dsh-connect#v0.3.0-beta.1
```

A `.tgz` package is also available. To upgrade an older installation, run `dsh plugin --profile web remove dsh-connect-nas`, install the new version, and restart DSH. [GitHub Releases](https://github.com/Vanlee0129/dsh-connect/releases)

## Set up your tunnel

1. Create a remotely managed Cloudflare Tunnel. Route a public hostname such as `dsh.example.com` to `http://127.0.0.1:3080`. Preserve the original HTTP Host header and enable HTTPS and WebSocket support. [Cloudflare Tunnel setup](https://developers.cloudflare.com/tunnel/get-started/)
2. Install `cloudflared` 2025.4.0 or later on the DSH host. Save the Cloudflare tunnel token to a local file with permissions set to `0600`. If you run DSH and the connector in containers, put them in the same network namespace so the connector can reach the loopback origin. [Cloudflare token file option](https://developers.cloudflare.com/tunnel/reference/run-parameters/#token-file)
3. Start DSH on that host.

```sh
export DSH_CONNECT_URL=https://dsh.example.com
export DSH_CONNECT_TUNNEL_TOKEN_FILE=/absolute/path/cloudflared-token
dsh web --host 127.0.0.1 --port 3080 --trusted-host dsh.example.com --no-open
```

Set `DSH_CONNECT_CLOUDFLARED` if you need to specify the path to the connector binary. If a system service already runs the tunnel, omit both `DSH_CONNECT_TUNNEL_TOKEN_FILE` and `DSH_CONNECT_CLOUDFLARED`.

On your computer, open the local sign-in URL printed by DSH, including its original port. If DSH runs on a NAS, forward that port first with `ssh -N -L 3080:127.0.0.1:3080 nas-host`. The phone connects to the Cloudflare HTTPS hostname. For a team deployment, you can apply Cloudflare Access to the whole hostname. [DSH reverse proxy guide](https://deepseek-harness.github.io/deepseek-harness/en/guide/public-deployments)

## Pair your phone

```mermaid
flowchart LR
    qr["Computer generates a QR code"] --> scan["Phone scans and requests access"]
    scan --> compare["Check the six digits on both screens"]
    compare --> approve["Approve on the computer"]
    approve --> open["Phone opens DSH Web"]
```

1. On your computer, open **DSH Connect** in the DSH sidebar and click **生成配对二维码** (Generate pairing QR code). Each code is valid for five minutes and can be claimed by one device.
2. Scan the QR code with your phone and tap **连接这台设备** (Connect this device). Check that both screens show the same six digits, then click **批准设备** (Approve device) on your computer. If you do not recognize the request, cancel it and generate a new code.
3. After approval, the phone opens the same DSH Web instance. DSH manages the signed-in session, its duration, and tool permissions. Canceling a pairing invalidates its unused link.

Traffic passes through Cloudflare and follows its trust model. Grant pairing access to people authorized to use your DSH instance.

## Develop

```sh
npm ci
npm test
npm pack
```

This is a beta. The pairing flow was tested with DSH and a local HTTPS endpoint. Deploying through Cloudflare requires your own hostname and tunnel.

[MIT License](./LICENSE)
