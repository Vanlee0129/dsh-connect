# 自建 DSH Connect 中继

[连接方案](./setup.zh-CN.md#选择连接方案) · [English](./self-hosted-relay.md)

在有公网的 VPS 上运行 Caddy 和 OpenSSH，由电脑或 NAS 主动向 VPS 建立出站 SSH 连接。即使 DSH 宿主机处在 NAT 或运营商 CGNAT 后面，也无需在宿主机的路由器上配置入站端口转发。把一个域名指向 VPS 即可。

```mermaid
flowchart LR
    phone["手机浏览器"] -->|HTTPS 和 WebSocket| caddy["VPS 上的 Caddy"]
    subgraph vps["公网 VPS"]
        caddy --> forward["OpenSSH · 127.0.0.1:13080"]
    end
    subgraph nas["电脑或 NAS"]
        ssh["OpenSSH 客户端"] --> dsh["DSH · 127.0.0.1:3080"]
    end
    forward -->|通过 SSH 转发流量| ssh
    ssh -.->|主动发起连接| forward
```

## 1. 配置 VPS

把 `dsh.example.com` 的 DNS 记录指向 VPS。在 VPS 上开放 Caddy 和证书签发所需的 TCP 80、443，以及 DSH 宿主机连接的 SSH 端口。`13080` 只在 VPS 本机监听。 [Caddy 自动 HTTPS 文档](https://caddyserver.com/docs/automatic-https)

在 VPS 上创建专用用户 `dshrelay`。在 DSH 宿主机上，以将来运行隧道的用户身份生成专用 SSH 密钥，只把公钥加入 VPS 专用用户的 `~/.ssh/authorized_keys`。

```sh
ssh-keygen -t ed25519 -f ~/.ssh/dsh-connect-relay -C dsh-connect-relay
```

在 VPS 的 `sshd_config` 末尾加入下面的专用用户配置。这会把 TCP 转发限制在一个回环端口，并禁用 Shell 和子系统会话。先用 `sudo sshd -t` 校验配置，再按系统的服务名称重载 SSH。 [OpenSSH 服务端配置](https://man.openbsd.org/sshd_config)

```sshconfig
Match User dshrelay
    AuthenticationMethods publickey
    AllowTcpForwarding remote
    AllowStreamLocalForwarding no
    GatewayPorts no
    PermitListen 127.0.0.1:13080
    MaxSessions 0
```

在 VPS 的 Caddyfile 中加入下面的站点，把域名替换为你自己的，再校验并重载 Caddy。Caddy 负责 HTTPS，并通过同一条 SSH 隧道转发 WebSocket。VPS 的管理者可以接触 Caddy 解密后的流量。 [Caddy 反向代理文档](https://caddyserver.com/docs/caddyfile/directives/reverse_proxy)

```caddyfile
dsh.example.com {
    reverse_proxy 127.0.0.1:13080
}
```

如果 Caddy 作为 systemd 服务安装，且使用标准的 Caddyfile 路径，在 VPS 上运行以下命令。

```sh
sudo caddy validate --config /etc/caddy/Caddyfile
sudo systemctl reload caddy
```

## 2. 启动 DSH 和出站隧道

在电脑或 NAS 上启动 DSH，让它监听回环地址。主机名与 Caddy 中配置的域名保持一致。如果使用原生桌面应用，按[桌面启动说明](./setup.zh-CN.md#使用原生桌面应用)启动，再配置下文的 SSH 隧道。

```sh
unset DSH_CONNECT_TUNNEL_TOKEN_FILE DSH_CONNECT_CLOUDFLARED
export DSH_CONNECT_URL=https://dsh.example.com
dsh web --host 127.0.0.1 --port 3080 --trusted-host dsh.example.com --no-open
```

通过 VPS 控制台等可信渠道核对 SSH 主机密钥，然后加入 DSH 宿主机用户的 `~/.ssh/known_hosts`。在同一用户的 `~/.ssh/config` 中加入下列配置。若 VPS 的 SSH 使用非默认端口，补上 `Port`。最后一行将 VPS 的回环端口 `13080` 转发到电脑或 NAS 的 DSH 回环端口。 [OpenSSH 反向端口转发](https://man.openbsd.org/ssh#R)

```sshconfig
Host dsh-connect-relay
    HostName dsh.example.com
    User dshrelay
    IdentityFile ~/.ssh/dsh-connect-relay
    IdentitiesOnly yes
    StrictHostKeyChecking yes
    BatchMode yes
    ExitOnForwardFailure yes
    ServerAliveInterval 30
    ServerAliveCountMax 3
    RemoteForward 127.0.0.1:13080 127.0.0.1:3080
```

在 DSH 宿主机另开一个终端，启动隧道。如果专用密钥带口令，先把它加入 SSH agent。

```sh
ssh -NT dsh-connect-relay
```

SSH 进程需要保持运行。在使用 systemd 的 Linux 上，可以把下面的示例保存为 `/etc/systemd/system/dsh-connect-relay.service`。把 `User` 改为刚才配置 SSH 的宿主机用户，并确保服务能在无需交互的情况下使用该专用密钥。启动服务前先关闭前台隧道，让服务能绑定 VPS 的转发端口。

```ini
[Unit]
Description=DSH Connect relay
Wants=network-online.target
After=network-online.target

[Service]
User=your-dsh-user
ExecStart=/usr/bin/ssh -NT dsh-connect-relay
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
```

```sh
sudo systemctl daemon-reload
sudo systemctl enable --now dsh-connect-relay.service
```

## 3. 验证并配对

```sh
curl --fail --silent --show-error --output /dev/null https://dsh.example.com/dsh-connect/pair
```

命令成功表示公网配对页已经能连到 DSH。在原生 Desktop 侧栏或[本机 Web 控制面板](./setup.zh-CN.md#打开本机控制面板)生成二维码并批准设备。手机获批后会自动打开 VPS 上的 HTTPS 地址。

- **502** 通常表示隧道或 DSH 已断开。检查 SSH 进程、VPS 的 `127.0.0.1:13080`，以及 DSH 宿主机的 `127.0.0.1:3080`。
- **配对页返回 403** 时，核对浏览器使用的主机名、`--trusted-host` 和 `DSH_CONNECT_URL` 是否一致，并检查代理有没有改写原始 `Host`。
- **配对页能打开但 DSH Web 加载卡住** 时，检查路径上的代理是否允许 WebSocket 升级。

Caddy 和 OpenSSH 的转发链路已使用真实 DSH、本地回环端口和测试 TLS 证书验证。公网 DNS、证书和 VPS 防火墙需要按实际部署配置。
