import { randomBytes } from 'node:crypto'

export function sendPhonePage(response, noStore) {
  const nonce = randomBytes(16).toString('base64')
  response.writeHead(200, {
    ...noStore,
    'content-type': 'text/html; charset=utf-8',
    'content-security-policy': `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'nonce-${nonce}'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'`,
  })
  response.end(`<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>DSH Connect</title><style nonce="${nonce}">
  :root { color-scheme: light dark; font: 100%/1.55 system-ui, sans-serif; }
  main { max-width: 30rem; margin: 12vh auto; padding: 0 1.5rem; }
  output { display: block; font: 2rem ui-monospace, monospace; letter-spacing: .18em; }
  button { min-height: 44px; padding: .6rem 1.15rem; font: inherit; }
</style></head><body><main>
<h1>连接 DeepSeek Harness</h1><p id="status" role="status">在这台设备上发起连接。</p><output id="code"></output>
<button id="connect" type="button" disabled>连接这台设备</button>
</main><script nonce="${nonce}">
  const status = document.getElementById('status');
  const code = document.getElementById('code');
  const button = document.getElementById('connect');
  const ticket = location.hash.slice(1);
  const request = body => fetch(location.pathname, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  button.disabled = !/^[A-Za-z0-9_-]{43}$/.test(ticket);
  if (button.disabled) status.textContent = '请在电脑上的 DSH Connect 重新生成链接。';
  async function poll(device, expiresAt) {
    while (Date.now() < expiresAt) {
      await new Promise(resolve => setTimeout(resolve, 1250));
      try {
        const result = await request({ action: 'redeem', device });
        if (result.status === 204) { location.replace('/'); return; }
        if (result.status !== 202) break;
      } catch { /* Retry an interrupted request while the pairing is still valid. */ }
    }
    code.textContent = '';
    status.textContent = '配对已过期或取消，请在电脑上生成新链接。';
  }
  button.addEventListener('click', async () => {
    button.disabled = true;
    history.replaceState(null, '', location.pathname);
    try {
      const result = await request({ action: 'claim', ticket });
      if (!result.ok) throw new Error();
      const pairing = await result.json();
      code.textContent = pairing.code;
      status.textContent = '在电脑上核对这组数字，然后批准这台设备。';
      await poll(pairing.device, pairing.expiresAt);
    } catch {
      status.textContent = '无法开始配对，请检查连接并在电脑上生成新链接。';
    }
  });
</script></body></html>`)
}
