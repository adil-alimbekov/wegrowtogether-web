// Страница тарифов и заглушка «Доступно в подписке».
import { useEffect, useState, type ReactNode } from 'react'
import { FEATURE_PLAN, PRICE, activePlan, type Feature, type Plan } from '../lib/plan'
import { loginThen, payEnabled, paymentStatus, sendBetaFeedback, startPay } from '../lib/backend'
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
  const [year, setYear] = useState(true)
  const [wanted, setWanted] = useState<Plan | null>(null)
  const [canPay, setCanPay] = useState(false)
  const [busy, setBusy] = useState<Plan | null>(null)
  const [payMsg, setPayMsg] = useState('')
  const paidId = new URLSearchParams(location.search).get('paid')
  useEffect(() => { payEnabled().then(setCanPay) }, [])
  // Возврат со страницы Finik: ждём вебхук до 2 минут.
  useEffect(() => {
    if (!paidId) return
    let n = 0, stop = false
    setPayMsg(t.pl_pay_wait)
    const tick = async () => {
      if (stop) return
      const s = await paymentStatus(paidId)
      if (s === 'paid') return setPayMsg(t.pl_pay_ok)
      if (s === 'short') return setPayMsg(t.pl_pay_short)
      if (++n >= 40) return setPayMsg(t.pl_pay_slow)
      setTimeout(tick, 3000)
    }
    tick()
    return () => { stop = true }
  }, [paidId]) // eslint-disable-line react-hooks/exhaustive-deps
  const pay = async (p: Exclude<Plan, 'free'>) => {
    if (!st.user) { loginThen('/plans'); return }
    setBusy(p); setPayMsg('')
    const r = await startPay(p, year ? 'year' : 'month', lang)
    if ('url' in r) { location.href = r.url; return }
    setBusy(null)
    if (r.error === 'auth') loginThen('/plans')
    else setPayMsg(r.error === 'rate' ? t.pl_pay_rate : t.pl_pay_err)
  }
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
      {cur === p ? <p className="note" role="status">{st.plan?.until ? (lang === 'kg' ? `${new Date(st.plan.until).toLocaleDateString('ky-KG')} чейин ачык` : `Открыт до ${new Date(st.plan.until).toLocaleDateString('ru-RU')}`) : (lang === 'kg' ? 'Ачык' : 'Открыт')}</p>
        : cur === 'best' ? null
        : canPay ? <button className={'btn ' + (hi ? 'btn-primary' : 'btn-ghost')} disabled={!!busy} aria-busy={busy === p} onClick={() => pay(p)}>{st.user ? `${t.pl_pay} ${som(year ? PRICE[p].year : PRICE[p].month, lang)} ${t.pl_som}` : t.pl_pay_login}</button>
        : wanted === p ? <p className="note" role="status">{t.pl_want_done}</p>
        : <button className={'btn ' + (hi ? 'btn-primary' : 'btn-ghost')} onClick={() => want(p)}>{t.pl_want}</button>}
    </section>
  )
  return (
    <main id="main" className="page">
      <div className="wrap">
        <header className="page-h"><h1>{t.pl_title}</h1><p className="lead">{t.pl_lead}</p></header>


        {payMsg && <p className="note" role="status" aria-live="polite" style={{ marginBottom: 16 }}>{payMsg}</p>}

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
        <p className="small" style={{ marginTop: 18 }}>{canPay ? t.pl_pay_note : t.pl_pay_soon}</p>
        <p className="small">{lang === 'kg'
          ? <>Төлөө менен <a className="link" href="/offer">ачык офертаны</a> кабыл аласыз. <a className="link" href="/payment">Төлөм жана кайтаруу</a> · <a className="link" href="/contacts">Байланыш</a></>
          : <>Оплачивая, вы принимаете <a className="link" href="/offer">публичную оферту</a>. <a className="link" href="/payment">Оплата и возврат</a> · <a className="link" href="/contacts">Контакты</a></>}</p>
      </div>
    </main>
  )
}

