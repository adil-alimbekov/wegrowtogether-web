// Тест «Под вас»: необязательное самонаблюдение родителя.
// Ответы хранятся только в этом браузере (отдельный ключ, не синхронизируется с сервером).
import { useState } from 'react'
import { PARENT_QS, SCALE_INFO } from '../content/parent-test'
import { situationBySlug } from '../content'
import { locSituation, useKg } from '../content/l10n'
import type { ParentQ } from '../content/types'
import { useT } from '../lib/useT'
import { fmt } from '../i18n'
import { useTitle } from '../lib/meta'
import { IArrow, IShield } from '../components/icons'

const KEY = 'wgt.pt'
type Scale = ParentQ['scale']
const SCALES: Scale[] = ['warmth', 'control', 'stress', 'repair', 'support']

function load(): Record<string, number> | null {
  try { return JSON.parse(localStorage.getItem(KEY) || 'null') } catch { return null }
}

/** Средний балл 1–5 по шкале с учётом обратных вопросов. */
export function scaleScores(ans: Record<string, number>): Record<Scale, number> {
  const out = {} as Record<Scale, number>
  for (const s of SCALES) {
    const qs = PARENT_QS.filter(q => q.scale === s && ans[q.id])
    out[s] = qs.length ? qs.reduce((n, q) => n + (q.reverse ? 6 - ans[q.id] : ans[q.id]), 0) / qs.length : 0
  }
  return out
}

export function ParentTest() {
  const { t, lang } = useT()
  useTitle(t.pt_title, t.pt_lead)
  const k = useKg()
  const [saved, setSaved] = useState(load)
  const [ans, setAns] = useState<Record<string, number>>({})
  const [i, setI] = useState(-1)

  const answer = (v: number) => {
    const next = { ...ans, [PARENT_QS[i].id]: v }
    setAns(next)
    if (i + 1 < PARENT_QS.length) setI(i + 1)
    else { localStorage.setItem(KEY, JSON.stringify(next)); setSaved(next); setI(-1) }
  }
  const restart = () => { setAns({}); setSaved(null); setI(0) }
  const remove = () => { localStorage.removeItem(KEY); setSaved(null); setAns({}); setI(-1) }

  if (i >= 0) {
    const q = PARENT_QS[i]
    return (
      <main id="main" className="page">
        <div className="wrap narrow stack" style={{ gap: 18 }}>
          <div className="meter"><i style={{ width: `${(i / PARENT_QS.length) * 100}%` }} /></div>
          <p className="small">{fmt(t.pt_q, { i: i + 1, n: PARENT_QS.length })}</p>
          <h1 className="pt-q" key={q.id}>{q.text[lang]}</h1>
          <div className="pt-answers" role="group" aria-label={q.text[lang]}>
            {t.pt_a.map((a, v) => <button key={a} className="chip" aria-pressed={ans[q.id] === v + 1} onClick={() => answer(v + 1)}>{a}</button>)}
          </div>
          {i > 0 && <button className="link" style={{ justifySelf: 'start', paddingLeft: 0 }} onClick={() => setI(i - 1)}>← {t.back}</button>}
        </div>
      </main>
    )
  }

  if (saved) {
    const sc = scaleScores(saved)
    return (
      <main id="main" className="page">
        <div className="wrap narrow stack" style={{ gap: 20 }}>
          <header className="page-h"><h1>{t.pt_result}</h1><p className="lead">{t.pt_note}</p></header>
          {SCALES.map(s => {
            const info = SCALE_INFO[s], v = sc[s]
            const lvl = v >= 3.5 ? 'high' : v <= 2.5 ? 'low' : 'mid'
            const sits = info.situations.map(situationBySlug).filter(Boolean).slice(0, 3).map(x => locSituation(x!, k))
            return (
              <section key={s} className="panel stack pt-scale" style={{ gap: 10 }}>
                <div className="row" style={{ justifyContent: 'space-between' }}>
                  <h2 style={{ fontSize: 21 }}>{info.title[lang]}</h2>
                  <span className="pill">{t[`pt_${lvl}`]}</span>
                </div>
                <div className="meter"><i style={{ width: `${((v - 1) / 4) * 100}%` }} /></div>
                <p>{(v >= 3 ? info.high : info.low)[lang]}</p>
                <p className="small" style={{ fontWeight: 600 }}>{t.pt_tips}</p>
                <ul className="vlist">{info.tips[lang].map(x => <li key={x}>{x}</li>)}</ul>
                {sits.length > 0 && <>
                  <p className="small" style={{ fontWeight: 600 }}>{t.pt_read}</p>
                  <ul className="asked">{sits.map(x => <li key={x.slug}><a href={'/situations/' + x.slug}><span>{x.title}</span><IArrow /></a></li>)}</ul>
                </>}
              </section>
            )
          })}
          <div className="row" style={{ gap: 10 }}>
            <button className="btn btn-ghost" onClick={restart}>{t.pt_again}</button>
            <button className="link" onClick={remove}>{t.pt_delete}</button>
          </div>
          <a className="more-link" href="/sos"><IShield /> SOS</a>
        </div>
      </main>
    )
  }

  return (
    <main id="main" className="page">
      <div className="wrap narrow stack" style={{ gap: 18 }}>
        <header className="page-h"><h1>{t.pt_title}</h1><p className="lead">{t.pt_lead}</p></header>
        <p className="note">{t.pt_privacy}</p>
        <button className="btn btn-primary" style={{ justifySelf: 'start' }} onClick={() => setI(0)}>{t.pt_start}</button>
      </div>
    </main>
  )
}
