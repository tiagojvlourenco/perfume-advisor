import { describe, expect, it } from 'vitest'
import { construirCatalogo } from './catalogo'
import {
  CatalogoPublicadoEsquema,
  EpisodioEsquema,
  LojaEsquema,
  PerfumeEsquema,
  PrecoManualEsquema,
  problemasDoEsquema,
  VarianteEsquema,
} from './esquemas'
import { dadosExemplo, perfumeExemplo } from './testes/exemplo'

const fonte = { url: 'https://exemplo.pt/fonte', consultadaEm: '2026-12-13', tipo: 'outra' } as const
function mensagens(r: ReturnType<typeof PerfumeEsquema.safeParse>): string[] {
  return r.success ? [] : problemasDoEsquema('x.json', r.error).map((p) => p.mensagem)
}

describe('PerfumeEsquema', () => {
  it('aceita o perfume de exemplo', () => {
    expect(PerfumeEsquema.safeParse(perfumeExemplo()).success).toBe(true)
  })
  it('recusa um perfume verificado sem notas', () => {
    const { notas: _, ...semNotas } = perfumeExemplo()
    expect(PerfumeEsquema.safeParse(semNotas).success).toBe(false)
  })
  it('recusa um perfume verificado com as notas todas vazias', () => {
    const p = perfumeExemplo()
    const vazio = { ...p, notas: { ...p.notas!, saida: [], fundo: [] } }
    expect(PerfumeEsquema.safeParse(vazio).success).toBe(false)
  })
  it('aceita um rascunho sem descrição nem notas', () => {
    const { descricao: _d, notas: _n, ...resto } = perfumeExemplo()
    expect(PerfumeEsquema.safeParse({ ...resto, estado: 'rascunho' }).success).toBe(true)
  })
  it('recusa uma variante com volume 0', () => {
    const p = perfumeExemplo()
    const r = PerfumeEsquema.safeParse({ ...p, variantes: [{ ...p.variantes[0]!, volumeMl: 0 }] })
    expect(r.success).toBe(false)
  })
  it('recusa um EAN com o dígito de controlo errado, com mensagem clara', () => {
    const p = perfumeExemplo()
    const r = PerfumeEsquema.safeParse({ ...p, variantes: [{ ...p.variantes[0]!, ean: '3348901250152' }] })
    expect(r.success).toBe(false)
    expect(r.error!.issues[0]!.message).toBe('«ean» 3348901250152 tem o dígito de controlo errado')
  })
  it('recusa campos desconhecidos (erros de escrita)', () => {
    expect(PerfumeEsquema.safeParse({ ...perfumeExemplo(), generoo: 'x' }).success).toBe(false)
  })
  it('recusa ids com maiúsculas ou espaços', () => {
    expect(PerfumeEsquema.safeParse(perfumeExemplo({ id: 'Dior Sauvage' })).success).toBe(false)
  })
  it('aceita classificação própria na família', () => {
    const p = perfumeExemplo({ familia: { id: 'amadeirada', fonte: { ...fonte, tipo: 'classificacao_propria' } } })
    expect(PerfumeEsquema.safeParse(p).success).toBe(true)
  })
  it('recusa classificação própria nas notas', () => {
    const p = perfumeExemplo()
    p.notas!.fonte = { ...p.notas!.fonte, tipo: 'classificacao_propria' }
    expect(mensagens(PerfumeEsquema.safeParse(p))).toContain('notas.fonte: a classificação própria só se usa na família')
  })
  it('recusa classificação própria num tamanho', () => {
    const p = perfumeExemplo()
    p.variantes[0]!.fonte = { ...fonte, tipo: 'classificacao_propria' }
    expect(mensagens(PerfumeEsquema.safeParse(p))).toContain(
      'variantes[0].fonte: a classificação própria só se usa na família',
    )
  })
  it('recusa perfume verificado sem tamanhos', () => {
    expect(mensagens(PerfumeEsquema.safeParse(perfumeExemplo({ variantes: [] })))).toContain(
      'variantes: um perfume verificado tem de ter pelo menos um tamanho',
    )
  })
  it('aceita rascunho sem tamanhos', () => {
    expect(PerfumeEsquema.safeParse(perfumeExemplo({ estado: 'rascunho', variantes: [] })).success).toBe(true)
  })
})

describe('LojaEsquema', () => {
  const loja = dadosExemplo().lojas[0]!
  it('recusa uma loja com verificação de páginas ativa sem termos revistos', () => {
    expect(LojaEsquema.safeParse({ ...loja, conector: 'pagina_produto', ativa: true }).success).toBe(false)
  })
  it('aceita a mesma loja com os termos revistos', () => {
    const termos = { url: 'https://loja-a.exemplo/termos', revistosEm: '2026-12-13', resumo: 'Permite.' }
    expect(LojaEsquema.safeParse({ ...loja, conector: 'pagina_produto', ativa: true, termos }).success).toBe(true)
  })
  it('preenche o intervalo e o atraso por omissão', () => {
    const { intervaloHoras: _i, atrasoMinimoSegundos: _a, ...resto } = loja
    const r = LojaEsquema.parse(resto)
    expect(r.intervaloHoras).toBe(24)
    expect(r.atrasoMinimoSegundos).toBe(20)
  })
})

describe('PrecoManualEsquema', () => {
  const preco = dadosExemplo().precosManuais[0]!
  it('recusa cêntimos com parte decimal', () => {
    expect(PrecoManualEsquema.safeParse({ ...preco, precoCentimos: 12.5 }).success).toBe(false)
  })
})

describe('Preços (catálogo v2)', () => {
  const variante = perfumeExemplo().variantes[0]!
  const problemas = (r: { success: boolean; error?: Parameters<typeof problemasDoEsquema>[1] }) =>
    r.success ? [] : problemasDoEsquema('x.json', r.error!).map((p) => p.mensagem)

  it('exige a fonte do EAN quando a variante tem EAN', () => {
    const { eanFonte: _f, ...semFonte } = variante
    const r = VarianteEsquema.safeParse(semFonte)
    expect(r.success).toBe(false)
    expect(problemas(r).some((m) => m.startsWith('eanFonte: '))).toBe(true)
  })
  it('exige o EAN quando a variante tem a fonte do EAN', () => {
    const { ean: _e, ...semEan } = variante
    const r = VarianteEsquema.safeParse(semEan)
    expect(r.success).toBe(false)
    expect(problemas(r).some((m) => m.startsWith('ean: '))).toBe(true)
  })
  it('recusa classificação própria como fonte do EAN', () => {
    const p = perfumeExemplo()
    p.variantes[0]!.eanFonte = { ...fonte, tipo: 'classificacao_propria' }
    expect(mensagens(PerfumeEsquema.safeParse(p))).toContain(
      'variantes[0].eanFonte: a classificação própria só se usa na família',
    )
  })
  it('aceita episódio esgotado sem preço', () => {
    const r = EpisodioEsquema.safeParse({
      ofertaId: 'loja-a-marca-a-perfume-1-edp-100',
      desde: '2026-12-15T03:12:00.000Z',
      disponibilidade: 'esgotado',
    })
    expect(r.success).toBe(true)
  })
  it('recusa catálogo publicado da versão 1', () => {
    const c = construirCatalogo(dadosExemplo(), new Date('2026-12-15T08:00:00.000Z'))
    expect(CatalogoPublicadoEsquema.safeParse(c).success).toBe(true)
    expect(CatalogoPublicadoEsquema.safeParse({ ...c, versao: 1 }).success).toBe(false)
  })
})
