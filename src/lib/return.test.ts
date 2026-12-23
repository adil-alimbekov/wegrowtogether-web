import { beforeEach, describe, expect, it } from 'vitest'

const mem = new Map<string, string>()
Object.assign(globalThis, {
  localStorage: { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => mem.set(k, v), removeItem: (k: string) => mem.delete(k) },
})
const { rememberReturn, takeReturn } = await import('./backend')

describe('возврат после входа', () => {
  beforeEach(() => mem.clear())
  it('запоминает страницу и отдаёт её один раз', () => {
    rememberReturn('/plans?x=1')
    expect(takeReturn()).toBe('/plans?x=1')
    expect(takeReturn()).toBeNull()
  })
  it('не запоминает вход, главную и чужие сайты', () => {
    for (const p of ['/', '/login', '/register', '//evil.com', 'https://evil.com']) { rememberReturn(p); expect(takeReturn()).toBeNull() }
  })
  it('старше часа — забывается', () => {
    rememberReturn('/plans')
    expect(takeReturn(Date.now() + 2 * 3600_000)).toBeNull()
  })
})
