// Страница тарифов и заглушка «Доступно в подписке».
import { useState, type ReactNode } from 'react'
import { FEATURE_PLAN, PRICE, activePlan, startTrial, trialLeft, type Feature, type Plan } from '../lib/plan'
import { sendBetaFeedback } from '../lib/backend'
import { useStore } from '../lib/store'
import { useT } from '../lib/useT'
import { fmt } from '../i18n'
import { useTitle } from '../lib/meta'
import { ICheck, IArrow } from '../components/icons'

const som = (n: number, lang: 'ru' | 'kg') => n.toLocaleString(lang === 'kg' ? 'ky-KG' : 'ru-RU').replace(/ |,/g, ' ')

export function Plans() {
  const { t, lang } = useT()
  useTitle(t.pl_title, t.pl_lead)
  const st = useStore(s => s)
  const cur = activePlan(st)
  const left = trialLeft(st)
  const [year, setYear] = useState(true)
  const [wanted, setWanted] = useState<Plan | null>(null)
  const want = async (p: Exclude<Plan, 'free'>) => {
    await sendBetaFeedback({ kind: 'idea', message: `Заявка на тариф: ${p === 'good' ? 'Хорошие родители' : 'Лучшие родители'}, ${year ? 'год' : 'месяц'}`, page: '/plans', lang })
    setWanted(p)
  }
  const Paid = ({ p, title, inc, list, hi }: { p: Exclude<Plan, 'free'>; title: string; inc: string; list: string[]; hi?: boolean }) => (
    <section className={'plan' + (hi ? ' hi' : '')} aria-labelledby={'pl-' + p}>
      <div className="plan-h">
        <h2 id={'pl-' + p}>{title}</h2>
        {cur === p && <span className="pill s">{t.pl_now}</span>}
      </div>
      <p className="plan-price"><b>{som(year ? PRICE[p].year : PRICE[p].month, lang)}</b> {t.pl_som} <span>{year ? t.pl_year : t.pl_month}</span></p>
      {year && <p className="small plan-save">{t.pl_save} · ≈ {som(Math.round(PRICE[p].year / 12), lang)} {t.pl_som} {t.pl_month}</p>}
      <p className="small" style={{ fontWeight: 600 }}>{inc}</p>
      <ul className="vlist">{list.map(x => <li key={x}><ICheck />{x}</li>)}</ul>
      {wanted === p ? <p className="note" role="status">{t.pl_want_done}</p>
        : <button className={'btn ' + (hi ? 'btn-primary' : 'btn-ghost')} onClick={() => want(p)}>{t.pl_want}</button>}
    </section>
  )
  return (
    <main id="main" className="page">
      <div className="wrap">
        <header className="page-h"><h1>{t.pl_title}</h1><p className="lead">{t.pl_lead}</p></header>

        <div className="trial-box">
          {left > 0 ? <b>{fmt(t.pl_trial_on, { n: left })}</b>
            : st.trialUsed ? <span className="small">{t.pl_trial_used}</span>
            : <><button className="btn btn-primary" onClick={startTrial}>{t.pl_trial}</button><span className="small">{t.pl_trial_note}</span></>}
        </div>

        <div className="seg plan-seg" role="group" aria-label={t.pl_title}>
          <button aria-pressed={!year} onClick={() => setYear(false)}>{t.pl_per_month}</button>
          <button aria-pressed={year} onClick={() => setYear(true)}>{t.pl_per_year}</button>
        </div>

        <div className="plans">
          <section className="plan free" aria-labelledby="pl-free">
            <div className="plan-h"><h2 id="pl-free">{t.pl_free}</h2>{cur === 'free' && <span className="pill s">{t.pl_now}</span>}</div>
            <p className="plan-price"><b>0</b> {t.pl_som}</p>
            <ul className="vlist">{t.pl_f_free.map(x => <li key={x}><ICheck />{x}</li>)}</ul>
          </section>
          <Paid p="good" title={t.pl_good} inc={t.pl_includes_good} list={t.pl_f_good} hi />
          <Paid p="best" title={t.pl_best} inc={t.pl_includes_best} list={t.pl_f_best} />
        </div>
        <p className="small" style={{ marginTop: 18 }}>{t.pl_pay_soon}</p>
      </div>
    </main>
  )
}

/** Показывает детей, если функция доступна, иначе — понятную заглушку со ссылкой на тарифы. */
export function Gate({ f, children, inline, title }: { f: Feature; children: ReactNode; inline?: boolean; title?: string }) {
  const ok = useStore(s => {
    const need = FEATURE_PLAN[f]
    const r = { free: 0, good: 1, best: 2 }
    return r[activePlan(s)] >= r[need]
  })
  if (ok) return <>{children}</>
  return <LockCard need={FEATURE_PLAN[f]} inline={inline} title={title} />
}

export function LockCard({ need, inline, note, title }: { need: Plan; inline?: boolean; note?: string; title?: string }) {
  const { t } = useT()
  const name = need === 'best' ? t.pl_best : t.pl_good
  const body = (
    <div className={'lock' + (inline ? ' inline' : '')}>
      <span className="lock-ic" aria-hidden="true">🔒</span>
      <div className="stack" style={{ gap: 4 }}>
        <b>{fmt(t.pl_lock_t, { p: name })}</b>
        {note && <span className="small">{note}</span>}
      </div>
      <a className="btn btn-primary btn-sm" href="/plans">{t.pl_lock_go}<IArrow /></a>
    </div>
  )
  if (inline) return body
  return <main id="main" className="page"><div className="wrap narrow">{title && <header className="page-h"><h1>{title}</h1></header>}{body}</div></main>
}
