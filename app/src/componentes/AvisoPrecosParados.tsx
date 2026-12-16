import type { CatalogoPublicado } from '@core/dados/esquemas'
import { formatarDataHora } from '@core/formatacao'
import { precosParados } from '@core/precos/vista'

/** Aviso quando o serviço de recolha não publica preços há mais de 36 h (ou nunca publicou). */
export function AvisoPrecosParados({ catalogo, agora }: { catalogo: CatalogoPublicado; agora: Date }) {
  const parados = precosParados(catalogo, agora)
  if (!parados) return null
  return (
    <p className="mt-4 rounded-xl border border-dourado/50 bg-superficie px-4 py-3 text-sm">
      {parados.desde
        ? `Os preços não são atualizados desde ${formatarDataHora(parados.desde)}.`
        : 'Os preços ainda não foram atualizados.'}
    </p>
  )
}
