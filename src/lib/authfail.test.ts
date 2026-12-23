import { describe, expect, it } from 'vitest'
import { authFail, planFromServer } from './backend'

describe('причины ошибки входа', () => {
  it('различает частые ответы Supabase', () => {
    expect(authFail({ status: 429, code: 'over_email_send_rate_limit', message: 'email rate limit exceeded' }).kind).toBe('rate')
    expect(authFail({ status: 429, code: 'over_request_rate_limit', message: 'For security purposes, you can only request this after 42 seconds.' })).toEqual({ kind: 'wait', seconds: 42 })
    expect(authFail({ status: 403, code: 'otp_expired', message: 'Token has expired or is invalid' }).kind).toBe('bad_code')
    expect(authFail({ status: 400, code: 'email_address_invalid', message: 'Email address "x@y" is invalid' }).kind).toBe('bad_contact')
    expect(authFail({ name: 'AuthRetryableFetchError', status: 0, message: 'Failed to fetch' }).kind).toBe('offline')
    expect(authFail({ status: 500, message: 'Error sending magic link email' }).kind).toBe('server')
    expect(authFail(new Error('что-то ещё')).kind).toBe('other')
  })
})
describe('5xx', () => {
  it('ошибка сервера писем — не «нет интернета»', () => {
    expect(authFail({ name: 'AuthRetryableFetchError', status: 500, message: 'Error sending magic link email' }).kind).toBe('server')
  })
})

describe('planFromServer', () => {
  it('берёт тариф с сервера, пустой ответ — бесплатно', () => {
    expect(planFromServer([{ tier: 'best', until: null }])).toEqual({ tier: 'best', until: undefined })
    expect(planFromServer([{ tier: 'good', until: '2027-01-01T00:00:00Z' }])).toEqual({ tier: 'good', until: '2027-01-01T00:00:00Z' })
    expect(planFromServer([])).toBeUndefined()
    expect(planFromServer(null)).toBeUndefined()
    expect(planFromServer([{ tier: 'gold' }])).toBeUndefined()
  })
})
