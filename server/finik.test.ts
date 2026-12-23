// Эталоны: тестовая пара ключей и подпись из библиотеки Finik (python-authorizer, опубликованы, не секрет)
// и настоящий вебхук из документации Finik, подписанный его боевым ключом.
import { describe, expect, it } from 'vitest'
import { canonical, parseWebhook, paymentRequest, sign, verify } from './finik'

const LIB_PRIVATE = "-----BEGIN RSA PRIVATE KEY-----\nMIIEowIBAAKCAQEAoq/3UxpzgfXOLrJEZd39TJ7Fc4iRLMcK1Hj563O+sNcP4BnA\neNnRXfCCJCLs+UZxPLxV7f1Zj7zHmgUOsB6rPS3TJwbIIbclDrhoySzPAnTNg+jU\n9lpPS99vvT8tJpUb0zAA6sAwFxHUQk43mzgLou04eMlSHZmZ4MFVGzWGakIwDRlP\nMQbQCOiU+N/0Kl7qBDwDkn6USwc16MTa2Xm6BAhcwaug0jlhN5NIu7hyK2gk8In1\nS0OrxBEK3Z1zShRhixGEhA8Z7NREJCMuqHke09dVK1nVXz6CGTQMafjDKDwgmiBR\n7cJo25Icb/OqFs4TzE7XPfU/3gK0+1YdqF4J/wIDAQABAoIBADY3DeTT28pjb+J/\n5etMnyz5fDOUP0z8x88mwaKFX/butIuqCUo8zFjR3YzNVst7fiEPYlN9KmuMLbhW\nFx76GXa53rQSvn792YueSM1B8XqQEizzWoT+c46FV2dptlI1PqCSTrvscBpABsxR\n5JYFh1s0Uq1t6b+TgIQ16Xa3z6N5AyLVw7MbXEx2iB/bVdivmWNIjLWarr4yJDwA\nMgB/dOYtZp80ut8yOYYvaTmUVBUEp4ZHjBN+MgNlMD0zDZR/y+5mr1r3TfuPUsw9\neIDpD6tYwHvDgoneSGi1LtQpuEXTKhwEFezJkLZZnVCtFCdRaKkS607fT37fJOML\nDfNOgYECgYEAzpzgjzCz3+2qHJl+ejRtw2cUxCOIvVBAzvbqVk8R/NqZVF2WteUh\nx/0lM+FK0/AHpcnpZu79ruvra3yaB/AZuaPOnrsjzLQ2xsJfLpEu0Caoho3jWP7J\nFDGhX1CQeRXEQ9VM6l+PbjoKZ4bRO6ktVMuq/D7gBNvh/mNglCziLLsCgYEAyZMw\nO91zk+4DJucflLuNKiS56J8Sq71v6j+iFwF6zimYJJAFm7xdQ2vWXSP5jf5SeKVr\nQ/aA0ACSi0iYBEzhtQ19cCydjYQKSRvO0olMvRbcJfVgABCN+JtFIaSnWLS/sXST\nzcH3vm4FgccRHtt27HQIVCFHgwwVapymAYfnRY0CgYAPKTHNMAyy7NSjvpuqSfiX\n8xNyBQ1+nsnypemyJaEzRbMknq11cXfWHfxB31FHVgCpqLRIylaxJDylKYJ//J1W\nou+BdEf/OGYglZi4aQzfV0bcgMLi/+cvZSjrPpUrXW6Gb7tyI0r6EqY6zIjD8PkT\nlNJaKh70HFJsAUzP8q8yCwKBgQCFyFJy6P8UZxtgbnTfWbrPBaD9atYRdaEZbzI8\n4paGzcRUP+H5AoNDhAa5um6edvR1bhRK/wdvBXI9TujVsdD7QQDHulS237OT4gja\nYpWzycBC0R/t6w7OuP6g3Y7TqOKw/BY8sUej85FkGKKcQDwlor0EWTIFH7f3EhB7\nY59y4QKBgB5K2pRrw3wjQOHlssEO/2FqwE1NTYZalgpghPLRO+4Y8qM8hkKsBjgQ\nAQhd66mWIbIvuvcGErUrz3qFJHtjTIZHqOSVlW3hiiuMVKzZCoPa8nUJ0l6ylTpz\nNIb/T0HUwXgSRJBNhdHNo0yGFisaJpezF/kDUhOCzvTdoNI/M0Zy\n-----END RSA PRIVATE KEY-----\n"
const LIB_PUBLIC = "-----BEGIN PUBLIC KEY-----\nMIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAoq/3UxpzgfXOLrJEZd39\nTJ7Fc4iRLMcK1Hj563O+sNcP4BnAeNnRXfCCJCLs+UZxPLxV7f1Zj7zHmgUOsB6r\nPS3TJwbIIbclDrhoySzPAnTNg+jU9lpPS99vvT8tJpUb0zAA6sAwFxHUQk43mzgL\nou04eMlSHZmZ4MFVGzWGakIwDRlPMQbQCOiU+N/0Kl7qBDwDkn6USwc16MTa2Xm6\nBAhcwaug0jlhN5NIu7hyK2gk8In1S0OrxBEK3Z1zShRhixGEhA8Z7NREJCMuqHke\n09dVK1nVXz6CGTQMafjDKDwgmiBR7cJo25Icb/OqFs4TzE7XPfU/3gK0+1YdqF4J\n/wIDAQAB\n-----END PUBLIC KEY-----\n"
const LIB_SIG = "VQxqfVVrL/gdNZjiy3llNJFs0BKarF+nJUzOlQdiZk+4qRuwtpn4lOCh8KO1IvUEwicgKdY2O7gaM+JUBucm6/n5q2tsd4OkI7Z/uXRqnjJ/8cLAGwrHmGgNM5LLBJ8oJ6bo/sRzd2NlksEJ65MBvETteuoNsy/ICN83Mz/X+4P5+6gT2CrOS5U0s4KJRQ8jDQ6jXMUuBAsZ1ehLKISulFjkOtLeJallCMeJl/mzHHOth7R00tIuOBZRr2f6U/+xFgm0BOtaJf2DEWs9Ax/vI7C27sz1+Et4ccqIJ16kSbStt00TgxCqxRk+5R0/oAKr1/0//NzXxnqjFdgsd3aqsg=="
const DOCS_WEBHOOK = {
  path: '/finik-callback',
  headers: { 'Content-Type': 'application/json', Host: 'huntpro.kg', 'x-api-timestamp': '1781763261255' },
  body: {
    fields: { amount: 1, webhook_url: 'https://huntpro.kg/finik-callback', paymentId: '141fc797-0366-480e-8ba7-2982632b2b2c', success_redirect_url: 'https://api.acquiring.averspay.kg/v1/redirect?paymentId=141fc797-0366-480e-8ba7-2982632b2b2c&clientId=1295102413&status=succeeded', name: 'HuntPro', qrTransactionId: 'aaa76e79-f808-4ac5-b88e-76a9b4055832' },
    amount: 1, transactionDate: 1781697937466, clientId: '25c1aabe-fc4a-4968-85d9-90600466e9a5',
    id: '320259584_aaa76e79-f808-4ac5-b88e-76a9b4055832_DEBIT', status: 'succeeded', transactionId: '141fc797-0366-480e-8ba7-2982632b2b2c',
    data: { accountId: '8d4e1d11-e50c-4278-a5e2-4e55de196c6a', description: 'Order 2606', webhookUrl: 'https://huntpro.kg/finik-callback', name_en: 'HuntPro' },
  },
  signature: 'jS1a8HW4BTIea8iCmoW/EF7FXUA0JSsHe/kSRBfCYdxFwvyrMe0SOfU9pAKzOOO0bIsa9FW+WqAzqxExHjcscmG8k/vwgB+dCMcM04K91vTL6eZAVOE/Hcx2iALNZnG6UVnP/jnUt8MjK+xwBhamwFktxdUovf+cVFZ2io10RAT1pOEIHtZceXbQeg7XlhcPuTAKmOuF1B4gGoksRtGglGwwyvYaa9ml8OPMP3uoCaauYqT0aUKLTNsJdFfO0Q3Dvsy9uyWvuVa5t6adbIm+SHlbz9VGSZ2xrwgETUBVj86dfA3oiAgERLKhQTBSMTxRYlUKhPVHGfR3kjAhD3g4JQ==',
}
const ACC = '8d4e1d11-e50c-4278-a5e2-4e55de196c6a'

