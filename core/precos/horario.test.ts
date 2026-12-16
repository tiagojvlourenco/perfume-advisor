import { describe, expect, it } from 'vitest'
import { inicioDoCiclo, ofertaDevida } from './horario'

describe('inicioDoCiclo', () => {
  it('03:00 de Lisboa no inverno é 03:00 UTC e no verão 02:00 UTC', () => {
    expect(inicioDoCiclo(new Date('2026-12-15T12:00:00Z')).toISOString()).toBe('2026-12-15T03:00:00.000Z')
    expect(inicioDoCiclo(new Date('2026-07-01T01:30:00Z')).toISOString()).toBe('2026-06-30T02:00:00.000Z')
  })
  it('dias de mudança de hora', () => {
    expect(inicioDoCiclo(new Date('2026-03-29T12:00:00Z')).toISOString()).toBe('2026-03-29T02:00:00.000Z')
    expect(inicioDoCiclo(new Date('2026-10-25T12:00:00Z')).toISOString()).toBe('2026-10-25T03:00:00.000Z')
  })
  it('exatamente às 03:00 o ciclo é o de hoje; um minuto antes, o de ontem', () => {
    expect(inicioDoCiclo(new Date('2026-12-15T03:00:00Z')).toISOString()).toBe('2026-12-15T03:00:00.000Z')
    expect(inicioDoCiclo(new Date('2026-12-15T02:59:00Z')).toISOString()).toBe('2026-12-14T03:00:00.000Z')
    // Na noite da mudança para a hora de verão, 01:30 UTC já são 02:30 de Lisboa: ainda é o ciclo de ontem.
    expect(inicioDoCiclo(new Date('2026-03-29T01:30:00Z')).toISOString()).toBe('2026-03-28T03:00:00.000Z')
  })
})

describe('ofertaDevida', () => {
  it('oferta tentada antes das 03:00 de hoje fica devida; depois disso não', () => {
    const agora = new Date('2026-12-15T05:00:00Z')
    expect(ofertaDevida({ ultimaTentativaEm: '2026-12-15T02:59:00Z' }, agora)).toBe(true)
    expect(ofertaDevida({ ultimaTentativaEm: '2026-12-15T03:01:00Z' }, agora)).toBe(false)
    expect(ofertaDevida({ ultimaTentativaEm: '2026-12-15T03:01:00Z' }, agora, '2026-12-15T04:00:00Z')).toBe(true)
    expect(
      ofertaDevida({ ultimaTentativaEm: '2026-12-15T03:01:00Z', proximaTentativaEm: '2026-12-15T04:59:00Z' }, agora),
    ).toBe(true)
  })
  it('sem tentativa fica devida; pedido manual anterior à última tentativa não conta', () => {
    const agora = new Date('2026-12-15T05:00:00Z')
    expect(ofertaDevida(undefined, agora)).toBe(true)
    expect(ofertaDevida({}, agora)).toBe(true)
    expect(ofertaDevida({ ultimaTentativaEm: '2026-12-15T04:30:00Z' }, agora, '2026-12-15T04:00:00Z')).toBe(false)
    expect(
      ofertaDevida({ ultimaTentativaEm: '2026-12-15T04:30:00Z', proximaTentativaEm: '2026-12-15T05:15:00Z' }, agora),
    ).toBe(false)
  })
})