/** Показывает детей, если функция доступна, иначе — понятную заглушку со ссылкой на тарифы. */
// Что это за раздел — показываем на замке, чтобы было понятно, за что платить.
const PITCH: Partial<Record<Feature, { ru: string; kg: string }>> = {
  calendar: { ru: 'Дни рождения, кружки и врачи всей семьи в одном месте, с выгрузкой в календарь телефона, и «Время вместе» — сколько вы проводите с детьми.', kg: 'Бүт үй-бүлөнүн туулган күндөрү, ийримдери жана дарыгерлери бир жерде, телефон календарына жүктөө менен, жана «Бирге убакыт».' },
  clubs: { ru: 'Подбор кружков по характеру и интересам ребёнка: что попробовать и как выбрать вместе с ним.', kg: 'Баланын мүнөзүнө жана кызыгуусуна жараша ийримдерди тандоо: эмнени байкап көрүү жана аны менен бирге кантип тандоо.' },
  habits: { ru: 'Маленькие семейные привычки, правила и ритуалы, которые делают дом спокойнее: отметьте, что уже есть, и выберите одно новое на неделю.', kg: 'Үйдү тынчыраак кылган кичинекей үй-бүлөлүк адаттар, эрежелер жана салттар: барын белгилеп, жумага бир жаңысын тандаңыз.' },
  parent_test: { ru: 'Как вы росли сами и что сейчас влияет на ваше воспитание. Не оценка и не диагноз, а ваши сильные стороны и где нужна поддержка.', kg: 'Өзүңүз кантип чоңойгонсуз жана азыр тарбияңызга эмне таасир этет. Баа да, диагноз да эмес — күчтүү жактарыңыз жана колдоо керек жерлер.' },
  kids_mode: { ru: 'Экран для ребёнка 3–10 лет: «Как ты?», распорядок дня со звёздочками и таймер. Без рекламы и чатов.', kg: '3–10 жаштагы бала үчүн экран: «Кандайсың?», жылдызчалуу күн тартиби жана таймер. Жарнамасыз жана чатсыз.' },
  community: { ru: 'Сообщество родителей под псевдонимами, с модерацией каждого сообщения: вопросы, опыт и поддержка без осуждения.', kg: 'Лакап ат менен ата-энелер коомчулугу, ар бир билдирүү модерацияланат: суроолор, тажрыйба жана колдоо.' },
  voice_plan: { ru: 'Расскажите голосом, что происходит, — и получите план на неделю из 7 маленьких шагов. Рассказ не сохраняется.', kg: 'Эмне болуп жатканын үн менен айтып бериңиз — 7 кичинекей кадамдан турган жумалык план аласыз. Айтканыңыз сакталбайт.' },
}

export function Gate({ f, children, inline, title }: { f: Feature; children: ReactNode; inline?: boolean; title?: string }) {
  const { lang } = useT()
  const ok = useStore(s => {
    const need = FEATURE_PLAN[f]
    const r = { free: 0, good: 1, best: 2 }
    return r[activePlan(s)] >= r[need]
  })
  if (ok) return <>{children}</>
  return <LockCard need={FEATURE_PLAN[f]} inline={inline} title={title} note={PITCH[f]?.[lang]} />
}

export function LockCard({ need, inline, note, title }: { need: Plan; inline?: boolean; note?: string; title?: string }) {
  const { t, lang } = useT()
  const name = need === 'best' ? t.pl_best : t.pl_good
  const from = som(Math.round(PRICE[need === 'best' ? 'best' : 'good'].year / 12), lang)
  const body = (
    <div className={'lock' + (inline ? ' inline' : '')}>
      <span className="lock-ic" aria-hidden="true">🔒</span>
      <div className="stack" style={{ gap: 4 }}>
        <b>{fmt(t.pl_lock_t, { p: name })}</b>
        {note && <span className="small">{note}</span>}
        {!inline && <span className="small" style={{ fontWeight: 600 }}>{lang === 'kg' ? `жылдык төлөмдө айына ${from} сомдон, бүт үй-бүлө үчүн` : `от ${from} сом в месяц при оплате за год, для всей семьи`}</span>}
      </div>
      <a className="btn btn-primary btn-sm" href="/plans">{t.pl_lock_go}<IArrow /></a>
    </div>
  )
  if (inline) return body
  return <main id="main" className="page"><div className="wrap narrow">{title && <header className="page-h"><h1>{title}</h1></header>}{body}</div></main>
}

