import { formatarDataHora } from '@core/formatacao'
import { useCatalogo } from '../dados/ContextoCatalogo'

/** Diz quando os dados mostrados não são os acabados de obter, e de quando são. */
export function FaixaLigacao() {
  const c = useCatalogo()
  if (!('origem' in c) || c.origem === 'rede') return null

  if (c.origem === 'nenhuma') {
    return (
      <div role="status" className="mb-8 rounded-2xl border border-linha bg-superficie px-6 py-10 text-center">
        <p className="font-titulo text-2xl leading-snug">
          {c.motivo === 'sem_ligacao'
            ? 'Ainda não há dados guardados neste aparelho. Liga-te à internet para os obter.'
            : 'Não foi possível carregar os dados. Tenta novamente mais tarde.'}
        </p>
      </div>
    )
  }

  const data = formatarDataHora(c.obtidoEm)
  return (
    <div role="status" className="mb-6 flex items-center gap-2 rounded-xl bg-areia px-4 py-2.5 text-sm">
      <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-dourado" />
      {c.motivo === 'sem_ligacao'
        ? `Sem ligação — dados de ${data}`
        : `Não foi possível atualizar os dados — a mostrar os de ${data}`}
    </div>
  )
}
