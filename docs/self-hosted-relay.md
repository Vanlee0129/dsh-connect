# Self-host a DSH Connect relay

[Connection options](./setup.md#choose-a-connection) · [简体中文](./self-hosted-relay.zh-CN.md)

Run Caddy and OpenSSH on a public VPS. Your computer or NAS opens an outbound SSH connection to the VPS, so the DSH host can stay behind NAT or CGNAT without router port forwarding. One DNS name points to the VPS.

```mermaid
flowchart LR
    phone["Phone browser"] -->|HTTPS and WebSocket| caddy["Caddy on VPS"]
    subgraph vps["Public VPS"]
        caddy --> forward["OpenSSH · 127.0.0.1:13080"]
    end
    subgraph nas["Computer or NAS"]
        ssh["OpenSSH client"] --> dsh["DSH · 127.0.0.1:3080"]
    end
    forward -->|Traffic over SSH| ssh
    ssh -.->|Initiates the connection| forward
```

## 1. Configure the VPS

Point the DNS record for `dsh.example.com` at the VPS. Allow inbound TCP 80 and 443 for Caddy and its certificate setup, plus the SSH port used by the DSH host. Keep `13080` local to the VPS. [Caddy automatic HTTPS](https://caddyserver.com/docs/automatic-https)

Create a dedicated account named `dshrelay`. Generate a dedicated SSH key on the DSH host under the account that will run the tunnel. Add only its public key to the VPS account's `~/.ssh/authorized_keys`.

```sh
ssh-keygen -t ed25519 -f ~/.ssh/dsh-connect-relay -C dsh-connect-relay
```

On the VPS, append a block for the dedicated account to `sshd_config`. This permits a TCP forward on one loopback port and disables shell and subsystem sessions. Run `sudo sshd -t` to validate the configuration and reload the SSH service using your distribution's service name. [OpenSSH server configuration](https://man.openbsd.org/sshd_config)

```sshconfig
Match User dshrelay
    AuthenticationMethods publickey
    AllowTcpForwarding remote
    AllowStreamLocalForwarding no
    GatewayPorts no
    PermitListen 127.0.0.1:13080
    MaxSessions 0
```

Add the site to your Caddyfile on the VPS, then validate and reload Caddy. Replace `dsh.example.com` with your DNS name. Caddy terminates HTTPS and forwards WebSocket upgrades over the same SSH tunnel. The VPS operator can access the traffic Caddy terminates. [Caddy reverse proxy documentation](https://caddyserver.com/docs/caddyfile/directives/reverse_proxy)

```caddyfile
dsh.example.com {
    reverse_proxy 127.0.0.1:13080
}
```

If Caddy is installed as a systemd service using the standard Caddyfile path, run the following on the VPS.

```sh
sudo caddy validate --config /etc/caddy/Caddyfile
sudo systemctl reload caddy
```

## 2. Start DSH and the outbound tunnel

On your computer or NAS, run DSH on loopback. Set the hostname to the one you configured in Caddy. If you use the native app, follow the [Desktop launch instructions](./setup.md#use-the-native-desktop-app) for this step and start the same SSH tunnel below.

```sh
unset DSH_CONNECT_TUNNEL_TOKEN_FILE DSH_CONNECT_CLOUDFLARED
export DSH_CONNECT_URL=https://dsh.example.com
dsh web --host 127.0.0.1 --port 3080 --trusted-host dsh.example.com --no-open
```

Verify the VPS's SSH host key through a trusted channel such as your VPS console and add it to the DSH host user's `~/.ssh/known_hosts`. Add this entry to that user's `~/.ssh/config`. Set `Port` if your VPS uses a non-default SSH port. The last line binds port `13080` on the VPS's loopback interface and forwards it to DSH's loopback port on your computer or NAS. [OpenSSH remote forwarding](https://man.openbsd.org/ssh#R)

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

In a separate terminal on the DSH host, start the tunnel. For a passphrase-protected key, load it into your SSH agent first.

```sh
ssh -NT dsh-connect-relay
```

Keep the SSH process running. For unattended operation on Linux with systemd, save the example as `/etc/systemd/system/dsh-connect-relay.service`. Set `User` to the DSH host account whose SSH configuration you just edited, and ensure the service can use the dedicated key without a prompt. Stop the foreground tunnel before starting the service so it can claim the VPS port.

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

## 3. Verify and pair

```sh
curl --fail --silent --show-error --output /dev/null https://dsh.example.com/dsh-connect/pair
```

A successful request confirms the public pairing page reaches DSH. Generate and approve the pairing from the native Desktop sidebar or the [local Web control panel](./setup.md#open-the-local-control-panel). After approval, the phone opens the HTTPS address on the VPS.

- **502** usually means the SSH tunnel or DSH is down. Check the SSH process, the VPS listener on `127.0.0.1:13080`, and DSH at `127.0.0.1:3080` on its host.
- **403 on the pairing page** can mean the browser hostname, DSH's `--trusted-host`, and `DSH_CONNECT_URL` differ, or a proxy rewrote `Host`.
- **The pairing page loads but DSH Web stalls** can indicate a proxy on the path is blocking WebSocket upgrades.

The Caddy and OpenSSH path was tested with DSH on local loopback ports using a local TLS certificate. Your public DNS, certificate, and VPS firewall are deployment-specific.
