import { PhoneFrame } from '../components/IPhone'
import { useState, type FormEvent } from 'react'
import { Numbers } from '../components/Numbers'
import { IArrow, IBubble, ICheck, IPhone, ISearch, IShield, ISprout, IGrow, IHome, IIdea, IMore } from '../components/icons'
import { MILESTONES, SITUATIONS, STAGE_AGE, STAGE_ORDER, situationsFor } from '../content'
import { type Stage } from '../lib/age'
import type { Concern } from '../lib/parser'
import { useT } from '../lib/useT'
import { fmt } from '../i18n'
import { go } from '../lib/router'
import { useStore } from '../lib/store'
import { useTitle } from '../lib/meta'
import { ACTIVITIES } from '../content/activities'
import { yearLabel } from './Growth'
import { locMilestone, locSituation, useKg } from '../content/l10n'


const STAGE_C: Record<Stage, string> = { prenatal: 'var(--lilac)', s0_3: 'var(--coral)', s3_7: '#F2C46D', s7_12: 'var(--sage)', s12_18: 'var(--sky)', adult: 'var(--sky)' }
export const STAGE_CONCERN: Record<Stage, Concern> = { prenatal: 'birth_prep', s0_3: 'sleep', s3_7: 'tantrums', s7_12: 'homework', s12_18: 'teen', adult: 'other' }
const POPULAR = ['истерика', 'не слушается', 'уроки', 'телефон', 'грубит']
const POPULAR_KG = ['тартынуу', 'тил албайт', 'сабак', 'телефон', 'орой']

export function startWith(concern?: Concern) {
  if (concern) sessionStorage.setItem('wgt.pre', concern)
  go('register')
}

