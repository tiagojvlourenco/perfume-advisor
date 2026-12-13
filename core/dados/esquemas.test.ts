import { describe, expect, it } from 'vitest'
import { LojaEsquema, PerfumeEsquema, PrecoManualEsquema } from './esquemas'
import { dadosExemplo, perfumeExemplo } from './testes/exemplo'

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
