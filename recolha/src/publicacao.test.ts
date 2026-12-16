import { describe, expect, it } from 'vitest'
import {
  EpisodioEsquema,
  EstadoOfertaEsquema,
  EstadoRecolhaEsquema,
  ExecucaoEsquema,
  ResultadoDescobertaEsquema,
  type Episodio,
} from '../../core/dados/esquemas'
import type { EstadoInterno } from '../../core/precos/tentativa'
import type { LojaRecolha } from './armazem'
import { montarPublicacao, type DadosPublicacao } from './publicacao'

const agora = new Date('2026-12-16T05:00:00.000Z')
const loja = (lojaId: string, extra: Partial<LojaRecolha> = {}): LojaRecolha => ({
  lojaId,
  ativa: true,
  intervaloHoras: 24,
  revisao: false,
  errosLeituraSeguidos: 0,
  ...extra,
})
const estado = (ofertaId: string, extra: Partial<EstadoInterno> = {}): EstadoInterno => ({
  ofertaId,
  precoCentimos: 6930,
  disponibilidade: 'disponivel',
  ultimaTentativaEm: '2026-12-16T03:10:00.000Z',
  ultimaVerificacaoOkEm: '2026-12-16T03:10:00.000Z',
  ultimoEstado: 'ok',
  falhasTemporarias: 0,
  ...extra,
})
const episodio = (ofertaId: string, desde: string, precoCentimos = 6930): Episodio => ({
  ofertaId,
  desde,
  precoCentimos,
  disponibilidade: 'disponivel',
})

function dados(extra: Partial<DadosPublicacao> = {}): DadosPublicacao {
  return {
    estados: [
      estado('b-2', { quarentenaCentimos: 100, falhasTemporarias: 1, proximaTentativaEm: '2026-12-16T03:30:00.000Z' }),
      estado('a-1'),
      estado('removida-9'),
    ],
    episodios: [
      episodio('a-1', '2026-12-16T03:10:00.000Z'),
      episodio('a-1', '2026-11-30T23:30:00.000Z', 7000),
      episodio('b-2', '2026-12-16T03:09:00.000Z'),
    ],
    lojas: [
      loja('b', { pausadaAte: '2026-12-17T03:09:00.000Z' }),
      loja('a'),
      loja('c', { revisao: true, errosLeituraSeguidos: 3 }),
      loja('d', { pausadaAte: '2026-12-15T03:09:00.000Z' }),
    ],
    contagens: {
      a: { ok: 1, erros: 0, bloqueios: 0 },
      b: { ok: 0, erros: 0, bloqueios: 1, ultimoErro: 'HTTP 403' },
      c: { ok: 0, erros: 3, bloqueios: 0, ultimoErro: 'a página não tem os dados esperados' },
      d: { ok: 0, erros: 0, bloqueios: 0 },
    },
    cicloIniciadoEm: '2026-12-16T03:06:00.000Z',
    cicloTerminadoEm: '2026-12-16T03:11:00.000Z',
    paginas: 4,
    resultados: [],
    ...extra,
  }
}

const existentes = new Set(['a-1', 'b-2'])
const linhas = (texto: string) => texto.split('\n').filter((l) => l !== '').map((l) => JSON.parse(l) as unknown)

