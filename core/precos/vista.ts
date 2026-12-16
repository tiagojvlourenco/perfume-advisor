// Estados visíveis dos preços, melhor preço, descidas e histórico. Tudo é calculado no aparelho a partir
// das datas e da hora atual, por isso dados guardados para uso sem rede nunca parecem mais recentes.
import type {
  CatalogoPublicado,
  Episodio,
  EstadoOferta,
  Loja,
  Oferta,
  Perfume,
  PrecoManual,
  Variante,
} from '../dados/esquemas'

export type EstadoVisivel =
  | 'atualizado'
  | 'desatualizado'
  | 'indisponivel'
  | 'erro'
  | 'nao_verificada'
  | 'manual'
  | 'sem_dados'

export interface LinhaPreco {
  oferta: Oferta
  loja: Loja
  estado: EstadoVisivel
  precoCentimos?: number
  precoPorMlCentimos?: number
  data?: string
  motivo?: string
  /** Só verdadeiro para linhas que podem ser o melhor preço. */
  conta: boolean
}

export interface PrecosVariante {
  variante: Variante
  linhas: LinhaPreco[]
  melhor?: LinhaPreco
}

const HORA = 3_600_000
const VALIDADE_MANUAL_MS = 7 * 24 * HORA
const LIMITE_PARADOS_MS = 36 * HORA
const DIAS_MINIMO = 90

const MOTIVOS: Record<string, string> = {
  bloqueado: 'a loja recusou o pedido',
  erro_leitura: 'não foi possível ler o preço',
  anomalia: 'preço invulgar, a confirmar',
}

function motivoDoErro(e: EstadoOferta): string {
  if (e.ultimoEstado === 'erro_http') {
    return e.codigoHttp === 404 || e.codigoHttp === 410 ? 'a página deixou de existir' : 'a página não respondeu'
  }
  return MOTIVOS[e.ultimoEstado ?? ''] ?? 'erro na consulta'
}

export function linhaDePreco(
  oferta: Oferta,
  loja: Loja,
  volumeMl: number,
  e: EstadoOferta | undefined,
  manual: PrecoManual | undefined,
  agora: Date,
): LinhaPreco {
  const linha = (estado: EstadoVisivel, precoCentimos?: number, data?: string, motivo?: string): LinhaPreco => ({
    oferta,
    loja,
    estado,
    precoCentimos,
    precoPorMlCentimos: precoCentimos !== undefined ? precoCentimos / volumeMl : undefined,
    data,
    motivo,
    conta: estado === 'atualizado' && oferta.confirmadaPor !== undefined && precoCentimos !== undefined,
  })
  const okEm = e?.ultimaVerificacaoOkEm

  if (manual && (!okEm || Date.parse(manual.registadoEm) > Date.parse(okEm))) {
    if (agora.getTime() - Date.parse(manual.registadoEm) > VALIDADE_MANUAL_MS) {
      return linha('desatualizado', manual.precoCentimos, manual.registadoEm)
    }
    return linha(manual.disponibilidade === 'esgotado' ? 'indisponivel' : 'manual', manual.precoCentimos, manual.registadoEm)
  }

  if (loja.conector === 'pagina_produto' && !loja.termos) {
    return linha('nao_verificada', undefined, undefined, 'termos da loja por rever')
  }
  if (!oferta.confirmadaPor) return linha('nao_verificada', undefined, undefined, 'ligação por confirmar')
  if (e?.ultimoEstado === 'variante_nao_confirmada') {
    return linha('nao_verificada', undefined, undefined, e.ultimoErro ?? 'a página mostra outro produto')
  }

  if (!e) return linha('sem_dados')
  if (e.ultimoEstado && e.ultimoEstado !== 'ok') return linha('erro', e.precoCentimos, okEm, motivoDoErro(e))
  if (!okEm) return linha('sem_dados')
  if (agora.getTime() - Date.parse(okEm) > 1.5 * loja.intervaloHoras * HORA) {
    return linha('desatualizado', e.precoCentimos, okEm)
  }
  if (e.disponibilidade === 'esgotado') return linha('indisponivel', e.precoCentimos, okEm)
  return linha('atualizado', e.precoCentimos, okEm)
}

function melhorDe(linhas: LinhaPreco[]): LinhaPreco | undefined {
  return linhas
    .filter((l) => l.conta)
    .sort(
      (a, b) =>
        a.precoCentimos! - b.precoCentimos! ||
        Date.parse(b.data ?? '0') - Date.parse(a.data ?? '0') ||
        a.oferta.id.localeCompare(b.oferta.id),
    )[0]
}

