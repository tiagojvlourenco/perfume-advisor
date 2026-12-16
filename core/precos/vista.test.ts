import { describe, expect, it } from 'vitest'
import type { EstadoOferta, Loja, Oferta } from '../dados/esquemas'
import { catalogoComPrecos } from './testes/exemplo'
import { descidas, historicoDaVariante, linhaDePreco, precosDoPerfume, precosParados } from './vista'

const agora = new Date('2026-12-16T10:00:00.000Z')
const ha = (horas: number, base = agora) => new Date(base.getTime() - horas * 3_600_000).toISOString()
const depois = (horas: number) => new Date(agora.getTime() + horas * 3_600_000)

function linha(perfumeId: string, ofertaId: string, quando = agora, c = catalogoComPrecos(agora)) {
  const l = precosDoPerfume(c, perfumeId, quando)
    .flatMap((v) => v.linhas)
    .find((x) => x.oferta.id === ofertaId)
  if (!l) throw new Error(`sem linha ${ofertaId}`)
  return l
}

describe('linhaDePreco e precosDoPerfume', () => {
  it('cada estado da tabela da secção 6.6', () => {
    expect(linha('dior-sauvage-edp', 'loja-a-dior-sauvage-edp-100')).toMatchObject({
      estado: 'atualizado', precoCentimos: 8990, data: ha(2), conta: true,
    })
    expect(linha('dior-sauvage-edp', 'loja-a-dior-sauvage-edp-100').precoPorMlCentimos).toBeCloseTo(89.9)
    expect(linha('dior-sauvage-edp', 'loja-b-dior-sauvage-edp-60')).toMatchObject({
      estado: 'desatualizado', precoCentimos: 5900, data: ha(40), conta: false,
    })
    expect(linha('dior-sauvage-edp', 'loja-b-dior-sauvage-edp-100')).toMatchObject({
      estado: 'indisponivel', data: ha(3), conta: false,
    })
    expect(linha('chanel-bleu-de-chanel-edp', 'loja-a-chanel-bleu-de-chanel-edp-100')).toMatchObject({
      estado: 'erro', precoCentimos: 11000, data: ha(50), motivo: 'a página deixou de existir', conta: false,
    })
    expect(linha('chanel-bleu-de-chanel-edp', 'loja-b-chanel-bleu-de-chanel-edp-100')).toMatchObject({
      estado: 'erro', motivo: 'a página não respondeu',
    })
    expect(linha('chanel-bleu-de-chanel-edp', 'loja-d-chanel-bleu-de-chanel-edp-100')).toMatchObject({
      estado: 'erro', precoCentimos: undefined, data: undefined, motivo: 'a loja recusou o pedido',
    })
    expect(linha('dior-jadore-edp', 'loja-b-dior-jadore-edp-100')).toMatchObject({
      estado: 'erro', precoCentimos: 9900, motivo: 'não foi possível ler o preço',
    })
    expect(linha('dior-sauvage-edp', 'loja-d-dior-sauvage-edp-100')).toMatchObject({
      estado: 'erro', precoCentimos: 9200, data: ha(26), motivo: 'preço invulgar, a confirmar',
    })
    expect(linha('dior-sauvage-edt', 'loja-d-dior-sauvage-edt-100')).toMatchObject({
      estado: 'nao_verificada', precoCentimos: undefined, conta: false,
    })
    expect(linha('dior-sauvage-edp', 'loja-c-dior-sauvage-edp-100')).toMatchObject({
      estado: 'nao_verificada', precoCentimos: undefined,
    })
    expect(linha('chanel-n5-edp', 'loja-a-chanel-n5-edp-100')).toMatchObject({ estado: 'nao_verificada' })
    expect(linha('dior-sauvage-edp', 'loja-m-dior-sauvage-edp-100')).toMatchObject({
      estado: 'manual', precoCentimos: 8000, data: ha(24), conta: false,
    })
    expect(linha('chanel-n5-edp', 'loja-m-chanel-n5-edp-100')).toMatchObject({
      estado: 'desatualizado', precoCentimos: 11000, data: ha(24 * 8),
    })
    expect(linha('dior-jadore-edp', 'loja-a-dior-jadore-edp-100')).toMatchObject({
      estado: 'sem_dados', precoCentimos: undefined, conta: false,
    })
  })

  it('dados velhos abertos sem rede passam a Desatualizado', () => {
    const c = catalogoComPrecos(agora)
    expect(linha('dior-sauvage-edp', 'loja-a-dior-sauvage-edp-100', depois(40), c)).toMatchObject({
      estado: 'desatualizado', precoCentimos: 8990, conta: false,
    })
    expect(precosDoPerfume(c, 'dior-sauvage-edp', depois(40)).every((v) => v.melhor === undefined)).toBe(true)
  })

  it('fronteira das 36 h e dos 7 dias', () => {
    const c = catalogoComPrecos(agora)
    const loja = c.lojas.find((l) => l.id === 'loja-a')!
    const oferta = c.ofertas.find((o) => o.id === 'loja-a-dior-sauvage-edp-100')!
    const e = (horas: number): EstadoOferta => ({
      ofertaId: oferta.id, precoCentimos: 8990, disponibilidade: 'disponivel',
      ultimaTentativaEm: ha(horas), ultimaVerificacaoOkEm: ha(horas), ultimoEstado: 'ok',
    })
    expect(linhaDePreco(oferta, loja, 100, e(36 - 1 / 60), undefined, agora).estado).toBe('atualizado')
    expect(linhaDePreco(oferta, loja, 100, e(36 + 1 / 60), undefined, agora).estado).toBe('desatualizado')
    const lojaDe12Horas: Loja = { ...loja, intervaloHoras: 12 }
    expect(linhaDePreco(oferta, lojaDe12Horas, 100, e(19), undefined, agora).estado).toBe('desatualizado')
    const manual = (horas: number) => ({ ofertaId: oferta.id, precoCentimos: 8000, disponibilidade: 'disponivel' as const, registadoEm: ha(horas) })
    const ofertaManual: Oferta = { ...oferta, confirmadaPor: 'manual' }
    expect(linhaDePreco(ofertaManual, loja, 100, undefined, manual(24 * 7 - 1), agora).estado).toBe('manual')
    expect(linhaDePreco(ofertaManual, loja, 100, undefined, manual(24 * 7 + 1), agora).estado).toBe('desatualizado')
    // Um preço manual mais antigo do que a última verificação boa não se sobrepõe.
    expect(linhaDePreco(oferta, loja, 100, e(2), manual(5), agora)).toMatchObject({ estado: 'atualizado', precoCentimos: 8990 })
    expect(linhaDePreco(oferta, loja, 100, e(5), manual(2), agora)).toMatchObject({ estado: 'manual', precoCentimos: 8000 })
    expect(
      linhaDePreco(ofertaManual, loja, 100, undefined, { ...manual(2), disponibilidade: 'esgotado' }, agora).estado,
    ).toBe('indisponivel')
  })

  it('o melhor preço ignora esgotados, erros, quarentena, não confirmadas e manuais', () => {
    const c = catalogoComPrecos(agora)
    const v100 = precosDoPerfume(c, 'dior-sauvage-edp', agora).find((v) => v.variante.id === 'dior-sauvage-edp-100')!
    expect(v100.melhor?.oferta.id).toBe('loja-a-dior-sauvage-edp-100')
    expect(v100.linhas).toHaveLength(5)
    expect(precosDoPerfume(c, 'chanel-bleu-de-chanel-edp', agora)[0]!.melhor).toBeUndefined()
    expect(precosDoPerfume(c, 'dior-jadore-edp', agora)[0]!.melhor).toBeUndefined()
    expect(precosDoPerfume(c, 'chanel-n5-edp', agora)[0]!.melhor?.oferta.id).toBe('loja-b-chanel-n5-edp-100')
  })

  it('nunca compara tamanhos diferentes', () => {
    const v = precosDoPerfume(catalogoComPrecos(agora), 'dior-sauvage-edp', agora)
    expect(v.map((x) => [x.variante.id, x.melhor?.precoCentimos])).toEqual([
      ['dior-sauvage-edp-60', 6200],
      ['dior-sauvage-edp-100', 8990],
    ])
    expect(v[0]!.linhas.every((l) => l.oferta.varianteId === 'dior-sauvage-edp-60')).toBe(true)
  })

  it('em empate, ganha a verificação mais recente e depois o id', () => {
    const c = catalogoComPrecos(agora)
    const b = c.precosAtuais.find((e) => e.ofertaId === 'loja-b-dior-sauvage-edp-60')!
    Object.assign(b, { precoCentimos: 6200, ultimaVerificacaoOkEm: ha(4), ultimaTentativaEm: ha(4) })
    expect(precosDoPerfume(c, 'dior-sauvage-edp', agora)[0]!.melhor?.oferta.id).toBe('loja-b-dior-sauvage-edp-60')
    Object.assign(b, { ultimaVerificacaoOkEm: ha(5) })
    expect(precosDoPerfume(c, 'dior-sauvage-edp', agora)[0]!.melhor?.oferta.id).toBe('loja-a-dior-sauvage-edp-60')
  })

  it('perfume sem ofertas tem variantes sem linhas', () => {
    expect(precosDoPerfume(catalogoComPrecos(agora), 'armani-si-edp', agora)).toEqual([
      expect.objectContaining({ linhas: [], melhor: undefined }),
    ])
  })
})