const daysLeft = (until?: string, now = Date.now()) => (until ? Math.ceil((Date.parse(until) - now) / 86400_000) : Infinity)
const fmtDate = (iso: string, lang: 'ru' | 'kg') => new Date(iso).toLocaleDateString(lang === 'kg' ? 'ky-KG' : 'ru-RU', { day: 'numeric', month: 'long', year: 'numeric' })

/** «Мой тариф» в профиле семьи. */
export function MyPlanCard() {
  const { t, lang } = useT()
  const st = useStore(s => s)
  const cur = activePlan(st)
  const name = cur === 'best' ? t.pl_best : cur === 'good' ? t.pl_good : t.pl_free
  const until = cur !== 'free' ? st.plan?.until : undefined
  const left = daysLeft(until)
  return (
    <section className="full panel stack" style={{ gap: 8 }} aria-labelledby="my-plan-h">
      <div className="section-h" style={{ margin: 0 }}>
        <h2 id="my-plan-h" style={{ fontSize: 22 }}>{lang === 'kg' ? 'Менин тарифим' : 'Мой тариф'}</h2>
        <a className={'btn btn-sm ' + (cur === 'free' || left <= 7 ? 'btn-primary' : 'btn-ghost')} href="/plans">
          {cur === 'free' ? (lang === 'kg' ? 'Тарифтер' : 'Тарифы') : left <= 7 ? (lang === 'kg' ? 'Узартуу' : 'Продлить') : (lang === 'kg' ? 'Толугураак' : 'Подробнее')}
        </a>
      </div>
      <p style={{ margin: 0 }}><b>{name}</b>{cur !== 'free' && (until
        ? <span className="small"> · {lang === 'kg' ? `${fmtDate(until, lang)} чейин` : `до ${fmtDate(until, lang)}`}</span>
        : <span className="small"> · {lang === 'kg' ? 'мөөнөтсүз' : 'бессрочно'}</span>)}</p>
      <p className="small" style={{ margin: 0 }}>{cur === 'free'
        ? (lang === 'kg' ? 'SOS, 10 кеңеш, 7 жашка чейинки «Өсөбүз» жана гайддар ар дайым акысыз.' : 'SOS, 10 разборов, «Растём» до 7 лет и гайды всегда бесплатны.')
        : (lang === 'kg' ? 'Тариф бүт үй-бүлөгө ачык. Автоматтык төлөм жок: мөөнөт бүткөндө өзүңүз узартасыз.' : 'Тариф открыт для всей семьи. Автосписаний нет: когда срок закончится, продлите сами.')}</p>
    </section>
  )
}

/** Напоминание за 3 дня до конца оплаченного тарифа. */
export function PlanEndingNote() {
  const { lang } = useT()
  const st = useStore(s => s)
  const cur = activePlan(st)
  const until = st.plan?.until
  const left = daysLeft(until)
  if (cur === 'free' || !until || left > 3) return null
  const when = left <= 1 ? (lang === 'kg' ? 'эртең' : 'завтра') : lang === 'kg' ? `${left} күндөн кийин` : `через ${left} дня`
  return (
    <div className="note row" role="status" style={{ justifyContent: 'space-between', marginBottom: 16, gap: 12 }}>
      <span>{lang === 'kg' ? `Тарифиңиз ${when} бүтөт.` : `Ваш тариф закончится ${when}.`}</span>
      <a className="btn btn-primary btn-sm" href="/plans">{lang === 'kg' ? 'Узартуу' : 'Продлить'}</a>
    </div>
  )
}
