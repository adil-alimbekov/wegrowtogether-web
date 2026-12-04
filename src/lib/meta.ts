// Заголовок вкладки и описание страницы для поисковиков и превью ссылок.
import { useEffect } from 'react'
const BASE = 'We Grow Together'
const DEFAULT_DESC = 'Растём вместе: от ожидания малыша до 18 лет. Что делать, если ребёнок…, чему он учится в каждом возрасте, гайды по гаджетам и SOS.'
function setMeta(sel: string, attr: string, val: string) {
  let m = document.head.querySelector<HTMLMetaElement>(sel)
  if (!m) { m = document.createElement('meta'); const [k, v] = sel.slice(5, -1).split('='); m.setAttribute(k, v.replace(/"/g, '')); document.head.appendChild(m) }
  m.setAttribute(attr, val)
}
export function useTitle(title?: string, desc?: string) {
  useEffect(() => {
    const full = title ? `${title} — ${BASE}` : `${BASE} — Растём вместе`
    document.title = full
    setMeta('meta[name="description"]', 'content', desc ?? DEFAULT_DESC)
    setMeta('meta[property="og:title"]', 'content', full)
    setMeta('meta[property="og:description"]', 'content', desc ?? DEFAULT_DESC)
  }, [title, desc])
}
