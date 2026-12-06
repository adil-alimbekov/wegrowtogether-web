// Детский режим: экран для ребёнка 3–10 лет на телефоне родителя.
// Крупные кнопки, картинки вместо текста, выход — через вопрос для взрослого.
// Отметки хранятся только в этом браузере (wgt.kids), на сервер не уходят.
import { useEffect, useRef, useState } from 'react'
import { useStore } from '../lib/store'
import { go } from '../lib/router'
import { todayIso } from '../lib/dates'
import { useT } from '../lib/useT'
import { useTitle } from '../lib/meta'

type L = { ru: string; kg: string }
const X = (ru: string, kg: string): L => ({ ru, kg })

const UI = {
  hi: X('Привет', 'Салам'), hi_anon: X('Привет!', 'Салам!'), how: X('Как ты?', 'Кандайсың?'), day: X('Мой день', 'Менин күнүм'), timer: X('Таймер', 'Таймер'),
  breathe: X('Подышим вместе', 'Бирге дем алалы'), in: X('Вдох', 'Дем ал'), out: X('Выдох', 'Дем чыгар'), again: X('Ещё раз', 'Дагы'), back: X('Назад', 'Артка'),
  morning: X('Утро', 'Эртең менен'), evening: X('Вечер', 'Кечинде'), stars: X('Звёздочки за сегодня', 'Бүгүнкү жылдызчалар'), all_done: X('Ты молодец! Всё сделано!', 'Азаматсың! Баары бүттү!'),
  minutes: X('мин', 'мүн'), left: X('Осталось', 'Калды'), done_t: X('Время вышло!', 'Убакыт бүттү!'), stop: X('Стоп', 'Токто'),
  exit: X('Для взрослых', 'Чоңдор үчүн'), gate: X('Чтобы выйти, решите пример', 'Чыгуу үчүн мисалды чыгарыңыз'), gate_ok: X('Выйти', 'Чыгуу'), who: X('Кто играет?', 'Ким ойнойт?'),
  intro_t: X('Детский режим', 'Балдар режими'), intro: X('Дайте телефон ребёнку: тут его настроение, распорядок дня и таймер. Выйти можно только через пример для взрослого. Отметки остаются в этом телефоне.', 'Телефонду балага бериңиз: бул жерде анын маанайы, күн тартиби жана таймер. Чоңдор үчүн мисал аркылуу гана чыгууга болот. Белгилер ушул телефондо калат.'),
  start: X('Включить', 'Күйгүзүү'),
}

const MOODS: { id: string; e: string; name: L; say: L; tip: L; breathe?: boolean }[] = [
  { id: 'happy', e: '😊', name: X('Радуюсь', 'Кубанычтамын'), say: X('Ура! Расскажи маме или папе, что тебя порадовало.', 'Ура! Эмне кубандырганын апаңа же атаңа айтып бер.'), tip: X('Можно нарисовать это!', 'Муну сүрөткө тартсаң болот!') },
  { id: 'sad', e: '😢', name: X('Грустно', 'Кайгылуумун'), say: X('Грустить — это нормально. Мы рядом.', 'Кайгыруу — бул кадимки нерсе. Сен жалгыз эмессиң.'), tip: X('Обнимись с кем-то из взрослых.', 'Чоңдордун бирөөсү менен кучакташ.') },
  { id: 'angry', e: '😠', name: X('Злюсь', 'Ачууландым'), say: X('Злиться можно. Драться и обзываться — нельзя.', 'Ачуулануу болот. Урушуп, тилдешүүгө болбойт.'), tip: X('Давай подышим, как дракон: медленно-медленно.', 'Келчи, ажыдаардай дем алалы: акырын-акырын.'), breathe: true },
  { id: 'scared', e: '😨', name: X('Страшно', 'Коркуп жатам'), say: X('Ты в безопасности. Позови взрослого и скажи, что тебя пугает.', 'Сен коопсуздасың. Чоң кишини чакырып, эмнеден коркконуңду айт.'), tip: X('Подыши со мной — станет спокойнее.', 'Мени менен дем ал — тынчыраак болот.'), breathe: true },
  { id: 'tired', e: '🥱', name: X('Устал', 'Чарчадым'), say: X('Телу нужен отдых.', 'Денеге эс алуу керек.'), tip: X('Попей воды и полежи немного.', 'Суу ичип, бир аз жатып эс ал.') },
  { id: 'bored', e: '😐', name: X('Скучно', 'Зеригип жатам'), say: X('Скука — начало новой игры!', 'Зеригүү — жаңы оюндун башталышы!'), tip: X('Построй домик из подушек или придумай сказку.', 'Жаздыктан үй кур же жомок ойлоп тап.') },
]

