// Экраны грузятся отдельными частями: первый заход скачивает только нужную страницу.
// preloadRoute() вызывается до первого рендера, чтобы заранее отрисованный HTML не мигал.
import { lazy, type ComponentType } from 'react'
export { Plans } from './Plans'

const M = {
  Landing: () => import('./Landing'), Register: () => import('./Register'), Status: () => import('./Status'),
  Story: () => import('./Story'), Confirm: () => import('./Confirm'), Picks: () => import('./Picks'),
  Family: () => import('./Family'), Today: () => import('./Today'), Situations: () => import('./Situations'),
  Growth: () => import('./Growth'), Guides: () => import('./Guides'), NotFound: () => import('./NotFound'),
  Calendar: () => import('./Calendar'), Ideas: () => import('./Ideas'), Extras: () => import('./Extras'),
  ParentTest: () => import('./ParentTest'), Feedback: () => import('./Feedback'), FamilyShare: () => import('./FamilyShare'),
  Kids: () => import('./Kids'), ChildForm: () => import('./ChildForm'), Sos: () => import('./Sos'),
  Community: () => import('./Community'), MyPlan: () => import('./MyPlan'), Legal: () => import('./Legal'), Admin: () => import('./Admin'), Watch: () => import('./Watch'),
}
type Mod = keyof typeof M

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function L<K extends Mod>(mod: K, name: string): ComponentType<any> {
  return lazy(() => M[mod]().then(m => ({ default: (m as unknown as Record<string, ComponentType<unknown>>)[name] })))
}

export const Landing = L('Landing', 'Landing'), Register = L('Register', 'Register'), Status = L('Status', 'Status')
export const Story = L('Story', 'Story'), Confirm = L('Confirm', 'Confirm'), Picks = L('Picks', 'Picks')
export const Family = L('Family', 'Family'), Today = L('Today', 'Today')
export const SituationPage = L('Situations', 'SituationPage'), SituationsList = L('Situations', 'SituationsList')
export const Growth = L('Growth', 'Growth'), GuidePage = L('Guides', 'GuidePage'), GuidesList = L('Guides', 'GuidesList')
export const NotFound = L('NotFound', 'NotFound'), Calendar = L('Calendar', 'Calendar'), Ideas = L('Ideas', 'Ideas')
export const Library = L('Extras', 'Library'), Clubs = L('Extras', 'Clubs'), Habits = L('Extras', 'Habits'), More = L('Extras', 'More')
export const ParentTest = L('ParentTest', 'ParentTest'), Feedback = L('Feedback', 'Feedback'), Join = L('FamilyShare', 'Join')
export const Kids = L('Kids', 'Kids'), ChildForm = L('ChildForm', 'ChildForm'), PregnancyForm = L('ChildForm', 'PregnancyForm')
export const Privacy = L('Sos', 'Privacy'), Sos = L('Sos', 'Sos')
export const Community = L('Community', 'Community'), CommunityThread = L('Community', 'CommunityThread'), Moderate = L('Community', 'Moderate')
export const MyPlanPage = L('MyPlan', 'MyPlanPage'), Legal = L('Legal', 'Legal'), Admin = L('Admin', 'Admin'), Watch = L('Watch', 'Watch')

const BY_SEC: Record<string, Mod> = {
  '': 'Landing', register: 'Register', login: 'Register', status: 'Status', story: 'Story', confirm: 'Confirm', picks: 'Picks',
  family: 'Family', today: 'Today', home: 'Today', situations: 'Situations', growth: 'Growth', guides: 'Guides',
  calendar: 'Calendar', ideas: 'Ideas', library: 'Extras', clubs: 'Extras', habits: 'Extras', more: 'Extras',
  'parent-test': 'ParentTest', feedback: 'Feedback', join: 'FamilyShare', kids: 'Kids', pregnancy: 'ChildForm',
  sos: 'Sos', privacy: 'Sos', community: 'Community', moderate: 'Community', 'my-plan': 'MyPlan',
  offer: 'Legal', payment: 'Legal', contacts: 'Legal', admin: 'Admin', watch: 'Watch',
}
/** Заранее загрузить экран текущего адреса (и «Сегодня» для вошедших — туда ведут многие адреса). */
export function preloadRoute(path: string, signedIn: boolean): Promise<unknown> {
  const sec = path.replace(/^\/+|\/+$/g, '').split('/')[0]
  const mod: Mod = sec.startsWith('child-') ? 'ChildForm' : BY_SEC[sec] ?? 'NotFound'
  const extra = signedIn && (sec === '' || sec === 'login' || sec === 'register') ? [M.Today()] : []
  return Promise.all([M[mod](), ...extra]).catch(() => {})
}

/** Когда страница уже открыта, тихо докачать остальные экраны: переходы станут мгновенными,
 *  а сервис-воркер положит их в кэш для работы без интернета. В режиме экономии трафика не качаем. */
export function prefetchAll() {
  const c = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection
  if (c?.saveData || /2g/.test(c?.effectiveType ?? '')) return
  const run = () => { for (const f of Object.values(M)) f().catch(() => {}) }
  const w = window as Window & { requestIdleCallback?: (f: () => void, o?: { timeout: number }) => number }
  setTimeout(() => (w.requestIdleCallback ? w.requestIdleCallback(run, { timeout: 5000 }) : run()), 2500)
}
