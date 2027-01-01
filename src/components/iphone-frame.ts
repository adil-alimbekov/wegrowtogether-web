// Рамка iPhone 15 в точках iOS: экран 393×852 (радиус 55), рамка 12 pt, кнопки по бокам.
// Одна и та же рамка — на главной странице и в снимках для презентации (scripts/iphone-shots.mts).
export const FRAME_W = 425
export const FRAME_H = 876
export const SCREEN = { x: 16, y: 12, w: 393, h: 852, r: 55 }
export const STATUS_H = 59

export const IPHONE_FRAME_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${FRAME_W} ${FRAME_H}" width="${FRAME_W}" height="${FRAME_H}">
<defs>
<mask id="ip-hole"><rect width="${FRAME_W}" height="${FRAME_H}" fill="#fff"/><rect x="${SCREEN.x}" y="${SCREEN.y}" width="${SCREEN.w}" height="${SCREEN.h}" rx="${SCREEN.r}" fill="#000"/></mask>
<linearGradient id="ip-edge" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6b6870"/><stop offset=".5" stop-color="#3b3940"/><stop offset="1" stop-color="#5d5a62"/></linearGradient>
</defs>
<g fill="#3b3940"><rect x="0.5" y="132" width="5" height="30" rx="2"/><rect x="0.5" y="188" width="5" height="60" rx="2"/><rect x="0.5" y="262" width="5" height="60" rx="2"/><rect x="419.5" y="214" width="5" height="96" rx="2"/></g>
<g mask="url(#ip-hole)">
<rect x="4" y="0" width="417" height="${FRAME_H}" rx="67" fill="url(#ip-edge)"/>
<rect x="6" y="2" width="413" height="${FRAME_H - 4}" rx="65" fill="#0b0b0d"/>
</g>
<rect x="${SCREEN.x + (SCREEN.w - 125) / 2}" y="${SCREEN.y + 11}" width="125" height="37" rx="18.5" fill="#000"/>
</svg>`

/** Строка состояния iOS (время, связь, Wi-Fi, батарея) — рисуется поверх экрана высотой 59 pt. */
export const statusBarSvg = (ink: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 393 59" width="393" height="59">
<text x="79" y="37" text-anchor="middle" font-family="-apple-system, 'SF Pro Text', Inter, Arial, sans-serif" font-size="17" font-weight="600" fill="${ink}">9:41</text>
<g fill="${ink}" transform="translate(290 26)"><rect x="0" y="7" width="3.2" height="4.5" rx="1"/><rect x="4.8" y="5" width="3.2" height="6.5" rx="1"/><rect x="9.6" y="2.5" width="3.2" height="9" rx="1"/><rect x="14.4" y="0" width="3.2" height="11.5" rx="1"/></g>
<path transform="translate(314 25.5)" fill="${ink}" d="M7.7 2.3c2.3 0 4.4.9 6 2.4l1.2-1.2C13 1.7 10.5.6 7.7.6S2.4 1.7.5 3.5l1.2 1.2c1.6-1.5 3.7-2.4 6-2.4zm0 3.5c1.3 0 2.5.5 3.5 1.4l1.2-1.2C11.1 4.8 9.5 4.1 7.7 4.1S4.3 4.8 3 6l1.2 1.2c1-.9 2.2-1.4 3.5-1.4zm0 3.5c-.5 0-.9.2-1.2.5l1.2 1.2 1.2-1.2c-.3-.3-.7-.5-1.2-.5z"/>
<g transform="translate(336 25)"><rect x=".5" y=".5" width="24" height="12" rx="3.8" fill="none" stroke="${ink}" stroke-opacity=".4"/><rect x="2.5" y="2.5" width="20" height="8" rx="2.2" fill="${ink}"/><path d="M26 4.5v4c.8-.3 1.3-1.1 1.3-2s-.5-1.7-1.3-2z" fill="${ink}" fill-opacity=".45"/></g>
</svg>`
