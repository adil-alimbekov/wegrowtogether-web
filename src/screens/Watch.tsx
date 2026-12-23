// «Что смотреть»: нормы экрана и подборка по возрасту (src/content/watch.ts). Бесплатно.
import { useState } from 'react'
import { WATCH, WATCH_LEAD, WATCH_RULES } from '../content/watch'
import { ageInMonths } from '../lib/age'
import { useTitle } from '../lib/meta'
import { useStore } from '../lib/store'
import { useT } from '../lib/useT'
import { Share } from '../components/Share'
import { ICheck } from '../components/icons'

const ageGroup = (years: number) => (years < 2 ? '0-2' : years < 3 ? '2-3' : years < 6 ? '3-5' : years < 9 ? '6-8' : years < 13 ? '9-12' : '13+')

export function Watch() {
  const { lang } = useT()
  const title = lang === 'kg' ? 'Эмне көрүү керек' : 'Что смотреть'
  useTitle(title, WATCH_LEAD[lang])
  const kids = useStore(s => s.children)
  const mine: string[] = [...new Set(kids.map(c => ageGroup(Math.floor(ageInMonths({ year: c.birthYear, month: c.birthMonth }) / 12))))]
  const [sel, setSel] = useState(mine[0] ?? '3-5')
  const g = WATCH.find(w => w.id === sel) ?? WATCH[2]
  const L = lang === 'kg'
    ? { how: 'Кантип тандоо жана көрүү', time: 'Канча убакыт', tips: 'Бул куракта', list: 'Эмне көрүү', none: 'Бул куракта мультфильмдердин ордуна — китепчелер, ырлар жана бирге ойноо.', cartoon: 'Мультфильмди өчүргөндө бала ыйласачы?', draft: 'Тизме — сунуш; ар бир үй-бүлө өзү чечет. Тексттер адистин текшерүүсүндө.' }
    : { how: 'Как выбирать и смотреть', time: 'Сколько времени', tips: 'В этом возрасте', list: 'Что посмотреть', none: 'В этом возрасте вместо мультфильмов — книжки, песенки и игры вместе.', cartoon: 'Что делать, если ребёнок плачет, когда выключаешь мультики?', draft: 'Подборка — подсказка, решение всегда за семьёй. Тексты проходят проверку специалистом.' }
  return (
    <main id="main" className="page">
      <div className="wrap">
        <header className="page-h"><h1>{title}</h1><p className="lead">{WATCH_LEAD[lang]}</p><Share title={title} text={WATCH_LEAD[lang]} /></header>
        <div className="chips" role="group" aria-label={L.time} style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {WATCH.map(w => <button key={w.id} className="chip" aria-pressed={sel === w.id} onClick={() => setSel(w.id)}>{w.label[lang]}{mine.includes(w.id) ? ' •' : ''}</button>)}
        </div>
        <section className="panel stack" style={{ marginTop: 16, gap: 10 }} aria-live="polite">
          <h2 style={{ fontSize: 22 }}>{g.label[lang]}</h2>
          <p><b>{L.time}.</b> {g.limit[lang]}</p>
          <h3>{L.tips}</h3>
          <ul className="vlist">{g.tips.map(x => <li key={x.ru}><ICheck />{x[lang]}</li>)}</ul>
          <h3>{L.list}</h3>
          {g.titles.length === 0 ? <p>{L.none}</p> : <div className="sit-grid">
            {g.titles.map(x => <article key={x.name} className="sit-card" style={{ ['--c' as string]: 'var(--sky)' }}><b>{x.name}</b><span className="sit-short">{x.note[lang]}</span></article>)}
          </div>}
        </section>
        <section className="stack" style={{ marginTop: 28, gap: 10 }}>
          <h2 style={{ fontSize: 22 }}>{L.how}</h2>
          <ul className="vlist">{WATCH_RULES.map(x => <li key={x.ru}><ICheck />{x[lang]}</li>)}</ul>
          <a className="more-link" href="/situations/tantrum-when-cartoons-turned-off">{L.cartoon}</a>
          <p className="tiny">{L.draft}</p>
          <p className="tiny">{lang === 'kg' ? 'Булактар' : 'Источники'}: WHO Guidelines on physical activity, sedentary behaviour and sleep for children under 5 (2019); AAP: Media and Young Minds (2016), Family Media Plan.</p>
        </section>
      </div>
    </main>
  )
}