describe('descidas, histórico e preços parados', () => {
  it('descidas: maior percentagem primeiro, no máximo `limite`', () => {
    const c = catalogoComPrecos(agora)
    const r = descidas(c, agora, 3)
    expect(r.map((x) => [x.variante.id, x.linha.oferta.lojaId, x.anteriorCentimos])).toEqual([
      ['dior-sauvage-edt-100', 'loja-a', 9000],
      ['dior-sauvage-edp-100', 'loja-a', 9990],
      ['chanel-n5-edp-100', 'loja-b', 12000],
    ])
    expect(r[0]!.percentagem).toBeCloseTo(16.67, 1)
    expect(r[0]!.perfume.id).toBe('dior-sauvage-edt')
    expect(descidas(c, agora, 2)).toHaveLength(2)
    expect(descidas(c, depois(40), 3)).toEqual([])
  })

  it('histórico: mudanças por ordem e mínimo dos últimos 90 dias', () => {
    const h = historicoDaVariante(catalogoComPrecos(agora), 'dior-sauvage-edp-100', agora)
    expect(h.mudancas.map((e) => [e.ofertaId.slice(0, 6), e.precoCentimos ?? e.disponibilidade])).toEqual([
      ['loja-a', 7000],
      ['loja-a', 9500],
      ['loja-a', 9990],
      ['loja-b', 8500],
      ['loja-a', 8990],
      ['loja-b', 'esgotado'],
    ])
    expect(h.minimo90Dias).toEqual({
      ofertaId: 'loja-b-dior-sauvage-edp-100', desde: ha(24 * 5), precoCentimos: 8500, disponibilidade: 'disponivel',
    })
    expect(historicoDaVariante(catalogoComPrecos(agora), 'dior-jadore-edp-100', agora)).toEqual({ mudancas: [] })
  })

  it('o mínimo de 90 dias inclui o preço que já vigorava no início do período', () => {
    const c = catalogoComPrecos(agora)
    // O 9500 começou há 120 dias e vigorou até há 60: conta. O 7000 acabou há 120 dias: não conta.
    c.historicoPrecos = c.historicoPrecos.filter((e) => e.ofertaId === 'loja-a-dior-sauvage-edp-100' && e.precoCentimos !== 8990)
    expect(historicoDaVariante(c, 'dior-sauvage-edp-100', agora).minimo90Dias?.precoCentimos).toBe(9500)
  })

  it('aviso de preços parados', () => {
    const c = catalogoComPrecos(agora)
    expect(precosParados(c, agora)).toBeUndefined()
    // Publicado há 2 h: o aviso aparece quando passam mais de 36 h sobre a publicação.
    expect(precosParados(c, depois(33.9))).toBeUndefined()
    expect(precosParados(c, depois(34.1))).toEqual({ desde: ha(2) })
    expect(precosParados({ ...c, recolha: { lojas: [] } }, agora)).toEqual({})
    // Sem ofertas automáticas (só preços manuais, ou nenhuma), não há aviso.
    expect(precosParados({ ...c, ofertas: c.ofertas.filter((o) => o.origem === 'manual'), recolha: { lojas: [] } }, agora)).toBeUndefined()
    expect(precosParados({ ...c, ofertas: [], recolha: { lojas: [] } }, agora)).toBeUndefined()
  })
})
