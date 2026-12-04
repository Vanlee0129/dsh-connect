import { isAbsolute } from 'node:path';
export const isLoopback = (host) => ['127.0.0.1', 'localhost', '::1', '[::1]'].includes(host);
export function readConfig(env) {
    const { DSH_CONNECT_URL: url, DSH_CONNECT_TUNNEL_TOKEN_FILE: tokenFile, DSH_CONNECT_CLOUDFLARED: binary = 'cloudflared' } = env;
    if (!url && !tokenFile)
        return null;
    const endpoint = new URL(url ?? '');
    if (endpoint.protocol !== 'https:' || endpoint.username || endpoint.password ||
        endpoint.pathname !== '/' || endpoint.search || endpoint.hash) {
        throw new Error('DSH_CONNECT_URL must be a bare HTTPS origin.');
    }
    if (tokenFile && !isAbsolute(tokenFile)) {
        throw new Error('DSH_CONNECT_TUNNEL_TOKEN_FILE must be an absolute path.');
    }
    return { endpoint, tokenFile, binary };
}
