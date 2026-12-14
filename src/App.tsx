import { Community, CommunityThread, Moderate } from './screens/Community'
import { MyPlanPage } from './screens/MyPlan'
import { useEffect } from 'react'
import { Header, TabBar } from './components/Header'
import { Footer } from './components/Footer'
import { CookieBanner } from './components/CookieBanner'
import { Landing } from './screens/Landing'
import { Register } from './screens/Register'
import { Status } from './screens/Status'
import { Story } from './screens/Story'
import { Confirm } from './screens/Confirm'
import { Picks } from './screens/Picks'
import { Family } from './screens/Family'
import { Today } from './screens/Today'
import { SituationPage, SituationsList } from './screens/Situations'
import { Growth } from './screens/Growth'
import { GuidePage, GuidesList } from './screens/Guides'
import { NotFound } from './screens/NotFound'
import { Calendar } from './screens/Calendar'
import { Ideas } from './screens/Ideas'
import { Library, Clubs, Habits, More } from './screens/Extras'
import { ParentTest } from './screens/ParentTest'
import { Feedback } from './screens/Feedback'
import { Join } from './screens/FamilyShare'
import { Kids } from './screens/Kids'
import { Plans, Gate } from './screens/Plans'
import { ChildForm, PregnancyForm } from './screens/ChildForm'
import { Privacy, Sos } from './screens/Sos'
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
  if (needUser && !user) screen = <Register />
  else if (LIVE && user && !agreed && !['', 'sos', 'privacy', 'situations', 'growth', 'guides', 'ideas', 'library', 'clubs', 'habits', 'more', 'feedback', 'parent-test', 'join', 'kids', 'plans', 'my-plan', 'community', 'moderate'].includes(sec)) screen = <Register key="finish" finish />
  else if (route === 'login') screen = user && onboarded ? <Today /> : <Register key="login" login />
  else if (route === 'register') screen = user ? (onboarded ? <Today /> : <Status />) : <Register />
  else if (route === 'status') screen = <Status />
  else if (route === 'story') screen = <Story />
  else if (route === 'confirm') screen = <Confirm />
  else if (route === 'picks') screen = <Picks />
  else if (route === 'today' || route === 'home') screen = <Today />
  else if (route === 'family') screen = <Family />
  else if (route === 'calendar') screen = <Gate f="calendar" title={t.cal_title}><Calendar /></Gate>
  else if (route === 'ideas') screen = <Ideas />
  else if (route === 'library') screen = <Library />
  else if (route === 'clubs') screen = <Gate f="clubs" title={t.cl_title}><Clubs /></Gate>
  else if (route === 'habits') screen = <Gate f="habits" title={t.hb_title}><Habits /></Gate>
  else if (route === 'parent-test') screen = <Gate f="parent_test" title={t.pt_title}><ParentTest /></Gate>
  else if (route === 'more') screen = <More />
  else if (route === 'feedback') screen = <Feedback />
  else if (route === 'kids') screen = <Gate f="kids_mode" title={t.kids_t}><Kids /></Gate>
  else if (route === 'plans') screen = <Plans />
  else if (route === 'community') screen = <Gate f="community" title={t.cm_title}><Community /></Gate>
  else if (sec === 'community' && param) screen = <Gate f="community" title={t.cm_title}><CommunityThread id={param} /></Gate>
  else if (route === 'moderate') screen = <Moderate />
  else if (route === 'my-plan') screen = <Gate f="voice_plan" title={t.mp_title}><MyPlanPage /></Gate>
  else if (sec === 'join' && param) screen = <Join key={param} code={param} />
  else if (route === 'child-new') screen = <ChildForm key="new" />
  else if (route.startsWith('child-')) screen = <ChildForm key={route} id={route.slice(6)} />
  else if (route === 'pregnancy') screen = <PregnancyForm />
  else if (route === 'sos') screen = <Sos />
  else if (route === 'privacy') screen = <Privacy />
  else if (sec === 'situations') screen = param ? <SituationPage key={param} slug={param} /> : <SituationsList />
  else if (sec === 'growth') screen = <Growth key={param} param={param} />
  else if (sec === 'guides') screen = param ? <GuidePage key={param} slug={param} /> : <GuidesList />
  else if (route === '') screen = <Landing />
  else screen = <NotFound />

  return (
    <>
      <Header />
      {screen}
      {!flow && <Footer />}
      {!flow && <TabBar />}
      <CookieBanner />
    </>
  )
}
