import { describe, expect, it, vi } from 'vitest'
import {
  EpisodioEsquema,
  EstadoOfertaEsquema,
  EstadoRecolhaEsquema,
  ExecucaoEsquema,
  ResultadoDescobertaEsquema,
  type CatalogoPublicado,
  type EstadoOferta,
  type Oferta,
} from '../../core/dados/esquemas'
import { criarArmazemD1 } from './armazem-d1'
import { devePublicar, executarMinuto, type AcaoExecutada, type DependenciasCiclo } from './ciclo'
import { criarGithub } from './github'
import { CATALOGO_URL, PAGINAS, SITE, catalogoDeTeste, lisboa, redeDeTeste } from './testes/cenario'
import { criarD1Teste } from './testes/d1-sqlite'
import { pedidosAsLojas } from './testes/rede-falsa'

async function montar(catalogo: CatalogoPublicado = catalogoDeTeste(lisboa(16, 2, 0))) {
  const rede = redeDeTeste(catalogo)
  const armazem = criarArmazemD1(criarD1Teste())
  await armazem.preparar()
  const dep: DependenciasCiclo = {
    armazem,
    github: criarGithub('token-de-teste', 'dono/perfume-advisor', rede.buscar),
    buscar: rede.buscar,
    ambiente: { CATALOGO_URL, MODO: 'producao' },
  }
  return { rede, armazem, dep }
}

/** Corre `n` execuções seguidas, de minuto a minuto, e devolve as ações e os pedidos às lojas de cada uma. */
async function correr(dep: DependenciasCiclo, rede: { pedidos: string[] }, inicio: Date, n: number) {
  const acoes: AcaoExecutada[] = []
  const pedidos: string[][] = []
  for (let i = 0; i < n; i++) {
    const antes = rede.pedidos.length
    acoes.push(await executarMinuto(dep, new Date(inicio.getTime() + i * 60_000)))
    pedidos.push(pedidosAsLojas(rede.pedidos.slice(antes), SITE))
  }
  return { acoes, pedidos }
}

const UM_DIA = ['sincronizar', 'robots', 'verificar', 'robots', 'verificar', 'publicar', 'nada', 'nada']
const linhas = (texto: string) => texto.split('\n').filter((l) => l !== '').map((l) => JSON.parse(l) as unknown)
const atual = (ficheiros: Record<string, string>) => JSON.parse(ficheiros['dados/precos/atual.json']!) as EstadoOferta[]
const anfitrioes = (urls: string[]) => urls.map((u) => new URL(u).hostname)

