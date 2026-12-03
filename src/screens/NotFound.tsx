import { useT } from '../lib/useT'
import { useTitle } from '../lib/meta'
export function NotFound() {
  const { t } = useT()
  useTitle(t.not_found)
  return (
    <main id="main" className="page">
      <div className="wrap narrow stack" style={{ paddingBlock: '10vh', justifyItems: 'start' }}>
        <h1>{t.not_found}</h1>
        <p className="lead">{t.not_found_d}</p>
        <div className="row"><a className="btn btn-primary" href="/">{t.to_home}</a><a className="btn btn-soft" href="/situations">{t.nav_situations}</a></div>
      </div>
    </main>
  )
}
