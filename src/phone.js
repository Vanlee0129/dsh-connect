import { randomBytes } from 'node:crypto'

const copy = {
  en: {
    title: 'Connect this phone',
    intro: 'Request access to the DeepSeek Harness instance on your computer or NAS.',
    request: 'Request access',
    sending: 'Requesting access…',
    compare: 'Match the codes',
    hint: 'Make sure the same six digits appear on your computer, then approve the device there.',
    waiting: 'Waiting for approval',
    opening: 'Approved. Opening DSH…',
    expired: 'Get a new pairing link',
    expiredHint: 'This link is unavailable, expired, or cancelled. Open DSH Connect on your computer to start again.',
    retry: 'Couldn’t reach DSH. Check your connection and try again.',
  },
  'zh-CN': {
    title: '连接这部手机',
    intro: '请求访问电脑或 NAS 上运行的 DeepSeek Harness。',
    request: '请求连接',
    sending: '正在请求连接…',
    compare: '核对确认码',
    hint: '确认电脑上显示同一组六位数字，再在电脑上批准设备。',
    waiting: '等待电脑批准',
    opening: '已批准，正在打开 DSH…',
    expired: '重新生成配对链接',
    expiredHint: '这个链接已失效或取消。请在电脑上打开 DSH Connect，重新发起配对。',
    retry: '暂时无法连接 DSH，请检查网络后重试。',
  },
}

export function sendPhonePage(response, noStore, acceptLanguage = '') {
  const language = /^zh(?:-|$)/i.test(acceptLanguage.split(/[,;]/, 1)[0].trim()) ? 'zh-CN' : 'en'
  const t = copy[language]
  const nonce = randomBytes(16).toString('base64')
  response.writeHead(200, {
    ...noStore,
    'content-language': language,
    'content-type': 'text/html; charset=utf-8',
    'content-security-policy': `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'self'; img-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'`,
  })
  response.end(`<!doctype html>
<html lang="${language}"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="color-scheme" content="light dark">
<title>DSH Connect</title><link rel="stylesheet" href="/dsh-connect/connect.css">
<link rel="icon" href="/dsh-connect/logo.svg" type="image/svg+xml">
</head><body class="dsc dsc-phone"><main>
<header class="dsc-brand"><span class="dsc-mark" aria-hidden="true"></span>DSH Connect</header>
<section class="dsc-phone-content" aria-labelledby="title">
  <p id="host" class="dsc-host"></p>
  <h1 id="title">${t.title}</h1>
  <p id="description" class="dsc-copy">${t.intro}</p>
  <output id="code" class="dsc-code" hidden></output>
  <p id="status" class="dsc-status" role="status" hidden></p>
  <button id="connect" class="dsc-button dsc-primary" type="button" disabled>${t.request}</button>
</section>
</main><script nonce="${nonce}">
  const copy = ${JSON.stringify(t)};
  const title = document.getElementById('title');
  const description = document.getElementById('description');
  const status = document.getElementById('status');
  const code = document.getElementById('code');
  const button = document.getElementById('connect');
  const ticket = location.hash.slice(1);
  document.getElementById('host').textContent = location.host;

  function announce(message) {
    status.hidden = false;
    status.textContent = message;
  }

  function unavailable() {
    title.textContent = copy.expired;
    description.textContent = copy.expiredHint;
    button.hidden = true;
    code.hidden = true;
    status.hidden = true;
  }

  const request = body => fetch(location.pathname, {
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
        if (result.status !== 202 && result.status < 500) break;
      } catch { /* Retry an interrupted request while the link is valid. */ }
    }
    unavailable();
  }

  if (/^[A-Za-z0-9_-]{43}$/.test(ticket)) button.disabled = false;
  else unavailable();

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
      if (!result.ok) throw new Error('Pairing request failed');
      pairing = await result.json();
    } catch {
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
</script></body></html>`)
}
