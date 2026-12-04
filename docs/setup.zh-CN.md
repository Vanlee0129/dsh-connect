# 部署 DSH Connect

[返回 README](../README.zh-CN.md) · [English](./setup.md)

## 安装或升级

DSH Web 用户安装到 `web` profile，官方原生桌面端用户安装到 `desktop` profile。 [Web 安装方法](../README.zh-CN.md#安装) · [原生桌面端配置](#使用原生桌面应用)

升级旧版时，先执行 `dsh plugin --profile web remove dsh-connect-nas`，安装新版后重启 DSH。

## 选择连接方案

DSH Connect 需要一个手机能访问的 HTTPS 地址，可以是公网地址，也可以是私网地址。Cloudflare 是可选项。

| 连接方案 | 所需条件 | 谁负责运行 |
| --- | --- | --- |
| [Cloudflare Tunnel](#cloudflare-tunnel) | Cloudflare 主机名和命名隧道 | 提供令牌文件后由 DSH Connect 管理，也可以复用正在运行的 `cloudflared` |
| [自建 VPS 中继](./self-hosted-relay.zh-CN.md) | 公网 VPS、域名、Caddy，以及从 DSH 宿主机发起的 OpenSSH 隧道 | 你自己的 VPS 和 SSH 客户端或服务。DSH 宿主机可以位于 NAT 后面 |
| [已有 HTTPS 反代](#已有-https-反代) | 手机能访问的 HTTPS 地址，公网和私网均可 | 你已有的代理或私有网络 |

`DSH_CONNECT_URL` 填类似 `https://dsh.example.com` 的根地址。代理需要保留原始 HTTP `Host` 请求头，把请求和 WebSocket 升级转发给 `127.0.0.1:3080` 上的 DSH。连接到 DSH 的最后一跳走回环地址。使用 DSH Web 时，`--trusted-host` 填手机浏览器访问的主机名。原生应用按下方的 Desktop 说明启动。当前配对入口使用站点根路径。 [DSH 反向代理配置](https://deepseek-harness.github.io/deepseek-harness/en/guide/public-deployments)

## 使用原生桌面应用

1. 先打开官方 DSH Desktop `0.2.2-rc.5` 一次，让它初始化 profile，再完全退出应用。使用 Desktop 附带的 `dsh` 命令，可在应用菜单中通过 **Manage dsh Command** 将它加入命令行。 [DSH Desktop 的 profile 说明](https://github.com/deepseek-ai/deepseek-harness/tree/dsh-v0.2.2-rc.5/apps/desktop)

   ```sh
   dsh plugin --profile desktop add -w github:Vanlee0129/dsh-connect#v0.3.0-beta.5
   ```

2. 在**启动应用的进程环境**中设置 HTTPS 地址。用启动应用的终端设置变量。DSH Desktop 会拒绝写在 `.env` 中的网络启动配置。

   macOS 上如果应用装在其他目录，替换下面的路径。

   ```sh
   DSH_CONNECT_URL=https://dsh.example.com "/Applications/DeepSeek Harness.app/Contents/MacOS/DeepSeek Harness"
   ```

   Windows 上把下面的路径换成实际安装位置。

   ```powershell
   $env:DSH_CONNECT_URL = 'https://dsh.example.com'
   & 'C:\path\to\DeepSeek Harness.exe'
   ```

3. 让 HTTPS 代理或中继转发到 `127.0.0.1:3080`，然后从原生侧栏的 **DSH Connect** 批准设备。设置 URL 后，插件会固定 Desktop 自带 Host 的本机端口，并加入 HTTPS 可信主机名。手机接入的是现有 Desktop Host。如果 3080 已被占用，可在同一个启动环境里设置 `DSH_CONNECT_DESKTOP_PORT`，并同步修改中继目标端口。

如需让插件管理 Cloudflare Tunnel，在启动 Desktop 前也要把令牌文件的绝对路径填入 `DSH_CONNECT_TUNNEL_TOKEN_FILE`。使用已有代理、自建中继或系统管理的 `cloudflared` 时，填 HTTPS 地址即可。

## Cloudflare Tunnel

1. 在 Cloudflare 创建远程管理的 Tunnel。为 `dsh.example.com` 之类的公网主机名配置源站 `http://127.0.0.1:3080`，保留原始 HTTP Host 请求头，并启用 HTTPS 和 WebSocket。 [Cloudflare Tunnel 设置](https://developers.cloudflare.com/tunnel/get-started/)
2. 在 DSH 宿主机上安装 `cloudflared` 2025.4.0 或以上。把隧道令牌保存到本机文件，权限设为 `0600`。如果用容器运行，让连接器和 DSH 共享网络命名空间，使连接器能访问回环源站。 [Cloudflare 令牌文件选项](https://developers.cloudflare.com/tunnel/reference/run-parameters/#token-file)
3. 在宿主机上启动 DSH Web，或参照[原生桌面端启动说明](#使用原生桌面应用)。

```sh
export DSH_CONNECT_URL=https://dsh.example.com
export DSH_CONNECT_TUNNEL_TOKEN_FILE=/absolute/path/cloudflared-token
dsh web --host 127.0.0.1 --port 3080 --trusted-host dsh.example.com --no-open
```

可以用 `DSH_CONNECT_CLOUDFLARED` 指定连接器程序路径。如果系统服务已经在运行隧道，省略 `DSH_CONNECT_TUNNEL_TOKEN_FILE` 和 `DSH_CONNECT_CLOUDFLARED`，保留 `DSH_CONNECT_URL`。

你可以为整个主机名启用 Cloudflare Access。启用后，用户需要先通过 Cloudflare 的访问校验，再在 DSH Connect 中批准设备。

## 已有 HTTPS 反代

例如，可以在 DSH 宿主机上让 Caddy 把 HTTPS 域名转发到 DSH 的本机端口。对这个 HTTP 上游，Caddy 会保留 `Host`，并处理 WebSocket 升级。 [Caddy 反向代理文档](https://caddyserver.com/docs/caddyfile/directives/reverse_proxy)

```caddyfile
dsh.example.com {
    reverse_proxy 127.0.0.1:3080
}
```

把 URL 改成你的 HTTPS 地址，然后以外部代理模式启动 DSH。如果代理也在容器中运行，需要与 DSH 共享网络命名空间，才能访问同一个回环地址。

```sh
unset DSH_CONNECT_TUNNEL_TOKEN_FILE DSH_CONNECT_CLOUDFLARED
export DSH_CONNECT_URL=https://dsh.example.com
dsh web --host 127.0.0.1 --port 3080 --trusted-host dsh.example.com --no-open
```

私网访问也可以考虑用 Tailscale Serve 为本机监听端口提供 HTTPS。把 Serve 显示的根地址填入 `DSH_CONNECT_URL`，将其主机名填入 `--trusted-host`，手机连接同一个 tailnet。这个选项走通用 HTTPS 入口，尚未在实际 tailnet 上验证。 [Tailscale Serve 文档](https://tailscale.com/docs/features/tailscale-serve)

## 打开本机控制面板

在电脑上打开 DSH 打印的本机登录地址，保留原端口。如果 DSH 在 NAS 上运行，先建立 SSH 端口转发，再在电脑上打开同一个本机地址。

```sh
ssh -N -L 3080:127.0.0.1:3080 nas-host
```

在本机面板生成二维码并批准设备，手机随后打开已配置的 HTTPS 地址。只给获准使用该 DSH 实例的人分配配对权限。

## 关于配对

- 配对链接五分钟有效。如果链接过期或两端的确认码不同，取消请求并重新生成链接。
- 电脑端配对面板跟随 DSH 的语言设置，手机配对页跟随手机浏览器的首选语言。其他语言默认显示英文。
- 电脑端配对面板继承 DSH 当前的外观和字体设置。独立的手机配对页使用 DSH 的默认浅色和深色配色，并跟随手机的系统外观。 [DSH Web UI 样式规范](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/web-styling.md)
- 登录会话和工具权限由 DSH 管理。取消配对会使尚未兑换的链接失效。已登录的手机遵循 DSH 的会话策略。

## 开发

```sh
npm ci
npm run typecheck
npm run build
npm test
npm pack
```

在 `src/` 中编辑 TypeScript 源码，提交前运行构建。仓库包含生成的 `dist/`，因此从 GitHub 或 Discover 安装时，DSH 宿主机可以直接加载插件。
