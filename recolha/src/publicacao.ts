// Ficheiros que o serviço publica no repositório, num só commit. Têm de passar nos esquemas de
// core/dados: o CI valida-os antes de publicar o site.
import type { Episodio, EstadoOferta, ResultadoDescoberta } from '../../core/dados/esquemas'
import type { EstadoInterno } from '../../core/precos/tentativa'
import type { ContagemLoja, LojaRecolha } from './armazem'

export interface DadosPublicacao {
  estados: EstadoInterno[]
  /** Episódios desde o início do mês da publicação anterior: cada mês presente é reescrito inteiro. */
  episodios: Episodio[]
  lojas: LojaRecolha[]
  contagens: Record<string, ContagemLoja>
  cicloIniciadoEm?: string
  /** Só quando a fila esvaziou: a hora da última página lida. */
  cicloTerminadoEm?: string
  paginas: number
  /** Conteúdo atual de `dados/execucoes/AAAA-MM.jsonl` do mês da publicação. */
  execucoesDoMes?: string
  resultados: ResultadoDescoberta[]
}

// Os campos públicos de cada oferta; os internos do serviço (quarentena, novas tentativas) ficam de fora.
const CAMPOS_ESTADO = [
  'ofertaId',
  'precoCentimos',
  'precoAnteriorCentimos',
  'disponibilidade',
  'ultimaTentativaEm',
  'ultimaVerificacaoOkEm',
  'ultimoEstado',
  'ultimoErro',
  'eanLido',
  'codigoHttp',
] as const satisfies ReadonlyArray<keyof EstadoOferta>

const json = (v: unknown) => `${JSON.stringify(v, null, 2)}\n`
const jsonl = (vs: unknown[]) => `${vs.map((v) => JSON.stringify(v)).join('\n')}\n`
const mesDe = (iso: string) => iso.slice(0, 7)
const ZERO: ContagemLoja = { ok: 0, erros: 0, bloqueios: 0 }

function estadoPublico(e: EstadoInterno): EstadoOferta {
  const r: Record<string, unknown> = {}
  for (const c of CAMPOS_ESTADO) if (e[c] !== undefined) r[c] = e[c]
  return r as EstadoOferta
}

export function montarPublicacao(d: DadosPublicacao, ofertasExistentes: Set<string>, agora: Date): Record<string, string> {
  const publicadoEm = agora.toISOString()
  const ficheiros: Record<string, string> = {}

  ficheiros['dados/precos/atual.json'] = json(
    d.estados
      .filter((e) => ofertasExistentes.has(e.ofertaId))
      .sort((a, b) => a.ofertaId.localeCompare(b.ofertaId))
      .map(estadoPublico),
  )

  const lojas = [...d.lojas].sort((a, b) => a.lojaId.localeCompare(b.lojaId))
  const contagem = (lojaId: string) => d.contagens[lojaId] ?? ZERO
  ficheiros['dados/precos/recolha.json'] = json({
    publicadoEm,
    ...(d.cicloIniciadoEm ? { cicloIniciadoEm: d.cicloIniciadoEm } : {}),
    ...(d.cicloTerminadoEm ? { cicloTerminadoEm: d.cicloTerminadoEm } : {}),
    lojas: lojas.map((l) => {
      const { ok, erros, bloqueios, ultimoErro } = contagem(l.lojaId)
      const pausada = l.pausadaAte !== undefined && Date.parse(l.pausadaAte) > agora.getTime()
      const motivo = ultimoErro ?? (pausada ? l.motivoPausa : undefined)
      return {
        lojaId: l.lojaId,
        estado: l.revisao ? 'revisao' : pausada ? 'pausada' : 'ativa',
        ...(pausada ? { pausadaAte: l.pausadaAte } : {}),
        ok,
        erros,
        bloqueios,
        ...(motivo ? { ultimoErro: motivo } : {}),
      }
    }),
  })

  // Histórico: um ficheiro por mês, por ordem cronológica. Inclui ofertas que entretanto saíram (é história).
  const porMes = new Map<string, Episodio[]>()
  for (const e of d.episodios) {
    const lista = porMes.get(mesDe(e.desde)) ?? []
    lista.push(e)
    porMes.set(mesDe(e.desde), lista)
  }
  for (const [mes, episodios] of porMes) {
    ficheiros[`dados/precos/historico/${mes}.jsonl`] = jsonl(
      episodios
        .sort((a, b) => a.desde.localeCompare(b.desde) || a.ofertaId.localeCompare(b.ofertaId))
        .map((e) => ({
          ofertaId: e.ofertaId,
          desde: e.desde,
          ...(e.precoCentimos !== undefined ? { precoCentimos: e.precoCentimos } : {}),
          disponibilidade: e.disponibilidade,
        })),
    )
  }

  if (d.cicloIniciadoEm) {
    const linha = {
      cicloIniciadoEm: d.cicloIniciadoEm,
      publicadoEm,
      paginas: d.paginas,
      lojas: lojas.map((l) => {
        const { ok, erros, bloqueios } = contagem(l.lojaId)
        return { lojaId: l.lojaId, ok, erros, bloqueios }
      }),
    }
    const anterior = d.execucoesDoMes?.trimEnd()
    ficheiros[`dados/execucoes/${mesDe(publicadoEm)}.jsonl`] = `${anterior ? `${anterior}\n` : ''}${JSON.stringify(linha)}\n`
  }

  if (d.resultados.length > 0) {
    ficheiros['dados/descoberta/resultado.json'] = json(
      [...d.resultados].sort((a, b) => a.perfumeId.localeCompare(b.perfumeId) || a.url.localeCompare(b.url)),
    )
  }
  return ficheiros
}
