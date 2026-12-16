import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Ambiente } from './ambiente'
import { criarArmazemD1 } from './armazem-d1'
import worker from './index'
import { CATALOGO_URL, SITE, catalogoDeTeste, lisboa, redeDeTeste } from './testes/cenario'
import { criarD1Teste } from './testes/d1-sqlite'

function ambiente(): Ambiente {
  return {
    BD: criarD1Teste(),
    GITHUB_TOKEN: 'token-de-teste',
    CHAVE_ATUALIZACAO: 'chave-de-teste',
    REPOSITORIO: 'dono/perfume-advisor',
    ORIGEM_SITE: SITE,
    CATALOGO_URL,
    MODO: 'producao',
  }
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('Worker', () => {
  it('scheduled numa base vazia cria as tabelas e faz a primeira sincronização', async () => {
    const rede = redeDeTeste(catalogoDeTeste(lisboa(16, 2, 0)))
    vi.stubGlobal('fetch', rede.buscar)
    const env = ambiente()
    await worker.scheduled({ scheduledTime: lisboa(16, 3, 5).getTime(), cron: '* * * * *', noRetry: () => {} }, env)
    const armazem = criarArmazemD1(env.BD)
    expect((await armazem.lerControlo()).sincronizadoEm).toBe(lisboa(16, 3, 5).toISOString())
    expect(await armazem.contarOfertas()).toBe(5)
  })

  it('fetch responde aos pedidos manuais, mesmo numa base ainda vazia', async () => {
    const env = ambiente()
    const opcoes = await worker.fetch(new Request('https://recolha.exemplo/atualizar', { method: 'OPTIONS' }), env)
    expect(opcoes.status).toBe(204)
    const r = await worker.fetch(
      new Request('https://recolha.exemplo/atualizar', { method: 'POST', headers: { Origin: SITE, Authorization: 'Bearer chave-de-teste' } }),
      env,
    )
    expect(r.status).toBe(202)
    expect(await r.json()).toEqual({ aceite: true, ofertas: 0 })
  })
})
