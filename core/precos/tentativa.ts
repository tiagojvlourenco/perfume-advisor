// Registo de cada tentativa de verificação de uma oferta: estado, quarentena de preços invulgares,
// novas tentativas depois de falhas temporárias e episódios de histórico (só com observações válidas).
import type { Episodio, EstadoOferta } from '../dados/esquemas'
import { formatarPreco } from '../formatacao'
import { inicioDoCiclo } from './horario'
import type { OfertaLida } from './tipos'

export interface EstadoInterno extends EstadoOferta {
  quarentenaCentimos?: number
  falhasTemporarias: number
  proximaTentativaEm?: string
}

export type Avaliacao =
  | { tipo: 'ok'; precoCentimos?: number; disponibilidade: OfertaLida['disponibilidade']; eanLido?: string }
  | {
      tipo: 'falha'
      estado: 'erro_http' | 'bloqueado' | 'erro_leitura' | 'variante_nao_confirmada'
      mensagem: string
      codigoHttp?: number
      temporaria: boolean
    }

const PRECO_MINIMO = 100
const PRECO_MAXIMO = 200_000
const MAX_REPETICOES = 2
const ESPERA_REPETICAO_MS = 15 * 60_000

function mediana(valores: number[]): number {
  const v = [...valores].sort((a, b) => a - b)
  const meio = Math.floor(v.length / 2)
  return v.length % 2 === 1 ? v[meio]! : (v[meio - 1]! + v[meio]!) / 2
}

export function registarTentativa(
  anterior: EstadoInterno | undefined,
  ofertaId: string,
  avaliacao: Avaliacao,
  ctx: { agora: Date; volumeMl: number; precosPorMlOutrasLojas: number[] },
): { estado: EstadoInterno; episodio?: Episodio } {
  const agora = ctx.agora.toISOString()
  const base: EstadoInterno = anterior ?? { ofertaId, disponibilidade: 'desconhecido', falhasTemporarias: 0 }
  // As novas tentativas depois de falhas temporárias contam-se por ciclo diário.
  const novoCiclo =
    base.ultimaTentativaEm !== undefined && Date.parse(base.ultimaTentativaEm) < inicioDoCiclo(ctx.agora).getTime()
  const falhasAntes = novoCiclo ? 0 : base.falhasTemporarias

  const falhar = (
    estado: Extract<Avaliacao, { tipo: 'falha' }>['estado'],
    mensagem: string,
    temporaria: boolean,
    codigoHttp?: number,
  ): { estado: EstadoInterno } => {
    const falhas = temporaria ? falhasAntes + 1 : falhasAntes
    return {
      estado: {
        ...base,
        ultimaTentativaEm: agora,
        ultimoEstado: estado,
        ultimoErro: mensagem,
        codigoHttp,
        falhasTemporarias: falhas,
        proximaTentativaEm:
          temporaria && falhas <= MAX_REPETICOES
            ? new Date(ctx.agora.getTime() + ESPERA_REPETICAO_MS).toISOString()
            : undefined,
      },
    }
  }

  if (avaliacao.tipo === 'falha') {
    return falhar(avaliacao.estado, avaliacao.mensagem, avaliacao.temporaria, avaliacao.codigoHttp)
  }

  const preco = avaliacao.precoCentimos
  if (preco === undefined && avaliacao.disponibilidade === 'disponivel') {
    return falhar('erro_leitura', 'a página não indica o preço', false)
  }
  if (preco !== undefined && (preco < PRECO_MINIMO || preco > PRECO_MAXIMO)) {
    return falhar('erro_leitura', `preço fora do intervalo aceite: ${formatarPreco(preco)}`, false)
  }

  const temValido = base.ultimaVerificacaoOkEm !== undefined
  const precoValido = temValido ? base.precoCentimos : undefined
  if (preco !== undefined && base.quarentenaCentimos !== preco) {
    const razao = precoValido !== undefined ? preco / precoValido : 1
    const outras = ctx.precosPorMlOutrasLojas
    const baratoDemais = outras.length >= 2 && preco / ctx.volumeMl < mediana(outras) / 2
    if (razao < 0.5 || razao > 2 || baratoDemais) {
      return {
        estado: {
          ...base,
          ultimaTentativaEm: agora,
          ultimoEstado: 'anomalia',
          ultimoErro: `preço invulgar (${formatarPreco(preco)}), a confirmar na verificação seguinte`,
          codigoHttp: undefined,
          quarentenaCentimos: preco,
          falhasTemporarias: 0,
          proximaTentativaEm: undefined,
        },
      }
    }
  }

  // Esgotado sem preço: guarda-se o último preço válido, mas o episódio regista só a falta de stock.
  const precoGuardado = preco ?? (avaliacao.disponibilidade === 'esgotado' ? precoValido : undefined)
  const mudouPreco = preco !== undefined && precoValido !== undefined && preco !== precoValido
  const estado: EstadoInterno = {
    ofertaId,
    precoCentimos: precoGuardado,
    precoAnteriorCentimos: mudouPreco ? precoValido : base.precoAnteriorCentimos,
    disponibilidade: avaliacao.disponibilidade,
    ultimaTentativaEm: agora,
    ultimaVerificacaoOkEm: agora,
    ultimoEstado: 'ok',
    eanLido: avaliacao.eanLido,
    falhasTemporarias: 0,
  }
  const novoEpisodio =
    !temValido || precoGuardado !== precoValido || avaliacao.disponibilidade !== base.disponibilidade
  const episodio: Episodio | undefined = novoEpisodio
    ? { ofertaId, desde: agora, ...(preco !== undefined ? { precoCentimos: preco } : {}), disponibilidade: avaliacao.disponibilidade }
    : undefined
  return { estado, episodio }
}
