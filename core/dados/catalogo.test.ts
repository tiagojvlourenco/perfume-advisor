import { describe, expect, it } from 'vitest'
import { construirCatalogo } from './catalogo'
import { CatalogoPublicadoEsquema, VERSAO_CATALOGO } from './esquemas'
import { dadosExemplo, perfumeExemplo } from './testes/exemplo'

const agora = new Date('2026-12-13T09:12:00.000Z')

function comRascunho() {
  const d = dadosExemplo()
  const { descricao: _d, notas: _n, ...resto } = perfumeExemplo()
  d.perfumes.push({
    ficheiro: 'catalogo/perfumes/marca-a/marca-a-perfume-1-edt.json',
    perfume: {
      ...resto,
      id: 'marca-a-perfume-1-edt',
      concentracao: 'eau_de_toilette',
      estado: 'rascunho',
      variantes: [{ ...resto.variantes[0]!, id: 'marca-a-perfume-1-edt-100', ean: undefined }],
    },
  })
  d.ofertas.push({ ...d.ofertas[0]!, id: 'oferta-rascunho', varianteId: 'marca-a-perfume-1-edt-100' })
  d.precosAtuais.push({ ...d.precosAtuais[0]!, ofertaId: 'oferta-rascunho' })
  d.precosManuais.push({ ...d.precosManuais[0]!, ofertaId: 'oferta-rascunho' })
  return d
}

describe('construirCatalogo', () => {
  it('publica só os perfumes verificados', () => {
    const c = construirCatalogo(comRascunho(), agora)
    expect(c.perfumes.map((p) => p.id)).toEqual(['marca-a-perfume-1-edp'])
  })

  it('deixa de fora as ofertas e os preços das variantes de rascunhos', () => {
    const c = construirCatalogo(comRascunho(), agora)
    expect(c.ofertas.map((o) => o.id)).toEqual(['loja-a-marca-a-perfume-1-edp-100'])
    expect(c.precosAtuais.map((p) => p.ofertaId)).toEqual(['loja-a-marca-a-perfume-1-edp-100'])
    expect(c.precosManuais.map((p) => p.ofertaId)).toEqual(['loja-a-marca-a-perfume-1-edp-100'])
  })

  it('regista a versão e a data de geração', () => {
    const c = construirCatalogo(dadosExemplo(), agora)
    expect(c.versao).toBe(VERSAO_CATALOGO)
    expect(c.geradoEm).toBe(agora.toISOString())
  })

  it('publica só o histórico das ofertas publicadas e dos últimos 400 dias', () => {
    const d = comRascunho()
    const of = 'loja-a-marca-a-perfume-1-edp-100'
    const ep = (ofertaId: string, desde: string) =>
      ({ ofertaId, desde, precoCentimos: 9990, disponibilidade: 'disponivel' }) as const
    const ha401Dias = new Date(agora.getTime() - 401 * 86_400_000).toISOString()
    d.historico = [
      ep(of, '2026-12-01T03:10:00.000Z'),
      ep(of, ha401Dias),
      ep('oferta-rascunho', '2026-12-02T03:10:00.000Z'),
      ep('oferta-que-saiu', '2026-12-03T03:10:00.000Z'),
      { ofertaId: of, desde: '2026-11-01T03:10:00.000Z', disponibilidade: 'esgotado' },
    ]
    const c = construirCatalogo(d, agora)
    expect(c.historicoPrecos.map((e) => `${e.ofertaId} ${e.desde}`)).toEqual([
      `${of} 2026-11-01T03:10:00.000Z`,
      `${of} 2026-12-01T03:10:00.000Z`,
    ])
  })

  it('publica o estado da recolha tal como está', () => {
    const d = dadosExemplo()
    d.recolha = {
      publicadoEm: '2026-12-13T08:30:00.000Z',
      lojas: [{ lojaId: 'loja-a', estado: 'manual', ok: 0, erros: 0, bloqueios: 0 }],
    }
    expect(construirCatalogo(d, agora).recolha).toEqual(d.recolha)
  })

  it('produz um catálogo que passa no esquema publicado', () => {
    const r = CatalogoPublicadoEsquema.safeParse(construirCatalogo(comRascunho(), agora))
    expect(r.error?.issues ?? []).toEqual([])
  })
})
