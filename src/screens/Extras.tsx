// Библиотека, подбор кружков, привычки и правила дома, хаб «Ещё».
import { useMemo, useState, type ReactNode } from 'react'
import { LIBRARY } from '../content/library'
import { CLUBS } from '../content/clubs'
import { HABITS } from '../content/habits'
import { STAGE_ORDER, TOPICS } from '../content'
import type { ClubTrait } from '../content/types'
import { ageInMonths, type Stage } from '../lib/age'
import { setFeedback, useStore } from '../lib/store'
import { useT } from '../lib/useT'
import { fmt } from '../i18n'
import { useTitle } from '../lib/meta'
import { IStar, IKids, IArrow, IBubble, IBook, ICal, IFamily, IPhone, IShield, IIdea, IGrow, IHome, ICheck, IHeart, IMic } from '../components/icons'
import { useFamilyStages } from './Situations'
import { InstallCard } from './Feedback'

function StageChips({ value, onChange }: { value: Stage | 'all'; onChange: (s: Stage | 'all') => void }) {
  const { t } = useT()
  const family = useFamilyStages()
  return (
    <div className="chips scroll" role="group" aria-label={t.ages_title}>
      <button className="chip" aria-pressed={value === 'all'} onClick={() => onChange('all')}>{t.sit_all}</button>
      {STAGE_ORDER.map(st => <button key={st} className="chip" aria-pressed={value === st} onClick={() => onChange(st)}>{t[`stage_${st}`]}{family.includes(st) && <i className="dot-mine" aria-hidden="true" />}</button>)}
    </div>
  )
}

export function Library() {
  const { t, lang } = useT()
  useTitle(t.lib_title, t.lib_lead)
  const family = useFamilyStages()
  const [stage, setStage] = useState<Stage | 'all'>(family.length === 1 ? family[0] : 'all')
  const list = LIBRARY.filter(b => stage === 'all' || b.stages.includes(stage))
  const books = list.filter(b => b.kind === 'book'), web = list.filter(b => b.kind !== 'book')
  return (
    <main id="main" className="page">
      <div className="wrap">
        <header className="page-h"><h1>{t.lib_title}</h1><p className="lead">{t.lib_lead}</p></header>
        <div className="filters"><StageChips value={stage} onChange={setStage} /></div>
        <div className="sit-grid" style={{ marginTop: 16 }}>
          {books.map(b => (
            <article key={b.id} className="sit-card book" style={{ ['--c' as string]: TOPICS[b.topic].c }}>
              <span className="sit-topic">{TOPICS[b.topic][lang]}</span>
              <b>{b.title}</b>
              <span className="small">{b.author}{b.year ? `, ${b.year}` : ''}</span>
              <span className="sit-short">{b.why[lang]}</span>
            </article>
          ))}
        </div>
        {web.length > 0 && <>
          <h2 style={{ margin: '36px 0 14px', fontSize: 24 }}>{t.lib_site}</h2>
          <div className="sit-grid">
            {web.map(b => (
              <a key={b.id} className="sit-card" href={b.url} target="_blank" rel="noopener noreferrer" style={{ ['--c' as string]: 'var(--sky)' }}>
                <span className="sit-topic">{b.kind === 'video' ? t.lib_video : t.lib_site}</span>
                <b>{b.title}</b>
                <span className="small">{b.author}</span>
                <span className="sit-short">{b.why[lang]}</span>
                <span className="more-link">{t.lib_open}<IArrow /></span>
              </a>
            ))}
          </div>
        </>}
      </div>
    </main>
  )
}

const TRAITS: ClubTrait[] = ['active', 'calm', 'creative', 'social', 'shy', 'logic', 'music', 'nature', 'team', 'solo', 'competitive', 'hands']
// Подсказки из описания характера ребёнка (поле «Характер и интересы»).
const HINTS: [ClubTrait, RegExp][] = [
  ['active', /актив|подвиж|энерг|бега|шамдаг/i], ['calm', /спокой|тих|токто/i], ['creative', /рис[уоа]|творч|фантаз|чыгармач|сүрөт/i],
  ['social', /общит|друз|баарлаш/i], ['shy', /стесн|застенч|уялчаак/i], ['logic', /счита|логик|математ|конструкт|лего|эсепт/i],
  ['music', /музык|поёт|пое|танц|ыр/i], ['nature', /живот|природ|жаратылыш|жаныбар/i], ['competitive', /проигр|соревн|побежд|атаандаш/i], ['hands', /руками|мастер|лепит|колу/i],
]

