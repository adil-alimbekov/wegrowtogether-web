import { describe, expect, it } from 'vitest'
import { hasPII } from './community'

describe('сообщество: личные данные', () => {
  it('ловит телефон, почту, ссылки', () => {
    for (const s of ['пишите +996 555 123 456', 'мой номер 0555123456', 'mama@mail.ru', 'смотрите https://x.kg', 'инста @mama_ayi', 't.me/group']) expect(hasPII(s), s).toBe(true)
  })
  it('не мешает обычному тексту', () => {
    for (const s of ['Сыну 4 года, спит с 21 до 7', 'Дочке 14 лет, 2–3 часа в телефоне', 'Пробовали 10 минут чтения перед сном']) expect(hasPII(s), s).toBe(false)
  })
})
