// Uma execução por minuto (Cron Trigger). Cada execução faz no máximo uma coisa, por esta ordem:
// sincronizar, publicar, ler robots.txt, verificar até N páginas de lojas diferentes, verificar um
// candidato da descoberta. Assim cabe nos limites do plano gratuito (10 ms de CPU, 50 pedidos).
import type { CatalogoPublicado, Candidato, Oferta, ResultadoDescoberta } from '../../core/dados/esquemas'
import { formatarData } from '../../core/formatacao'
import { confirmarVariante } from '../../core/precos/confirmar'
import { inicioDoCiclo } from '../../core/precos/horario'
import { LEITORES } from '../../core/precos/lojas'
import { robotsPermite } from '../../core/precos/robots'
import { registarTentativa, type Avaliacao } from '../../core/precos/tentativa'
import type { Ambiente } from './ambiente'
import type { ArmazemRecolha, Controlo, CopiaRobots, LojaRecolha, OfertaRecolha } from './armazem'
import type { Github } from './github'
import { pedirPagina, type ResultadoPedido } from './pedido'
import { montarPublicacao } from './publicacao'
import { executarSonda } from './sonda'

export type AcaoExecutada = 'sincronizar' | 'publicar' | 'robots' | 'verificar' | 'candidato' | 'nada' | 'sonda'

export interface DependenciasCiclo {
  armazem: ArmazemRecolha
  github: Github
  buscar: typeof fetch
  ambiente: Pick<Ambiente, 'CATALOGO_URL' | 'MODO'>
}

/** Páginas verificadas por execução, de lojas diferentes. A fixar com o teste real (Tarefa 12). */
export const PAGINAS_POR_MINUTO = 2
const HORA = 3_600_000
const DIA = 24 * HORA
const ERROS_PARA_REVISAO = 3

type OfertaDevida = Awaited<ReturnType<ArmazemRecolha['ofertasDevidas']>>[number]

export async function executarMinuto(dep: DependenciasCiclo, agora: Date): Promise<AcaoExecutada> {
  if (dep.ambiente.MODO === 'sonda') return executarSonda(dep, agora)
  const { armazem } = dep
  const controlo = await armazem.lerControlo()
  if (!controlo.sincronizadoEm || agora.getTime() - Date.parse(controlo.sincronizadoEm) >= HORA) {
    await sincronizar(dep, controlo, agora)
    return 'sincronizar'
  }

  const devidas = await armazem.ofertasDevidas(agora, PAGINAS_POR_MINUTO)
  const candidato = devidas.length === 0 ? await armazem.candidatoDevido(agora) : undefined
  const filaVazia = devidas.length === 0 && !candidato
  if (devePublicar(controlo, filaVazia, agora)) {
    await publicar(dep, controlo, filaVazia, agora)
    return 'publicar'
  }
  if (filaVazia) return 'nada'

  // As ofertas com o mesmo URL leem-se num só pedido (a Primor tem todos os tamanhos na mesma página).
  const paginas = new Map<string, OfertaDevida[]>()
  for (const o of devidas) paginas.set(o.url, [...(paginas.get(o.url) ?? []), o])
  const alvos = candidato ? [{ lojaId: candidato.lojaId, url: candidato.url }] : [...paginas].map(([url, os]) => ({ lojaId: os[0]!.lojaId, url }))

  // robots.txt: uma cópia por loja com menos de 24 h. Nunca no mesmo minuto que um pedido à mesma loja.
  const copias = new Map<string, CopiaRobots>()
  const porLer: typeof alvos = []
  for (const a of alvos) {
    const copia = await armazem.robots(a.lojaId)
    if (copia && agora.getTime() - Date.parse(copia.lidoEm) < DIA) copias.set(a.lojaId, copia)
    else porLer.push(a)
  }
  if (porLer.length > 0) {
    for (const a of porLer) await lerRobots(dep, a.lojaId, a.url, agora)
    return 'robots'
  }

  if (candidato) {
    await verificarCandidato(dep, candidato, copias.get(candidato.lojaId)!, agora)
    return 'candidato'
  }
  await verificar(dep, paginas, copias, controlo, agora)
  return 'verificar'
}

