import { describe, expect, it } from 'vitest'
import type { Candidato, Episodio, ResultadoDescoberta } from '../../core/dados/esquemas'
import type { EstadoInterno } from '../../core/precos/tentativa'
import type { LojaRecolha, OfertaRecolha } from './armazem'
import { criarArmazemD1 } from './armazem-d1'
import { consultasFeitas, criarD1Teste } from './testes/d1-sqlite'

// 05:00 em Lisboa (inverno, UTC+0): o ciclo do dia começou às 03:00.
const agora = new Date('2026-12-16T05:00:00.000Z')
const ha = (minutos: number) => new Date(agora.getTime() - minutos * 60_000).toISOString()
const daqui = (minutos: number) => new Date(agora.getTime() + minutos * 60_000).toISOString()

const loja = (lojaId: string, extra: Partial<LojaRecolha> = {}): LojaRecolha => ({
  lojaId,
  ativa: true,
  intervaloHoras: 24,
  revisao: false,
  errosLeituraSeguidos: 0,
  ...extra,
})

const oferta = (lojaId: string, n: number, extra: Partial<OfertaRecolha> = {}): OfertaRecolha => ({
  ofertaId: `${lojaId}-${n}`,
  lojaId,
  perfumeId: `perfume-${n}`,
  url: `https://${lojaId}.exemplo/p/${n}`,
  alvo: { id: `variante-${n}`, volumeMl: 100, formato: 'normal', concentracao: 'eau_de_parfum' },
  ...extra,
})

const estado = (ofertaId: string, ultimaTentativaEm: string, extra: Partial<EstadoInterno> = {}): EstadoInterno => ({
  ofertaId,
  precoCentimos: 1000,
  disponibilidade: 'disponivel',
  ultimaTentativaEm,
  ultimaVerificacaoOkEm: ultimaTentativaEm,
  ultimoEstado: 'ok',
  falhasTemporarias: 0,
  ...extra,
})

async function armazemCom(lojas: LojaRecolha[], ofertas: OfertaRecolha[]) {
  const bd = criarD1Teste()
  const a = criarArmazemD1(bd)
  await a.preparar()
  await a.substituirConfiguracao(lojas, ofertas)
  return { a, bd }
}

const ids = (l: Array<{ ofertaId: string }>) => l.map((o) => o.ofertaId)

describe('armazém D1: preparação e controlo', () => {
  it('preparar pode correr mais de uma vez', async () => {
    const a = criarArmazemD1(criarD1Teste())
    await a.preparar()
    await a.preparar()
    expect(await a.lerControlo()).toEqual({})
  })

  it('guarda e lê o controlo; undefined apaga a chave', async () => {
    const { a } = await armazemCom([], [])
    await a.guardarControlo({ publicadoEm: ha(10), pedidoManualPerfumeEm: { 'perfume-1': ha(5) } })
    expect(await a.lerControlo()).toEqual({ publicadoEm: ha(10), pedidoManualPerfumeEm: { 'perfume-1': ha(5) } })
    await a.guardarControlo({ publicadoEm: undefined })
    expect(await a.lerControlo()).toEqual({ pedidoManualPerfumeEm: { 'perfume-1': ha(5) } })
  })

  it('substitui a configuração com poucas consultas, mesmo com 300 ofertas', async () => {
    const bd = criarD1Teste()
    const a = criarArmazemD1(bd)
    await a.preparar()
    const antes = consultasFeitas(bd)
    const muitas = Array.from({ length: 300 }, (_, i) => oferta('a', i))
    await a.substituirConfiguracao([loja('a')], muitas)
    expect(consultasFeitas(bd) - antes).toBeLessThanOrEqual(6)
    expect(await a.ofertasDevidas(agora, 1)).toHaveLength(1)
  })
})