describe('подпись Finik', () => {
  it('совпадает с подписью их собственной библиотеки', () => {
    const c = canonical('POST', '/services', { Host: 'api.paymentsgateway.averspay.kg', 'x-api-timestamp': '1636026186643', 'x-api-key': 'h8z1TDStxu5YY2YuN8jUa9hpzIVbfkLT7kPiPiYj', 'x-api-header': 'header value', 'X-Forwarded-For': '54.187.127.20, 15.158.4.100' },
      { payment: 'payment', amount: 100, cyrillic_data: 'платеж', Data: { z: 1, a: 'б' } }, { from: '0', size: '10', test: null, best: 'тест дата' })
    expect(verify(c, LIB_SIG, LIB_PUBLIC)).toBe(true)
    expect(sign(c, LIB_PRIVATE)).toBe(LIB_SIG) // PKCS#1 v1.5 детерминирована
  })
  it('ключ в одну строку с \\n тоже работает', () => {
    expect(verify('x', sign('x', LIB_PRIVATE.replace(/\n/g, '\\n')), LIB_PUBLIC)).toBe(true)
  })
  it('мусор не роняет проверку', () => { expect(verify('x', 'not-base64!!', LIB_PUBLIC)).toBe(false) })
})

describe('вебхук', () => {
  const raw = JSON.stringify(DOCS_WEBHOOK.body)
  const h = { ...DOCS_WEBHOOK.headers, signature: DOCS_WEBHOOK.signature }
  it('настоящий вебхук из документации проходит боевым ключом', () => {
    expect(parseWebhook({ accountId: ACC, sandbox: false }, raw, h, DOCS_WEBHOOK.path)).toEqual({ ok: true, paid: true, paymentId: '141fc797-0366-480e-8ba7-2982632b2b2c', transactionId: '141fc797-0366-480e-8ba7-2982632b2b2c', amount: 1 })
  })
  it('подменённая сумма, другой путь, нет подписи — отказ', () => {
    expect(parseWebhook({ accountId: ACC, sandbox: false }, raw.replace('"amount":1,"transactionDate"', '"amount":9680,"transactionDate"'), h, DOCS_WEBHOOK.path)).toEqual({ ok: false, why: 'signature' })
    expect(parseWebhook({ accountId: ACC, sandbox: false }, raw, h, '/api/finik')).toEqual({ ok: false, why: 'signature' })
    expect(parseWebhook({ accountId: ACC, sandbox: false }, raw, DOCS_WEBHOOK.headers, DOCS_WEBHOOK.path)).toEqual({ ok: false, why: 'signature' })
    expect(parseWebhook({ accountId: ACC, sandbox: false }, 'not json', h, DOCS_WEBHOOK.path)).toEqual({ ok: false, why: 'json' })
  })
  it('оплата чужому продавцу не засчитывается', () => {
    expect(parseWebhook({ accountId: 'my-account', sandbox: false }, raw, h, DOCS_WEBHOOK.path)).toEqual({ ok: false, why: 'account' })
  })
})