/**
 * Publica quando há observações por publicar e a fila esvaziou, ou às 10:00 de Lisboa (uma vez por
 * ciclo) se o ciclo ainda não tiver acabado.
 */
export function devePublicar(c: Controlo, filaVazia: boolean, agora: Date): boolean {
  if (!c.ultimaObservacaoEm) return false
  const publicado = c.publicadoEm ? Date.parse(c.publicadoEm) : -Infinity
  if (Date.parse(c.ultimaObservacaoEm) <= publicado) return false
  if (filaVazia) return true
  // Entre as 03:00 e as 10:00 de Lisboa não há mudança de hora (essas são de madrugada): são 7 h certas.
  const dezHoras = inicioDoCiclo(agora).getTime() + 7 * HORA
  return agora.getTime() >= dezHoras && publicado < dezHoras
}

// ── Sincronização ───────────────────────────────────────────────────────────────────────────────

interface Configuracao {
  lojas: Array<Pick<LojaRecolha, 'lojaId' | 'intervaloHoras' | 'pausadaAte'>>
  ofertas: OfertaRecolha[]
}

/** Lojas ativas com leitura automática e termos revistos, e as suas ofertas automáticas confirmadas. */
function configuracaoDe(c: CatalogoPublicado): Configuracao {
  const lojas = c.lojas
    .filter((l) => l.ativa && l.conector === 'pagina_produto' && l.termos)
    .map((l) => ({ lojaId: l.id, intervaloHoras: l.intervaloHoras, ...(l.pausadaAte ? { pausadaAte: l.pausadaAte } : {}) }))
    .sort((a, b) => a.lojaId.localeCompare(b.lojaId))
  const ativas = new Set(lojas.map((l) => l.lojaId))
  const variantes = new Map(c.perfumes.flatMap((p) => p.variantes.map((v) => [v.id, { p, v }] as const)))
  const ofertas = c.ofertas
    .filter((o: Oferta) => o.origem === 'automatica' && o.confirmadaPor && ativas.has(o.lojaId) && variantes.has(o.varianteId))
    .map((o): OfertaRecolha => {
      const { p, v } = variantes.get(o.varianteId)!
      return {
        ofertaId: o.id,
        lojaId: o.lojaId,
        perfumeId: p.id,
        url: o.url,
        alvo: { id: v.id, volumeMl: v.volumeMl, formato: v.formato, concentracao: p.concentracao, ...(v.ean ? { ean: v.ean } : {}) },
      }
    })
    .sort((a, b) => a.ofertaId.localeCompare(b.ofertaId))
  return { lojas, ofertas }
}

/** FNV-1a de 32 bits: chega para saber se um texto mudou. */
function assinatura(texto: string): string {
  let h = 0x811c9dc5
  for (let i = 0; i < texto.length; i++) h = Math.imul(h ^ texto.charCodeAt(i), 0x01000193)
  return (h >>> 0).toString(16)
}

const maisTarde = (a?: string, b?: string) => (!a ? b : !b ? a : Date.parse(a) >= Date.parse(b) ? a : b)

