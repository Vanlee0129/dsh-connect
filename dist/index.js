import { readFileSync } from 'node:fs';
import QRCode from 'qrcode';
import { isLoopback, readConfig } from './config.js';
import { runConnector } from './connector.js';
import { createPairing } from './pairing.js';
import { sendPhonePage } from './phone.js';
const phonePath = '/dsh-connect/pair';
const desktopPath = '/api/dsh-connect/pairing';
const noStore = { 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' };
export const inject = ['connection', 'webServer'];
export function apply(ctx) {
    const cfg = readConfig(process.env);
    const { connection, webServer } = ctx;
    const profile = ctx.get('profileContext');
    const desktop = profile?.name === 'desktop';
    const host = webServer.host === '::1' ? '[::1]' : webServer.host;
    if (!isLoopback(host))
        throw new Error('DSH Connect requires a loopback DSH listener.');
    const localOrigin = () => `${webServer.protocol}//${host}:${webServer.port}`;
    const pairing = createPairing();
    const connector = cfg?.tokenFile ? runConnector({ ...cfg, tokenFile: cfg.tokenFile }) : null;
    const connectorStatus = async () => connector ? connector.status(localOrigin())
        : { state: cfg ? 'external' : 'unconfigured' };
    if (connector)
        ctx.effect(() => () => connector.stop(), 'DSH Connect cloudflared');
    const assets = [
        ['connect.css', '../src/connect.css', 'text/css; charset=utf-8'],
        ['logo.svg', '../src/logo.svg', 'image/svg+xml'],
        ['phone-client.js', './phone-client.js', 'text/javascript; charset=utf-8'],
    ];
    for (const [file, source, type] of assets) {
        const content = readFileSync(new URL(source, import.meta.url));
        ctx.effect(() => webServer.register({
            kind: 'exact', path: `/dsh-connect/${file}`,
            handler(request, response) {
                if (request.method !== 'GET')
                    return send(response, 405, { error: 'Method not allowed.' });
                response.writeHead(200, { 'content-type': type, 'cache-control': 'no-cache', 'x-content-type-options': 'nosniff' });
                response.end(content);
            },
        }), `DSH Connect ${file}`);
    }
    ctx.effect(() => connection.fetch.register({
        path: desktopPath,
        methods: ['GET', 'POST'],
        requestBody: 'buffered',
        async fetch(request) {
            const json = (value, status = 200) => Response.json(value, { status, headers: noStore });
            // DSH supplies a synthetic URL to Fetch handlers; Host is the actual request authority.
            if (request.headers.get('host') !== new URL(localOrigin()).host)
                return json({ error: 'Open DSH on its local address.' }, 403);
            if (request.method === 'GET')
                return json({
                    ...(await connectorStatus()), hostname: cfg?.endpoint.host, pending: pairing.status(),
                });
            const origin = request.headers.get('origin');
            // Desktop's owned renderer is same-origin with dsh-app://app. Its authenticated
            // bridge removes Origin and Fetch Metadata before forwarding to the local Host.
            const fromDesktop = desktop && origin === null && !request.headers.has('sec-fetch-site') &&
                request.headers.get('x-dsh-connect-desktop') === '1';
            if (origin !== localOrigin() && !fromDesktop)
                return json({ error: 'Origin differs from the local DSH address.' }, 403);
            const body = asPairingRequest(await request.json().catch(() => null));
            if (body?.action === 'cancel') {
                pairing.cancel();
                return json({});
            }
            if (body?.action === 'approve') {
                return pairing.approve(body.code) ? json({}) : json({ error: 'Pairing code changed or expired.' }, 409);
            }
            if (body?.action !== 'issue')
                return json({ error: 'Unknown action.' }, 400);
            const { state } = await connectorStatus();
            if (!cfg || !['ready', 'external'].includes(state))
                return json({ error: 'Tunnel route is not ready.' }, 409);
            const { ticket, expiresAt } = pairing.issue();
            const url = `${cfg.endpoint.origin}${phonePath}#${ticket}`;
            return json({ url, expiresAt, qr: await QRCode.toDataURL(url, { margin: 2, width: 240 }) });
        },
    }), 'DSH Connect owner pairing');
    if (!cfg)
        return;
    ctx.effect(() => webServer.register({
        kind: 'exact', path: phonePath,
        async handler(request, response) {
            if (request.headers.host !== cfg.endpoint.host ||
                !['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(request.socket.remoteAddress ?? '')) {
                return send(response, 403, { error: 'Use the configured tunnel address.' });
            }
            if (request.method === 'GET')
                return sendPhonePage(response, noStore, request.headers['accept-language']);
            if (request.method !== 'POST')
                return send(response, 405, { error: 'Method not allowed.' });
            if (request.headers.origin !== cfg.endpoint.origin ||
                request.headers['content-type'] !== 'application/json') {
                return send(response, 403, { error: 'Invalid pairing origin.' });
            }
            const body = await readJson(request);
            if (body?.action === 'claim') {
                const claim = pairing.claim(body.ticket);
                return claim ? send(response, 200, claim) : send(response, 410, { error: 'Pairing link expired or in use.' });
            }
            if (body?.action !== 'redeem')
                return send(response, 400, { error: 'Invalid pairing request.' });
            const result = pairing.redeem(body.device);
            if (result === 'pending')
                return send(response, 202, { state: 'pending' });
            if (result === 'invalid')
                return send(response, 410, { error: 'Pairing expired or cancelled.' });
            // The launch token stays in the host process. Only DSH's own session cookie crosses the tunnel.
            const login = new URL(connection.authenticatedUrl(`${cfg.endpoint.origin}/`));
            const authResponse = {
                writeHead(status, headers = {}) {
                    const cookie = headers['set-cookie'];
                    if (status === 303 && typeof cookie === 'string') {
                        const secure = /;\s*secure(?:;|$)/i.test(cookie) ? cookie : `${cookie}; Secure`;
                        response.writeHead(204, { ...noStore, 'set-cookie': secure });
                    }
                    else {
                        response.writeHead(401, noStore);
                    }
                },
                end() { response.end(); },
            };
            if (connection.authorizeIndex({
                method: 'GET', url: login.pathname + login.search, headers: request.headers,
            }, authResponse)) {
                return send(response, 500, { error: 'DSH could not create a browser session.' });
            }
        },
    }), 'DSH Connect phone pairing');
}
function asPairingRequest(value) {
    return value && typeof value === 'object' && !Array.isArray(value) ? value : null;
}
async function readJson(request) {
    let size = 0;
    const chunks = [];
    try {
        for await (const chunk of request) {
            size += chunk.length;
            if (size > 512)
                return null;
            chunks.push(chunk);
        }
        return asPairingRequest(JSON.parse(Buffer.concat(chunks).toString('utf8')));
    }
    catch {
        return null;
    }
}
function send(response, status, value) {
    response.writeHead(status, { ...noStore, 'content-type': 'application/json; charset=utf-8' });
    response.end(JSON.stringify(value));
}