/** Índices do catálogo, para não percorrer as listas em cada linha. */
function indices(c: CatalogoPublicado) {
  const lojas = new Map(c.lojas.map((l) => [l.id, l]))
  const estados = new Map(c.precosAtuais.map((e) => [e.ofertaId, e]))
  const manuais = new Map<string, PrecoManual>()
  for (const m of c.precosManuais) {
    const atual = manuais.get(m.ofertaId)
    if (!atual || Date.parse(m.registadoEm) > Date.parse(atual.registadoEm)) manuais.set(m.ofertaId, m)
  }
  const ofertasPorVariante = new Map<string, Oferta[]>()
  for (const o of c.ofertas) ofertasPorVariante.set(o.varianteId, [...(ofertasPorVariante.get(o.varianteId) ?? []), o])
  return { lojas, estados, manuais, ofertasPorVariante }
}

function precosDeVariantes(c: CatalogoPublicado, p: Perfume, agora: Date, ix = indices(c)): PrecosVariante[] {
  return p.variantes.map((variante) => {
    const linhas = (ix.ofertasPorVariante.get(variante.id) ?? [])
      .flatMap((o) => {
        const loja = ix.lojas.get(o.lojaId)
        return loja ? [linhaDePreco(o, loja, variante.volumeMl, ix.estados.get(o.id), ix.manuais.get(o.id), agora)] : []
      })
      .sort(
        (a, b) =>
          Number(b.conta) - Number(a.conta) ||
          (a.precoCentimos ?? Infinity) - (b.precoCentimos ?? Infinity) ||
          a.loja.nome.localeCompare(b.loja.nome, 'pt'),
      )
    return { variante, linhas, melhor: melhorDe(linhas) }
  })
}

export function precosDoPerfume(c: CatalogoPublicado, perfumeId: string, agora: Date): PrecosVariante[] {
  const p = c.perfumes.find((x) => x.id === perfumeId)
  return p ? precosDeVariantes(c, p, agora) : []
}

export function descidas(
  c: CatalogoPublicado,
  agora: Date,
  limite: number,
): Array<{ perfume: Perfume; variante: Variante; linha: LinhaPreco; anteriorCentimos: number; percentagem: number }> {
  const ix = indices(c)
  const resultado: Array<{ perfume: Perfume; variante: Variante; linha: LinhaPreco; anteriorCentimos: number; percentagem: number }> = []
  for (const perfume of c.perfumes) {
    for (const { variante, linhas } of precosDeVariantes(c, perfume, agora, ix)) {
      const comDescida = linhas.filter((l) => {
        const anterior = ix.estados.get(l.oferta.id)?.precoAnteriorCentimos
        return l.conta && anterior !== undefined && anterior > l.precoCentimos!
      })
      const linha = melhorDe(comDescida)
      if (!linha) continue
      const anteriorCentimos = ix.estados.get(linha.oferta.id)!.precoAnteriorCentimos!
      const percentagem = ((anteriorCentimos - linha.precoCentimos!) / anteriorCentimos) * 100
      resultado.push({ perfume, variante, linha, anteriorCentimos, percentagem })
    }
  }
  return resultado.sort((a, b) => b.percentagem - a.percentagem).slice(0, limite)
}

export function historicoDaVariante(
  c: CatalogoPublicado,
  varianteId: string,
  agora: Date,
): { mudancas: Episodio[]; minimo90Dias?: Episodio & { precoCentimos: number } } {
  const ofertas = new Set(c.ofertas.filter((o) => o.varianteId === varianteId).map((o) => o.id))
  const mudancas = c.historicoPrecos
    .filter((e) => ofertas.has(e.ofertaId))
    .sort((a, b) => Date.parse(a.desde) - Date.parse(b.desde))
  const inicio = agora.getTime() - DIAS_MINIMO * 24 * HORA
  // Conta cada episódio que vigorou dentro do período: os que começaram nele e, de cada oferta,
  // o último que começou antes (ainda vigorava no início do período).
  const vigentes: Episodio[] = []
  for (const id of ofertas) {
    const daOferta = mudancas.filter((e) => e.ofertaId === id)
    const anteriores = daOferta.filter((e) => Date.parse(e.desde) < inicio)
    if (anteriores.length > 0) vigentes.push(anteriores[anteriores.length - 1]!)
    vigentes.push(...daOferta.filter((e) => Date.parse(e.desde) >= inicio))
  }
  const comPreco = vigentes.filter(
    (e): e is Episodio & { precoCentimos: number } => e.precoCentimos !== undefined && e.disponibilidade !== 'esgotado',
  )
  const minimo90Dias = comPreco.sort((a, b) => a.precoCentimos - b.precoCentimos || Date.parse(b.desde) - Date.parse(a.desde))[0]
  return minimo90Dias ? { mudancas, minimo90Dias } : { mudancas }
}

/** Aviso quando o serviço de recolha não publica há mais de 36 h (só se houver ofertas automáticas). */
export function precosParados(c: CatalogoPublicado, agora: Date): { desde?: string } | undefined {
  if (!c.ofertas.some((o) => o.origem === 'automatica')) return undefined
  const publicadoEm = c.recolha.publicadoEm
  if (!publicadoEm) return {}
  return agora.getTime() - Date.parse(publicadoEm) > LIMITE_PARADOS_MS ? { desde: publicadoEm } : undefined
}