const ROUTINE: Record<'morning' | 'evening', { id: string; e: string; t: L }[]> = {
  morning: [
    { id: 'wash', e: '💦', t: X('Умыться', 'Жуунуу') }, { id: 'teeth', e: '🪥', t: X('Почистить зубы', 'Тиш жуу') },
    { id: 'dress', e: '👕', t: X('Одеться', 'Кийинүү') }, { id: 'eat', e: '🥣', t: X('Позавтракать', 'Эртең мененки тамак') }, { id: 'bed', e: '🛏️', t: X('Заправить кровать', 'Төшөктү жыйноо') },
  ],
  evening: [
    { id: 'toys', e: '🧸', t: X('Убрать игрушки', 'Оюнчуктарды жыйноо') }, { id: 'bath', e: '🛁', t: X('Помыться', 'Жуунуу') },
    { id: 'teeth2', e: '🪥', t: X('Почистить зубы', 'Тиш жуу') }, { id: 'pj', e: '🌙', t: X('Надеть пижаму', 'Пижама кийүү') }, { id: 'book', e: '📖', t: X('Почитать книжку', 'Китеп окуу') },
  ],
}

const KEY = 'wgt.kids'
type KidsData = { day: string; done: Record<string, string[]>; moods: { kid: string; mood: string; at: string }[] }
const load = (): KidsData => {
  try { const d = JSON.parse(localStorage.getItem(KEY) || 'null'); if (d) return d.day === todayIso() ? d : { ...d, day: todayIso(), done: {} } } catch { /* пусто */ }
  return { day: todayIso(), done: {}, moods: [] }
}
const save = (d: KidsData) => localStorage.setItem(KEY, JSON.stringify({ ...d, moods: d.moods.slice(-60) }))

/** Последние отметки настроения за сегодня — для экрана родителя. */
export function todayMoods(): { kid: string; e: string; name: L; at: string }[] {
  const d = load(), today = todayIso()
  return d.moods.filter(m => m.at.startsWith(today)).map(m => { const x = MOODS.find(y => y.id === m.mood)!; return x && { kid: m.kid, e: x.e, name: x.name, at: m.at } }).filter(Boolean)
}