describe('создание оплаты', () => {
  it('запрос подписан так, что Finik его проверит', () => {
    const cfg = { apiKey: 'k', accountId: 'acc', privateKey: LIB_PRIVATE, sandbox: true }
    const { url, init } = paymentRequest(cfg, { amount: 968, paymentId: 'p1', description: 'Хорошие родители, 1 мес.', redirectUrl: 'https://x/plans?paid=p1', webhookUrl: 'https://x/api/finik' }, 1700000000000)
    expect(url).toBe('https://beta.api.acquiring.averspay.kg/v1/payment')
    expect(init.redirect).toBe('manual')
    const c = canonical('POST', '/v1/payment', { Host: 'beta.api.acquiring.averspay.kg', 'x-api-key': 'k', 'x-api-timestamp': '1700000000000' }, JSON.parse(init.body))
    expect(verify(c, init.headers.signature, LIB_PUBLIC)).toBe(true)
    expect(JSON.parse(init.body).Data.accountId).toBe('acc')
  })
  it('дробные и нулевые суммы не отправляются', () => {
    const cfg = { apiKey: 'k', accountId: 'acc', privateKey: LIB_PRIVATE, sandbox: true }
    for (const amount of [0, -5, 9.5]) expect(() => paymentRequest(cfg, { amount, paymentId: 'p', description: '', redirectUrl: '', webhookUrl: '' })).toThrow()
  })
})
