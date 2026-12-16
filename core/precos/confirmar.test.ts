import { describe, expect, it } from 'vitest'
import { confirmarVariante, type VarianteAlvo } from './confirmar'
import type { OfertaLida } from './tipos'

function lida(c: Partial<OfertaLida> = {}): OfertaLida {
  return { formato: 'normal', disponibilidade: 'disponivel', daLigacao: false, ...c }
}
const semEan: VarianteAlvo = { id: 'v', volumeMl: 100, formato: 'normal', concentracao: 'eau_de_parfum' }

describe('confirmarVariante', () => {
  it('EAN igual confirma; EAN diferente na ligação nunca confirma', () => {
    const alvo = { id: 'v', volumeMl: 100, formato: 'normal', ean: '3346138900087', concentracao: 'eau_de_toilette' } as const
    expect(confirmarVariante(alvo, [lida({ ean: '3346138900087', volumeMl: 100, daLigacao: true })]).ok).toBe(true)
    expect(confirmarVariante(alvo, [lida({ ean: '3346130416982', volumeMl: 100, daLigacao: true })])).toEqual({
      ok: false,
      motivo: 'EAN diferente: 3346130416982',
    })
    expect(confirmarVariante(alvo, [lida({ volumeMl: 100, daLigacao: true })])).toEqual({
      ok: false,
      motivo: 'a página não indica o EAN',
    })
  })
  it('com EAN igual, formato, concentração ou volume diferentes recusam', () => {
    const alvo = { ...semEan, ean: '3348901608053' }
    expect(confirmarVariante(alvo, [lida({ ean: '3348901608053', formato: 'coffret' })]).ok).toBe(false)
    expect(confirmarVariante(alvo, [lida({ ean: '3348901608053', concentracao: 'eau_de_toilette' })]).ok).toBe(false)
    expect(confirmarVariante(alvo, [lida({ ean: '3348901608053', volumeMl: 60 })]).ok).toBe(false)
    // Sem volume (Perfumes & Companhia), o EAN chega.
    const r = confirmarVariante(alvo, [lida({ ean: '3348901608053', concentracao: 'eau_de_parfum' })])
    expect(r).toEqual({ ok: true, oferta: expect.objectContaining({ ean: '3348901608053' }) })
  })
  it('sem EAN no catálogo: volume e formato decidem; coffret nunca passa por normal', () => {
    expect(confirmarVariante(semEan, [lida({ volumeMl: 100, formato: 'coffret' }), lida({ volumeMl: 50 })])).toEqual({
      ok: false,
      motivo: 'tamanho não encontrado',
    })
    const r = confirmarVariante(semEan, [lida({ volumeMl: 50 }), lida({ volumeMl: 100, sku: 'b' })])
    expect(r.ok && r.oferta.sku).toBe('b')
    expect(confirmarVariante(semEan, [lida({ volumeMl: 99.6 })]).ok).toBe(true)
    expect(confirmarVariante(semEan, [lida({ volumeMl: 99.4 })]).ok).toBe(false)
    expect(confirmarVariante(semEan, [lida({})]).ok).toBe(false)
  })
  it('vários tamanhos iguais: escolhe o da ligação, ou recusa', () => {
    const r = confirmarVariante(semEan, [lida({ volumeMl: 100, sku: 'a' }), lida({ volumeMl: 100, sku: 'b', daLigacao: true })])
    expect(r.ok && r.oferta.sku).toBe('b')
    expect(confirmarVariante(semEan, [lida({ volumeMl: 100 }), lida({ volumeMl: 100 })])).toEqual({
      ok: false,
      motivo: 'vários produtos possíveis',
    })
  })
  it('concentração diferente no nome recusa mesmo com volume igual', () => {
    expect(confirmarVariante(semEan, [lida({ volumeMl: 100, concentracao: 'eau_de_toilette' })]).ok).toBe(false)
    expect(confirmarVariante(semEan, [lida({ volumeMl: 100, concentracao: 'eau_de_parfum' })]).ok).toBe(true)
  })
})
