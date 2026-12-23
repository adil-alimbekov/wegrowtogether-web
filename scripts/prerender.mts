// После сборки: отдельный index.html для каждой публичной страницы с правильными
// заголовком, описанием и текстом материала — для поисковиков и превью в мессенджерах.
// React при загрузке заменяет этот текст живым интерфейсом.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { GUIDES, MILESTONES, SITUATIONS, READY_AT_18 } from '../src/content/index.ts'
import { ACTIVITIES } from '../src/content/activities.ts'
import { LIBRARY } from '../src/content/library.ts'
import { CLUBS } from '../src/content/clubs.ts'
import { HABITS } from '../src/content/habits.ts'
import { dict } from '../src/i18n.ts'
const ru = dict.ru
import { LEGAL } from '../src/content/legal.ts'
import { WATCH, WATCH_LEAD, WATCH_RULES } from '../src/content/watch.ts'
import { ogPng } from './og.mts'
import { FREE_SITUATIONS, FREE_GROWTH_MAX_AGE, FREE_IDEAS, PRICE } from '../src/lib/plan.ts'

const SITE = 'https://wegrowtogether-web.vercel.app'
const dist = new URL('../dist/', import.meta.url).pathname
const tpl = readFileSync(dist + 'index.html', 'utf8')
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const ul = (xs: string[]) => '<ul>' + xs.map(x => `<li>${esc(x)}</li>`).join('') + '</ul>'

