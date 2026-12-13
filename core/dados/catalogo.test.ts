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

  it('produz um catálogo que passa no esquema publicado', () => {
    const r = CatalogoPublicadoEsquema.safeParse(construirCatalogo(comRascunho(), agora))
    expect(r.error?.issues ?? []).toEqual([])
  })
})