describe('executarMinuto: o ciclo de um dia', () => {
  it('sincroniza às 03:05, verifica 2 páginas por minuto de lojas diferentes, publica com a fila vazia e depois não faz nada', async () => {
    const { rede, dep } = await montar()
    const { acoes, pedidos } = await correr(dep, rede, lisboa(16, 3, 5), 8)
    expect(acoes).toEqual(UM_DIA)
    expect(anfitrioes(pedidos[2]!)).toEqual(['www.douglas.pt', 'www.notino.pt'])
    expect(anfitrioes(pedidos[4]!)).toEqual(['www.perfumesecompanhia.pt', 'pt.primor.eu'])
    expect(pedidos.flat()).toHaveLength(4)

    expect(rede.github.commits).toHaveLength(1)
    const { mensagem, ficheiros } = rede.github.commits[0]!
    expect(mensagem).toBe('Preços: publicação automática de 16/12/2026')
    const estados = atual(ficheiros).map((e) => EstadoOfertaEsquema.parse(e))
    expect(estados.map((e) => [e.ofertaId, e.ultimoEstado])).toEqual([
      ['douglas-sauvage-edt-60', 'ok'],
      ['notino-nil-100', 'ok'],
      ['perfumes-companhia-sauvage-edp-100', 'ok'],
      ['primor-ck-one-100', 'ok'],
      ['primor-ck-one-50', 'ok'],
    ])
    expect(estados.every((e) => e.precoCentimos! > 0 && e.eanLido !== undefined)).toBe(true)

    const recolha = EstadoRecolhaEsquema.parse(JSON.parse(ficheiros['dados/precos/recolha.json']!))
    expect(recolha.lojas.map((l) => [l.lojaId, l.estado, l.ok, l.erros, l.bloqueios])).toEqual([
      ['douglas', 'ativa', 1, 0, 0],
      ['notino', 'ativa', 1, 0, 0],
      ['perfumes-companhia', 'ativa', 1, 0, 0],
      ['primor', 'ativa', 2, 0, 0],
    ])
    expect(recolha.cicloIniciadoEm).toBe(lisboa(16, 3, 7).toISOString())
    expect(recolha.cicloTerminadoEm).toBe(lisboa(16, 3, 9).toISOString())

    const execucoes = linhas(ficheiros['dados/execucoes/2026-12.jsonl']!).map((l) => ExecucaoEsquema.parse(l))
    expect(execucoes).toEqual([
      expect.objectContaining({ cicloIniciadoEm: lisboa(16, 3, 7).toISOString(), publicadoEm: lisboa(16, 3, 10).toISOString(), paginas: 4 }),
    ])
    const historico = linhas(ficheiros['dados/precos/historico/2026-12.jsonl']!).map((l) => EpisodioEsquema.parse(l))
    expect(historico).toHaveLength(5)
  })

  it('o robots.txt proíbe a página: não há pedido à loja e a oferta fica com erro de leitura', async () => {
    const { rede, dep } = await montar()
    rede.robots.set('https://www.douglas.pt', 'User-agent: *\nDisallow: /p/\n')
    const { acoes, pedidos } = await correr(dep, rede, lisboa(16, 3, 5), 8)
    expect(acoes).toEqual(UM_DIA)
    expect(anfitrioes(pedidos.flat())).not.toContain('www.douglas.pt')
    expect(atual(rede.github.ficheiros).find((e) => e.ofertaId === 'douglas-sauvage-edt-60')).toMatchObject({
      ultimoEstado: 'erro_leitura',
      ultimoErro: 'proibido pelo robots.txt',
    })
  })

  it('um robots.txt que não se consegue ler (5xx) bloqueia a loja até à cópia seguinte', async () => {
    const { rede, armazem, dep } = await montar()
    rede.robots.set('https://www.douglas.pt', 503)
    const { pedidos } = await correr(dep, rede, lisboa(16, 3, 5), 8)
    expect(anfitrioes(pedidos.flat())).not.toContain('www.douglas.pt')
    expect(await armazem.robots('douglas')).toMatchObject({ disponivel: false })
    expect(atual(rede.github.ficheiros).map((e) => e.ofertaId)).not.toContain('douglas-sauvage-edt-60')
  })

  it('uma loja que bloqueia fica em pausa 24 h, sem novo pedido, e as outras continuam', async () => {
    const { rede, dep } = await montar()
    rede.respostas.set(PAGINAS.notino, 403)
    const { acoes, pedidos } = await correr(dep, rede, lisboa(16, 3, 5), 8)
    expect(acoes).toEqual(UM_DIA)
    expect(anfitrioes(pedidos.flat()).filter((h) => h === 'www.notino.pt')).toHaveLength(1)
    const recolha = EstadoRecolhaEsquema.parse(JSON.parse(rede.github.ficheiros['dados/precos/recolha.json']!))
    expect(recolha.lojas.find((l) => l.lojaId === 'notino')).toMatchObject({
      estado: 'pausada',
      pausadaAte: lisboa(17, 3, 7).toISOString(),
      bloqueios: 1,
    })
    expect(atual(rede.github.ficheiros).filter((e) => e.ultimoEstado === 'ok')).toHaveLength(4)
  })

  it('três erros de leitura seguidos põem a loja em revisão; só a primeira sincronização do ciclo seguinte a tira', async () => {
    const urls = ['https://www.notino.pt/calvin-klein/ck-one/p-1/', 'https://www.notino.pt/dior/sauvage-edp/p-2/']
    const catalogo = catalogoDeTeste(lisboa(16, 2, 0), (d) => {
      d.ofertas.push(
        { id: 'notino-ck-one-100', varianteId: 'ck-one-100', lojaId: 'notino', url: urls[0]!, origem: 'automatica', confirmadaPor: 'ean' },
        { id: 'notino-sauvage-edp-100', varianteId: 'sauvage-edp-100', lojaId: 'notino', url: urls[1]!, origem: 'automatica', confirmadaPor: 'ean' },
      )
    })
    const { rede, armazem, dep } = await montar(catalogo)
    for (const url of [PAGINAS.notino, ...urls]) rede.respostas.set(url, '<html><body>Página sem os dados</body></html>')
    const { pedidos } = await correr(dep, rede, lisboa(16, 3, 5), 15)
    expect(anfitrioes(pedidos.flat()).filter((h) => h === 'www.notino.pt')).toHaveLength(3)
    expect(await armazem.estadoLoja('notino')).toMatchObject({ revisao: true, errosLeituraSeguidos: 3 })

    expect(await executarMinuto(dep, lisboa(16, 4, 10))).toBe('sincronizar')
    expect((await armazem.estadoLoja('notino'))?.revisao).toBe(true)
    expect(await executarMinuto(dep, lisboa(17, 3, 5))).toBe('sincronizar')
    expect(await armazem.estadoLoja('notino')).toMatchObject({ revisao: false, errosLeituraSeguidos: 0 })
  })

  it('sem alterações na configuração, a sincronização de hora a hora não a reescreve', async () => {
    const { rede, armazem, dep } = await montar()
    const substituir = vi.spyOn(armazem, 'substituirConfiguracao')
    expect(await executarMinuto(dep, lisboa(16, 3, 5))).toBe('sincronizar')
    expect(await executarMinuto(dep, lisboa(16, 4, 6))).toBe('sincronizar')
    expect(substituir).toHaveBeenCalledTimes(1)
    expect((await armazem.lerControlo()).sincronizadoEm).toBe(lisboa(16, 4, 6).toISOString())

    // Catálogo republicado (outro geradoEm) com as mesmas lojas e ofertas: também não reescreve.
    rede.respostas.set(CATALOGO_URL, JSON.stringify(catalogoDeTeste(lisboa(16, 5, 0))))
    expect(await executarMinuto(dep, lisboa(16, 5, 7))).toBe('sincronizar')
    expect(substituir).toHaveBeenCalledTimes(1)

    // Uma oferta a menos: reescreve.
    const semUma = catalogoDeTeste(lisboa(16, 6, 0), (d) => {
      d.ofertas = d.ofertas.filter((o) => o.id !== 'primor-ck-one-50')
    })
    rede.respostas.set(CATALOGO_URL, JSON.stringify(semUma))
    expect(await executarMinuto(dep, lisboa(16, 6, 8))).toBe('sincronizar')
    expect(substituir).toHaveBeenCalledTimes(2)
    expect(await armazem.contarOfertas()).toBe(4)
  })
})

