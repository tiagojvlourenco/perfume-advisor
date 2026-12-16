// Memória do serviço entre execuções (D1). Não é a fonte da verdade publicada: essa é o repositório.
import type { Candidato, Episodio, ResultadoDescoberta } from '../../core/dados/esquemas'
import type { VarianteAlvo } from '../../core/precos/confirmar'
import type { EstadoInterno } from '../../core/precos/tentativa'

export interface OfertaRecolha {
  ofertaId: string
  lojaId: string
  perfumeId: string
  url: string
  alvo: VarianteAlvo
}

export interface LojaRecolha {
  lojaId: string
  ativa: boolean
  intervaloHoras: number
  /** Em pausa (bloqueio, robots.txt ilegível ou pausa marcada em lojas.json) até esta data. */
  pausadaAte?: string
  /** Porque está em pausa, para a gestão («bloqueado (HTTP 403)», «robots.txt indisponível (HTTP 503)»). */
  motivoPausa?: string
  /** «Precisa de revisão»: três erros de leitura seguidos. */
  revisao: boolean
  errosLeituraSeguidos: number
}

export interface Controlo {
  sincronizadoEm?: string
  catalogoGeradoEm?: string
  candidatosAssinatura?: string
  revisaoLimpaEm?: string
  publicadoEm?: string
  cicloIniciadoEm?: string
  ultimaObservacaoEm?: string
  pedidoManualEm?: string
  pedidoManualPerfumeEm?: Record<string, string>
  /** Assinatura das lojas e ofertas sincronizadas: só se reescreve a configuração quando muda. */
  configuracaoAssinatura?: string
  /** Páginas pedidas às lojas desde `cicloIniciadoEm`. */
  paginasNoCiclo?: number
  /** Modo de teste: lote em curso (se a execução for interrompida, fica registado como interrompido). */
  sondaEmCurso?: { lote: number; inicio: string }
  sondaPublicadaEm?: string
}

export interface CopiaRobots {
  texto: string
  lidoEm: string
  /** Falso quando o robots.txt não pôde ser lido (5xx ou falha): a loja fica bloqueada até à cópia seguinte. */
  disponivel: boolean
}

export interface ContagemLoja {
  ok: number
  erros: number
  bloqueios: number
  ultimoErro?: string
}

export interface ArmazemRecolha {
  preparar(): Promise<void>
  lerControlo(): Promise<Controlo>
  guardarControlo(c: Partial<Controlo>): Promise<void>
  substituirConfiguracao(lojas: LojaRecolha[], ofertas: OfertaRecolha[]): Promise<void>
  ofertasDevidas(agora: Date, limite: number): Promise<Array<OfertaRecolha & { estado?: EstadoInterno }>>
  guardarTentativa(ofertaId: string, estado: EstadoInterno, episodio?: Episodio): Promise<void>
  lojas(): Promise<LojaRecolha[]>
  estadoLoja(lojaId: string): Promise<LojaRecolha | undefined>
  guardarLoja(l: LojaRecolha): Promise<void>
  robots(lojaId: string): Promise<CopiaRobots | undefined>
  guardarRobots(lojaId: string, r: CopiaRobots): Promise<void>
  /** Estados, lojas e contagens do ciclo, e os episódios com `desde` a partir de `episodiosDesde` (todos, sem data). */
  paraPublicar(episodiosDesde?: string): Promise<{
    estados: EstadoInterno[]
    episodios: Episodio[]
    lojas: LojaRecolha[]
    contagens: Record<string, ContagemLoja>
  }>
  marcarPedidoManual(agora: Date, perfumeId?: string): Promise<void>
  /** Preço por ml (cêntimos) das ofertas destas variantes com um preço válido, para detetar anomalias. */
  precosPorMl(alvoIds: string[]): Promise<Array<{ ofertaId: string; alvoId: string; porMl: number }>>
  contarOfertas(perfumeId?: string): Promise<number>
  substituirCandidatos(c: Candidato[]): Promise<void>
  candidatoDevido(agora: Date): Promise<Candidato | undefined>
  guardarResultadoCandidato(r: ResultadoDescoberta): Promise<void>
  resultadosCandidatos(): Promise<ResultadoDescoberta[]>
  guardarSonda(linha: object): Promise<void>
  lerSonda(): Promise<object[]>
}

/** Uma loja aceita pedidos agora? */
export const lojaDisponivel = (l: LojaRecolha, agora: Date): boolean =>
  l.ativa && !l.revisao && !(l.pausadaAte && Date.parse(l.pausadaAte) > agora.getTime())
