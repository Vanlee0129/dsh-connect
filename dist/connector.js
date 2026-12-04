// Readiness detection and restart cadence adapted from T3 Connect.
// Copyright (c) 2026 T3 Tools Inc. MIT. See NOTICE.
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
const METRICS_LINE = /\bStarting metrics server on (127\.0\.0\.1:\d+)\/metrics\b/u;
const REGISTERED_LINE = /\bRegistered tunnel connection\b/iu;
const BACKOFF_BASE = 1000;
const BACKOFF_LIMIT = 60_000;
const STABLE_UPTIME = 30_000;
export function runConnector(config, { spawnProcess = spawn, request = fetch } = {}) {
    let active = null;
    let retry;
    let stopping = false;
    let state = 'starting';
    let delay = BACKOFF_BASE;
    function start() {
        state = 'starting';
        const env = Object.fromEntries(['PATH', 'SystemRoot', 'WINDIR', 'TMPDIR', 'TMP', 'TEMP']
            .filter((key) => process.env[key] !== undefined).map((key) => [key, process.env[key]]));
        const child = spawnProcess(config.binary, [
            'tunnel', '--no-autoupdate', '--metrics', '127.0.0.1:0',
            'run', '--token-file', config.tokenFile,
        ], { env, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
        const current = { child, startedAt: Date.now(), registered: false, metrics: null };
        active = current;
        const streams = [child.stdout, child.stderr].map(input => createInterface({ input }));
        for (const stream of streams) {
            stream.on('line', (line) => {
                if (active !== current)
                    return;
                current.metrics ??= METRICS_LINE.exec(line)?.[1] ?? null;
                current.registered ||= REGISTERED_LINE.test(line);
            });
        }
        child.once('error', () => {
            if (active === current)
                state = 'connector-error';
        });
        child.once('close', () => {
            for (const stream of streams)
                stream.close();
            if (active !== current || stopping)
                return;
            active = null;
            if (state !== 'connector-error')
                state = 'reconnecting';
            const stable = current.registered && Date.now() - current.startedAt >= STABLE_UPTIME;
            if (stable)
                delay = BACKOFF_BASE;
            retry = setTimeout(start, delay);
            retry.unref();
            delay = Math.min(delay * 2, BACKOFF_LIMIT);
        });
    }
    async function readMetric(address, path) {
        const response = await request(`http://${address}${path}`, {
            redirect: 'error', signal: AbortSignal.timeout(2000),
        });
        return response.ok ? response.json() : null;
    }
    start();
    return {
        async status(localOrigin) {
            const current = active;
            if (!current?.metrics)
                return { state };
            try {
                const [ready, route] = await Promise.all([
                    readMetric(current.metrics, '/ready'),
                    readMetric(current.metrics, '/config'),
                ]);
                if (current !== active)
                    return { state };
                if (!((ready?.readyConnections ?? 0) > 0))
                    return { state: 'starting' };
                const rule = route?.config?.ingress?.find((entry) => entry.hostname === config.endpoint.hostname);
                if (rule?.service?.replace(/\/$/, '') !== localOrigin)
                    return { state: 'check-ingress' };
                return { state: 'ready' };
            }
            catch {
                return { state: 'checking' };
            }
        },
        stop() {
            stopping = true;
            clearTimeout(retry);
            const child = active?.child;
            active = null;
            if (!child)
                return;
            const force = setTimeout(() => child.kill('SIGKILL'), 5000);
            force.unref();
            child.once('close', () => clearTimeout(force));
            child.kill('SIGTERM');
        },
    };
}