export function Landing() {
  const { t, lang } = useT()
  useTitle()
  const user = useStore(s => s.user)
  const [stage, setStage] = useState<Stage>('s3_7')
  const [q, setQ] = useState('')
  const n = SITUATIONS.length
  const k = useKg()
  const sample = locSituation(SITUATIONS.find(s => s.stages.includes('s3_7') && s.topic === 'emotions') ?? SITUATIONS[0], k)
  const asked = situationsFor(stage).slice(0, 3).map(s => locSituation(s, k))
  const msRaw = MILESTONES.find(m => m.age === STAGE_AGE[stage])
  const ms = msRaw && locMilestone(msRaw, k)
  const search = (e: FormEvent) => { e.preventDefault(); go('situations?q=' + encodeURIComponent(q.trim())) }
  const start = () => (user ? go('status') : startWith())

  return (
    <main id="main">
      <section className="hero">
        <div className="wrap hero-grid">
          <div className="hero-copy">
            <p className="eyebrow in">{t.l_eyebrow}</p>
            <h1 className="in" style={{ ['--d' as string]: '60ms' }}>{t.l_h1a} <span className="accent">{t.l_h1b}</span></h1>
            <p className="lead in" style={{ ['--d' as string]: '120ms' }}>{fmt(t.l_lead, { n })}</p>
            <form className="hero-search in" style={{ ['--d' as string]: '180ms' }} onSubmit={search} role="search">
              <label className="sr" htmlFor="hq">{t.l_search_label}</label>
              <ISearch />
              <input id="hq" type="search" value={q} onChange={e => setQ(e.target.value)} placeholder={t.l_search_ph} enterKeyHint="search" />
              <button className="btn btn-primary" type="submit">{t.l_search_go}</button>
            </form>
            <p className="popular in" style={{ ['--d' as string]: '220ms' }}>
              <span>{t.l_popular}</span>
              {(lang === 'kg' ? POPULAR_KG : POPULAR).map(p => <a key={p} href={'/situations?q=' + encodeURIComponent(p)}>{p}</a>)}
            </p>
            <button className="personal-link in" style={{ ['--d' as string]: '260ms' }} onClick={start}>{t.l_personal}<IArrow /></button>
          </div>

          <div className="hero-phone in" style={{ ['--d' as string]: '200ms' }} aria-hidden="true">
            <PhoneFrame>
              <div className="phone-body">
                <p className="ph-label">{t.l_mock_label}</p>
                <p className="ph-title">{sample.title}</p>
                <p className="ph-short">{sample.short}</p>
                <p className="ph-h">{t.sit_why}</p>
                <p className="ph-why">{sample.why}</p>
                <p className="ph-h">{t.sit_now}</p>
                <ol>{sample.now.slice(0, 4).map(x => <li key={x}>{x}</li>)}</ol>
                {sample.say[0] && <><p className="ph-h">{t.sit_say}</p><p className="ph-say">{sample.say[0]}</p></>}
              </div>
              <div className="ph-tabbar">
                <span><IHome />{t.nav_today}</span><span className="on"><IBubble />{t.nav_situations}</span><span><ISprout />{t.nav_growth}</span><span><IIdea />{t.nav_ideas}</span><span><IMore />{t.nav_more}</span>
              </div>
            </PhoneFrame>
            <a className="phone-cta" href={'/situations/' + sample.slug} tabIndex={-1}>{t.l_mock_more}<IArrow /></a>
          </div>
        </div>
      </section>

      <section className="band trail-band" id="ages">
        <div className="wrap">
          <h2>{t.l_trail_t}</h2>
          <p className="band-lead">{t.l_trail_lead}</p>
          <div className="trail" role="group" aria-label={t.ages_title}>
            <svg className="trail-path" viewBox="0 0 1000 60" preserveAspectRatio="none" aria-hidden="true"><path d="M0 30 C 120 0, 220 60, 340 30 S 560 0, 680 30 S 880 60, 1000 30" /></svg>
            {STAGE_ORDER.map(s => (
              <button key={s} className="stop" aria-pressed={stage === s} onClick={() => setStage(s)} style={{ ['--c' as string]: STAGE_C[s] }}>
                <span className="dot" />{t[`stage_${s}`]}
              </button>
            ))}
          </div>
          <div className="trail-panel swap" key={stage}>
            <div>
              <h3>{t.l_trail_asked}</h3>
              <ul className="asked">
                {asked.map(s => <li key={s.slug}><a href={'/situations/' + s.slug}><span>{s.title}</span><IArrow /></a></li>)}
              </ul>
              <a className="more-link" href={'/situations?age=' + stage}>{t.l_trail_all}<IArrow /></a>
            </div>
            {ms && (
              <div className="grow-teaser">
                <h3>{t.l_trail_grow}{stage !== 'prenatal' && <span className="muted"> · {yearLabel(ms.age, lang, t)}</span>}</h3>
                <p className="gt-title">{ms.title}</p>
                <ul className="vlist">{ms.skills.slice(0, 4).map(sk => <li key={sk.text}><ICheck />{sk.text}</li>)}</ul>
                <a className="more-link" href={'/growth/' + ms.age}>{fmt(t.l_trail_year, { age: yearLabel(ms.age, lang, t).toLowerCase() })}<IArrow /></a>
              </div>
            )}
          </div>
        </div>
      </section>

      <section className="band">
        <div className="wrap">
          <h2>{t.l_inside_t}</h2>
          <div className="bento">
            <a className="bento-card big" href="/situations" style={{ ['--c' as string]: 'var(--coral)' }}>
              <span className="b-ic"><IBubble /></span>
              <h3>{t.l_inside_sit}</h3>
              <p>{fmt(t.l_inside_sit_d, { n })}</p>
              <ul className="b-list">{SITUATIONS.filter((_, i) => i % 9 === 2).slice(0, 5).map(s => locSituation(s, k)).map(s => <li key={s.slug}>{s.title}</li>)}</ul>
            </a>
            <a className="bento-card" href="/growth" style={{ ['--c' as string]: 'var(--sage)' }}>
              <span className="b-ic"><IGrow /></span>
              <h3>{t.l_inside_grow}</h3>
              <p>{t.l_inside_grow_d}</p>
            </a>
            <a className="bento-card" href="/guides" style={{ ['--c' as string]: 'var(--sky)' }}>
              <span className="b-ic"><IPhone /></span>
              <h3>{t.l_inside_guides}</h3>
              <p>{t.l_inside_guides_d}</p>
            </a>
            <a className="bento-card" href="/ideas" style={{ ['--c' as string]: '#F2C46D' }}>
              <span className="b-ic"><ISprout /></span>
              <h3>{t.l_inside_ideas}</h3>
              <p>{fmt(t.l_inside_ideas_d, { n: ACTIVITIES.length })}</p>
            </a>
            <a className="bento-card sos" href="/sos" style={{ ['--c' as string]: 'var(--sos)' }}>
              <span className="b-ic"><IShield /></span>
              <h3>{t.l_inside_sos}</h3>
              <p>{t.l_inside_sos_d}</p>
            </a>
          </div>
        </div>
      </section>

      <section className="band band-alt">
        <div className="wrap personal">
          <div>
            <h2>{t.l_personal_t}</h2>
            <p className="band-lead">{t.l_personal_d}</p>
            <button className="btn btn-primary" style={{ marginTop: 22 }} onClick={start}>{t.hero_cta}</button>
          </div>
          <ul className="promises">
            {[t.l_personal_p1, t.l_personal_p2, t.l_personal_p3].map(p => <li key={p}><ICheck />{p}</li>)}
          </ul>
        </div>
      </section>

      <section className="band">
        <div className="wrap trust">
          <h2>{t.l_trust_t}</h2>
          <p>{t.l_trust_d}</p>
        </div>
      </section>

      <section className="band" style={{ paddingTop: 0 }}>
        <div className="wrap">
          <div className="sosband">
            <div className="stack" style={{ gap: 8 }}>
              <h2>{t.sos_band_title}</h2>
              <p className="muted">{t.sos_band_lead}</p>
              <a className="link" href="/sos" style={{ justifySelf: 'start', paddingLeft: 0, color: 'var(--sos)' }}>{t.sos_open}</a>
            </div>
            <Numbers />
          </div>
        </div>
      </section>
    </main>
  )
}
