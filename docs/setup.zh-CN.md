# 部署 DSH Connect

[返回 README](../README.zh-CN.md) · [English](./setup.md)

## 安装或升级

把 DSH Connect 安装到 DSH 的 Web profile。 [安装方法](../README.zh-CN.md#安装)

升级旧版时，先执行 `dsh plugin --profile web remove dsh-connect-nas`，安装新版后重启 DSH。

## 配置 Cloudflare

1. 在 Cloudflare 创建远程管理的 Tunnel。为 `dsh.example.com` 之类的公网主机名配置源站 `http://127.0.0.1:3080`，保留原始 HTTP Host 请求头，并启用 HTTPS 和 WebSocket。 [Cloudflare Tunnel 设置](https://developers.cloudflare.com/tunnel/get-started/)
2. 在 DSH 宿主机上安装 `cloudflared` 2025.4.0 或以上。把隧道令牌保存到本机文件，权限设为 `0600`。如果用容器运行，让连接器和 DSH 共享网络命名空间，使连接器能访问回环源站。 [Cloudflare 令牌文件选项](https://developers.cloudflare.com/tunnel/reference/run-parameters/#token-file)
3. 在宿主机上启动 DSH。

```sh
export DSH_CONNECT_URL=https://dsh.example.com
export DSH_CONNECT_TUNNEL_TOKEN_FILE=/absolute/path/cloudflared-token
dsh web --host 127.0.0.1 --port 3080 --trusted-host dsh.example.com --no-open
```

可以用 `DSH_CONNECT_CLOUDFLARED` 指定连接器程序路径。如果系统服务已经在运行隧道，省略 `DSH_CONNECT_TUNNEL_TOKEN_FILE` 和 `DSH_CONNECT_CLOUDFLARED`，保留 `DSH_CONNECT_URL`。

## 打开本机控制面板

在电脑上打开 DSH 打印的本机登录地址，保留原端口。如果 DSH 在 NAS 上运行，先建立 SSH 端口转发，再在电脑上打开同一个本机地址。

```sh
ssh -N -L 3080:127.0.0.1:3080 nas-host
```

```mermaid
flowchart LR
    phone["手机浏览器"] -->|HTTPS| edge["Cloudflare"]
    connector["宿主机上的 cloudflared"] -->|出站隧道| edge
    connector --> dsh["DSH Web · 127.0.0.1:3080"]
    desktop["电脑浏览器"] -->|在本机配对和批准| dsh
```

手机访问 Cloudflare 的 HTTPS 主机名。流量经过 Cloudflare，并遵循其信任模型。团队部署可以为整个主机名启用 Cloudflare Access。只给获准使用该 DSH 实例的人分配配对权限。 [DSH 反向代理配置](https://deepseek-harness.github.io/deepseek-harness/en/guide/public-deployments)

## 关于配对

- 配对链接五分钟有效。如果链接过期或两端的确认码不同，取消请求并重新生成链接。
- 电脑端配对面板跟随 DSH 的语言设置，手机配对页跟随手机浏览器的首选语言。其他语言默认显示英文。
- 电脑端配对面板继承 DSH 当前的外观和字体设置。独立的手机配对页使用 DSH 的默认浅色和深色配色，并跟随手机的系统外观。 [DSH Web UI 样式规范](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/web-styling.md)
- 登录会话和工具权限由 DSH 管理。取消配对会使尚未兑换的链接失效。已登录的手机遵循 DSH 的会话策略。

测试版的配对流程在 DSH 和本地 HTTPS 入口验证过。通过 Cloudflare 部署时，需要配置你自己的主机名和隧道。

## 开发

```sh
npm ci
npm run typecheck
npm run build
npm test
npm pack
```

在 `src/` 中编辑 TypeScript 源码，提交前运行构建。仓库包含生成的 `dist/`，因此从 GitHub 或 Discover 安装时，DSH 宿主机可以直接加载插件。
