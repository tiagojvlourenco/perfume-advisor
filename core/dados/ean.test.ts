import { expect, it } from 'vitest'
import { eanValido, normalizarGtin } from './ean'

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
it('normaliza GTIN-12, GTIN-14 e EAN com zero à esquerda', () => {
  expect(normalizarGtin('0088300107681')).toBe('0088300107681') // Primor, 13 algarismos
  expect(normalizarGtin('088300107681')).toBe('0088300107681')
  expect(normalizarGtin('00088300107681')).toBe('0088300107681')
  expect(normalizarGtin(' 3348901608053 ')).toBe('3348901608053')
  expect(normalizarGtin('3348901608054')).toBeUndefined() // dígito de controlo errado
  expect(normalizarGtin('abc')).toBeUndefined()
  expect(normalizarGtin('13348901608053')).toBeUndefined() // 14 algarismos sem zero à esquerda
})
