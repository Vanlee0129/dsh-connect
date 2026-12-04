<p align="center">
  <img src="./docs/images/logo.png" width="72" height="72" alt="DSH Connect 标志">
</p>

<h1 align="center">DSH Connect</h1>

<p align="center">用手机连接电脑或 NAS 上运行的 DeepSeek Harness。</p>

<p align="center">
  <a href="#安装"><strong>安装</strong></a> ·
  <a href="./docs/setup.zh-CN.md">部署指南</a> ·
  <a href="https://github.com/Vanlee0129/dsh-connect/releases">版本发布</a> ·
  <a href="./README.md">English</a>
</p>

<p align="center">灵感来自 <a href="https://t3.codes/docs/remote-access">T3 Connect</a>。</p>

![DSH Connect 的电脑端和手机端在批准连接前显示同一组六位确认码](./docs/images/connect-zh-CN.webp)

## 用手机接着处理

- **继续同一个会话。** DeepSeek Harness 在宿主机上继续运行，你可以在手机的 DSH Web 界面查看回复、发消息和处理工具审批。
- **配对一次即可使用。** 扫一次性二维码或打开链接，核对六位码，在电脑上批准。手机浏览器会打开 DSH，并沿用 DSH 的会话机制。
- **自行选择 HTTPS 入口。** 可以用 Cloudflare Tunnel、已有 HTTPS 反代，或用 Caddy 和 OpenSSH 在 VPS 上自建中继。DSH 保持监听回环地址。

## 安装

DSH Web 需要 DSH `0.2.2-rc.5`、Node.js 24.9 或以上，以及 pnpm。

```sh
dsh plugin --profile web add github:Vanlee0129/dsh-connect#v0.3.0-beta.5
```

使用官方 DSH Desktop 时，通过桌面应用附带的 `dsh` 命令安装到 `desktop` profile。 [原生桌面端配置](./docs/setup.zh-CN.md#使用原生桌面应用)

已在 macOS 和 Debian 12（x86_64、ARM64）的 DSH Web，以及 Apple Silicon macOS 的官方原生 Desktop 上验证手机配对。Windows 提供启动说明，端到端验证待补充。

也可以在 **Custom plugin indexes** 中添加 [DSH Discover 索引](https://raw.githubusercontent.com/Vanlee0129/dsh-connect/main/market/index.json)，或下载 [测试版安装包](https://github.com/Vanlee0129/dsh-connect/releases/tag/v0.3.0-beta.5)。

## 连接手机

1. 配置一个手机能访问的 HTTPS 地址，用该地址启动 DSH Web 或 Desktop。 [连接方案](./docs/setup.zh-CN.md#选择连接方案) · [自建中继](./docs/self-hosted-relay.zh-CN.md)
2. 在本机 Web 界面或原生桌面应用的侧栏打开 **DSH Connect**。点击 **生成二维码** 后用手机扫码，也可以点 **复制链接**。
3. 在手机上点 **请求连接**。核对两端的六位码后，在电脑上点 **批准设备**。手机会打开 DSH Web。

配图来自测试配对。二维码和链接五分钟有效，可由一台设备领取。

## 致谢

DSH Connect 是采用 MIT 许可证的独立 DeepSeek Harness 插件。远程访问体验的灵感来自 T3 Connect，隧道就绪检测与重试也参考了该项目。 [T3 Connect](https://t3.codes/docs/remote-access) · [代码来源](./NOTICE) · [许可证](./LICENSE)