async function sincronizar(dep: DependenciasCiclo, controlo: Controlo, agora: Date): Promise<void> {
  const { armazem, github } = dep
  const iso = agora.toISOString()
  const mudancas: Partial<Controlo> = { sincronizadoEm: iso }

  try {
    const r = await dep.buscar(dep.ambiente.CATALOGO_URL)
    if (!r.ok) throw new Error(`catálogo: HTTP ${r.status}`)
    const texto = await r.text()
    // O geradoEm vem logo no início: com o mesmo catálogo, nem se lê o resto (poupa CPU).
    const gerado = /"geradoEm"\s*:\s*"([^"]+)"/.exec(texto.slice(0, 400))?.[1]
    if (!gerado || gerado !== controlo.catalogoGeradoEm) {
      const catalogo = JSON.parse(texto) as CatalogoPublicado
      const config = configuracaoDe(catalogo)
      const assinaturaNova = assinatura(JSON.stringify(config))
      if (assinaturaNova !== controlo.configuracaoAssinatura) {
        const anteriores = new Map((await armazem.lojas()).map((l) => [l.lojaId, l]))
        const lojas = config.lojas.map((l): LojaRecolha => {
          // Mantém-se só uma pausa posta pelo serviço (com motivo) e ainda em curso. A de lojas.json vem
          // sempre do catálogo: tirada de lá, deixa de valer.
          const antes = anteriores.get(l.lojaId)
          const pausaAntes = antes?.motivoPausa && antes.pausadaAte && Date.parse(antes.pausadaAte) > agora.getTime() ? antes : undefined
          const pausadaAte = maisTarde(l.pausadaAte, pausaAntes?.pausadaAte)
          return {
            lojaId: l.lojaId,
            ativa: true,
            intervaloHoras: l.intervaloHoras,
            revisao: false,
            errosLeituraSeguidos: 0,
            ...(pausadaAte ? { pausadaAte } : {}),
            ...(pausadaAte && pausadaAte === pausaAntes?.pausadaAte && pausaAntes.motivoPausa ? { motivoPausa: pausaAntes.motivoPausa } : {}),
          }
        })
        await armazem.substituirConfiguracao(lojas, config.ofertas)
        mudancas.configuracaoAssinatura = assinaturaNova
        mudancas.revisaoLimpaEm = iso
      }
      mudancas.catalogoGeradoEm = catalogo.geradoEm
    }
  } catch {
    // Sem catálogo: continua com a configuração anterior e tenta de novo daqui a uma hora.
  }

  // A primeira sincronização de cada ciclo dá nova oportunidade às lojas em revisão.
  if (!mudancas.revisaoLimpaEm && (!controlo.revisaoLimpaEm || Date.parse(controlo.revisaoLimpaEm) < inicioDoCiclo(agora).getTime())) {
    for (const l of await armazem.lojas()) {
      if (l.revisao || l.errosLeituraSeguidos > 0) await armazem.guardarLoja({ ...l, revisao: false, errosLeituraSeguidos: 0 })
    }
    mudancas.revisaoLimpaEm = iso
  }

  try {
    const texto = (await github.lerTexto('dados/descoberta/candidatos.json')) ?? '[]'
    const assinaturaCandidatos = assinatura(texto)
    if (assinaturaCandidatos !== controlo.candidatosAssinatura) {
      await armazem.substituirCandidatos(JSON.parse(texto) as Candidato[])
      mudancas.candidatosAssinatura = assinaturaCandidatos
    }
  } catch {
    // Tenta de novo na sincronização seguinte.
  }

  await armazem.guardarControlo(mudancas)
}

// ── Publicação ──────────────────────────────────────────────────────────────────────────────────

async function publicar(dep: DependenciasCiclo, controlo: Controlo, filaVazia: boolean, agora: Date): Promise<void> {
  const { armazem, github } = dep
  const iso = agora.toISOString()
  // As ofertas lidas agora do repositório: uma que saiu entretanto não pode aparecer em atual.json.
  const ofertas = JSON.parse((await github.lerTexto('dados/ofertas.json')) ?? '[]') as Oferta[]
  // Reescrevem-se os meses desde o da publicação anterior (normalmente só o mês corrente).
  const desde = controlo.publicadoEm ? `${controlo.publicadoEm.slice(0, 7)}-01T00:00:00.000Z` : undefined
  const dados = await armazem.paraPublicar(desde)
  const execucoesDoMes = controlo.cicloIniciadoEm ? await github.lerTexto(`dados/execucoes/${iso.slice(0, 7)}.jsonl`) : undefined
  const ficheiros = montarPublicacao(
    {
      ...dados,
      cicloIniciadoEm: controlo.cicloIniciadoEm,
      cicloTerminadoEm: filaVazia ? controlo.ultimaObservacaoEm : undefined,
      paginas: controlo.paginasNoCiclo ?? 0,
      execucoesDoMes,
      resultados: await armazem.resultadosCandidatos(),
    },
    new Set(ofertas.map((o) => o.id)),
    agora,
  )
  // Em conflito (o ramo avançou entretanto), publicadoEm não muda e tenta-se no minuto seguinte.
  if ((await github.publicar(ficheiros, `Preços: publicação automática de ${formatarData(iso)}`)) === 'publicado') {
    await armazem.guardarControlo({ publicadoEm: iso })
  }
}

