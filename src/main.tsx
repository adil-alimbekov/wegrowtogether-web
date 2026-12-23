import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { prefetchAll, preloadRoute } from './screens/lazy'
import { getState } from './lib/store'
import './styles.css'
// Сначала подгружаем экран этого адреса, потом рисуем: заранее отрисованный HTML не сменяется пустым экраном.
const st = getState()
// Для кыргызского на страницах с контентом ждём и перевод, иначе сначала мелькает русский текст.
const needKg = st.lang === 'kg' && /^\/(situations|growth|guides|today|picks|home)?(\/|$)/.test(location.pathname)
Promise.all([preloadRoute(location.pathname, !!(st.user && st.onboarded)), needKg ? import('./content/l10n').then(m => m.loadKg()).catch(() => {}) : null]).then(() => {
  createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
  prefetchAll()
})
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('/sw.js').catch(() => {}) })
}