export function Kids() {
  const { lang } = useT()
  const l = (x: L) => x[lang]
  useTitle(l(UI.intro_t))
  const kids = useStore(s => s.children)
  const [on, setOn] = useState(() => sessionStorage.getItem('wgt.kidmode') === '1')
  const [kid, setKid] = useState<string | null>(() => sessionStorage.getItem('wgt.kid'))
  const [tab, setTab] = useState<'how' | 'day' | 'timer'>('how')
  const [gate, setGate] = useState(false)
  const name = kids.find(k => k.id === kid)?.name

  if (!on) return (
    <main id="main" className="page">
      <div className="wrap narrow stack" style={{ gap: 18 }}>
        <span className="big-ic" aria-hidden="true" style={{ fontSize: 34 }}>🧸</span>
        <h1>{l(UI.intro_t)}</h1>
        <p className="lead">{l(UI.intro)}</p>
        {kids.length > 1 && <div className="field"><span>{l(UI.who)}</span>
          <div className="chips">{kids.map(k => <button key={k.id} className="chip" aria-pressed={kid === k.id} onClick={() => setKid(k.id)}>{k.name}</button>)}</div></div>}
        <button className="btn btn-primary" style={{ justifySelf: 'start' }} onClick={() => {
          const k = kid ?? (kids.length === 1 ? kids[0].id : null)
          if (k) { sessionStorage.setItem('wgt.kid', k); setKid(k) }
          sessionStorage.setItem('wgt.kidmode', '1'); setOn(true)
        }}>{l(UI.start)}</button>
      </div>
    </main>
  )

  return (
    <main id="main" className="kids">
      <header className="kids-top">
        <b>{name ? `${l(UI.hi)}, ${name}!` : l(UI.hi_anon)}</b>
        <button className="kids-exit" onClick={() => setGate(true)}>{l(UI.exit)}</button>
      </header>
      <div className="kids-body">
        {tab === 'how' && <Moods kid={kid ?? ''} l={l} />}
        {tab === 'day' && <Routine kid={kid ?? ''} l={l} />}
        {tab === 'timer' && <Timer l={l} />}
      </div>
      <nav className="kids-tabs" aria-label="Меню">
        {([['how', '🙂', UI.how], ['day', '⭐', UI.day], ['timer', '⏳', UI.timer]] as const).map(([id, e, t]) => (
          <button key={id} aria-pressed={tab === id} onClick={() => setTab(id)}><span aria-hidden="true">{e}</span>{l(t)}</button>
        ))}
      </nav>
      {gate && <Gate l={l} onClose={() => setGate(false)} onOk={() => { sessionStorage.removeItem('wgt.kidmode'); setOn(false); setGate(false); go('today') }} />}
    </main>
  )
}

function Moods({ kid, l }: { kid: string; l: (x: L) => string }) {
  const [sel, setSel] = useState<string | null>(null)
  const [breath, setBreath] = useState(false)
  const m = MOODS.find(x => x.id === sel)
  const pick = (id: string) => {
    setSel(id); setBreath(false)
    const d = load(); d.moods.push({ kid, mood: id, at: new Date().toISOString() }); save(d)
  }
  if (m) return (
    <div className="kids-card swap" key={m.id}>
      <span className="kids-emoji" aria-hidden="true">{m.e}</span>
      <p className="kids-say">{l(m.say)}</p>
      <p className="kids-tip">{l(m.tip)}</p>
      {(m.breathe || breath) ? <Breathe l={l} /> : <button className="kids-btn" onClick={() => setBreath(true)}>🌬️ {l(UI.breathe)}</button>}
      <button className="kids-btn soft" onClick={() => setSel(null)}>← {l(UI.back)}</button>
    </div>
  )
  return (
    <div className="kids-card">
      <h1 className="kids-h">{l(UI.how)}</h1>
      <div className="moods">
        {MOODS.map(x => <button key={x.id} onClick={() => pick(x.id)}><span aria-hidden="true">{x.e}</span>{l(x.name)}</button>)}
      </div>
    </div>
  )
}

function Breathe({ l }: { l: (x: L) => string }) {
  const [n, setN] = useState(-1) // -1 — старт анимации; полуциклы: чётный — вдох, нечётный — выдох; 4 цикла по 8 секунд
  useEffect(() => { if (n >= 8) return; const id = setTimeout(() => setN(n + 1), n < 0 ? 60 : 4000); return () => clearTimeout(id) }, [n])
  const done = n >= 8
  return (
    <div className="breathe" aria-live="polite">
      <div className={'breathe-ball' + (done || n < 0 ? '' : n % 2 ? ' out' : ' in')} />
      <p className="kids-say">{done ? '🙂' : n % 2 === 1 ? l(UI.out) : l(UI.in)}</p>
      {done && <button className="kids-btn" onClick={() => setN(0)}>{l(UI.again)}</button>}
    </div>
  )
}

