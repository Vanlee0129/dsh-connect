"use strict";
function startPhonePairing() {
    const copyElement = document.getElementById('phone-copy');
    const title = document.getElementById('title');
    const description = document.getElementById('description');
    const status = document.getElementById('status');
    const code = document.getElementById('code');
    const button = document.getElementById('connect');
    const host = document.getElementById('host');
    if (!copyElement?.textContent || !title || !description || !status || !code ||
        !(button instanceof HTMLButtonElement) || !host)
        return;
    const copy = JSON.parse(copyElement.textContent);
    const ticket = location.hash.slice(1);
    host.textContent = location.host;
    const announce = (message) => {
        status.hidden = false;
        status.textContent = message;
    };
    const unavailable = () => {
        title.textContent = copy.expired;
        description.textContent = copy.expiredHint;
        button.hidden = true;
        code.hidden = true;
        status.hidden = true;
    };
    const request = (body) => fetch(location.pathname, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(7000),
    });
    async function poll(device, expiresAt) {
        while (Date.now() < expiresAt) {
            await new Promise(resolve => setTimeout(resolve, 1250));
            try {
                const result = await request({ action: 'redeem', device });
                if (result.status === 204) {
                    announce(copy.opening);
                    location.replace('/');
                    return;
                }
                if (result.status !== 202 && result.status < 500)
                    break;
            }
            catch { /* Retry an interrupted request while the link is valid. */ }
        }
        unavailable();
    }
    if (/^[A-Za-z0-9_-]{43}$/.test(ticket))
        button.disabled = false;
    else
        unavailable();
    button.addEventListener('click', async () => {
        button.disabled = true;
        announce(copy.sending);
        let pairing;
        try {
            const result = await request({ action: 'claim', ticket });
            if (result.status === 410) {
                unavailable();
                return;
            }
            if (!result.ok)
                throw new Error('Pairing request failed');
            pairing = await result.json();
        }
        catch {
            announce(copy.retry);
            button.disabled = false;
            return;
        }
        history.replaceState(null, '', location.pathname);
        title.textContent = copy.compare;
        description.textContent = copy.hint;
        code.textContent = pairing.code;
        code.hidden = false;
        button.hidden = true;
        announce(copy.waiting);
        await poll(pairing.device, pairing.expiresAt);
    });
}
startPhonePairing();
