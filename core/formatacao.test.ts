import { describe, expect, it } from 'vitest'
import { formatarData, formatarDataHora, formatarHora, formatarPreco, formatarPrecoMl, formatarVariacao } from './formatacao'

describe('formatarDataHora', () => {
  it('usa a hora de Lisboa no inverno (UTC+0)', () => {
    expect(formatarDataHora('2026-12-13T09:12:00Z')).toBe('13/12 às 09:12')
  })
  it('usa a hora de Lisboa no verão (UTC+1)', () => {
    expect(formatarDataHora('2026-07-01T08:05:00Z')).toBe('01/07 às 09:05')
  })
})

describe('formatarHora', () => {
  it('mostra só a hora de Lisboa, no inverno e no verão', () => {
    expect(formatarHora('2026-12-16T16:00:00Z')).toBe('16:00')
    expect(formatarHora('2026-07-01T08:05:00Z')).toBe('09:05')
  })
})

describe('formatarData', () => {
  it('mostra dia, mês e ano em Lisboa', () => {
    expect(formatarData('2026-12-13T23:30:00Z')).toBe('13/12/2026')
  })
  it('vira o dia segundo a hora de Lisboa no verão', () => {
    expect(formatarData('2026-07-01T23:30:00Z')).toBe('02/07/2026')
  })
})

describe('formatarPreco e formatarPrecoMl', () => {
  it('mostra euros com vírgula e espaço inquebrável antes do €', () => {
    expect(formatarPreco(6930)).toBe('69,30\u00a0€')
    expect(formatarPreco(100)).toBe('1,00\u00a0€')
    expect(formatarPreco(123456)).toBe('1234,56\u00a0€')
  })
  it('mostra o preço por ml com duas casas decimais', () => {
    expect(formatarPrecoMl(69.3)).toBe('0,69\u00a0€/ml')
    expect(formatarPrecoMl(161.5)).toBe('1,62\u00a0€/ml')
  })
})

describe('formatarVariacao', () => {
  it('arredonda à unidade, com o sinal menos tipográfico e espaço inquebrável antes do %', () => {
    expect(formatarVariacao(-16.67)).toBe('−17 %')
    expect(formatarVariacao(4.6)).toBe('+5 %')
  })

  it('não mostra variações que arredondam a zero', () => {
    expect(formatarVariacao(-0.3)).toBeUndefined()
    expect(formatarVariacao(0.4)).toBeUndefined()
  })
})
