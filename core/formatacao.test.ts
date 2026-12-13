import { describe, expect, it } from 'vitest'
import { formatarData, formatarDataHora } from './formatacao'

describe('formatarDataHora', () => {
  it('usa a hora de Lisboa no inverno (UTC+0)', () => {
    expect(formatarDataHora('2026-12-13T09:12:00Z')).toBe('13/12 às 09:12')
  })
  it('usa a hora de Lisboa no verão (UTC+1)', () => {
    expect(formatarDataHora('2026-07-01T08:05:00Z')).toBe('01/07 às 09:05')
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