export function Clubs() {
  const { t, lang } = useT()
  useTitle(t.cl_title, t.cl_lead)
  const kids = useStore(s => s.children)
  const inApp = useStore(s => !!(s.user && s.onboarded))
  const [kid, setKid] = useState(kids[0]?.id ?? '')
  const child = kids.find(k => k.id === kid)
  const childAge = child ? Math.floor(ageInMonths({ year: child.birthYear, month: child.birthMonth }) / 12) : undefined
  const [age, setAge] = useState<number>(childAge ?? 6)
  const guessed = useMemo(() => (child?.traits ? HINTS.filter(([, re]) => re.test(child.traits!)).map(([tr]) => tr) : []), [child])
  const [traits, setTraits] = useState<ClubTrait[]>(guessed)
  const pickKid = (id: string) => {
    setKid(id)
    const c = kids.find(k => k.id === id)
    if (c) { setAge(Math.floor(ageInMonths({ year: c.birthYear, month: c.birthMonth }) / 12)); setTraits(c.traits ? HINTS.filter(([, re]) => re.test(c.traits!)).map(([tr]) => tr) : []) }
  }
  const toggle = (tr: ClubTrait) => setTraits(x => (x.includes(tr) ? x.filter(y => y !== tr) : [...x, tr]))
  const list = CLUBS.filter(c => c.minAge <= age)
    .map(c => ({ c, n: c.traits.filter(tr => traits.includes(tr)).length }))
    .filter(x => x.n > 0).sort((a, b) => b.n - a.n || a.c.minAge - b.c.minAge)
  return (
    <main id="main" className="page">
      <div className="wrap">
        <header className="page-h"><h1>{t.cl_title}</h1><p className="lead">{t.cl_lead}</p></header>
        <div className="panel stack" style={{ gap: 14 }}>
          {kids.length > 0 && <div className="field"><span>{t.cl_for}</span>
            <div className="chips">{kids.map(k => <button key={k.id} className="chip" aria-pressed={kid === k.id} onClick={() => pickKid(k.id)}>{k.name}</button>)}</div>
          </div>}
          <label className="field"><span>{t.cl_age}: {age}</span>
            <input type="range" min={2} max={17} value={age} onChange={e => setAge(Number(e.target.value))} className="range" />
          </label>
          <div className="field"><span>{t.cl_traits}</span>
            <div className="chips">{TRAITS.map(tr => <button key={tr} className="chip chip-sm" aria-pressed={traits.includes(tr)} onClick={() => toggle(tr)}>{t[`tr_${tr}`]}</button>)}</div>
          </div>
          {list.length > 0 && <a className="btn btn-primary only-m" href="#clubs-found" onClick={e => { e.preventDefault(); document.getElementById('clubs-found')?.scrollIntoView({ behavior: 'smooth' }) }}>{fmt(t.cl_show, { n: list.length })}</a>}
        </div>
        {list.length > 0 && <p className="small" id="clubs-found" style={{ marginTop: 18, fontWeight: 600 }}>{fmt(t.cl_found, { n: list.length })}</p>}
        {list.length ? (
          <div className="sit-grid" style={{ marginTop: 10 }}>
            {list.map(({ c, n }) => (
              <article key={c.id} className="sit-card" style={{ ['--c' as string]: n >= 2 ? 'var(--sage)' : 'var(--sky)' }}>
                <div className="row" style={{ gap: 6 }}>
                  <span className="sit-topic">{fmt(t.cl_match, { n, m: c.traits.length })}</span>
                  <span className="pill">{fmt(t.cl_from, { n: c.minAge })}</span>
                </div>
                <b>{c.name[lang]}</b>
                <span className="sit-short">{c.why[lang]}</span>
                <p className="ask"><span>{t.cl_ask}:</span> {c.ask[lang]}</p>
                {inApp && <a className="more-link" href={'/calendar?new=' + encodeURIComponent(t.cl_trial + ': ' + c.name[lang]) + (kid ? '&child=' + kid : '')}>{t.cl_try}<IArrow /></a>}
              </article>
            ))}
          </div>
        ) : <div className="empty" style={{ marginTop: 18 }}><p>{t.cl_none}</p></div>}
      </div>
    </main>
  )
}

