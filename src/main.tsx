import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { prefetchAll, preloadRoute } from './screens/lazy'
import { getState } from './lib/store'
import './styles.css'
// Сначала подгружаем экран этого адреса, потом рисуем: заранее отрисованный HTML не сменяется пустым экраном.
const st = getState()
preloadRoute(location.pathname, !!(st.user && st.onboarded)).then(() => {
  createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
  prefetchAll()
})
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('/sw.js').catch(() => {}) })
}
