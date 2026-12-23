// «Поделиться»: меню телефона, если есть; иначе WhatsApp, Telegram и «Скопировать ссылку».
import { useState } from 'react'
import { IShare } from './icons'
import { useT } from '../lib/useT'

export function Share({ title, text }: { title: string; text?: string }) {
  const { lang } = useT()
  const [open, setOpen] = useState(false)
  const [copied, setCopied] = useState(false)
  const url = location.origin + location.pathname
  const L = lang === 'kg'
    ? { share: 'Бөлүшүү', copy: 'Шилтемени көчүрүү', copied: 'Көчүрүлдү', msg: 'Карап көрчү, пайдалуу экен:' }
    : { share: 'Поделиться', copy: 'Скопировать ссылку', copied: 'Скопировано', msg: 'Посмотри, полезно:' }
  const msg = `${L.msg} ${title}\n${url}`
  const click = async () => {
    const nav = navigator as Navigator & { share?: (d: ShareData) => Promise<void> }
    if (nav.share && matchMedia('(pointer: coarse)').matches) {
      try { await nav.share({ title, text: text ? `${title}. ${text}` : title, url }); return } catch (e) { if ((e as Error).name === 'AbortError') return }
    }
    setOpen(o => !o)
  }
  const copy = async () => {
    try { await navigator.clipboard.writeText(url) } catch { /* старые браузеры: ссылка видна в адресной строке */ }
    setCopied(true); setTimeout(() => setCopied(false), 2000)
  }
  return (
    <div className="share">
      <button type="button" className="btn btn-soft btn-sm" onClick={click} aria-expanded={open}><IShare />{L.share}</button>
      {open && <div className="share-menu" role="group" aria-label={L.share}>
        <a className="btn btn-ghost btn-sm" href={'https://wa.me/?text=' + encodeURIComponent(msg)} target="_blank" rel="noopener noreferrer">WhatsApp</a>
        <a className="btn btn-ghost btn-sm" href={'https://t.me/share/url?url=' + encodeURIComponent(url) + '&text=' + encodeURIComponent(`${L.msg} ${title}`)} target="_blank" rel="noopener noreferrer">Telegram</a>
        <button type="button" className="btn btn-ghost btn-sm" onClick={copy} aria-live="polite">{copied ? L.copied : L.copy}</button>
      </div>}
    </div>
  )
}
