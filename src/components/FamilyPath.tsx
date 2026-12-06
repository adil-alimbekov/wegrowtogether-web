// «Путь семьи» — уровни по реальным делам, без соревнования и чувства вины.
// Считается из того, что уже отмечено в приложении; шаги только прибавляются.
import { useStore, type State } from '../lib/store'
import { useT } from '../lib/useT'
import { fmt } from '../i18n'
import { IArrow } from './icons'

type Step = { key: 'sit' | 'habit' | 'guide' | 'r18' | 'time' | 'event'; n: number; w: number; href: string }
const LEVELS = [0, 5, 15, 35, 70, 120]

export function pathSteps(s: State): Step[] {
  const fb = Object.entries(s.feedback)
  const c = (pre: string, v = 'done') => fb.filter(([k, x]) => k.startsWith(pre) && x === v).length
  return [
    { key: 'sit', n: c('sit:', 'useful'), w: 2, href: '/situations' },
    { key: 'habit', n: c('h:'), w: 3, href: '/habits' },
    { key: 'guide', n: c('g:'), w: 1, href: '/guides' },
    { key: 'r18', n: c('r18:'), w: 1, href: '/growth/18' },
    { key: 'time', n: Object.values(s.timeLog).filter(x => x.minutes > 0).length, w: 1, href: '/today' },
    { key: 'event', n: s.events.length, w: 1, href: '/calendar' },
  ]
}
export function pathLevel(points: number) {
  let lv = 0
  while (lv + 1 < LEVELS.length && points >= LEVELS[lv + 1]) lv++
  const next = LEVELS[lv + 1]
  return { lv, next, progress: next ? (points - LEVELS[lv]) / (next - LEVELS[lv]) : 1 }
}

export function FamilyPath() {
  const { t } = useT()
  const s = useStore(x => x)
  const steps = pathSteps(s)
  const points = steps.reduce((n, x) => n + x.n * x.w, 0)
  const { lv, next, progress } = pathLevel(points)
  // подсказка: то, чего в семье пока меньше всего
  const year = new Date().getFullYear()
  const teen = s.children.some(k => year - k.birthYear >= 10) // чек-лист «к 18» подсказываем только семьям со школьниками постарше
  const hint = steps.filter(x => x.key !== 'r18' || teen).sort((a, b) => a.n - b.n)[0]
  return (
    <section className="panel path-card">
      <div className="path-head">
        <div className="path-trail" aria-hidden="true">
          {LEVELS.map((_, i) => <i key={i} data-on={i <= lv || undefined} />)}
        </div>
        <p className="small">{t.pa_title}</p>
        <h2>{t.pa_levels[lv]}</h2>
        {next ? <>
          <div className="meter"><i style={{ width: `${Math.round(progress * 100)}%` }} /></div>
          <p className="small">{fmt(t.pa_next, { n: next - points, l: t.pa_levels[lv + 1] })}</p>
        </> : <p className="small">{t.pa_top}</p>}
      </div>
      <ul className="path-steps">
        {steps.filter(x => x.n > 0).map(x => <li key={x.key}>{t[`pa_${x.key}`]}: <b>{x.n}</b></li>)}
      </ul>
      <a className="more-link" href={hint.href}>{t[`pa_hint_${hint.key}`]}<IArrow /></a>
    </section>
  )
}
