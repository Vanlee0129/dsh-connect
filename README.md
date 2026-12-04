# DSH Connect

用手机远程打开自己电脑或 NAS 上的 DeepSeek Harness。手机浏览器扫码，电脑核对六位确认码，确认后手机进入 DSH 原生 Web 界面。适合远程查看会话、发消息和处理审批。

DSH Connect 将 T3 Connect 的出站隧道、连接状态检查和退避重启移植到 DSH 插件。浏览器流量走你自己的 Cloudflare Tunnel，DSH 保持监听回环地址。 [代码来源](./NOTICE) · [T3 Connect 架构](https://github.com/pingdotgg/t3code/blob/0ccc538df5376d612b7294485a6ee224c2870855/docs/internals/06_t3-connect.md)

## 安装

环境为 Node.js 24.9 或以上、DSH `0.2.2-rc.5` 和 pnpm。插件市场中的 **Custom plugin indexes** 可以添加这个索引。

```text
https://raw.githubusercontent.com/Vanlee0129/dsh-connect/main/market/index.json
```

也可以直接从 GitHub 安装。

```sh
dsh plugin --profile web add github:Vanlee0129/dsh-connect#v0.3.0-beta.1
```

[GitHub Releases](https://github.com/Vanlee0129/dsh-connect/releases) 同时提供 `.tgz` 安装包。升级旧包时，用 `dsh plugin --profile web remove dsh-connect-nas` 卸载旧版本，再安装新版并重启 DSH。

## 设置你自己的隧道

1. 在 Cloudflare 创建 remotely managed Tunnel。添加公开主机名，例如 `dsh.example.com`，把 HTTP 源站设为 `http://127.0.0.1:3080`。保留原始 HTTP Host，并启用 HTTPS 和 WebSocket。 [Cloudflare Tunnel 设置](https://developers.cloudflare.com/tunnel/get-started/)
2. 在运行 DSH 的设备上安装 `cloudflared` 2025.4.0 或以上。把 Cloudflare 提供的 tunnel token 存到本机权限为 `0600` 的文件。服务器和 DSH 并行部署时，`cloudflared` 与 DSH 使用同一个网络命名空间。 [Cloudflare 令牌文件](https://developers.cloudflare.com/tunnel/reference/run-parameters/#token-file)
3. 在同一台设备运行以下命令。`DSH_CONNECT_CLOUDFLARED` 可指定已安装的 `cloudflared` 路径。由系统服务启动 `cloudflared` 时，省略 `DSH_CONNECT_TUNNEL_TOKEN_FILE` 和该路径配置，DSH 复用现有隧道。

```sh
export DSH_CONNECT_URL=https://dsh.example.com
export DSH_CONNECT_TUNNEL_TOKEN_FILE=/absolute/path/cloudflared-token
dsh web --host 127.0.0.1 --port 3080 --trusted-host dsh.example.com --no-open
```

电脑浏览器使用 DSH 打印的本机启动地址登录，保留原端口。手机端使用 Cloudflare HTTPS。团队部署可以为整个 `dsh.example.com` 启用 Cloudflare Access 来限制访问身份。 [DSH 反向代理配置](https://deepseek-harness.github.io/deepseek-harness/en/guide/public-deployments)

## 从手机连接

1. 在电脑上的 DSH 侧栏打开 **DSH Connect**，点击 **生成配对二维码**。二维码五分钟有效，可被一台设备领取。
2. 手机扫码，点击 **连接这台设备**。核对手机和电脑显示的六位码，再在电脑上点击 **批准设备**。不认识的设备可以取消配对并重新生成二维码。
3. 手机随后打开同一台 DSH 的 Web 界面。浏览器登录有效期和工具权限沿用 DSH。已登录的手机遵循 DSH 的会话管理策略，取消配对只作用于未兑换的链接。

NAS 上的本机管理界面可以用 `ssh -N -L 3080:127.0.0.1:3080 nas-host` 打开。Tunnels 的边缘连接及经过 Cloudflare 的流量遵循 Cloudflare 的信任模型。仅把配对权限授予可以操作这台 DSH 的人员。

## 开发

```sh
npm ci
npm test
npm pack
```

这是测试版。核心配对流程在真实 DSH 和本地 HTTPS 入口测试，Cloudflare 部署需要你自己的主机名和隧道配置。
