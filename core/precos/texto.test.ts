import { describe, expect, it } from 'vitest'
import { centimosDe, concentracaoNoTexto, formatoNoTexto, volumeNoTexto } from './texto'

describe('texto dos produtos', () => {
  it('lê concentração, formato e volume', () => {
    expect(concentracaoNoTexto('CK One Unisex Eau de Toilette')).toBe('eau_de_toilette')
    expect(concentracaoNoTexto('Sauvage Parfum 100 ml')).toBe('parfum')
    expect(concentracaoNoTexto('Sauvage Eau de Parfum')).toBe('eau_de_parfum')
    expect(concentracaoNoTexto('Baccarat Rouge 540 Extrait de Parfum')).toBe('extrait_de_parfum')
    expect(formatoNoTexto('Un Jardin sur le Nil 200 ml Recarga')).toBe('recarga')
    expect(formatoNoTexto('Coffret Sauvage EDT 100 ml + gel')).toBe('coffret')
    expect(volumeNoTexto('CK One Unisex Eau de Toilette - 100ML')).toBe(100)
    expect(volumeNoTexto('3.4 fl oz')).toBeUndefined()
  })
  it('reconhece abreviaturas e casos sem informação', () => {
    expect(concentracaoNoTexto('Bleu de Chanel EDP 100 ml')).toBe('eau_de_parfum')
    expect(concentracaoNoTexto('Acqua di Giò EDT')).toBe('eau_de_toilette')
    expect(concentracaoNoTexto('Eau Fraîche')).toBe('eau_fraiche')
    expect(concentracaoNoTexto('Hermès Parfums')).toBeUndefined()
    expect(formatoNoTexto('Eau de Toilette recarregável unissexo')).toBe('recarregavel')
    expect(formatoNoTexto('Sauvage Eau de Parfum 100 ml')).toBe('normal')
    expect(volumeNoTexto('Recarga 7,5 ml')).toBe(7.5)
    expect(volumeNoTexto('Sem tamanho')).toBeUndefined()
  })
  it('lê preços em texto ou número', () => {
    expect(centimosDe(69.3)).toBe(6930)
    expect(centimosDe('69,30 €')).toBe(6930)
    expect(centimosDe('1.234,56')).toBe(123456)
    expect(centimosDe('1,234.56')).toBe(123456)
    expect(centimosDe(0)).toBeUndefined()
    expect(centimosDe('grátis')).toBeUndefined()
  })
  it('lê preços com um só separador e recusa valores negativos ou estranhos', () => {
    expect(centimosDe('69.3')).toBe(6930)
    expect(centimosDe('69')).toBe(6900)
    expect(centimosDe('1.234')).toBe(123400)
    expect(centimosDe(16.93)).toBe(1693)
    expect(centimosDe(-5)).toBeUndefined()
    expect(centimosDe('-5,00')).toBeUndefined()
    expect(centimosDe(null)).toBeUndefined()
    expect(centimosDe(Number.NaN)).toBeUndefined()
  })
})
