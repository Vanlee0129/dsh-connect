"use strict";
// DSH installs this loader before it fetches any plugin client script.
window.__ModuleLoader__.load({
    id: 'dsh-connect-nas',
    factory(require) {
        const { Fragment, createElement: h, useEffect, useRef, useState } = require('react');
        const { createPortal } = require('react-dom');
        const api = '/api/dsh-connect/pairing';
        const actionHeaders = { 'content-type': 'application/json' };
        if (location.protocol === 'dsh-app:' && location.hostname === 'app')
            actionHeaders['x-dsh-connect-desktop'] = '1';
        const strings = {
            en: {
                access: 'Remote access', intro: 'Open the DSH running here from your phone.',
                close: 'Close', ready: 'Tunnel ready', external: 'External tunnel configured',
                starting: 'Starting Cloudflare Tunnel', reconnecting: 'Reconnecting the tunnel',
                checking: 'Checking the tunnel', 'connector-error': 'Check cloudflared and its token file.',
                'check-ingress': 'Check the public hostname and loopback origin.',
                unconfigured: 'Set DSH_CONNECT_URL on this host.',
                unavailable: 'Open DSH at its local address to pair.',
                loading: 'Checking connection…', pair: 'Pair a phone',
                setup: 'Configure a tunnel to start pairing.',
                createHint: 'Create a one-time QR code. You’ll approve the phone here after it scans.',
                generate: 'Generate QR code', scan: 'Scan with your phone',
                scanHint: 'Point your phone’s camera at the QR code, or open the pairing link on your phone.',
                countdown: (time) => `Link expires in ${time}`,
                copy: 'Copy link', copied: 'Link copied', copyManual: 'Copy the selected link',
                qrAlt: 'One-time phone pairing QR code', link: 'Pairing link',
                approve: 'Approve device', compare: 'Match the codes',
                compareHint: 'Approve only if these six digits match the code on your phone.',
                elsewhere: 'Pairing in progress',
                elsewhereHint: 'Use the link from the tab that created it, or cancel it to start again.',
                approved: 'Device approved', approvedHint: 'Your phone will open DSH automatically.',
                done: 'Done', cancel: 'Cancel pairing', cancelled: 'Pairing cancelled.',
                expired: 'The link expired. Generate a new QR code to try again.',
                failed: 'Couldn’t complete the action. Check the connection and try again.',
            },
            zh: {
                access: '远程访问', intro: '用手机打开这台设备上的 DSH。',
                close: '关闭', ready: '隧道已就绪', external: '已配置外部隧道',
                starting: '正在启动 Cloudflare Tunnel', reconnecting: '正在重新连接隧道',
                checking: '正在检查隧道', 'connector-error': '请检查 cloudflared 和令牌文件。',
                'check-ingress': '请核对公开主机名和回环源站。',
                unconfigured: '请在宿主机上设置 DSH_CONNECT_URL。',
                unavailable: '请通过 DSH 的本机地址进行配对。',
                loading: '正在检查连接…', pair: '配对手机',
                setup: '配置好隧道后即可配对。',
                createHint: '生成一次性二维码。手机扫码后，在这里批准设备。',
                generate: '生成二维码', scan: '用手机扫码',
                scanHint: '用手机相机扫描二维码，或在手机上打开配对链接。',
                countdown: (time) => `链接将在 ${time} 后过期`,
                copy: '复制链接', copied: '链接已复制', copyManual: '请复制选中的链接',
                qrAlt: '一次性手机配对二维码', link: '配对链接',
                approve: '批准设备', compare: '核对确认码',
                compareHint: '确认这六位数字与手机上一致后，再批准设备。',
                elsewhere: '正在配对',
                elsewhereHint: '请使用生成链接的标签页，或取消配对后重试。',
                approved: '设备已批准', approvedHint: '手机将自动打开 DSH。',
                done: '完成', cancel: '取消配对', cancelled: '配对已取消。',
                expired: '链接已过期，请重新生成二维码。',
                failed: '操作失败。请检查连接后重试。',
            },
        };
        function Connect() {
            const dialog = useRef(null);
            const mutating = useRef(false);
            const [opened, setOpened] = useState(false);
            const [status, setStatus] = useState(null);
            const [link, setLink] = useState(null);
            const [busy, setBusy] = useState(false);
            const [result, setResult] = useState('');
            const [copy, setCopy] = useState('');
            const [refresh, setRefresh] = useState(0);
            const [locale, setLocale] = useState(document.documentElement.lang);
            const t = /^zh(?:-|$)/i.test(locale) ? strings.zh : strings.en;
            useEffect(() => {
                const update = () => setLocale(document.documentElement.lang);
                const observer = new MutationObserver(update);
                observer.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
                update();
                return () => observer.disconnect();
            }, []);
            useEffect(() => {
                if (!opened)
                    return undefined;
                let live = true;
                let inFlight = false;
                async function load() {
                    if (inFlight || mutating.current)
                        return;
                    inFlight = true;
                    try {
                        const response = await fetch(api, { cache: 'no-store', signal: AbortSignal.timeout(4000) });
                        const next = response.ok ? await response.json() : { state: 'unavailable' };
                        if (live && !mutating.current)
                            setStatus(next);
                    }
                    catch {
                        if (live && !mutating.current)
                            setStatus({ state: 'unavailable' });
                    }
                    finally {
                        inFlight = false;
                    }
                }
                void load();
                const interval = setInterval(load, 1000);
                return () => { live = false; clearInterval(interval); };
            }, [opened, refresh]);
            async function act(action, code) {
                if (mutating.current)
                    return;
                mutating.current = true;
                setBusy(true);
                setResult('');
                setCopy('');
                try {
                    const response = await fetch(api, {
                        method: 'POST', headers: actionHeaders,
                        body: JSON.stringify({ action, code }), signal: AbortSignal.timeout(8000),
                    });
                    if (!response.ok)
                        throw new Error();
                    if (action === 'issue') {
                        const nextLink = await response.json();
                        setLink(nextLink);
                        setStatus(previous => previous && {
                            ...previous, pending: { expiresAt: nextLink.expiresAt, code: null, approved: false },
                        });
                    }
                    else {
                        setLink(null);
                        setStatus(previous => previous && { ...previous, pending: null });
                        setResult(action === 'approve' ? 'approved' : 'cancelled');
                    }
                }
                catch {
                    setResult('failed');
                }
                finally {
                    mutating.current = false;
                    setBusy(false);
                    setRefresh(value => value + 1);
                }
            }
            async function copyLink() {
                if (!link)
                    return;
                try {
                    await navigator.clipboard.writeText(link.url);
                    setCopy('copied');
                }
                catch {
                    setCopy('copyManual');
                }
            }
            function open() {
                setResult('');
                setCopy('');
                setOpened(true);
                dialog.current?.showModal();
            }
            const pending = status?.pending;
            const pendingCode = pending?.code;
            const state = status?.state ?? 'loading';
            const available = state === 'ready' || state === 'external';
            const showLink = link && pending?.expiresAt === link.expiresAt && Date.now() < link.expiresAt;
            const expired = link && !pending && Date.now() >= link.expiresAt;
            const copyNote = showLink && !pendingCode && copy && t[copy];
            const note = copyNote || (expired && t.expired) || (result === 'cancelled' && t.cancelled);
            const button = (label, onClick, primary = false, disabled = busy) => h('button', {
                className: primary ? 'dsc-button dsc-primary' : 'dsc-button', disabled, onClick, type: 'button',
            }, label);
            const cancel = () => act('cancel');
            let stage;
            if (result === 'approved' || pending?.approved) {
                stage = [
                    h('h2', { key: 'heading' }, t.approved),
                    h('p', { key: 'hint', className: 'dsc-copy', role: 'status' }, t.approvedHint),
                    h('div', { key: 'action' }, button(t.done, () => dialog.current?.close(), true)),
                ];
            }
            else if (pendingCode) {
                stage = [
                    h('h2', { key: 'heading' }, t.compare),
                    h('p', { key: 'hint', className: 'dsc-copy' }, t.compareHint),
                    h('output', { key: 'code', className: 'dsc-code' }, pendingCode),
                    h('div', { key: 'actions', className: 'dsc-action-row' }, button(t.approve, () => act('approve', pendingCode), true), button(t.cancel, cancel)),
                ];
            }
            else if (showLink) {
                const seconds = Math.max(0, Math.ceil((link.expiresAt - Date.now()) / 1000));
                const countdown = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
                stage = [
                    h('h2', { key: 'heading' }, t.scan),
                    h('p', { key: 'hint', className: 'dsc-copy' }, t.scanHint),
                    h('img', { key: 'qr', className: 'dsc-qr', src: link.qr, alt: t.qrAlt, width: 184, height: 184 }),
                    h('p', { key: 'timer', className: 'dsc-copy' }, t.countdown(countdown)),
                    h('div', { key: 'actions', className: 'dsc-action-row' }, button(copy === 'copied' ? t.copied : t.copy, copyLink, true), button(t.cancel, cancel)),
                    copy === 'copyManual' && h('input', { key: 'link', className: 'dsc-link', readOnly: true,
                        autoFocus: true, 'aria-label': t.link, value: link.url,
                        onFocus: (event) => event.currentTarget.select() }),
                ];
            }
            else if (pending) {
                stage = [
                    h('h2', { key: 'heading' }, t.elsewhere),
                    h('p', { key: 'hint', className: 'dsc-copy' }, t.elsewhereHint),
                    h('div', { key: 'action' }, button(t.cancel, cancel)),
                ];
            }
            else {
                stage = [
                    h('h2', { key: 'heading' }, t.pair),
                    h('p', { key: 'hint', className: 'dsc-copy' }, available || state === 'loading' ? t.createHint : t.setup),
                    h('div', { key: 'action' }, button(t.generate, () => act('issue'), true, busy || !available)),
                ];
            }
            const mark = () => h('span', { className: 'dsc-mark', 'aria-hidden': true });
            return h(Fragment, null, createPortal(h('link', { rel: 'stylesheet', href: '/dsh-connect/connect.css' }), document.head), h('button', { className: 'dsc-launch', type: 'button', onClick: open }, mark(), 'DSH Connect'), createPortal(h('dialog', {
                className: 'dsc dsc-dialog', ref: dialog, 'aria-labelledby': 'dsh-connect-title',
                onClose: () => setOpened(false),
            }, h('header', { className: 'dsc-dialog-header' }, h('div', { className: 'dsc-brand', id: 'dsh-connect-title' }, mark(), 'DSH Connect'), h('form', { method: 'dialog' }, h('button', { className: 'dsc-close', 'aria-label': t.close, title: t.close }, h('span', { 'aria-hidden': true }, '×')))), h('div', { className: 'dsc-grid' }, h('div', { className: 'dsc-side' }, h('strong', null, t.access), h('p', { className: 'dsc-copy' }, t.intro), h('p', { className: 'dsc-status', role: 'status', 'data-state': state }, t[state] ?? t.unavailable), status?.hostname && h('p', { className: 'dsc-host' }, status.hostname)), h('div', { className: 'dsc-stage' }, stage, h('p', { className: 'dsc-inline-note', role: 'status' }, note), result === 'failed' && h('p', { role: 'alert', className: 'dsc-problem' }, t.failed)))), document.body));
        }
        function apply(ctx) {
            ctx.slots.inject('sidebar.footer.action', () => {
                ctx.slots.register({ name: 'sidebar.footer.action', id: 'dsh-connect', order: 10 }, Connect);
            });
        }
        return { inject: ['slots'], apply };
    },
});
