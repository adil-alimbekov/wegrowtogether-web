// «Личный план на неделю» по рассказу родителя. Работает на правилах, без сети:
// сам рассказ не сохраняется — в плане остаются только темы и ссылки на материалы.
import { SITUATIONS } from '../content'
import type { Situation, Topic } from '../content/types'
import { ACTIVITIES } from '../content/activities'
import { HABITS } from '../content/habits'
import type { Stage } from './age'
import { scanCrisis, type CrisisFlag } from './crisis'

export type StepKind = 'read' | 'do' | 'say' | 'idea' | 'habit' | 'look'
/** ref: slug ситуации, «slug:индекс» для шага/фразы, id идеи или привычки. */
export interface PlanStep { kind: StepKind; ref: string; done?: boolean }
export interface MyPlan { created: string; topics: Topic[]; sits: string[]; steps: PlanStep[] }

const KW: [Topic, RegExp][] = [
  ['sleep', /(?:^|[^а-яё])(?:сон|сна|сну)(?:[^а-яё]|$)|засыпа|просыпа|спит|спят|спать|по ночам|ночью|уйку|уктабай|ойгон/i],
  ['emotions', /истери|крич|плач|злит|злость|агресс|дерёт|дерет|деретс|кусает|капри|боится|страх|тревож|ыйла|кыйкыр|ачуулан|корк/i],
  ['screens', /телефон|планшет|гаджет|мульт|ютуб|youtube|тикток|tiktok|экран|компьют|игры|играет в|приставк|сериал/i],
  ['school', /урок|школ|оценк|учёб|учеб|учител|домашн|сабак|мектеп|баа ал/i],
  ['trust', /не разговарива|закрыл|груб|хамит|врёт|врет|обманыва|подрост|не слушает|не слушается|не хочет говорить|тил албайт|алдайт|орой/i],
  ['food', /не ест|еда|еду|кушат|аппетит|прикорм|сладк|тамак|жебейт/i],
  ['safety', /незнаком|переписк|буллинг|травл|обижают|кибер|безопасн|пропада|опасно|коркунуч/i],
  ['family', /брат|сестр|ревну|бабушк|дедушк|развод|правил|ссор|ругаемся|муж|жена|урушат|ажырашу|эреже/i],
  ['independence', /самостоят|сам не|сама не|одева|убира|помога|ленит|өз алдынча/i],
  ['money', /деньг|карманн|покупк|выпрашива|акча/i],
  ['health', /температур|болеет|болезн|кашл|врач|прививк|ооруйт|дарыгер/i],
  ['body', /половое|пубертат|месячн|взросле|тело|бойго жет/i],
  ['pregnancy', /беремен|роды|родов|токсикоз|ждём малыш|ждем малыш|кош бойлуу|төрөт/i],
]

export function detectTopics(text: string): Topic[] {
  const found = KW.filter(([, re]) => re.test(text)).map(([t]) => t)
  return found.slice(0, 3)
}

const norm = (s: string) => s.toLowerCase().replace(/ё/g, 'е')
const stems = (s: string) => norm(s).split(/[^a-zа-яөүң0-9]+/i).filter(w => w.length > 3).map(w => w.slice(0, 5))

export function pickSituations(text: string, stages: Stage[], topics: Topic[], list: Situation[] = SITUATIONS): Situation[] {
  const words = new Set(stems(text))
  const fit = list.filter(s => !stages.length || s.stages.some(st => stages.includes(st)))
  const scored = fit.map(s => {
    let sc = topics.includes(s.topic) ? 4 + (3 - topics.indexOf(s.topic)) : 0
    for (const w of stems(s.title)) if (words.has(w)) sc += 2
    for (const w of stems(s.short)) if (words.has(w)) sc += 1
    if (stages.length && s.stages[0] === stages[0]) sc += 1
    return { s, sc }
  }).filter(x => x.sc >= 3).sort((a, b) => b.sc - a.sc)
  const out: Situation[] = []
  for (const { s } of scored) {
    if (out.length && out.some(o => o.slug === s.slug)) continue
    out.push(s)
    if (out.length === 2) break
  }
  return out
}

const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7)

export function buildPlan(text: string, stages: Stage[], today = new Date()): { plan: MyPlan | null; crisis: CrisisFlag[] } {
  const crisis = scanCrisis(text)
  const topics = detectTopics(text)
  const sits = pickSituations(text, stages, topics)
  if (!sits.length) return { plan: null, crisis }
  const [a, b] = sits
  const seed = hash(a.slug + today.toISOString().slice(0, 10))
  const ideas = ACTIVITIES.filter(x => !stages.length || x.stages.some(st => stages.includes(st)))
  const habits = HABITS.filter(x => !stages.length || x.stages.some(st => stages.includes(st)))
  const idea = ideas.length ? ideas[seed % ideas.length] : null
  const idea2 = ideas.length > 1 ? ideas[(seed + 7) % ideas.length] : null
  const habit = habits.length ? habits[seed % habits.length] : null
  const steps: PlanStep[] = [
    { kind: 'read', ref: a.slug },
    { kind: 'do', ref: a.slug + ':0' },
    idea ? { kind: 'idea', ref: idea.id } : { kind: 'do', ref: a.slug + ':1' },
    { kind: 'say', ref: a.slug + ':0' },
    b ? { kind: 'read', ref: b.slug } : { kind: 'do', ref: a.slug + ':' + Math.min(2, a.now.length - 1) },
    habit ? { kind: 'habit', ref: habit.id } : idea2 ? { kind: 'idea', ref: idea2.id } : { kind: 'say', ref: a.slug + ':1' },
    { kind: 'look', ref: a.slug },
  ]
  return { plan: { created: today.toISOString().slice(0, 10), topics, sits: sits.map(s => s.slug), steps }, crisis }
}

/** Какой день плана сегодня (0–6), или 7 — план пройден. */
export function planDay(p: MyPlan, today = new Date()): number {
  const start = new Date(p.created + 'T00:00:00')
  const d = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  return Math.max(0, Math.min(7, Math.round((d.getTime() - start.getTime()) / 86400000)))
}