// ── Lojas: robots.txt e pausas ──────────────────────────────────────────────────────────────────

async function pausar(armazem: ArmazemRecolha, lojaId: string, agora: Date, motivo: string): Promise<void> {
  const l = await armazem.estadoLoja(lojaId)
  if (l) await armazem.guardarLoja({ ...l, pausadaAte: new Date(agora.getTime() + DIA).toISOString(), motivoPausa: motivo })
}

const descrever = (r: Exclude<ResultadoPedido, { tipo: 'pagina' }>): string =>
  r.tipo === 'falha_rede'
    ? r.mensagem
    : r.tipo === 'bloqueio'
      ? r.codigo
        ? `bloqueado (HTTP ${r.codigo})`
        : 'página de desafio anti-robô'
      : r.codigo === 310
        ? 'demasiados redirecionamentos'
        : `HTTP ${r.codigo}`

/** 404 ou 410 → sem regras; qualquer outra falha bloqueia a loja até à cópia seguinte (24 h). */
async function lerRobots(dep: DependenciasCiclo, lojaId: string, url: string, agora: Date): Promise<void> {
  const r = await pedirPagina(`${new URL(url).origin}/robots.txt`, undefined, dep.buscar)
  const lidoEm = agora.toISOString()
  if (r.tipo === 'pagina' || (r.tipo === 'http' && (r.codigo === 404 || r.codigo === 410))) {
    await dep.armazem.guardarRobots(lojaId, { texto: r.tipo === 'pagina' ? r.texto : '', lidoEm, disponivel: true })
    return
  }
  await dep.armazem.guardarRobots(lojaId, { texto: '', lidoEm, disponivel: false })
  await pausar(dep.armazem, lojaId, agora, r.tipo === 'bloqueio' ? descrever(r) : `robots.txt indisponível (${descrever(r)})`)
}

// ── Verificação das ofertas ─────────────────────────────────────────────────────────────────────

const falha = (estado: Extract<Avaliacao, { tipo: 'falha' }>['estado'], mensagem: string, temporaria = false, codigoHttp?: number): Avaliacao => ({
  tipo: 'falha',
  estado,
  mensagem,
  temporaria,
  ...(codigoHttp !== undefined ? { codigoHttp } : {}),
})

/** A avaliação de uma resposta que não é uma página (igual para todas as ofertas dessa página). */
function avaliarFalha(r: Exclude<ResultadoPedido, { tipo: 'pagina' }>): Avaliacao {
  if (r.tipo === 'bloqueio') return falha('bloqueado', descrever(r), false, r.codigo)
  if (r.tipo === 'falha_rede') return falha('erro_http', r.mensagem, true)
  if (r.codigo === 404 || r.codigo === 410) return falha('erro_http', `${descrever(r)}: ligação partida`, false, r.codigo)
  if (r.codigo === 310) return falha('erro_http', descrever(r))
  return falha('erro_http', descrever(r), r.codigo >= 500, r.codigo)
}

