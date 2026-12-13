import { expect, it } from 'vitest'
import { eanValido } from './ean'

it('aceita um EAN-13 real com o dígito de controlo certo', () => {
  expect(eanValido('3348901250153')).toBe(true)
})
it('recusa um EAN-13 com o dígito de controlo errado', () => {
  expect(eanValido('3348901250152')).toBe(false)
})
it('aceita um EAN-8 válido', () => {
  expect(eanValido('96385074')).toBe(true)
})
it('recusa tamanhos errados, letras e texto vazio', () => {
  for (const c of ['12345', 'abc', '', '33489012501530', '334890125015a']) expect(eanValido(c)).toBe(false)
})
