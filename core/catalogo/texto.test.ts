import { describe, expect, it } from 'vitest'
import { distanciaAte, normalizar, palavras } from './texto'

describe('normalizar', () => {
  it('retira espaços, maiúsculas e apóstrofos tipográficos', () => {
    expect(normalizar('  J’adore ')).toBe('jadore')
  })
  it('retira apóstrofos simples', () => {
    expect(normalizar("J'adore")).toBe('jadore')
  })
  it('retira acentos', () => {
    expect(normalizar('Idôle')).toBe('idole')
    expect(normalizar('Eau Parfumée au Thé Vert')).toBe('eau parfumee au the vert')
  })
  it('transforma símbolos em espaço', () => {
    expect(normalizar('N°5')).toBe('n 5')
  })
  it('transforma hífenes em espaço', () => {
    expect(normalizar('Bleu-de-Chanel')).toBe('bleu de chanel')
  })
})

describe('palavras', () => {
  it('divide o texto normalizado em palavras', () => {
    expect(palavras('Bleu de Chanel')).toEqual(['bleu', 'de', 'chanel'])
  })
  it('devolve lista vazia para texto em branco', () => {
    expect(palavras('   ')).toEqual([])
  })
})

describe('distanciaAte', () => {
  it('é 0 para palavras iguais', () => {
    expect(distanciaAte('sauvage', 'sauvage', 2)).toBe(0)
  })
  it('conta letras em falta e trocadas', () => {
    expect(distanciaAte('sovage', 'sauvage', 2)).toBe(2)
  })
  it('conta duas letras vizinhas trocadas como 1', () => {
    expect(distanciaAte('suavage', 'sauvage', 1)).toBe(1)
  })
  it('para no limite e devolve limite + 1', () => {
    expect(distanciaAte('invictus', 'eros', 2)).toBe(3)
  })
})