describe('executarMinuto: pausas das lojas', () => {
  it('uma pausa marcada em lojas.json é respeitada e, tirada de lá, deixa de valer; a de um bloqueio mantém-se', async () => {
    const pausada = (lojaId: string) =>
      catalogoDeTeste(lisboa(16, 2, 0), (d) => {
        d.lojas = d.lojas.map((l) => (l.id === lojaId ? { ...l, pausadaAte: lisboa(20, 0, 0).toISOString() } : l))
      })
    const { rede, armazem, dep } = await montar(pausada('notino'))
    rede.respostas.set(PAGINAS.douglas, 403)
    await correr(dep, rede, lisboa(16, 3, 5), 3)
    expect((await armazem.estadoLoja('notino'))?.pausadaAte).toBe(lisboa(20, 0, 0).toISOString())
    expect(await armazem.estadoLoja('douglas')).toMatchObject({ pausadaAte: lisboa(17, 3, 7).toISOString(), motivoPausa: 'bloqueado (HTTP 403)' })

    rede.respostas.set(CATALOGO_URL, JSON.stringify(catalogoDeTeste(lisboa(16, 4, 0))))
    expect(await executarMinuto(dep, lisboa(16, 4, 6))).toBe('sincronizar')
    expect((await armazem.estadoLoja('notino'))?.pausadaAte).toBeUndefined()
    expect((await armazem.estadoLoja('douglas'))?.pausadaAte).toBe(lisboa(17, 3, 7).toISOString())
  })
})

