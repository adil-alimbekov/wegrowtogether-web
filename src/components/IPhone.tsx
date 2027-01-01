import type { ReactNode } from 'react'
import { IPHONE_FRAME_SVG, statusBarSvg } from './iphone-frame'

/** Экран iPhone 15 в точной рамке. Содержимое вёрстается на ширину 393 pt и масштабируется целиком. */
export function PhoneFrame({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className={'iphone ' + className} aria-hidden="true">
      <div className="iphone-screen">
        <div className="iphone-status" dangerouslySetInnerHTML={{ __html: statusBarSvg('currentColor') }} />
        <div className="iphone-content">{children}</div>
      </div>
      <div className="iphone-frame" dangerouslySetInnerHTML={{ __html: IPHONE_FRAME_SVG }} />
    </div>
  )
}
