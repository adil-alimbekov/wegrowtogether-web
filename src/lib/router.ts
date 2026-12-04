// Роутер на обычных адресах (/sos, /situations/slug). Vercel отдаёт index.html на любой путь.
// Старые ссылки вида /#sos переводятся на новые адреса.
import { useEffect, useState } from 'react'

const strip = (p: string) => p.replace(/^\/+|\/+$/g, '')
const cur = () => strip(location.pathname)

function migrateHash() {
  const h = location.hash.slice(1)
  if (!h || h.includes('=') || h.startsWith('/')) return // токены входа Supabase и якоря не трогаем
  const name = h.split('?')[0]
  if (/^[a-z0-9/-]*$/.test(name)) history.replaceState(null, '', '/' + name + location.search)
}

const subs = new Set<() => void>()
const notify = () => subs.forEach(f => f())

export function go(name: string, opts: { replace?: boolean } = {}) {
  const [path, anchor] = name.split('#')
  const target = '/' + strip(path)
  if (target === location.pathname && !anchor) return
  history[opts.replace ? 'replaceState' : 'pushState'](null, '', target + (anchor ? '#' + anchor : ''))
  notify()
  if (!anchor) window.scrollTo(0, 0)
}

let installed = false
function install() {
  if (installed) return
  installed = true
  migrateHash()
  addEventListener('popstate', notify)
  // Внутренние ссылки <a href="/..."> переходят без перезагрузки страницы.
  document.addEventListener('click', e => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    const a = (e.target as Element).closest?.('a')
    if (!a || a.target || a.hasAttribute('download')) return
    const href = a.getAttribute('href')
    if (!href || !href.startsWith('/') || href.startsWith('//')) return
    e.preventDefault()
    go(href)
  })
}

export function useRoute() {
  install()
  const [r, setR] = useState(cur)
  useEffect(() => {
    const f = () => setR(cur())
    subs.add(f); return () => { subs.delete(f) }
  }, [])
  return r
}
