// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { esquecerChave, guardarChave, lerChave, pedirAtualizacao } from './servicoRecolha'

const ENDERECO = 'https://recolha.exemplo'

beforeEach(() => localStorage.clear())

function responde(status: number, corpo?: unknown) {
  return vi.fn(async (_url: string | URL | Request, _init?: RequestInit) =>
    corpo === undefined ? new Response(null, { status }) : Response.json(corpo, { status }),
  )
}

describe('chave de atualização', () => {
  it('guarda (sem espaços), lê e esquece a chave, só neste aparelho', () => {
    expect(lerChave()).toBeUndefined()
    guardarChave('  abc123  ')
    expect(lerChave()).toBe('abc123')
    expect(localStorage.getItem('pa.chaveAtualizacao')).toBe('abc123')
    esquecerChave()
    expect(lerChave()).toBeUndefined()
    expect(localStorage.getItem('pa.chaveAtualizacao')).toBeNull()
  })
})

describe('pedirAtualizacao', () => {
  it('sem o endereço do serviço não faz pedido', async () => {
    guardarChave('abc')
    const buscar = responde(202, { aceite: true, ofertas: 1 })
    expect(await pedirAtualizacao(undefined, buscar, undefined)).toEqual({ tipo: 'sem_servico' })
    expect(buscar).not.toHaveBeenCalled()
  })

  it('sem chave guardada não faz pedido', async () => {
    const buscar = responde(202, { aceite: true, ofertas: 1 })
    expect(await pedirAtualizacao(undefined, buscar, ENDERECO)).toEqual({ tipo: 'chave' })
    expect(buscar).not.toHaveBeenCalled()
  })

  it('faz POST /atualizar com a chave; 202 → aceite', async () => {
    guardarChave('abc')
    const buscar = responde(202, { aceite: true, ofertas: 3 })
    expect(await pedirAtualizacao('dior-sauvage-edp', buscar, ENDERECO)).toEqual({ tipo: 'aceite', ofertas: 3 })
    const [url, init] = buscar.mock.calls[0]!
    expect(String(url)).toBe('https://recolha.exemplo/atualizar?perfume=dior-sauvage-edp')
    expect(init?.method).toBe('POST')
    expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer abc')
  })

  it('429 → cedo, 401 → chave, outros códigos e falhas de rede → erro', async () => {
    guardarChave('abc')
    expect(await pedirAtualizacao(undefined, responde(429, { erro: 'cedo', tentarDepoisDe: '2026-12-16T16:00:00.000Z' }), ENDERECO)).toEqual({
      tipo: 'cedo',
      tentarDepoisDe: '2026-12-16T16:00:00.000Z',
    })
    expect(await pedirAtualizacao(undefined, responde(401, { erro: 'chave' }), ENDERECO)).toEqual({ tipo: 'chave' })
    expect(await pedirAtualizacao(undefined, responde(403, { erro: 'origem' }), ENDERECO)).toEqual({ tipo: 'erro' })
    expect(await pedirAtualizacao(undefined, responde(500), ENDERECO)).toEqual({ tipo: 'erro' })
    const semRede = vi.fn(async () => {
      throw new TypeError('Failed to fetch')
    })
    expect(await pedirAtualizacao(undefined, semRede, ENDERECO)).toEqual({ tipo: 'erro' })
  })
})
