import 'fake-indexeddb/auto'
import { IDBFactory } from 'fake-indexeddb'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { catalogoComUmPerfume, catalogoVazio } from '../testes/catalogo'
import { criarArmazemIndexedDB, type Armazem } from './armazem'
import { carregarCatalogo } from './repositorio'
import { VERSAO_CATALOGO } from '@core/dados/esquemas'

const URL_CATALOGO = '/perfume-advisor/dados/catalogo.json'
const ONTEM = new Date('2026-12-12T09:12:00.000Z')
const HOJE = new Date('2026-12-13T09:12:00.000Z')

let armazem: Armazem

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory()
  armazem = criarArmazemIndexedDB()
})

const responde = (corpo: unknown, status = 200) =>
  vi.fn(async () => new Response(JSON.stringify(corpo), { status })) as unknown as typeof fetch
const semRede = vi.fn(async () => {
  throw new TypeError('Failed to fetch')
}) as unknown as typeof fetch

async function guardarCopiaDeOntem() {
  await carregarCatalogo({ url: URL_CATALOGO, armazem, buscar: responde(catalogoVazio()), agora: () => ONTEM })
}

describe('carregarCatalogo', () => {
  it('guarda a cópia quando a rede responde', async () => {
    const catalogo = catalogoComUmPerfume()
    const buscar = responde(catalogo)
    const r = await carregarCatalogo({ url: URL_CATALOGO, armazem, buscar, agora: () => HOJE })
    expect(r).toEqual({ origem: 'rede', catalogo, obtidoEm: HOJE.toISOString() })
    expect(await armazem.ler()).toEqual({ catalogo, obtidoEm: HOJE.toISOString() })
    expect(buscar).toHaveBeenCalledWith(URL_CATALOGO, { cache: 'no-store' })
  })

  it('usa a cópia sem rede', async () => {
    await guardarCopiaDeOntem()
    const r = await carregarCatalogo({ url: URL_CATALOGO, armazem, buscar: semRede, agora: () => HOJE })
    expect(r).toMatchObject({ origem: 'copia', motivo: 'sem_ligacao', obtidoEm: ONTEM.toISOString() })
  })

  it('não substitui a cópia por dados inválidos', async () => {
    await guardarCopiaDeOntem()
    const antes = await armazem.ler()
    const r = await carregarCatalogo({
      url: URL_CATALOGO,
      armazem,
      buscar: responde({ ...catalogoVazio(), versao: VERSAO_CATALOGO + 1 }),
      agora: () => HOJE,
    })
    expect(r).toMatchObject({ origem: 'copia', motivo: 'dados_invalidos', obtidoEm: ONTEM.toISOString() })
    expect(await armazem.ler()).toEqual(antes)
  })

  it('trata JSON corrompido como dados inválidos', async () => {
    await guardarCopiaDeOntem()
    const buscar = vi.fn(async () => new Response('{"versao": 1, "marc')) as unknown as typeof fetch
    const r = await carregarCatalogo({ url: URL_CATALOGO, armazem, buscar, agora: () => HOJE })
    expect(r).toMatchObject({ origem: 'copia', motivo: 'dados_invalidos' })
  })

  it('primeira abertura sem rede', async () => {
    const r = await carregarCatalogo({ url: URL_CATALOGO, armazem, buscar: semRede, agora: () => HOJE })
    expect(r).toEqual({ origem: 'nenhuma', motivo: 'sem_ligacao' })
  })

  it('resposta HTTP 404 conta como sem ligação', async () => {
    await guardarCopiaDeOntem()
    const r = await carregarCatalogo({ url: URL_CATALOGO, armazem, buscar: responde({}, 404), agora: () => HOJE })
    expect(r).toMatchObject({ origem: 'copia', motivo: 'sem_ligacao' })
  })

  it('ignora uma cópia guardada que já não cumpre o formato atual', async () => {
    await armazem.guardar({ catalogo: { ...catalogoVazio(), versao: 0 } as never, obtidoEm: ONTEM.toISOString() })
    const r = await carregarCatalogo({ url: URL_CATALOGO, armazem, buscar: semRede, agora: () => HOJE })
    expect(r).toEqual({ origem: 'nenhuma', motivo: 'sem_ligacao' })
  })

  it('funciona sem armazenamento disponível no aparelho', async () => {
    const avariado: Armazem = {
      ler: () => Promise.reject(new Error('IndexedDB indisponível')),
      guardar: () => Promise.reject(new Error('IndexedDB indisponível')),
    }
    const catalogo = catalogoVazio()
    const r = await carregarCatalogo({ url: URL_CATALOGO, armazem: avariado, buscar: responde(catalogo), agora: () => HOJE })
    expect(r).toEqual({ origem: 'rede', catalogo, obtidoEm: HOJE.toISOString() })
    const r2 = await carregarCatalogo({ url: URL_CATALOGO, armazem: avariado, buscar: semRede, agora: () => HOJE })
    expect(r2).toEqual({ origem: 'nenhuma', motivo: 'sem_ligacao' })
  })
})