function Routine({ kid, l }: { kid: string; l: (x: L) => string }) {
  const [part, setPart] = useState<'morning' | 'evening'>(() => (new Date().getHours() < 14 ? 'morning' : 'evening'))
  const [d, setD] = useState(load)
  const k = kid || 'any'
  const done = d.done[k] ?? []
  const toggle = (id: string) => {
    const nd = { ...d, done: { ...d.done, [k]: done.includes(id) ? done.filter(x => x !== id) : [...done, id] } }
    setD(nd); save(nd)
    if (!done.includes(id)) navigator.vibrate?.(30)
  }
  const list = ROUTINE[part]
  const all = list.every(x => done.includes(x.id))
  return (
    <div className="kids-card">
      <div className="kids-seg">
        <button aria-pressed={part === 'morning'} onClick={() => setPart('morning')}>☀️ {l(UI.morning)}</button>
        <button aria-pressed={part === 'evening'} onClick={() => setPart('evening')}>🌙 {l(UI.evening)}</button>
      </div>
      <div className="routine">
        {list.map(x => (
          <button key={x.id} aria-pressed={done.includes(x.id)} onClick={() => toggle(x.id)}>
            <span className="r-e" aria-hidden="true">{x.e}</span><span>{l(x.t)}</span><span className="r-star" aria-hidden="true">{done.includes(x.id) ? '⭐' : '☆'}</span>
          </button>
        ))}
      </div>
      <p className="kids-tip">{all ? '🎉 ' + l(UI.all_done) : `${l(UI.stars)}: ${'⭐'.repeat(done.length) || '—'}`}</p>
    </div>
  )
}

function Timer({ l }: { l: (x: L) => string }) {
  const [total, setTotal] = useState(0)
  const [left, setLeft] = useState(0)
  const end = useRef(0)
  useEffect(() => {
    if (!total) return
    const id = setInterval(() => {
      const s = Math.max(0, Math.round((end.current - Date.now()) / 1000)); setLeft(s)
      if (!s) { clearInterval(id); navigator.vibrate?.([200, 100, 200]) }
    }, 250)
    return () => clearInterval(id)
  }, [total])
  const start = (m: number) => { end.current = Date.now() + m * 60000; setTotal(m * 60); setLeft(m * 60) }
  if (!total) return (
    <div className="kids-card">
      <h1 className="kids-h">⏳ {l(UI.timer)}</h1>
      <div className="timer-pick">{[2, 5, 10, 15, 20, 30].map(m => <button key={m} onClick={() => start(m)}><b>{m}</b>{l(UI.minutes)}</button>)}</div>
    </div>
  )
  const frac = left / total
  return (
    <div className="kids-card">
      <div className="timer-pie" style={{ ['--p' as string]: `${frac * 360}deg` }} role="timer" aria-label={`${l(UI.left)} ${Math.ceil(left / 60)} ${l(UI.minutes)}`}>
        <span>{left ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : '🔔'}</span>
      </div>
      <p className="kids-say">{left ? `${l(UI.left)} ${Math.ceil(left / 60)} ${l(UI.minutes)}` : l(UI.done_t)}</p>
      <button className="kids-btn soft" onClick={() => { setTotal(0); setLeft(0) }}>{l(UI.stop)}</button>
    </div>
  )
}

function Gate({ l, onClose, onOk }: { l: (x: L) => string; onClose: () => void; onOk: () => void }) {
  const [q] = useState(() => { const a = 6 + Math.floor(Math.random() * 7), b = 7 + Math.floor(Math.random() * 6); return { a, b } })
  const [v, setV] = useState('')
  const ok = Number(v) === q.a * q.b
  return (
    <div className="overlay" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-labelledby="gate-h" onClick={e => e.stopPropagation()}>
        <h2 id="gate-h" style={{ fontSize: 20 }}>{l(UI.gate)}</h2>
        <label className="field"><span style={{ fontSize: 28, fontWeight: 800 }}>{q.a} × {q.b} =</span>
          <input className="input" inputMode="numeric" autoFocus value={v} onChange={e => setV(e.target.value.replace(/\D/g, '').slice(0, 3))} onKeyDown={e => { if (e.key === 'Enter' && ok) onOk() }} /></label>
        <button className="btn btn-primary btn-block" disabled={!ok} onClick={onOk}>{l(UI.gate_ok)}</button>
        <button className="btn btn-soft btn-block" onClick={onClose}>{l(UI.back)}</button>
      </div>
    </div>
  )
}
