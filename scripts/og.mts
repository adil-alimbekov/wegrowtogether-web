// Карточки-превью для ссылок (WhatsApp, Telegram, Facebook): 1200×630 PNG на каждую страницу.
// satori рисует разметку в SVG (с переносом строк), resvg превращает его в PNG.
import { readFileSync } from 'node:fs'
import satori from 'satori'
import { Resvg } from '@resvg/resvg-js'

const font = (p: string) => readFileSync(new URL('../node_modules/' + p, import.meta.url))
const fonts = [
  { name: 'NunitoC', data: font('@fontsource/nunito/files/nunito-cyrillic-800-normal.woff'), weight: 800 as const },
  { name: 'NunitoL', data: font('@fontsource/nunito/files/nunito-latin-800-normal.woff'), weight: 800 as const },
  { name: 'InterC', data: font('@fontsource/inter/files/inter-cyrillic-500-normal.woff'), weight: 500 as const },
  { name: 'InterL', data: font('@fontsource/inter/files/inter-latin-500-normal.woff'), weight: 500 as const },
]
const mark = 'data:image/svg+xml;base64,' + readFileSync(new URL('../public/mark-light.svg', import.meta.url)).toString('base64')

type El = { type: string; props: Record<string, unknown> }
const h = (type: string, style: Record<string, unknown>, ...children: (El | string | null)[]): El =>
  ({ type, props: { style: { display: 'flex', ...style }, children: children.filter(Boolean) } })
const clip = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1).replace(/[\s,.;:—-]+\S*$/, '') + '…' : s)

export async function ogPng(o: { kicker?: string; title: string; lead?: string }): Promise<Buffer> {
  const title = clip(o.title, 90)
  const size = title.length > 60 ? 58 : title.length > 36 ? 68 : 80
  // Сколько строк займёт заголовок — столько меньше строк остаётся на подпись (≈ 52 знака в строке).
  const lines = Math.ceil((title.length * size * 0.56) / 980)
  const leadMax = lines >= 3 ? 50 : lines === 2 ? 100 : 150
  const tree = h('div', { width: 1200 - 144, height: 630 - 128, background: '#FAF7F2', flexDirection: 'column', padding: '64px 72px', fontFamily: 'InterL, InterC', position: 'relative' },
    h('div', { position: 'absolute', right: -90, top: -90, width: 260, height: 260, borderRadius: 260, background: '#FBE6D8' }),
    h('div', { position: 'absolute', right: -60, bottom: -140, width: 340, height: 340, borderRadius: 340, background: '#E3F1EC' }),
    o.kicker ? h('div', { alignSelf: 'flex-start', background: '#FBE6D8', color: '#94431F', fontSize: 28, padding: '10px 22px', borderRadius: 999 }, o.kicker) : null,
    h('div', { fontFamily: 'NunitoL, NunitoC', fontWeight: 800, fontSize: size, lineHeight: 1.12, color: '#232026', marginTop: 36, maxWidth: 980 }, title),
    o.lead ? h('div', { fontSize: 32, lineHeight: 1.4, color: '#6E6873', marginTop: 24, maxWidth: 960 }, clip(o.lead, leadMax)) : null,
    h('div', { position: 'absolute', left: 72, bottom: 52, alignItems: 'center', gap: 18 },
      { type: 'img', props: { src: mark, width: 64, height: 64, style: { width: 64, height: 64 } } },
      h('div', { flexDirection: 'column' },
        h('div', { fontFamily: 'NunitoL, NunitoC', fontWeight: 800, fontSize: 32, color: '#232026' }, 'We Grow Together'),
        h('div', { fontSize: 24, color: '#6E6873' }, 'Растём вместе: от ожидания малыша до 18 лет'))),
  )
  const svg = await satori(tree as never, { width: 1200, height: 630, fonts })
  return new Resvg(svg, { fitTo: { mode: 'width', value: 1200 } }).render().asPng()
}