describe('executarMinuto: publicação', () => {
  it('uma oferta removida do ofertas.json antes da publicação não aparece no atual.json', async () => {
    const { rede, dep } = await montar()
    expect((await correr(dep, rede, lisboa(16, 3, 5), 5)).acoes).toEqual(UM_DIA.slice(0, 5))
    const ofertas = JSON.parse(rede.github.ficheiros['dados/ofertas.json']!) as Oferta[]
    rede.github.ficheiros['dados/ofertas.json'] = JSON.stringify(ofertas.filter((o) => o.id !== 'primor-ck-one-50'))
    expect(await executarMinuto(dep, lisboa(16, 3, 10))).toBe('publicar')
    const ids = atual(rede.github.ficheiros).map((e) => EstadoOfertaEsquema.parse(e).ofertaId)
    expect(ids).toEqual(['douglas-sauvage-edt-60', 'notino-nil-100', 'perfumes-companhia-sauvage-edp-100', 'primor-ck-one-100'])
  })

  it('em conflito (o ramo avançou), tenta de novo no minuto seguinte', async () => {
    const { rede, dep } = await montar()
    await correr(dep, rede, lisboa(16, 3, 5), 5)
    rede.github.conflitoNoProximo = true
    expect(await executarMinuto(dep, lisboa(16, 3, 10))).toBe('publicar')
    expect(rede.github.commits).toHaveLength(0)
    expect(await executarMinuto(dep, lisboa(16, 3, 11))).toBe('publicar')
    expect(rede.github.commits).toHaveLength(1)
    expect(await executarMinuto(dep, lisboa(16, 3, 12))).toBe('nada')
  })

  it('devePublicar: com a fila vazia e observações novas, ou às 10:00 de Lisboa (uma vez) com o ciclo por acabar', () => {
    const iso = (d: Date) => d.toISOString()
    expect(devePublicar({}, true, lisboa(16, 3, 10))).toBe(false)
    expect(devePublicar({ ultimaObservacaoEm: iso(lisboa(16, 3, 9)) }, true, lisboa(16, 3, 10))).toBe(true)
    expect(devePublicar({ ultimaObservacaoEm: iso(lisboa(16, 3, 9)), publicadoEm: iso(lisboa(16, 3, 10)) }, true, lisboa(16, 3, 11))).toBe(false)
    const porPublicar = { ultimaObservacaoEm: iso(lisboa(16, 9, 58)), publicadoEm: iso(lisboa(15, 5, 0)) }
    expect(devePublicar(porPublicar, false, lisboa(16, 9, 59))).toBe(false)
    expect(devePublicar(porPublicar, false, lisboa(16, 10, 0))).toBe(true)
    expect(devePublicar({ ultimaObservacaoEm: iso(lisboa(16, 10, 30)), publicadoEm: iso(lisboa(16, 10, 0)) }, false, lisboa(16, 10, 31))).toBe(false)
    // Hora de verão: as 10:00 de Lisboa são as 09:00 UTC.
    const verao = { ultimaObservacaoEm: '2026-07-16T08:30:00.000Z', publicadoEm: '2026-07-15T05:00:00.000Z' }
    expect(devePublicar(verao, false, new Date('2026-07-16T08:59:00.000Z'))).toBe(false)
    expect(devePublicar(verao, false, new Date('2026-07-16T09:00:00.000Z'))).toBe(true)
  })
})

describe('executarMinuto: candidatos da descoberta', () => {
  it('verifica um candidato (com robots.txt), guarda o resultado e publica-o', async () => {
    const catalogo = catalogoDeTeste(lisboa(16, 2, 0), (d) => {
      d.ofertas = []
    })
    const { rede, dep } = await montar(catalogo)
    const candidatos = [
      { perfumeId: 'dior-sauvage-edp', lojaId: 'perfumes-companhia', url: PAGINAS['perfumes-companhia'] },
      { perfumeId: 'dior-sauvage-edt', lojaId: 'douglas', url: PAGINAS.douglas },
    ]
    rede.github.ficheiros['dados/descoberta/candidatos.json'] = JSON.stringify(candidatos)
    rede.robots.set('https://www.douglas.pt', 'User-agent: *\nDisallow: /p/\n')
    const { acoes, pedidos } = await correr(dep, rede, lisboa(16, 3, 5), 7)
    expect(acoes).toEqual(['sincronizar', 'robots', 'candidato', 'robots', 'candidato', 'publicar', 'nada'])
    expect(anfitrioes(pedidos.flat())).toEqual(['www.perfumesecompanhia.pt'])
    const resultados = (JSON.parse(rede.github.ficheiros['dados/descoberta/resultado.json']!) as unknown[]).map((r) =>
      ResultadoDescobertaEsquema.parse(r),
    )
    expect(resultados.map((r) => [r.perfumeId, r.estado, r.verificadoEm])).toEqual([
      ['dior-sauvage-edp', 'ok', lisboa(16, 3, 7).toISOString()],
      ['dior-sauvage-edt', 'robots', lisboa(16, 3, 9).toISOString()],
    ])
    expect(resultados[0]!.ofertas.some((o) => o.ean === '3348901608053')).toBe(true)
    expect(resultados[1]!.ofertas).toEqual([])
  })
})
