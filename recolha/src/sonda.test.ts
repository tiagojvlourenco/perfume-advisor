import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { robotsPermite } from '../../core/precos/robots'
import { criarArmazemD1 } from './armazem-d1'
import { executarMinuto, type DependenciasCiclo } from './ciclo'
import { criarGithub } from './github'
import { LOTES, PAGINAS_SONDA } from './sonda'
import { CATALOGO_URL, catalogoDeTeste, lisboa, redeDeTeste } from './testes/cenario'
import { criarD1Teste } from './testes/d1-sqlite'

async function montar() {
  const rede = redeDeTeste(catalogoDeTeste(lisboa(16, 2, 0)))
  const armazem = criarArmazemD1(criarD1Teste())
  await armazem.preparar()
  const dep: DependenciasCiclo = {
    armazem,
    github: criarGithub('token-de-teste', 'dono/perfume-advisor', rede.buscar),
    buscar: rede.buscar,
    ambiente: { CATALOGO_URL, MODO: 'sonda' },
  }
  return { rede, armazem, dep }
}

interface PaginaSonda {
  lojaId: string
  codigo: number
  bytes: number
  completo: boolean
  ofertasLidas: number
  comPreco: number
  comEan: number
  comVolume: number
  precoCentimos?: number
}
interface LinhaSonda {
  lote: number
  inicio: string
  interrompido?: boolean
  paginas: PaginaSonda[]
}

describe('modo de teste (sonda)', () => {
  it('percorre os lotes, um por execução, e na execução seguinte publica sonda.json; depois pára', async () => {
    const { rede, armazem, dep } = await montar()
    const n = LOTES.length
    for (let i = 0; i < n; i++) expect(await executarMinuto(dep, lisboa(16, 3, i))).toBe('sonda')
    const linhas = (await armazem.lerSonda()) as LinhaSonda[]
    expect(linhas.map((l) => l.lote)).toEqual(LOTES.map((_, i) => i))
    expect(linhas.map((l) => l.paginas.map((p) => p.lojaId))).toEqual(LOTES)
    expect(linhas[0]!.inicio).toBe(lisboa(16, 3, 0).toISOString())
    for (const p of linhas.flatMap((l) => l.paginas)) {
      expect(p).toMatchObject({ codigo: 200, completo: true })
      expect(p.bytes).toBeGreaterThan(0)
      expect(p.ofertasLidas).toBeGreaterThan(0)
      expect(p.comPreco).toBeGreaterThan(0)
      expect(p.precoCentimos).toBeGreaterThan(0)
    }
    // Sem ciclo normal: nem catálogo, nem robots.txt.
    expect(rede.pedidos.some((u) => u === CATALOGO_URL || u.endsWith('/robots.txt'))).toBe(false)
    expect(rede.github.commits).toHaveLength(0)

    expect(await executarMinuto(dep, lisboa(16, 3, n))).toBe('sonda')
    expect(rede.github.commits).toHaveLength(1)
    expect(Object.keys(rede.github.commits[0]!.ficheiros)).toEqual(['dados/execucoes/sonda.json'])
    const sonda = JSON.parse(rede.github.ficheiros['dados/execucoes/sonda.json']!) as { publicadoEm: string; lotes: LinhaSonda[] }
    expect(sonda).toEqual({ publicadoEm: lisboa(16, 3, n).toISOString(), lotes: linhas })

    const antes = rede.pedidos.length
    expect(await executarMinuto(dep, lisboa(16, 3, n + 1))).toBe('nada')
    expect(rede.pedidos).toHaveLength(antes)
  })

  it('um lote interrompido (por exemplo, pelo limite de CPU) fica registado como tal e passa-se ao seguinte', async () => {
    const { armazem, dep } = await montar()
    await armazem.guardarControlo({ sondaEmCurso: { lote: 0, inicio: lisboa(16, 2, 59).toISOString() } })
    expect(await executarMinuto(dep, lisboa(16, 3, 0))).toBe('sonda')
    const linhas = (await armazem.lerSonda()) as LinhaSonda[]
    expect(linhas[0]).toEqual({ lote: 0, inicio: lisboa(16, 2, 59).toISOString(), interrompido: true, paginas: [] })
    expect(linhas[1]).toMatchObject({ lote: 1, inicio: lisboa(16, 3, 0).toISOString() })
    expect((await armazem.lerControlo()).sondaEmCurso).toBeUndefined()
  })

  it('uma página que responde com erro fica registada com o código, sem dados', async () => {
    const { rede, armazem, dep } = await montar()
    rede.respostas.set('https://pt.primor.eu/pt_pt/calvin-klein-ck-one-colonia-unisex-111565.html', 403)
    await executarMinuto(dep, lisboa(16, 3, 0))
    const [linha] = (await armazem.lerSonda()) as LinhaSonda[]
    expect(linha!.paginas).toEqual([
      { lojaId: 'primor', codigo: 403, bytes: 0, completo: false, ofertasLidas: 0, comPreco: 0, comEan: 0, comVolume: 0 },
    ])
  })
})

describe('páginas do teste real', () => {
  const raiz = (caminho: string) => fileURLToPath(new URL(`../../${caminho}`, import.meta.url).href)
  const lojas = JSON.parse(readFileSync(raiz('dados/lojas.json'), 'utf8')) as {
    id: string
    conector: string
    ativa: boolean
    termos?: unknown
  }[]
  const lidas = [...new Set([...Object.keys(PAGINAS_SONDA), ...LOTES.flat()])]

  it('só lê lojas cujos termos permitem a verificação automática (dados/lojas.json)', () => {
    for (const id of lidas) {
      const loja = lojas.find((l) => l.id === id)
      expect({ id, conector: loja?.conector, ativa: loja?.ativa, termos: Boolean(loja?.termos) }).toEqual({
        id,
        conector: 'pagina_produto',
        ativa: true,
        termos: true,
      })
    }
  })

  it('cada página fixa é permitida pelo robots.txt guardado da loja', () => {
    for (const [id, url] of Object.entries(PAGINAS_SONDA)) {
      const robots = readFileSync(raiz(`core/precos/testes/robots/${id}.txt`), 'utf8')
      expect({ id, permitida: robotsPermite(robots, url) }).toEqual({ id, permitida: true })
    }
  })
})
