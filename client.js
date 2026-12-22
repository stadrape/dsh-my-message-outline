window.__ModuleLoader__.load({
  id: 'dsh-my-message-outline',
  factory(require) {
    const React = require('react')
    const { createElement: h, useState, useRef, useMemo, useEffect, useLayoutEffect, useSyncExternalStore } = React
    const id = 'dsh-my-message-outline'
    const kind = id
    const locale = 'dshMyMessageOutline'
    const orderKey = 'dsh-my-message-outline.oldest-first.v1'
    const dictionaries = {
      zh: {
        title: '对话目录', newest: '最新优先', oldest: '最早优先', count: '条消息', image: '图片', file: '文件',
        expand: '展开消息', collapse: '收起消息', today: '今天', yesterday: '昨天', empty: '还没有已发送的消息',
        expandAll: '全部展开', collapseAll: '全部收起', view: '查看大图', close: '关闭预览', imageRetry: '重试', imageLoading: '图片加载中',
        zoom: '原始大小', fit: '适应窗口', expanded: '已展开', collapsed: '已收起', mixed: '部分展开',
        loading: '正在加载历史消息…', retry: '加载失败，点击重试', earlier: '加载更早的消息',
        missing: '未找到原文，请切回聊天视图后重试。', unavailable: '会话暂不可用，请稍后重试。',
      },
      en: {
        title: 'Chat outline', newest: 'Newest first', oldest: 'Oldest first', count: 'messages', image: 'Image', file: 'File',
        expand: 'Show full message', collapse: 'Collapse message', today: 'Today', yesterday: 'Yesterday', empty: 'No messages sent yet',
        expandAll: 'Expand all', collapseAll: 'Collapse all', view: 'View image', close: 'Close preview', imageRetry: 'Retry', imageLoading: 'Loading image',
        zoom: 'Actual size', fit: 'Fit to window', expanded: 'Expanded', collapsed: 'Collapsed', mixed: 'Partly expanded',
        loading: 'Loading earlier messages…', retry: 'Loading failed. Try again', earlier: 'Load earlier messages',
        missing: 'Message not visible. Return to Chat and try again.', unavailable: 'Session unavailable. Try again later.',
      },
    }

    // The published Chat order already excludes non-renderable context. Keep only
    // durable human input (including instructions sent during an active turn).
    function collect(order, nodes, previous) {
      const rows = []
      for (const key of order) {
        const node = nodes.get(key)
        if (node?.kind !== 'user' && node?.kind !== 'steering') continue
        const data = node.data
        if (data?.source?.kind !== 'user' || data.messageId == null) continue
        let text = '', files = 0
        const images = []
        for (const block of data.content) {
          if (block.type === 'text' && typeof block.text === 'string') text += block.text
          if (block.type === 'image') images.push(block.attachment?.attachmentId ? block.attachment : null)
          if (block.type === 'file') files++
        }
        if (!text.trim() && !images.length && !files) continue
        rows.push({ key, seq: data.seq, time: data.time, text, images, files })
      }
      rows.sort((a, b) => a.seq - b.seq)
      // Tool and assistant insertions change Chat order without changing the outline.
      if (previous?.length === rows.length && rows.every((row, i) => {
        const old = previous[i]
        return old.key === row.key && old.seq === row.seq && old.time === row.time &&
          old.text === row.text && old.files === row.files && old.images.length === row.images.length &&
          old.images.every((ref, j) => ref?.attachmentId === row.images[j]?.attachmentId)
      })) return previous
      return rows.map((row, i) => ({ ...row, number: i + 1 }))
    }

    function rowText(row, t) {
      if (row.text.trim()) return row.text
      const label = (key, n) => n ? `[${t(key)}${n > 1 ? ' × ' + n : ''}]` : ''
      return [label('image', row.images.length), label('file', row.files)].filter(Boolean).join(' ')
    }

    // A global default also applies to new and backfilled messages. Per-row
    // overrides follow the message key, never its position in the sorted list.
    function expansion(all) {
      return { all, exceptions: new Set() }
    }
    function isExpanded(state, key) {
      return state.all !== state.exceptions.has(key)
    }
    function toggleRow(state, key) {
      const exceptions = new Set(state.exceptions)
      if (!exceptions.delete(key)) exceptions.add(key)
      return { all: state.all, exceptions }
    }
    function bulkState(open, total, defaultOpen) {
      const full = total ? open === total : defaultOpen
      const label = full ? 'expanded' : open > 0 ? 'mixed' : 'collapsed'
      return { label, action: full ? 'collapseAll' : 'expandAll', next: !full }
    }

    function calendarDay(time) {
      const d = new Date(time)
      return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`
    }

    function arrange(rows, oldest, now, t, language) {
      const today = calendarDay(now)
      const yesterday = new Date(now)
      yesterday.setDate(yesterday.getDate() - 1)
      const previous = calendarDay(yesterday)
      const clock = new Intl.DateTimeFormat(language, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      const dayFormat = new Intl.DateTimeFormat(language, { year: 'numeric', month: 'short', day: 'numeric' })
      const days = new Set(rows.map(row => calendarDay(row.time)))
      let last = null
      return (oldest ? rows : rows.slice().reverse()).map(row => {
        const day = calendarDay(row.time)
        const heading = days.size > 1 && day !== last
          ? day === today ? t('today') : day === previous ? t('yesterday') : dayFormat.format(row.time)
          : ''
        last = day
        return { ...row, heading, label: rowText(row, t), clock: clock.format(row.time) }
      })
    }

    // Return the last message above the reading line, not the nearest one.
    // This keeps the preceding user message selected throughout a long reply.
    function readingIndex(count, topAt, line, atBottom) {
      if (!count) return -1
      if (atBottom) return count - 1
      let lo = 0, hi = count
      while (lo < hi) {
        const mid = (lo + hi) >>> 1
        if (topAt(mid) <= line) lo = mid + 1
        else hi = mid
      }
      return Math.max(0, lo - 1)
    }

    function needsExpansion(text, scrollWidth, clientWidth) {
      return scrollWidth > clientWidth || /[\r\n]/.test(text)
    }

    function landingTop(scrollTop, rowTop, viewportTop) {
      return Math.max(0, scrollTop + rowTop - viewportTop - 22)
    }

    function Timeline({ toolbar = false }) {
      const lines = toolbar ? 'M19 8v2M19 14v2M3 6h10M3 12h7M3 18h10'
        : 'M19 6.1v3.8M19 14.1v3.8M3 4h10M3 12h7M3 20h10'
      const dots = toolbar ? [6, 12, 18] : [4, 12, 20]
      return h('svg', { width: 15, height: 15, viewBox: '0 0 24 24', 'aria-hidden': true,
        fill: 'none', stroke: 'currentColor', strokeWidth: toolbar ? 1.6 : 1.8, strokeLinecap: 'round' },
        h('path', { d: lines }),
        ...dots.map(cy => h('circle', { key: cy, cx: 19, cy, r: toolbar ? 2 : 2.1 })))
    }

    const css = `
      .dco-panel,.dco-toggle{--dco-accent:var(--dsw-alias-brand-primary);--dco-muted:var(--dsw-alias-label-secondary);--dco-hover:color-mix(in srgb,var(--dsw-alias-label-primary) 6%,transparent);--dco-active:color-mix(in srgb,var(--dco-accent) 10%,transparent)}
      .dco-panel{display:flex;flex-direction:column;min-width:0;min-height:0;height:100%;color:var(--dsw-alias-label-primary);font-size:13px;line-height:1.5;container-type:inline-size}
      .dco-panel button,.dco-toggle{appearance:none;background:none;font:inherit;color:inherit;border:0;padding:0;margin:0;cursor:pointer;border-radius:6px;min-width:0}
      .dco-toggle,.dco-panel .dco-caret{display:inline-flex;justify-content:center;align-items:center;color:var(--dco-muted);width:28px;height:28px;flex:none;-webkit-app-region:no-drag}
      .dco-toggle:hover,.dco-panel .dco-row:hover,.dco-panel .dco-caret:hover,.dco-panel .dco-sort:hover{background:var(--dco-hover)}
      .dco-toggle[aria-pressed=true],.dco-panel .dco-row[aria-current=true]{background:var(--dco-active);color:var(--dco-accent)}
      .dco-toggle:focus-visible,.dco-panel button:focus-visible{outline:2px solid var(--dco-accent);outline-offset:-2px}
      .dco-bar,.dco-heading,.dco-title,.dco-panel .dco-sort{display:flex;align-items:center;gap:6px}
      .dco-title{white-space:nowrap;min-width:0}
      .dco-bar{justify-content:space-between;border-bottom:1px solid var(--dsw-alias-border-l1);padding:7px 10px 7px 16px;font-size:12px;color:var(--dco-muted);flex-wrap:wrap}
      .dco-panel .dco-sort{padding:5px 7px}
      .dco-bulk{display:flex;align-items:center;gap:2px;margin-left:auto}
      .dco-panel .dco-bulk button{display:inline-flex;align-items:center;justify-content:center;gap:4px;min-width:26px;padding:5px;white-space:nowrap}
      .dco-panel .dco-bulk button:hover{background:var(--dco-hover);color:var(--dsw-alias-label-primary)}
      @container (max-width:290px){.dco-bar{gap:2px;padding-inline:6px}}
      @container (max-width:255px){.dco-bulk svg{display:none}}
      .dco-images{grid-column:1/-1;display:flex;flex-wrap:wrap;gap:6px;min-width:0;padding:0 0 9px 23px}
      .dco-panel .dco-thumb{width:48px;height:48px;display:grid;grid-template:100% / 100%;place-items:center;overflow:hidden;background:var(--dco-hover);box-shadow:inset 0 0 0 1px var(--dsw-alias-border-l1);font-size:12px;color:var(--dco-muted);cursor:zoom-in}
      .dco-panel .dco-thumb:hover{outline:1px solid var(--dco-accent)}
      .dco-panel .dco-thumb:disabled{cursor:default}
      .dco-thumb img{display:block;width:100%;height:100%;min-width:0;min-height:0;object-fit:contain;border-radius:inherit}
      .dco-gallery .dco-thumb{width:100%;height:auto;min-height:48px;max-height:240px;aspect-ratio:var(--dco-aspect,1.5)}
      .dco-panel .dco-more{width:48px;height:48px;color:var(--dco-muted);background:var(--dco-hover)}
      .dco-viewer{position:fixed;inset:0;margin:auto;box-sizing:border-box;max-width:94vw;max-height:90vh;min-width:min(280px,94vw);padding:0;overflow:hidden;border-radius:12px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-overlay);color:var(--dsw-alias-label-primary)}
      .dco-viewer::backdrop{background:color-mix(in srgb,var(--dsw-alias-label-primary) 28%,transparent)}
      .dco-viewer-bar{display:flex;gap:8px;justify-content:flex-end;align-items:center;padding:6px 10px;font-size:13px}
      .dco-viewer-bar button{padding:5px 8px}
      .dco-viewer-bar button:hover{background:var(--dco-hover)}
      .dco-photo{max-width:93vw;max-height:calc(90vh - 54px);overflow:auto;overscroll-behavior:contain}
      .dco-photo img{display:block;margin:auto;width:auto;height:auto;max-width:93vw;max-height:calc(90vh - 54px);cursor:zoom-in}
      .dco-photo[data-zoom=true] img{max-width:none;max-height:none;cursor:zoom-out}
      .dco-list{min-height:0;flex:1;overflow:auto;overscroll-behavior:contain;padding:6px 7px 16px;scrollbar-width:thin}
      .dco-row{display:grid;grid-template-columns:minmax(0,1fr) 26px max-content;align-items:start;border-radius:7px;padding:0 9px;position:relative;margin:1px 0}
      .dco-row[aria-current=true]:before{content:'';position:absolute;inset:10px auto 10px 0;width:3px;border-radius:3px;background:var(--dco-accent)}
      .dco-panel .dco-text{display:flex;align-items:baseline;gap:9px;line-height:21px;text-align:left;padding:9px 0}
      .dco-label{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}
      .dco-label.dco-open{white-space:pre-wrap;overflow-wrap:anywhere}
      .dco-number,.dco-row time{flex:none;font-size:12px;color:var(--dco-muted);font-variant-numeric:tabular-nums}
      .dco-number{min-width:2ch;text-align:right}
      .dco-row[aria-current=true] .dco-number{color:inherit}
      .dco-row time{grid-column:3;line-height:39px}
      .dco-panel .dco-caret{width:24px;height:26px;margin-top:6px}
      .dco-heading,.dco-status{font-size:12px;color:var(--dco-muted);text-align:center;padding:10px 6px}
      .dco-heading:before,.dco-heading:after{content:'';height:1px;background:var(--dsw-alias-border-l1);flex:1}
      .dco-panel .dco-load{display:block;width:100%;color:var(--dco-accent);padding:9px 4px;font-size:12px}
      @container (max-width:240px){.dco-row{padding:0 4px}.dco-panel .dco-text{gap:4px}.dco-list{padding-inline:3px}.dco-bar{padding-inline:7px}}
    `

    // Native chat exposes row keys, but no public command to scroll to an arbitrary
    // steering message. Only read the host's markers; never replace its renderer.
    const anchorSelector = '[data-chat-flow-kind="user"],[data-chat-flow-kind="steering"]'
    function locate(rows) {
      if (!rows.length) return null
      const keys = new Set(rows.map(x => x.key))
      let best = null
      for (const flow of document.querySelectorAll('[data-chat-flow]')) {
        if (!flow.getClientRects().length) continue
        const port = flow.closest('[data-conversation-scroll]') || flow.parentElement
        if (!port?.clientHeight) continue
        const anchors = []
        for (const el of flow.querySelectorAll(anchorSelector)) {
          const key = el.dataset.chatNodeKey
          if (keys.has(key) && el.closest('[data-chat-flow]') === flow && el.getClientRects().length) anchors.push({ el, key })
        }
        if (anchors.length && (!best || anchors.length > best.anchors.length)) best = { port, flow, anchors }
      }
      return best
    }

    function useReading(rows, onSelect, onFailure) {
      const api = useRef(null)
      useLayoutEffect(() => {
        if (!rows.length) return
        let view, frame = 0, flash, selected, lastTop, dirty = false
        const observer = new ResizeObserver(schedule)
        // The chat view can be remounted without a change to the session snapshot.
        // Ignore streamed text and ordinary changes inside messages.
        const mounts = new MutationObserver(records => {
          if (dirty) return
          for (const record of records) {
            for (const el of [...record.addedNodes, ...record.removedNodes]) {
              if (el.nodeType !== 1) continue
              if (el.matches(anchorSelector) || el.matches('[data-chat-flow]') ||
                  el.querySelector(anchorSelector) || !view?.flow.isConnected) {
                dirty = true
                schedule()
                return
              }
            }
          }
        })
        function schedule() {
          if (!frame) frame = requestAnimationFrame(sample)
        }
        function connect() {
          dirty = false
          view?.port.removeEventListener('scroll', schedule)
          observer.disconnect()
          view = locate(rows)
          if (!view) return
          onFailure(false)
          observer.observe(view.port)
          observer.observe(view.flow)
          view.port.addEventListener('scroll', schedule, { passive: true })
        }
        function sample() {
          frame = 0
          if (dirty || !view?.flow.isConnected || !view.port.clientHeight) connect()
          if (!view) return
          const { port, anchors } = view
          if (selected && Math.abs(port.scrollTop - lastTop) < 2) return
          selected = null
          const line = port.getBoundingClientRect().top + Math.min(96, port.clientHeight * 0.2)
          const end = port.scrollHeight - port.clientHeight - port.scrollTop <= 2
          const i = readingIndex(anchors.length, n => anchors[n].el.getBoundingClientRect().top, line, end)
          if (i >= 0) onSelect(anchors[i].key)
        }
        api.current = key => {
          if (dirty || !view?.flow.isConnected || !view.anchors.some(a => a.key === key && a.el.isConnected)) connect()
          const el = view?.anchors.find(a => a.key === key)?.el
          if (!el?.getClientRects().length) { onFailure(true); return }
          const { port } = view
          const top = landingTop(port.scrollTop, el.getBoundingClientRect().top, port.getBoundingClientRect().top)
          port.scrollTo({ top, behavior: 'instant' })
          selected = key
          lastTop = port.scrollTop
          onSelect(key)
          onFailure(false)
          flash?.cancel()
          // The navigation anchor spans the column and includes the action row.
          // Only trace the actual bubble (or one attachment), never the anchor.
          const target = el.querySelector('[data-message-bubble]')
            ?? el.querySelector('[data-message-attachments] img, [data-message-attachments] > span[title]')
          const ring = '1.5px solid color-mix(in srgb, var(--dsw-alias-brand-primary) 42%, transparent)'
          flash = target?.animate?.([
            { outline: ring, outlineOffset: '-2px' },
            { outline: ring, outlineOffset: '-2px', offset: 0.25 },
            { outline: '1.5px solid transparent', outlineOffset: '-2px' },
          ], { duration: 1100, easing: 'ease-out' })
        }
        connect()
        mounts.observe(document.body, { childList: true, subtree: true })
        schedule()
        return () => {
          api.current = null
          cancelAnimationFrame(frame)
          flash?.cancel()
          observer.disconnect()
          mounts.disconnect()
          view?.port.removeEventListener('scroll', schedule)
        }
      }, [rows, onSelect, onFailure])
      return api
    }

    function ImageViewer({ image, close, t }) {
      const modal = useRef(null)
      const [zoom, setZoom] = useState(false)
      const [failed, setFailed] = useState(false)
      useLayoutEffect(() => {
        const dialog = modal.current
        dialog.showModal()
        return () => dialog.close()
      }, [])
      const toggle = () => setZoom(value => !value)
      return h('dialog', { className: 'dco-viewer', ref: modal, 'aria-label': t('view'),
        onCancel: e => { e.preventDefault(); close() }, onClick: e => { if (e.target === e.currentTarget) close() } },
        h('div', { className: 'dco-viewer-bar' },
          failed ? h('button', { type: 'button', onClick: () => setFailed(false) }, t('retry'))
            : h('button', { type: 'button', onClick: toggle }, t(zoom ? 'fit' : 'zoom')),
          h('button', { type: 'button', onClick: close, title: t('close'), 'aria-label': t('close') }, '✕')),
        !failed && h('div', { className: 'dco-photo', 'data-zoom': zoom },
          h('img', { src: image.url, alt: image.label, onClick: toggle, onError: () => setFailed(true) })))
    }

    function Thumbnail({ attachment, index, loadImage, preview, t }) {
      const button = useRef(null)
      const [url, setUrl] = useState(null)
      const [ready, setReady] = useState(false)
      const [failed, setFailed] = useState(false)
      const [attempt, setAttempt] = useState(0)
      useEffect(() => {
        let cancelled = false
        const load = async () => {
          try {
            const src = await loadImage(attachment)
            if (!src) throw new Error('empty image')
            if (!cancelled) setUrl(src)
          } catch { if (!cancelled) setFailed(true) }
        }
        const observer = new IntersectionObserver(entries => {
          if (cancelled || !entries.some(entry => entry.isIntersecting)) return
          observer.disconnect()
          void load()
        }, { root: button.current.closest('.dco-list'), rootMargin: '160px' })
        observer.observe(button.current)
        return () => { cancelled = true; observer.disconnect() }
      }, [attachment, loadImage, attempt])
      const label = attachment.name || `${t('image')} ${index + 1}`
      const action = t(failed ? 'imageRetry' : ready ? 'view' : 'imageLoading')
      function click() {
        if (failed) { setUrl(null); setReady(false); setFailed(false); setAttempt(n => n + 1) }
        else if (ready) preview({ url, label })
      }
      const aspect = attachment.width > 0 && attachment.height > 0 ? attachment.width / attachment.height : 1.5
      return h('button', { type: 'button', className: 'dco-thumb', ref: button, disabled: !ready && !failed,
        style: { '--dco-aspect': aspect },
        onClick: click, 'aria-label': `${action} · ${label}`, title: `${action} · ${label}` },
        failed ? t('imageRetry') : url ? h('img', { src: url, alt: label, decoding: 'async', onLoad: () => setReady(true), onError: () => setFailed(true) }) : '…')
    }

    function Row({ row, active, jump, t, partial, open, toggleOpen, loadImage, preview, report }) {
      const [overflow, setOverflow] = useState(false)
      const label = useRef(null)
      useLayoutEffect(() => {
        const el = label.current
        const measure = () => setOverflow(needsExpansion(row.label, el.scrollWidth, el.clientWidth) || (open && el.clientHeight > 22))
        const ro = new ResizeObserver(measure)
        ro.observe(el)
        measure()
        return () => ro.disconnect()
      }, [open, row.label])
      const toggle = open ? t('collapse') : t('expand')
      const images = row.images.filter(Boolean)
      const shown = open ? images : images.slice(0, 3)
      const expandable = overflow || images.length > 0
      // Count only rows whose display can actually change, including after resize.
      useLayoutEffect(() => {
        if (!expandable) return
        const update = delta => report(count => ({ total: count.total + delta, open: count.open + (open ? delta : 0) }))
        update(1)
        return () => update(-1)
      }, [expandable, open, report])
      return h('div', { className: 'dco-row', 'aria-current': active ? 'true' : undefined },
        h('button', { type: 'button', className: 'dco-text', onClick: () => jump(row.key) },
          h('span', { className: 'dco-number' }, partial ? '·' : String(row.number).padStart(2, '0')),
          h('span', { ref: label, className: open ? 'dco-label dco-open' : 'dco-label', dir: 'auto' }, row.label)),
        expandable && h('button', { type: 'button', className: 'dco-caret', 'aria-expanded': open,
          'aria-label': `${toggle} · ${partial ? row.clock : row.number}`, title: toggle, onClick: toggleOpen },
          h('svg', { viewBox: '0 0 16 16', width: 14, height: 14, 'aria-hidden': true },
            h('path', { d: open ? 'M4 10l4-4 4 4' : 'M4 6l4 4 4-4', fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round' }))),
        h('time', { dateTime: new Date(row.time).toISOString(), title: new Date(row.time).toLocaleString() }, row.clock),
        shown.length > 0 && h('div', { className: open ? 'dco-images dco-gallery' : 'dco-images' },
          shown.map((attachment, index) => h(Thumbnail, { key: `${attachment.attachmentId}:${index}`, attachment, index, loadImage, preview, t })),
          shown.length < images.length && h('button', { type: 'button', className: 'dco-more', title: t('expand'), onClick: toggleOpen }, `+${images.length - shown.length}`)))
    }

    function initialOrder() {
      try { return localStorage.getItem(orderKey) === '1' } catch { return false }
    }

    return {
      inject: ['slots', 'locale', 'sessions', 'sidebarRight', 'sidebarRightTabs', 'uiConversation'],
      apply(ctx) {
        const sidebar = ctx.sidebarRight
        const visible = new Map()
        const listeners = new Set()
        const subscribe = fn => { listeners.add(fn); return () => listeners.delete(fn) }
        const publish = () => listeners.forEach(fn => fn())
        ctx.effect(() => ctx.locale.register(locale, dictionaries))
        const translate = ctx.locale.bind(locale)
        ctx.effect(() => ctx.sidebarRightTabs.register({ id, kind, title: () => translate('title') }))

        // Carry an open outline into a newly selected conversation without
        // displacing an already visible file or terminal in that session.
        let current = sidebar.mounted.getSnapshot()
        let followTo
        ctx.effect(() => sidebar.mounted.subscribe(() => {
          const next = sidebar.mounted.getSnapshot()
          followTo = visible.has(current) ? next : undefined
          current = next
        }))

        function Header({ sessionId, t }) {
          const tabId = useSyncExternalStore(subscribe, () => visible.get(sessionId)?.values().next().value)
          const [failed, setFailed] = useState(false)
          useEffect(() => {
            if (sessionId !== followTo || current !== sessionId) return
            followTo = undefined
            try {
              if (!sidebar.isExpanded() && !visible.has(sessionId)) sidebar.openTab(kind)
            } catch { setFailed(true) }
          }, [sessionId])
          function toggle() {
            try {
              if (tabId != null) sidebar.hide(tabId)
              else sidebar.openTab(kind)
              setFailed(false)
            } catch { setFailed(true) }
          }
          return h(React.Fragment, null, h('style', null, css),
            h('button', { type: 'button', title: t(failed ? 'unavailable' : 'title'), 'aria-label': t('title'),
              'aria-pressed': tabId != null, className: 'dco-toggle', onClick: toggle }, h(Timeline, { toolbar: true })))
        }

        function Panel({ sessionId, useChat, useSession, useConversation, useProjection, t }) {
          const order = useChat(s => s.order)
          const nodes = useChat(s => s.nodes)
          const previous = useRef(null)
          const rows = useMemo(() => collect(order, nodes, previous.current), [order, nodes])
          useLayoutEffect(() => { previous.current = rows }, [rows])
          const folded = useConversation(s => !!s.inheritedHistoryFolded)
          const more = useSession(s => s.hasMore) && !folded
          const state = useSession(s => s.openState)
          const history = useSession(s => s.historyLoadStatus)
          const turns = useProjection('turnOutline')
          const [failed, setFailed] = useState(false)
          const [missing, setMissing] = useState(false)
          const [active, setActive] = useState(null)
          const [oldest, setOldest] = useState(initialOrder)
          const [expanded, setExpanded] = useState(() => expansion(false))
          const [counts, setCounts] = useState({ open: 0, total: 0 })
          const [preview, setPreview] = useState(null)
          const loadImage = useMemo(() => attachment => ctx.uiConversation.imageUrl(sessionId, attachment), [sessionId])
          const [now, setNow] = useState(Date.now)
          const api = useReading(rows, setActive, setMissing)
          const list = useRef(null)
          const pauseUntil = useRef(0)
          const attempted = useRef(false)
          const language = document.documentElement.lang || undefined
          const items = useMemo(() => arrange(rows, oldest, now, t, language), [rows, oldest, now, t, language])
          const loading = history === 'loading' || state === 'loading'
          const error = failed || history === 'error'
          useEffect(() => {
            const midnight = new Date(now)
            midnight.setHours(24, 0, 0, 0)
            const timer = setTimeout(() => setNow(Date.now()), Math.max(1, midnight.getTime() - Date.now()))
            return () => clearTimeout(timer)
          }, [now])
          async function load() {
            setFailed(false)
            try {
              const session = ctx.sessions.binding(sessionId)?.session
              if (!session) throw new Error('session unavailable')
              await session.loadThrough(0)
            } catch { setFailed(true) }
          }
          // Never expand folded inherited history. For exceptionally large chats,
          // wait for the reader to request the full history instead of blocking open.
          useEffect(() => {
            if (!more || state !== 'open' || loading || error || attempted.current) return
            attempted.current = true
            if (Array.isArray(turns) && turns.length <= 150) void load()
          }, [more, state, loading, error, turns])
          useLayoutEffect(() => {
            if (!active || Date.now() < pauseUntil.current) return
            const el = list.current?.querySelector('[aria-current=true]')
            if (!el) return
            const bounds = list.current.getBoundingClientRect()
            const row = el.getBoundingClientRect()
            if (row.top < bounds.top) list.current.scrollTop += row.top - bounds.top
            else if (row.bottom > bounds.bottom) list.current.scrollTop += Math.min(row.top - bounds.top, row.bottom - bounds.bottom)
          }, [active])
          useLayoutEffect(() => { list.current.scrollTop = 0 }, [oldest])
          function sort() {
            pauseUntil.current = 0
            setOldest(!oldest)
            try { localStorage.setItem(orderKey, oldest ? '0' : '1') } catch { /* in-memory preference */ }
          }
          function jump(key) {
            pauseUntil.current = 0
            api.current?.(key)
          }
          const pause = () => { pauseUntil.current = Date.now() + 2200 }
          function bulkToggle() {
            const { label, action, next } = bulkState(counts.open, counts.total, expanded.all)
            const glyph = { expanded: 'M4 6l4-4 4 4M4 10l4 4 4-4', collapsed: 'M4 2l4 4 4-4M4 14l4-4 4 4', mixed: 'M4 6l4-4 4 4M4 11h8' }
            return h('button', { type: 'button', title: t(action), 'aria-label': `${t(label)} · ${t(action)}`, onClick: () => {
              pause()
              setExpanded(expansion(next))
            } }, h('svg', { width: 15, height: 15, viewBox: '0 0 16 16', 'aria-hidden': true },
              h('path', { d: glyph[label],
                fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round' })),
              h('span', null, t(label)))
          }
          const status = text => h('div', { className: 'dco-status', role: 'status' }, text)
          return h('section', { className: 'dco-panel', 'aria-label': t('title') },
            h('div', { className: 'dco-bar' },
              h('span', null, `${rows.length}${more ? '+' : ''} ${t('count')}`),
              counts.total > 0 && h('div', { className: 'dco-bulk' }, bulkToggle()),
              h('button', { type: 'button', className: 'dco-sort', onClick: sort, title: t(oldest ? 'newest' : 'oldest') },
                h('span', { 'aria-hidden': true }, oldest ? '↑' : '↓'), t(oldest ? 'oldest' : 'newest'))),
            state === 'error' ? status(t('unavailable')) : loading ? status(t('loading')) : more
              ? h('button', { type: 'button', className: 'dco-load', onClick: load }, t(error ? 'retry' : 'earlier')) : null,
            missing && status(t('missing')),
            h('div', { className: 'dco-list', ref: list, onWheel: pause, onTouchMove: pause, onPointerDown: pause, onKeyDown: pause },
              !items.length && !loading && !more && state === 'open' && status(t('empty')),
              items.map(row => h(React.Fragment, { key: row.key },
                row.heading && h('div', { className: 'dco-heading' }, row.heading),
                h(Row, { row, t, active: row.key === active, jump, partial: more, open: isExpanded(expanded, row.key),
                  toggleOpen: () => setExpanded(value => toggleRow(value, row.key)), report: setCounts, loadImage, preview: setPreview })))),
            preview && h(ImageViewer, { image: preview, close: () => setPreview(null), t }))
        }

        function Body(props) {
          const { tab } = props.useTabInfo()
          const sessionId = props.sessionId
          useLayoutEffect(() => {
            if (!tab.visible) return
            const open = visible.get(sessionId) || new Set()
            open.add(tab.id)
            visible.set(sessionId, open)
            publish()
            return () => {
              open.delete(tab.id)
              if (!open.size) visible.delete(sessionId)
              publish()
            }
          }, [tab.id, tab.visible, sessionId])
          return tab.visible ? h(Panel, { ...props, key: sessionId }) : null
        }
        function Title({ t }) {
          return h('span', { className: 'dco-title' }, h(Timeline), t('title'))
        }
        function register(name, options, component) {
          ctx.slots.inject(name, () => ctx.slots.register({ name, locale, ...options }, component))
        }
        register('conversation.session.header.utilities', { id: kind, order: 5 }, Header)
        register('sidebar.right.pane.tab', { key: id }, Body)
        register('sidebar.right.pane.tab.title', { key: id }, Title)
      },
    }
  },
})