// Подпись над заголовком в карточке-превью — по разделу.
const KICKER: Record<string, string> = { situations: 'Что делать, если…', growth: 'Растём по годам', guides: 'Гаджеты и безопасность', ideas: 'Чем заняться вместе', plans: 'Подписка' }
const ogJobs: { file: string; kicker?: string; title: string; lead: string }[] = []
function page(path: string, title: string, desc: string, body: string) {
  const full = `${title} — We Grow Together`
  const sec = path.split('/')[0]
  const file = path.replace(/\//g, '--') + '.png'
  ogJobs.push({ file, kicker: path.includes('/') ? KICKER[sec] : undefined, title, lead: desc })
  let html = tpl
    .replace(/<meta property="og:image" content=".*?" \/>/, `<meta property="og:image" content="${SITE}/og/${file}" />\n<meta property="og:image:width" content="1200" />\n<meta property="og:image:height" content="630" />`)
    .replace(/<title>.*?<\/title>/, `<title>${esc(full)}</title>`)
    .replace(/<meta name="description" content=".*?" \/>/, `<meta name="description" content="${esc(desc)}" />`)
    .replace(/<meta property="og:title" content=".*?" \/>/, `<meta property="og:title" content="${esc(full)}" />`)
    .replace(/<meta property="og:description" content=".*?" \/>/, `<meta property="og:description" content="${esc(desc)}" />`)
    .replace('</head>', `<link rel="canonical" href="${SITE}/${path}" />\n</head>`)
    .replace('<div id="root"></div>', `<div id="root"><main style="max-width:760px;margin:0 auto;padding:24px;font-family:system-ui">${body}</main></div>`)
  mkdirSync(dist + path, { recursive: true })
  writeFileSync(dist + path + '/index.html', html)
  urls.push(path)
}
const urls: string[] = ['']

page('situations', 'Что делать, если…', 'Короткие разборы частых ситуаций с детьми: почему так бывает, что сделать сейчас и что сказать.',
  `<h1>Что делать, если…</h1>` + ul(SITUATIONS.map(s => s.title)))
// Платные материалы в статичный HTML не попадают целиком: только заголовок, суть и «почему».
for (const s of SITUATIONS) page('situations/' + s.slug, s.title, s.short, !FREE_SITUATIONS.has(s.slug)
  ? `<h1>${esc(s.title)}</h1><p>${esc(s.short)}</p><h2>Почему так бывает</h2><p>${esc(s.why)}</p><p>Полный разбор — в подписке «Хорошие родители».</p>`
  : `<h1>${esc(s.title)}</h1><p>${esc(s.short)}</p><h2>Почему так бывает</h2><p>${esc(s.why)}</p><h2>Что сделать сейчас</h2>${ul(s.now)}<h2>Что можно сказать</h2>${ul(s.say)}<h2>Чего лучше не делать</h2>${ul(s.avoid)}<h2>Чтобы повторялось реже</h2>${ul(s.later)}` + (s.specialist ? `<h2>Когда обратиться к специалисту</h2><p>${esc(s.specialist)}</p>` : ''))
for (const m of MILESTONES) {
  const label = m.age === 0 ? 'первый год' : `${m.age} ${m.age % 10 === 1 && m.age !== 11 ? 'год' : [2, 3, 4].includes(m.age % 10) && ![12, 13, 14].includes(m.age) ? 'года' : 'лет'}`
  page('growth/' + m.age, `Чему учится ребёнок: ${label}`, m.lead,
    m.age > FREE_GROWTH_MAX_AGE ? `<h1>${esc(m.title)}</h1><p>${esc(m.lead)}</p>` : `<h1>${esc(m.title)}</h1><p>${esc(m.lead)}</p>${ul(m.skills.map(s => s.text))}<h2>Как помочь</h2>${ul(m.parent)}`)
}
page('growth/18', 'Готов к самостоятельной жизни в 18', 'Чек-лист навыков, которые стоит освоить к 18 годам: деньги, быт, здоровье, безопасность, отношения.',
  `<h1>Готов к самостоятельной жизни в 18</h1>` + READY_AT_18.map(a => `<h2>${esc(a.area)}</h2>`).join(''))
page('guides', 'Гаджеты и безопасность', 'Пошаговые инструкции: Экранное время на iPhone, Family Link на Android, YouTube Kids, соцсети подростка.',
  `<h1>Гаджеты и безопасность</h1>` + ul(GUIDES.map(g => g.title)))
for (const g of GUIDES) page('guides/' + g.slug, g.title, g.lead,
  `<h1>${esc(g.title)}</h1><p>${esc(g.lead)}</p>` + g.sections.map(s => `<h2>${esc(s.title)}</h2>${ul(s.steps)}`).join(''))
page('ideas', 'Чем заняться с ребёнком', 'Идеи без гаджетов на 5–60 минут для детей от рождения до 18 лет: дома, во дворе и в дороге.',
  `<h1>Чем заняться с ребёнком</h1>` + ACTIVITIES.filter(a => FREE_IDEAS.has(a.id)).map(a => `<h2>${esc(a.ru.title)}</h2><p>${esc(a.ru.how)}</p>`).join(''))
page('library', ru.lib_title, ru.lib_lead,
  `<h1>${esc(ru.lib_title)}</h1>` + LIBRARY.map(b => `<h2>${esc(b.title)}</h2><p>${esc(b.author)}. ${esc(b.why.ru)}</p>`).join(''))
page('clubs', ru.cl_title, ru.cl_lead,
  `<h1>${esc(ru.cl_title)}</h1>` + CLUBS.map(c => `<h2>${esc(c.name.ru)}</h2><p>${esc(c.why.ru)}</p>`).join(''))
page('habits', ru.hb_title, ru.hb_lead,
  `<h1>${esc(ru.hb_title)}</h1>` + HABITS.map(h => `<h2>${esc(h.title.ru)}</h2><p>${esc(h.how.ru)}</p>`).join(''))
page('parent-test', ru.pt_title, ru.pt_lead, `<h1>${esc(ru.pt_title)}</h1><p>${esc(ru.pt_lead)}</p>`)
page('plans', ru.pl_title, ru.pl_lead, `<h1>${esc(ru.pl_title)}</h1><p>${esc(ru.pl_lead)}</p><h2>${esc(ru.pl_free)}</h2>${ul(ru.pl_f_free)}<h2>${esc(ru.pl_good)} — ${PRICE.good.month} сом в месяц, ${PRICE.good.year} сом в год</h2>${ul(ru.pl_f_good)}<h2>${esc(ru.pl_best)} — ${PRICE.best.month} сом в месяц, ${PRICE.best.year} сом в год</h2>${ul(ru.pl_f_best)}`)
page('feedback', ru.fb_title, ru.fb_lead, `<h1>${esc(ru.fb_title)}</h1><p>${esc(ru.fb_lead)}</p>`)
page('more', ru.more_title, ru.more_lead, `<h1>${esc(ru.more_title)}</h1>`)
for (const [k, d] of Object.entries(LEGAL.ru)) page(k, d.title, d.lead, `<h1>${esc(d.title)}</h1><p>${esc(d.lead)}</p><p>${esc(d.draft)}</p>` + d.sections.map(x => `<h2>${esc(x.h)}</h2>` + x.p.map(p => `<p>${esc(p)}</p>`).join('')).join(''))
page('watch', 'Что смотреть: мультфильмы по возрасту', WATCH_LEAD.ru, '<h1>Что смотреть</h1>' + WATCH.map(w => `<h2>${esc(w.label.ru)}</h2><p>${esc(w.limit.ru)}</p>` + ul(w.titles.map(x => `${x.name} — ${x.note.ru}`))).join('') + '<h2>Как выбирать и смотреть</h2>' + ul(WATCH_RULES.map(r => r.ru)))
page('sos', 'SOS', 'Номера экстренных служб Кыргызстана и первые шаги, если ребёнок заболел, пропал или в опасности.', '<h1>SOS</h1><p>103 — скорая, 102 — милиция, 101 — пожарная, 112 — служба спасения, 111 — детский телефон доверия.</p>')

writeFileSync(dist + 'sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(u => `  <url><loc>${SITE}/${u}</loc></url>`).join('\n')}\n</urlset>\n`)
mkdirSync(dist + 'og', { recursive: true })
const t0 = Date.now()
for (let i = 0; i < ogJobs.length; i += 8)
  await Promise.all(ogJobs.slice(i, i + 8).map(async j => writeFileSync(dist + 'og/' + j.file, await ogPng(j))))
console.log(`prerender: ${urls.length} страниц, ${ogJobs.length} превью за ${((Date.now() - t0) / 1000).toFixed(1)} с`)