async function verificar(
  dep: DependenciasCiclo,
  paginas: Map<string, OfertaDevida[]>,
  copias: Map<string, CopiaRobots>,
  controlo: Controlo,
  agora: Date,
): Promise<void> {
  const { armazem } = dep
  let pedidas = 0

  for (const [url, ofertas] of paginas) {
    const lojaId = ofertas[0]!.lojaId
    const robots = copias.get(lojaId)!
    if (!robots.disponivel) continue
    const leitor = LEITORES[lojaId]
    let avaliar: (o: OfertaDevida) => Avaliacao

    if (!robotsPermite(robots.texto, url)) {
      avaliar = () => falha('erro_leitura', 'proibido pelo robots.txt')
    } else if (!leitor) {
      avaliar = () => falha('erro_leitura', 'esta loja ainda não tem leitor de páginas')
    } else {
      const r = await pedirPagina(url, leitor, dep.buscar)
      pedidas++
      const loja = await armazem.estadoLoja(lojaId)
      if (r.tipo !== 'pagina') {
        const a = avaliarFalha(r)
        if (r.tipo === 'bloqueio') await pausar(armazem, lojaId, agora, descrever(r))
        avaliar = () => a
      } else {
        const lidas = leitor.ler(r.texto, url)
        if (!lidas) {
          // Três páginas seguidas sem os dados esperados: o leitor da loja precisa de revisão.
          if (loja) {
            const erros = loja.errosLeituraSeguidos + 1
            await armazem.guardarLoja({ ...loja, errosLeituraSeguidos: erros, revisao: loja.revisao || erros >= ERROS_PARA_REVISAO })
          }
          avaliar = () => falha('erro_leitura', 'a página não tem os dados esperados')
        } else {
          if (loja && loja.errosLeituraSeguidos > 0) await armazem.guardarLoja({ ...loja, errosLeituraSeguidos: 0 })
          avaliar = (o) => {
            const c = confirmarVariante(o.alvo, lidas)
            if (!c.ok) return falha('variante_nao_confirmada', c.motivo)
            return {
              tipo: 'ok',
              disponibilidade: c.oferta.disponibilidade,
              ...(c.oferta.precoCentimos !== undefined ? { precoCentimos: c.oferta.precoCentimos } : {}),
              ...(c.oferta.ean ? { eanLido: c.oferta.ean } : {}),
            }
          }
        }
      }
    }

    const avaliacoes = ofertas.map((o) => [o, avaliar(o)] as const)
    const comPreco = avaliacoes.some(([, a]) => a.tipo === 'ok')
    const porMl = comPreco ? await armazem.precosPorMl([...new Set(ofertas.map((o) => o.alvo.id))]) : []
    for (const [o, a] of avaliacoes) {
      const outras = porMl.filter((p) => p.alvoId === o.alvo.id && p.ofertaId !== o.ofertaId).map((p) => p.porMl)
      const { estado, episodio } = registarTentativa(o.estado, o.ofertaId, a, { agora, volumeMl: o.alvo.volumeMl, precosPorMlOutrasLojas: outras })
      await armazem.guardarTentativa(o.ofertaId, estado, episodio)
    }
  }

  const iso = agora.toISOString()
  const novoCiclo = !controlo.cicloIniciadoEm || Date.parse(controlo.cicloIniciadoEm) < inicioDoCiclo(agora).getTime()
  await armazem.guardarControlo({
    ultimaObservacaoEm: iso,
    ...(novoCiclo ? { cicloIniciadoEm: iso, paginasNoCiclo: pedidas } : { paginasNoCiclo: (controlo.paginasNoCiclo ?? 0) + pedidas }),
  })
}

// ── Candidatos da descoberta ────────────────────────────────────────────────────────────────────

async function verificarCandidato(dep: DependenciasCiclo, c: Candidato, robots: CopiaRobots, agora: Date): Promise<void> {
  const base = { url: c.url, lojaId: c.lojaId, perfumeId: c.perfumeId, verificadoEm: agora.toISOString() }
  const leitor = LEITORES[c.lojaId]
  let resultado: ResultadoDescoberta
  if (!robots.disponivel) return
  if (!robotsPermite(robots.texto, c.url)) {
    resultado = { ...base, estado: 'robots', ofertas: [] }
  } else if (!leitor) {
    resultado = { ...base, estado: 'erro_leitura', ofertas: [] }
  } else {
    const r = await pedirPagina(c.url, leitor, dep.buscar)
    if (r.tipo === 'pagina') {
      const lidas = leitor.ler(r.texto, c.url)
      resultado = lidas ? { ...base, estado: 'ok', ofertas: lidas } : { ...base, estado: 'erro_leitura', ofertas: [] }
    } else if (r.tipo === 'bloqueio') {
      await pausar(dep.armazem, c.lojaId, agora, descrever(r))
      resultado = { ...base, estado: 'bloqueado', ofertas: [] }
    } else {
      resultado = { ...base, estado: 'erro_http', ofertas: [] }
    }
  }
  await dep.armazem.guardarResultadoCandidato(resultado)
  await dep.armazem.guardarControlo({ ultimaObservacaoEm: agora.toISOString() })
}