describe('armazém D1: ofertas devidas', () => {
  it('no máximo uma página por loja, as tentativas mais antigas primeiro', async () => {
    const { a } = await armazemCom([loja('a'), loja('b')], [oferta('a', 1), oferta('a', 2), oferta('b', 3)])
    await a.guardarTentativa('a-1', estado('a-1', ha(60 * 30)))
    expect(ids(await a.ofertasDevidas(agora, 5))).toEqual(['a-2', 'b-3'])
    expect(ids(await a.ofertasDevidas(agora, 1))).toEqual(['a-2'])
  })

  it('ofertas com o mesmo URL vêm juntas, num só pedido', async () => {
    const url = 'https://a.exemplo/p/sauvage'
    const { a } = await armazemCom([loja('a'), loja('b')], [oferta('a', 1, { url }), oferta('a', 2, { url }), oferta('b', 3)])
    expect(ids(await a.ofertasDevidas(agora, 2))).toEqual(['a-1', 'a-2', 'b-3'])
  })

  it('exclui lojas inativas, pausadas ou em revisão', async () => {
    const { a } = await armazemCom(
      [
        loja('a', { pausadaAte: daqui(60) }),
        loja('b', { revisao: true }),
        loja('c', { ativa: false }),
        loja('d', { pausadaAte: ha(1) }),
      ],
      [oferta('a', 1), oferta('b', 2), oferta('c', 3), oferta('d', 4)],
    )
    expect(ids(await a.ofertasDevidas(agora, 5))).toEqual(['d-4'])
  })

  it('a oferta já verificada neste ciclo só volta a ficar devida com um pedido manual', async () => {
    const { a } = await armazemCom([loja('a'), loja('b')], [oferta('a', 1), oferta('b', 2)])
    await a.guardarTentativa('a-1', estado('a-1', ha(30)))
    await a.guardarTentativa('b-2', estado('b-2', ha(30)))
    expect(await a.ofertasDevidas(agora, 5)).toEqual([])
    await a.marcarPedidoManual(agora, 'perfume-2')
    expect(ids(await a.ofertasDevidas(agora, 5))).toEqual(['b-2'])
    await a.marcarPedidoManual(agora)
    expect(ids(await a.ofertasDevidas(agora, 5))).toEqual(['a-1', 'b-2'])
  })

  it('devolve o estado guardado de cada oferta', async () => {
    const { a } = await armazemCom([loja('a')], [oferta('a', 1)])
    const e = estado('a-1', ha(60 * 30), { falhasTemporarias: 1, quarentenaCentimos: 500 })
    await a.guardarTentativa('a-1', e)
    expect((await a.ofertasDevidas(agora, 1))[0]).toEqual({ ...oferta('a', 1), estado: e })
  })
})

describe('armazém D1: configuração e publicação', () => {
  it('substituirConfiguracao mantém os estados das ofertas que continuam e esquece os das outras', async () => {
    const { a } = await armazemCom([loja('a')], [oferta('a', 1), oferta('a', 2)])
    await a.guardarTentativa('a-1', estado('a-1', ha(30)))
    await a.guardarTentativa('a-2', estado('a-2', ha(30)))
    await a.substituirConfiguracao([loja('a')], [oferta('a', 1), oferta('a', 3)])
    expect((await a.paraPublicar()).estados.map((e) => e.ofertaId)).toEqual(['a-1'])
    expect(ids(await a.ofertasDevidas(agora, 1))).toEqual(['a-3'])
  })

  it('paraPublicar devolve os episódios desde a data pedida (ou todos), as lojas e as contagens do ciclo', async () => {
    const { a } = await armazemCom([loja('a'), loja('b')], [oferta('a', 1), oferta('a', 2), oferta('b', 3)])
    await a.guardarControlo({ cicloIniciadoEm: ha(120) })
    const ep = (desde: string, preco: number): Episodio => ({ ofertaId: 'a-1', desde, precoCentimos: preco, disponibilidade: 'disponivel' })
    await a.guardarTentativa('a-1', estado('a-1', '2025-12-31T23:00:00.000Z'), ep('2025-12-31T23:00:00.000Z', 900))
    await a.guardarTentativa('a-1', estado('a-1', '2026-01-01T00:00:00.000Z'), ep('2026-01-01T00:00:00.000Z', 950))
    await a.guardarTentativa('a-1', estado('a-1', ha(30)), ep(ha(30), 1000))
    await a.guardarTentativa('a-2', estado('a-2', ha(20), { ultimoEstado: 'bloqueado', codigoHttp: 403, ultimoErro: 'HTTP 403' }))
    await a.guardarTentativa('b-3', estado('b-3', ha(60 * 30)))
    const p = await a.paraPublicar('2026-01-01T00:00:00.000Z')
    expect(p.episodios.map((e) => e.desde)).toEqual(['2026-01-01T00:00:00.000Z', ha(30)])
    expect((await a.paraPublicar()).episodios).toHaveLength(3)
    expect(p.lojas.map((l) => l.lojaId)).toEqual(['a', 'b'])
    expect(p.contagens).toEqual({
      a: { ok: 1, erros: 0, bloqueios: 1, ultimoErro: 'HTTP 403' },
      b: { ok: 0, erros: 0, bloqueios: 0 },
    })
  })

  it('guarda e lê o estado de uma loja e a cópia do robots.txt', async () => {
    const { a } = await armazemCom([loja('a')], [])
    expect(await a.estadoLoja('a')).toEqual(loja('a'))
    await a.guardarLoja(loja('a', { pausadaAte: daqui(60 * 24), errosLeituraSeguidos: 2 }))
    expect(await a.estadoLoja('a')).toEqual(loja('a', { pausadaAte: daqui(60 * 24), errosLeituraSeguidos: 2 }))
    expect(await a.lojas()).toEqual([loja('a', { pausadaAte: daqui(60 * 24), errosLeituraSeguidos: 2 })])
    expect(await a.robots('a')).toBeUndefined()
    await a.guardarRobots('a', { texto: 'User-agent: *\nDisallow: /conta', lidoEm: ha(1), disponivel: true })
    expect(await a.robots('a')).toEqual({ texto: 'User-agent: *\nDisallow: /conta', lidoEm: ha(1), disponivel: true })
  })
})

