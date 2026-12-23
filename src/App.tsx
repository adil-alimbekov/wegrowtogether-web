import { Suspense, useEffect } from 'react'
import { Header, TabBar } from './components/Header'
import { Footer } from './components/Footer'
import { CookieBanner } from './components/CookieBanner'
import { Gate } from './screens/Plans'
import * as S from './screens/lazy'
import { useRoute } from './lib/router'
import { hasConsent, useStore } from './lib/store'
import { applyTheme } from './lib/theme'
import { LIVE, startSync } from './lib/backend'
import { dict } from './i18n'

startSync()

export default function App() {
  const route = useRoute()
  const theme = useStore(s => s.theme)
  const lang = useStore(s => s.lang)
  const t = dict[lang]
  const user = useStore(s => s.user)
  const onboarded = useStore(s => s.onboarded)
  const agreed = useStore(s => hasConsent(s, 'B') && hasConsent(s, 'C'))

  useEffect(() => {
    applyTheme(theme)
    const mq = matchMedia('(prefers-color-scheme: dark)')
    const f = () => applyTheme(theme)
    mq.addEventListener('change', f)
    const id = setInterval(f, 60_000) // вечерний режим включается сам в 21:00
    return () => { mq.removeEventListener('change', f); clearInterval(id) }
  }, [theme])
  useEffect(() => { document.documentElement.lang = lang === 'kg' ? 'ky' : 'ru' }, [lang])

  const [sec, param] = route.split('/')
  const needUser = ['status', 'story', 'confirm', 'picks', 'today', 'family', 'calendar', 'child-new', 'pregnancy'].includes(route) || route.startsWith('child-')
  const flow = ['register', 'login', 'status', 'story', 'confirm', 'picks', 'child-new', 'pregnancy'].includes(route) || route.startsWith('child-')
  let screen
  if (needUser && !user) screen = <S.Register />
  else if (LIVE && user && !agreed && !['', 'sos', 'privacy', 'offer', 'payment', 'contacts', 'situations', 'growth', 'guides', 'ideas', 'library', 'clubs', 'habits', 'more', 'feedback', 'parent-test', 'join', 'kids', 'plans', 'my-plan', 'community', 'moderate', 'admin', 'watch'].includes(sec)) screen = <S.Register key="finish" finish />
  else if (route === 'login') screen = user && onboarded ? <S.Today /> : <S.Register key="login" login />
  else if (route === 'register') screen = user ? (onboarded ? <S.Today /> : <S.Status />) : <S.Register />
  else if (route === 'status') screen = <S.Status />
  else if (route === 'story') screen = <S.Story />
  else if (route === 'confirm') screen = <S.Confirm />
  else if (route === 'picks') screen = <S.Picks />
  else if (route === 'today' || route === 'home') screen = <S.Today />
  else if (route === 'family') screen = <S.Family />
  else if (route === 'calendar') screen = <Gate f="calendar" title={t.cal_title}><S.Calendar /></Gate>
  else if (route === 'ideas') screen = <S.Ideas />
  else if (route === 'library') screen = <S.Library />
  else if (route === 'clubs') screen = <Gate f="clubs" title={t.cl_title}><S.Clubs /></Gate>
  else if (route === 'habits') screen = <Gate f="habits" title={t.hb_title}><S.Habits /></Gate>
  else if (route === 'parent-test') screen = <Gate f="parent_test" title={t.pt_title}><S.ParentTest /></Gate>
  else if (route === 'more') screen = <S.More />
  else if (route === 'feedback') screen = <S.Feedback />
  else if (route === 'kids') screen = <Gate f="kids_mode" title={t.kids_t}><S.Kids /></Gate>
  else if (route === 'plans') screen = <S.Plans />
  else if (route === 'community') screen = <Gate f="community" title={t.cm_title}><S.Community /></Gate>
  else if (sec === 'community' && param) screen = <Gate f="community" title={t.cm_title}><S.CommunityThread id={param} /></Gate>
  else if (route === 'moderate') screen = <S.Moderate />
  else if (route === 'admin') screen = <S.Admin />
  else if (route === 'watch') screen = <S.Watch />
  else if (route === 'my-plan') screen = <Gate f="voice_plan" title={t.mp_title}><S.MyPlanPage /></Gate>
  else if (sec === 'join' && param) screen = <S.Join key={param} code={param} />
  else if (route === 'child-new') screen = <S.ChildForm key="new" />
  else if (route.startsWith('child-')) screen = <S.ChildForm key={route} id={route.slice(6)} />
  else if (route === 'pregnancy') screen = <S.PregnancyForm />
  else if (route === 'sos') screen = <S.Sos />
  else if (route === 'privacy') screen = <S.Privacy />
  else if (route === 'offer' || route === 'payment' || route === 'contacts') screen = <S.Legal key={route} doc={route} />
  else if (sec === 'situations') screen = param ? <S.SituationPage key={param} slug={param} /> : <S.SituationsList />
  else if (sec === 'growth') screen = <S.Growth key={param} param={param} />
  else if (sec === 'guides') screen = param ? <S.GuidePage key={param} slug={param} /> : <S.GuidesList />
  else if (route === '') screen = <S.Landing />
  else screen = <S.NotFound />

  return (
    <>
      <Header />
      <Suspense fallback={<main id="main" className="page" aria-busy="true" />}>{screen}</Suspense>
      {!flow && <Footer />}
      {!flow && <TabBar />}
      <CookieBanner />
    </>
  )
}
