// Confirmação de que um tamanho lido numa página é a variante do catálogo: pelo EAN ou, sem ele,
// pelo volume, formato e concentração. Na dúvida, não confirma.
import type { Concentracao, Formato } from '../dados/esquemas'
import type { OfertaLida } from './tipos'

export interface VarianteAlvo {
  id: string
  volumeMl: number
  formato: Formato
  ean?: string
  concentracao: Concentracao
}
export type Confirmacao = { ok: true; oferta: OfertaLida } | { ok: false; motivo: string }

const volumeIgual = (a: number | undefined, b: number) => a !== undefined && Math.abs(a - b) < 0.5

export function confirmarVariante(alvo: VarianteAlvo, lidas: OfertaLida[]): Confirmacao {
  if (alvo.ean) {
    const escolhida = lidas.find((l) => l.ean === alvo.ean)
    if (!escolhida) {
      const outro = lidas.find((l) => l.daLigacao && l.ean)?.ean
      return { ok: false, motivo: outro ? `EAN diferente: ${outro}` : 'a página não indica o EAN' }
    }
    if (escolhida.formato !== alvo.formato) return { ok: false, motivo: `formato diferente: ${escolhida.formato}` }
    if (escolhida.concentracao && escolhida.concentracao !== alvo.concentracao) {
      return { ok: false, motivo: `concentração diferente: ${escolhida.concentracao}` }
    }
    if (escolhida.volumeMl !== undefined && !volumeIgual(escolhida.volumeMl, alvo.volumeMl)) {
      return { ok: false, motivo: `volume diferente: ${escolhida.volumeMl} ml` }
    }
    return { ok: true, oferta: escolhida }
  }

  const candidatas = lidas.filter(
    (l) =>
      l.formato === alvo.formato &&
      volumeIgual(l.volumeMl, alvo.volumeMl) &&
      (l.concentracao === undefined || l.concentracao === alvo.concentracao),
  )
  if (candidatas.length === 1) return { ok: true, oferta: candidatas[0]! }
  if (candidatas.length === 0) return { ok: false, motivo: 'tamanho não encontrado' }
  const daLigacao = candidatas.filter((l) => l.daLigacao)
  if (daLigacao.length === 1) return { ok: true, oferta: daLigacao[0]! }
  return { ok: false, motivo: 'vários produtos possíveis' }
}