export function Habits() {
  const { t, lang } = useT()
  useTitle(t.hb_title, t.hb_lead)
  const fb = useStore(s => s.feedback)
  const family = useFamilyStages()
  const [stage, setStage] = useState<Stage | 'all'>(family.length === 1 ? family[0] : 'all')
  const list = HABITS.filter(h => stage === 'all' || h.stages.includes(stage))
  const have = HABITS.filter(h => fb['h:' + h.id] === 'done').length
  return (
    <main id="main" className="page">
      <div className="wrap">
        <header className="page-h"><h1>{t.hb_title}</h1><p className="lead">{t.hb_lead}</p>
          {have > 0 && <p className="agebadge" style={{ justifySelf: 'start' }}>{fmt(t.hb_count, { n: have })}</p>}</header>
        <div className="filters"><StageChips value={stage} onChange={setStage} /></div>
        <div className="sit-grid" style={{ marginTop: 16 }}>
          {list.map(h => {
            const on = fb['h:' + h.id] === 'done'
            return (
              <article key={h.id} className={'sit-card habit' + (on ? ' on' : '')} style={{ ['--c' as string]: h.kind === 'rule' ? 'var(--sky)' : h.kind === 'ritual' ? 'var(--lilac)' : 'var(--sage)' }}>
                <span className="sit-topic">{t[`hb_${h.kind}`]}</span>
                <b>{h.title[lang]}</b>
                <span className="sit-short">{h.how[lang]}</span>
                <button className="chip chip-sm" aria-pressed={on} onClick={() => setFeedback('h:' + h.id, on ? null : 'done')}>{on && <ICheck />}{t.hb_have}</button>
              </article>
            )
          })}
        </div>
      </div>
    </main>
  )
}

export function More() {
  const { t, lang } = useT()
  useTitle(t.more_title)
  const user = useStore(s => s.user)
  const onboarded = useStore(s => s.onboarded)
  const items: [string, string, ReactNode, string][] = [
    ...(user && onboarded ? [['/family', t.nav_family, <IFamily />, t.fam_lead] as [string, string, ReactNode, string]] : [['/register', t.hero_cta, <IHome />, t.l_personal_d] as [string, string, ReactNode, string]]),
    ['/plans', t.pl_title, <IStar />, t.pl_lead],
    ['/my-plan', t.mp_title, <IMic />, t.mp_start_d],
    ['/community', t.cm_title, <IBubble />, t.cm_lead],
    ['/kids', t.kids_t, <IKids />, t.kids_d],
    ['/ideas', t.id_title, <IIdea />, t.id_lead],
    ['/guides', t.gd_title, <IPhone />, t.gd_lead],
    ['/watch', lang === 'kg' ? 'Эмне көрүү керек' : 'Что смотреть', <IStar />, lang === 'kg' ? 'Ар бир жашка мультфильмдер жана экран убактысы' : 'Мультфильмы по возрасту и сколько экрана нормально'],
    ['/clubs', t.cl_title, <IGrow />, t.cl_lead],
    ['/habits', t.hb_title, <ICal />, t.hb_lead],
    ['/library', t.lib_title, <IBook />, t.lib_lead],
    ['/parent-test', t.pt_title, <IHeart />, t.pt_lead],
    ['/sos', 'SOS', <IShield />, t.sos_band_lead],
    ['/feedback?from=/more', t.fb_link, <IBubble />, t.fb_lead],
  ]
  return (
    <main id="main" className="page">
      <div className="wrap">
        <header className="page-h"><h1>{t.more_title}</h1></header>
        <div className="more-list">
          <InstallCard />
          {items.map(([to, title, ic, d]) => (
            <a key={to} href={to} className="more-item"><span className="b-ic">{ic}</span><span><b>{title}</b><span className="small">{d}</span></span><IArrow /></a>
          ))}
        </div>
      </div>
    </main>
  )
}