describe('montarPublicacao', () => {
  it('atual.json: só ofertas existentes, ordenadas, sem os campos internos do serviço', () => {
    const f = montarPublicacao(dados(), existentes, agora)
    const atual = JSON.parse(f['dados/precos/atual.json']!) as unknown[]
    expect(atual.map((e) => EstadoOfertaEsquema.parse(e).ofertaId)).toEqual(['a-1', 'b-2'])
    expect(atual[1]).not.toHaveProperty('quarentenaCentimos')
    expect(atual[1]).not.toHaveProperty('falhasTemporarias')
    expect(atual[1]).not.toHaveProperty('proximaTentativaEm')
    expect(f['dados/precos/atual.json']!.endsWith('\n')).toBe(true)
  })

  it('recolha.json: estado de cada loja (ativa, em pausa, em revisão), contagens e datas do ciclo', () => {
    const recolha = EstadoRecolhaEsquema.parse(JSON.parse(montarPublicacao(dados(), existentes, agora)['dados/precos/recolha.json']!))
    expect(recolha.publicadoEm).toBe(agora.toISOString())
    expect(recolha.cicloIniciadoEm).toBe('2026-12-16T03:06:00.000Z')
    expect(recolha.cicloTerminadoEm).toBe('2026-12-16T03:11:00.000Z')
    expect(recolha.lojas.map((l) => [l.lojaId, l.estado])).toEqual([
      ['a', 'ativa'],
      ['b', 'pausada'],
      ['c', 'revisao'],
      ['d', 'ativa'],
    ])
    expect(recolha.lojas[1]).toEqual({
      lojaId: 'b',
      estado: 'pausada',
      pausadaAte: '2026-12-17T03:09:00.000Z',
      ok: 0,
      erros: 0,
      bloqueios: 1,
      ultimoErro: 'HTTP 403',
    })
    expect(recolha.lojas[3]).not.toHaveProperty('pausadaAte')
  })

  it('histórico: um ficheiro por mês, por ordem cronológica, com todos os episódios (também de ofertas que saíram)', () => {
    const f = montarPublicacao(dados({ episodios: [...dados().episodios, episodio('removida-9', '2026-12-16T03:08:00.000Z')] }), existentes, agora)
    expect(Object.keys(f).filter((c) => c.includes('/historico/')).sort()).toEqual([
      'dados/precos/historico/2026-11.jsonl',
      'dados/precos/historico/2026-12.jsonl',
    ])
    const dezembro = linhas(f['dados/precos/historico/2026-12.jsonl']!).map((l) => EpisodioEsquema.parse(l))
    expect(dezembro.map((e) => [e.ofertaId, e.desde])).toEqual([
      ['removida-9', '2026-12-16T03:08:00.000Z'],
      ['b-2', '2026-12-16T03:09:00.000Z'],
      ['a-1', '2026-12-16T03:10:00.000Z'],
    ])
  })

  it('execuções: acrescenta uma linha ao ficheiro do mês, só quando houve ciclo', () => {
    const anterior = `${JSON.stringify({ cicloIniciadoEm: '2026-12-15T03:06:00.000Z', publicadoEm: '2026-12-15T05:00:00.000Z', paginas: 3, lojas: [] })}\n`
    const f = montarPublicacao(dados({ execucoesDoMes: anterior.trimEnd() }), existentes, agora)
    const execucoes = linhas(f['dados/execucoes/2026-12.jsonl']!).map((l) => ExecucaoEsquema.parse(l))
    expect(execucoes).toHaveLength(2)
    expect(execucoes[1]).toEqual({
      cicloIniciadoEm: '2026-12-16T03:06:00.000Z',
      publicadoEm: agora.toISOString(),
      paginas: 4,
      lojas: [
        { lojaId: 'a', ok: 1, erros: 0, bloqueios: 0 },
        { lojaId: 'b', ok: 0, erros: 0, bloqueios: 1 },
        { lojaId: 'c', ok: 0, erros: 3, bloqueios: 0 },
        { lojaId: 'd', ok: 0, erros: 0, bloqueios: 0 },
      ],
    })
    expect(montarPublicacao(dados({ cicloIniciadoEm: undefined }), existentes, agora)).not.toHaveProperty(['dados/execucoes/2026-12.jsonl'])
  })

  it('resultado da descoberta: só quando há resultados', () => {
    expect(montarPublicacao(dados(), existentes, agora)).not.toHaveProperty(['dados/descoberta/resultado.json'])
    const r = { perfumeId: 'p', lojaId: 'a', url: 'https://a.exemplo/p', verificadoEm: agora.toISOString(), estado: 'ok' as const, ofertas: [] }
    const f = montarPublicacao(dados({ resultados: [r] }), existentes, agora)
    const lista = JSON.parse(f['dados/descoberta/resultado.json']!) as unknown[]
    expect(lista.map((x) => ResultadoDescobertaEsquema.parse(x))).toEqual([r])
  })
})