describe('armazém D1: candidatos e sonda', () => {
  const c = (perfumeId: string, lojaId: string): Candidato => ({ perfumeId, lojaId, url: `https://${lojaId}.exemplo/${perfumeId}` })
  const r = (x: Candidato): ResultadoDescoberta => ({ ...x, verificadoEm: ha(1), estado: 'ok', ofertas: [] })

  it('verifica cada candidato uma vez e guarda o resultado, mesmo quando a lista muda', async () => {
    const { a } = await armazemCom([loja('a'), loja('b', { pausadaAte: daqui(60) })], [])
    await a.substituirCandidatos([c('p1', 'a'), c('p2', 'a'), c('p3', 'b')])
    expect(await a.candidatoDevido(agora)).toEqual(c('p1', 'a'))
    await a.guardarResultadoCandidato(r(c('p1', 'a')))
    expect(await a.candidatoDevido(agora)).toEqual(c('p2', 'a'))
    await a.guardarResultadoCandidato(r(c('p2', 'a')))
    expect(await a.candidatoDevido(agora)).toBeUndefined()
    await a.substituirCandidatos([c('p1', 'a'), c('p4', 'a')])
    expect(await a.resultadosCandidatos()).toEqual([r(c('p1', 'a'))])
    expect(await a.candidatoDevido(agora)).toEqual(c('p4', 'a'))
  })

  it('guarda as linhas da sonda por ordem', async () => {
    const { a } = await armazemCom([], [])
    await a.guardarSonda({ lote: 1 })
    await a.guardarSonda({ lote: 2 })
    expect(await a.lerSonda()).toEqual([{ lote: 1 }, { lote: 2 }])
  })
})

describe('armazém D1: consultas para o ciclo e os pedidos manuais', () => {
  it('precosPorMl dá o preço por ml de cada oferta com preço válido das variantes pedidas', async () => {
    const alvo60 = { id: 'variante-60', volumeMl: 60, formato: 'normal' as const, concentracao: 'eau_de_parfum' as const }
    const { a } = await armazemCom(
      [loja('a'), loja('b'), loja('c')],
      [oferta('a', 1, { alvo: alvo60 }), oferta('b', 2, { alvo: alvo60 }), oferta('c', 3, { alvo: alvo60 }), oferta('a', 4)],
    )
    await a.guardarTentativa('a-1', estado('a-1', ha(30), { precoCentimos: 6000 }))
    await a.guardarTentativa('b-2', estado('b-2', ha(30), { precoCentimos: 4800, ultimoEstado: 'erro_http' }))
    await a.guardarTentativa('c-3', estado('c-3', ha(30), { precoCentimos: undefined, ultimaVerificacaoOkEm: undefined, ultimoEstado: 'erro_leitura' }))
    await a.guardarTentativa('a-4', estado('a-4', ha(30), { precoCentimos: 9000 }))
    expect(await a.precosPorMl(['variante-60'])).toEqual([
      { ofertaId: 'a-1', alvoId: 'variante-60', porMl: 100 },
      { ofertaId: 'b-2', alvoId: 'variante-60', porMl: 80 },
    ])
  })

  it('contarOfertas conta todas ou só as de um perfume', async () => {
    const { a } = await armazemCom([loja('a'), loja('b')], [oferta('a', 1), oferta('b', 1), oferta('a', 2)])
    expect(await a.contarOfertas()).toBe(3)
    expect(await a.contarOfertas('perfume-1')).toBe(2)
    expect(await a.contarOfertas('perfume-9')).toBe(0)
  })
})
