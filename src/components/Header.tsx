import type { ReactNode } from 'react'
import { setState, useStore } from '../lib/store'
import { useT } from '../lib/useT'
import { useRoute } from '../lib/router'
import { Mark } from './Logo'
import { LIVE, rememberReturn } from '../lib/backend'
import { IAuto, IBubble, IHome, IMoon, ISprout, ISun, ICal, IMore, IIdea } from './icons'

const section = (route: string) => route.split('/')[0]

export function Header() {
  const { t, lang } = useT()
  const route = useRoute()
  const theme = useStore(s => s.theme)
  const user = useStore(s => s.user)
  const onboarded = useStore(s => s.onboarded)
  const inApp = !!(user && onboarded)
  const next = theme === 'auto' ? 'light' : theme === 'light' ? 'dark' : 'auto'
  const label = theme === 'auto' ? t.theme_auto : theme === 'light' ? t.theme_light : t.theme_dark
  const here = section(route)
  const links: [string, string][] = [['situations', t.nav_situations], ['growth', t.nav_growth], ['ideas', t.nav_ideas], ['guides', t.nav_guides]]
  return (
    <header className="hdr">
      <a className="skip" href="#main">{t.skip}</a>
      <div className="wrap">
        <a className="logo" href={inApp ? '/today' : '/'}>
          <Mark />
          <span className="brand"><span className="short">WeGrow</span><span className="full">We Grow Together</span></span>
        </a>
        <nav className="topnav" aria-label={t.nav_main}>
          {inApp && <a href="/today" aria-current={here === 'today' ? 'page' : undefined}>{t.nav_today}</a>}
          {links.map(([to, l]) => <a key={to} href={'/' + to} aria-current={here === to ? 'page' : undefined}>{l}</a>)}
          {inApp && <a href="/calendar" aria-current={here === 'calendar' ? 'page' : undefined}>{t.nav_calendar}</a>}
          {inApp && <a href="/family" aria-current={here === 'family' ? 'page' : undefined}>{t.nav_family}</a>}
          <a href="/more" aria-current={['more', 'library', 'clubs', 'habits', 'parent-test'].includes(here) ? 'page' : undefined}>{t.nav_more}</a>
        </nav>
        <div className="hdr-tools">
          <div className="seg" role="group" aria-label="Язык / Тил">
            <button aria-pressed={lang === 'ru'} onClick={() => setState({ lang: 'ru' })}>RU</button>
            <button aria-pressed={lang === 'kg'} onClick={() => setState({ lang: 'kg' })}>KG</button>
          </div>
          <button className="icon-btn" onClick={() => setState({ theme: next })} aria-label={label} title={label}>
            {theme === 'auto' ? <IAuto /> : theme === 'light' ? <ISun /> : <IMoon />}
          </button>
          {!inApp && <>
            {LIVE && <a className="btn btn-soft btn-sm cta-sm" href="/login" onClick={() => rememberReturn()}>{t.nav_login}</a>}
            <a className="btn btn-primary btn-sm cta-sm" href="/register">{t.hero_cta}</a>
          </>}
          <a className="sos-btn" href="/sos">{t.nav_sos}</a>
        </div>
      </div>
    </header>
  )
}

const MORE = ['more', 'family', 'guides', 'library', 'clubs', 'habits', 'parent-test', 'ideas']

/** Нижнее меню на телефоне — как в приложении. */
export function TabBar() {
  const { t } = useT()
  const route = useRoute()
  const user = useStore(s => s.user)
  const onboarded = useStore(s => s.onboarded)
  const inApp = !!(user && onboarded)
  const here = section(route)
  const items: [string, string, ReactNode, boolean][] = [
    [inApp ? '/today' : '/', t.nav_today, <IHome />, inApp ? here === 'today' : here === ''],
    ['/situations', t.nav_situations, <IBubble />, here === 'situations'],
    ['/growth', t.nav_growth, <ISprout />, here === 'growth'],
    inApp ? ['/calendar', t.nav_calendar, <ICal />, here === 'calendar'] : ['/ideas', t.nav_ideas, <IIdea />, here === 'ideas'],
    ['/more', t.nav_more, <IMore />, MORE.includes(here)],
  ]
  return (
    <nav className="tabbar" aria-label={t.nav_main}>
      {items.map(([to, l, ic, on]) => (
        <a key={l} href={to} aria-current={on ? 'page' : undefined}>{ic}<span>{l}</span></a>
      ))}
    </nav>
  )
}
