import { describe, expect, it } from 'vitest'
import type { EstadoInterno } from '../../core/precos/tentativa'
import type { LojaRecolha, OfertaRecolha } from './armazem'
import { criarArmazemD1 } from './armazem-d1'
import { tratarPedido } from './http'
import { criarD1Teste } from './testes/d1-sqlite'

const ORIGEM = 'https://site.exemplo'
const CHAVE = 'chave-de-teste-com-muitos-caracteres'
const agora = new Date('2026-12-16T15:00:00.000Z')
const depois = (minutos: number) => new Date(agora.getTime() + minutos * 60_000)

const loja: LojaRecolha = { lojaId: 'a', ativa: true, intervaloHoras: 24, revisao: false, errosLeituraSeguidos: 0 }
const oferta = (n: number, perfumeId: string): OfertaRecolha => ({
  ofertaId: `a-${n}`,
  lojaId: 'a',
  perfumeId,
  url: `https://a.exemplo/${n}`,
  alvo: { id: `v-${n}`, volumeMl: 100, formato: 'normal', concentracao: 'eau_de_parfum' },
})

async function montar(chave = CHAVE) {
  const armazem = criarArmazemD1(criarD1Teste())
  await armazem.preparar()
  await armazem.substituirConfiguracao([loja], [oferta(1, 'p1'), oferta(2, 'p1'), oferta(3, 'p2')])
  // Todas verificadas há 10 minutos: nenhuma está devida.
  for (const n of [1, 2, 3]) {
    const e: EstadoInterno = { ofertaId: `a-${n}`, disponibilidade: 'disponivel', ultimaTentativaEm: depois(-10).toISOString(), falhasTemporarias: 0 }
    await armazem.guardarTentativa(`a-${n}`, e)
  }
  return { armazem, dep: { armazem, ambiente: { ORIGEM_SITE: ORIGEM, CHAVE_ATUALIZACAO: chave } } }
}

const pedido = (metodo: string, caminho: string, cabecalhos: Record<string, string> = {}) =>
  new Request(`https://recolha.exemplo${caminho}`, { method: metodo, headers: cabecalhos })
const valido = { Origin: ORIGEM, Authorization: `Bearer ${CHAVE}` }

describe('tratarPedido', () => {
  it('OPTIONS responde 204 com as regras de CORS do site', async () => {
    const { dep } = await montar()
    const r = await tratarPedido(pedido('OPTIONS', '/atualizar', { Origin: ORIGEM }), dep, agora)
    expect(r.status).toBe(204)
    expect(r.headers.get('Access-Control-Allow-Origin')).toBe(ORIGEM)
    expect(r.headers.get('Access-Control-Allow-Methods')).toBe('POST')
    expect(r.headers.get('Access-Control-Allow-Headers')).toBe('Authorization')
  })

  it('recusa outra origem (403) e uma chave em falta ou errada (401)', async () => {
    const { dep } = await montar()
    const outraOrigem = await tratarPedido(pedido('POST', '/atualizar', { ...valido, Origin: 'https://outro.exemplo' }), dep, agora)
    expect(outraOrigem.status).toBe(403)
    expect(await outraOrigem.json()).toEqual({ erro: 'origem' })
    const semChave = await tratarPedido(pedido('POST', '/atualizar', { Origin: ORIGEM }), dep, agora)
    expect(semChave.status).toBe(401)
    expect(await semChave.json()).toEqual({ erro: 'chave' })
    expect(semChave.headers.get('Access-Control-Allow-Origin')).toBe(ORIGEM)
    const errada = await tratarPedido(pedido('POST', '/atualizar', { ...valido, Authorization: `Bearer ${CHAVE}x` }), dep, agora)
    expect(errada.status).toBe(401)
  })

  it('sem chave configurada no serviço, nenhum pedido é aceite', async () => {
    const { dep } = await montar('')
    const r = await tratarPedido(pedido('POST', '/atualizar', { Origin: ORIGEM, Authorization: 'Bearer ' }), dep, agora)
    expect(r.status).toBe(401)
  })

  it('atualização geral: 202 e as ofertas ficam devidas; uma segunda dentro de uma hora dá 429', async () => {
    const { armazem, dep } = await montar()
    expect(await armazem.ofertasDevidas(depois(1), 10)).toEqual([])
    const r = await tratarPedido(pedido('POST', '/atualizar', valido), dep, agora)
    expect(r.status).toBe(202)
    expect(await r.json()).toEqual({ aceite: true, ofertas: 3 })
    // Uma página por loja e por minuto: a primeira devida é a-1.
    expect((await armazem.ofertasDevidas(depois(1), 10)).map((o) => o.ofertaId)).toEqual(['a-1'])

    const cedo = await tratarPedido(pedido('POST', '/atualizar', valido), dep, depois(30))
    expect(cedo.status).toBe(429)
    expect(await cedo.json()).toEqual({ erro: 'cedo', tentarDepoisDe: depois(60).toISOString() })
    expect((await tratarPedido(pedido('POST', '/atualizar', valido), dep, depois(61))).status).toBe(202)
  })

  it('atualização de um perfume: só as suas ofertas, no máximo de 5 em 5 minutos; perfume sem ofertas dá 400', async () => {
    const { armazem, dep } = await montar()
    const r = await tratarPedido(pedido('POST', '/atualizar?perfume=p2', valido), dep, agora)
    expect(r.status).toBe(202)
    expect(await r.json()).toEqual({ aceite: true, ofertas: 1 })
    expect((await armazem.ofertasDevidas(depois(1), 10)).map((o) => o.ofertaId)).toEqual(['a-3'])

    const cedo = await tratarPedido(pedido('POST', '/atualizar?perfume=p2', valido), dep, depois(3))
    expect(cedo.status).toBe(429)
    expect(await cedo.json()).toEqual({ erro: 'cedo', tentarDepoisDe: depois(5).toISOString() })
    expect((await tratarPedido(pedido('POST', '/atualizar?perfume=p1', valido), dep, depois(3))).status).toBe(202)

    const semOfertas = await tratarPedido(pedido('POST', '/atualizar?perfume=nao-existe', valido), dep, agora)
    expect(semOfertas.status).toBe(400)
    expect(await semOfertas.json()).toEqual({ erro: 'perfume' })
  })

  it('qualquer outro caminho ou método dá 404', async () => {
    const { dep } = await montar()
    expect((await tratarPedido(pedido('GET', '/atualizar', valido), dep, agora)).status).toBe(404)
    expect((await tratarPedido(pedido('POST', '/outra-coisa', valido), dep, agora)).status).toBe(404)
  })
})
