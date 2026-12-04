window.__ModuleLoader__.load({
  id: 'dsh-connect-nas',
  factory(require) {
    const { Fragment, createElement: h, useEffect, useRef, useState } = require('react')
    const { createPortal } = require('react-dom')
    const api = '/api/dsh-connect/pairing'
    const labels = {
      starting: '正在连接 Cloudflare Tunnel', reconnecting: '正在重新连接 Cloudflare Tunnel',
      'connector-error': '无法启动 cloudflared，请检查安装和令牌文件',
      'check-ingress': '请核对 Cloudflare 主机名和回环源站',
      checking: '正在检查隧道', ready: '隧道已就绪',
      external: '使用外部管理的隧道', unconfigured: '请先设置 DSH_CONNECT_URL',
    }

    function Connect() {
      const dialog = useRef(null)
      const [opened, setOpened] = useState(false)
      const [status, setStatus] = useState(null)
      const [link, setLink] = useState(null)
      const [busy, setBusy] = useState(false)
      const [message, setMessage] = useState('')

      useEffect(() => {
        if (!opened) return undefined
        let live = true
        let inFlight = false
        async function refresh() {
          if (inFlight) return
          inFlight = true
          try {
            const response = await fetch(api, { cache: 'no-store', signal: AbortSignal.timeout(4000) })
            if (!response.ok) throw new Error()
            const next = await response.json()
            if (live) setStatus(next)
          } catch {
            if (live) setStatus({ state: 'unavailable' })
          } finally {
            inFlight = false
          }
        }
        void refresh()
        const interval = setInterval(refresh, 1500)
        return () => { live = false; clearInterval(interval) }
      }, [opened])

      async function act(action, code) {
        setBusy(true)
        setMessage('')
        try {
          const response = await fetch(api, {
            method: 'POST', headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ action, code }),
          })
          if (!response.ok) throw new Error()
          setLink(action === 'issue' ? await response.json() : null)
          if (action === 'approve') setMessage('已批准。手机将打开 DSH。')
          if (action === 'cancel') setMessage('配对已取消。')
        } catch {
          setMessage('操作失败，请检查隧道状态或生成新的配对链接。')
        } finally {
          setBusy(false)
        }
      }

      const pending = status?.pending
      const available = ['ready', 'external'].includes(status?.state)
      const showLink = link && Date.now() < link.expiresAt && !pending?.code
      return h(Fragment, null,
        h('button', { type: 'button', onClick: () => {
          setMessage(''); setOpened(true); dialog.current.showModal()
        } }, 'DSH Connect'),
        createPortal(h('dialog', {
          ref: dialog, 'aria-labelledby': 'dsh-connect-title', onClose: () => setOpened(false),
          style: { width: 'min(28rem, calc(100vw - 2rem))', padding: '1rem', colorScheme: 'light dark' },
        },
          h('h2', { id: 'dsh-connect-title' }, 'DSH Connect'),
          h('p', { role: 'status' }, status ? (labels[status.state] ?? '请从 DSH 的本机地址打开配对面板') : '正在检查隧道…'),
          h('button', { type: 'button', disabled: busy || !available, onClick: () => act('issue') }, '生成配对二维码'),
          showLink && h('div', null,
            h('p', null, '手机扫码后，请回到这里核对确认码。'),
            h('img', { alt: '手机配对二维码', src: link.qr, width: 240, height: 240 }),
            h('input', { 'aria-label': '配对链接', value: link.url, readOnly: true, onFocus: (e) => e.target.select(), style: { width: '100%' } }),
          ),
          pending?.code && !pending.approved && h('div', null,
            h('p', null, '核对手机上的确认码'),
            h('strong', null, pending.code), ' ',
            h('button', { type: 'button', disabled: busy, onClick: () => act('approve', pending.code) }, '批准设备'),
          ),
          pending && h('button', { type: 'button', disabled: busy, onClick: () => act('cancel') }, '取消配对'),
          message && h('p', { role: 'status' }, message),
          h('form', { method: 'dialog' }, h('button', null, '关闭')),
        ), document.body),
      )
    }

    function apply(ctx) {
      ctx.slots.inject('sidebar.footer.action', () => {
        ctx.slots.register({ name: 'sidebar.footer.action', id: 'dsh-connect', order: 10 }, Connect)
      })
    }
    return { inject: ['slots'], apply }
  },
})
