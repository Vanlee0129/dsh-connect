# DSH Connect

[English](./README.md) · **[简体中文](./README.zh-CN.md)**

用手机打开运行在电脑或 NAS 上的 DeepSeek Harness。扫码后，在电脑和手机上核对同一组六位确认码，再从电脑批准设备。配对后，手机进入 DSH 原生 Web 界面，可以查看会话、发消息和处理审批。

| 电脑端 · 批准设备 | 手机端 · 核对确认码 |
| :---: | :---: |
| <img src="./docs/images/desktop-approval.png" width="400" alt="电脑上的 DSH Connect 配对面板显示六位确认码和批准设备按钮"> | <img src="./docs/images/phone-pairing.png" width="300" alt="手机上的 DSH Connect 页面显示同一组六位确认码，等待电脑批准"> |

_截图来自一次测试配对。当前插件界面为简体中文。_

## 连接原理

手机通过你自己的 Cloudflare Tunnel 发起 HTTPS 连接。DSH 可以继续监听宿主机的回环地址。

```mermaid
flowchart LR
    phone["手机浏览器"] -->|HTTPS| edge["Cloudflare"]
    connector["宿主机上的 cloudflared"] -->|出站隧道| edge
    connector --> dsh["DSH Web · 127.0.0.1:3080"]
    desktop["电脑浏览器"] -->|在本机配对和批准| dsh
```

DSH Connect 沿用了 T3 Connect 的出站隧道设计、连接状态检查和退避重启机制。 [代码来源与许可](./NOTICE) · [T3 Connect 架构](https://github.com/pingdotgg/t3code/blob/0ccc538df5376d612b7294485a6ee224c2870855/docs/internals/06_t3-connect.md)

## 安装

需要 Node.js 24.9 或以上、DSH `0.2.2-rc.5` 和 pnpm。在 DSH 插件市场（Discover）的 **Custom plugin indexes** 中添加下面的地址，再安装 **DSH Connect**。

```text
https://raw.githubusercontent.com/Vanlee0129/dsh-connect/main/market/index.json
```

也可以直接从 GitHub 安装测试版。

```sh
dsh plugin --profile web add github:Vanlee0129/dsh-connect#v0.3.0-beta.1
```

发布页也提供 `.tgz` 安装包。升级旧版时，先运行 `dsh plugin --profile web remove dsh-connect-nas`，安装新版后重启 DSH。 [GitHub Releases](https://github.com/Vanlee0129/dsh-connect/releases)

## 配置隧道

1. 在 Cloudflare 创建远程管理的 Tunnel。为 `dsh.example.com` 之类的公开主机名配置源站 `http://127.0.0.1:3080`，保留原始 HTTP Host 请求头，并启用 HTTPS 和 WebSocket。 [Cloudflare Tunnel 设置](https://developers.cloudflare.com/tunnel/get-started/)
2. 在 DSH 宿主机上安装 `cloudflared` 2025.4.0 或以上。将 Cloudflare 的隧道令牌保存在本机文件中，文件权限设为 `0600`。如果 DSH 和连接器运行在容器中，将两者放在同一网络命名空间，让连接器能访问回环地址上的源站。 [Cloudflare 令牌文件选项](https://developers.cloudflare.com/tunnel/reference/run-parameters/#token-file)
3. 在宿主机上启动 DSH。

```sh
export DSH_CONNECT_URL=https://dsh.example.com
export DSH_CONNECT_TUNNEL_TOKEN_FILE=/absolute/path/cloudflared-token
dsh web --host 127.0.0.1 --port 3080 --trusted-host dsh.example.com --no-open
```

可以用 `DSH_CONNECT_CLOUDFLARED` 指定连接器程序的路径。如果隧道已经由系统服务管理，省略 `DSH_CONNECT_TUNNEL_TOKEN_FILE` 和 `DSH_CONNECT_CLOUDFLARED` 即可。

在电脑浏览器中打开 DSH 打印的本机登录地址，保留原端口。若 DSH 运行在 NAS 上，先用 `ssh -N -L 3080:127.0.0.1:3080 nas-host` 转发该端口。手机使用 Cloudflare 的 HTTPS 主机名。团队部署时，可以为整个主机名启用 Cloudflare Access。 [DSH 反向代理配置](https://deepseek-harness.github.io/deepseek-harness/en/guide/public-deployments)

## 配对手机

```mermaid
flowchart LR
    qr["电脑生成二维码"] --> scan["手机扫码并发起连接"]
    scan --> compare["核对两端的六位确认码"]
    compare --> approve["在电脑上批准设备"]
    approve --> open["手机打开 DSH Web"]
```

1. 在电脑的 DSH 侧栏打开 **DSH Connect**，点击 **生成配对二维码**。二维码五分钟有效，可被一台设备领取。
2. 手机扫码后点击 **连接这台设备**。核对两端显示的六位数字，再从电脑点击 **批准设备**。遇到陌生的配对请求，取消后重新生成二维码。
3. 批准后，手机打开同一台 DSH 的 Web 界面。登录会话、有效期和工具权限由 DSH 管理。取消配对会使尚未兑换的链接失效。

流量经过 Cloudflare，并遵循其信任模型。只给获准使用该 DSH 实例的人分配配对权限。

## 开发

```sh
npm ci
npm test
npm pack
```

这是测试版。配对流程已在 DSH 和本地 HTTPS 入口测试。通过 Cloudflare 部署时，需要你自己的主机名和隧道。

[MIT 许可证](./LICENSE)
