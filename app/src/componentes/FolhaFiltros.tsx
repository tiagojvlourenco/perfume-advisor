import { useEffect, useId, useRef, type RefObject } from 'react'
import type { Faceta, Filtros } from '@core/catalogo/filtros'

export interface GrupoFiltro {
  faceta: Faceta
  titulo: string
  opcoes: Array<{ valor: string; rotulo: string }>
}

/** Folha por cima do ecrã com as facetas; cada opção mostra quantos perfumes ficariam. */
export function FolhaFiltros({
  grupos,
  filtros,
  contagens,
  resultados,
  aoMudar,
  aoLimpar,
  aoFechar,
  regresso,
}: {
  grupos: GrupoFiltro[]
  filtros: Filtros
  contagens: Record<Faceta, Map<string, number>>
  resultados: number
  aoMudar: (faceta: Faceta, valor: string, marcado: boolean) => void
  aoLimpar: () => void
  aoFechar: () => void
  regresso: RefObject<HTMLElement | null>
}) {
  const titulo = useRef<HTMLHeadingElement>(null)
  const idTitulo = useId()

  useEffect(() => {
    titulo.current?.focus()
    const voltar = regresso.current
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') aoFechar()
    }
    window.addEventListener('keydown', tecla)
    return () => {
      window.removeEventListener('keydown', tecla)
      voltar?.focus()
    }
  }, [aoFechar, regresso])

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center md:items-stretch md:justify-end">
      <div className="absolute inset-0 bg-texto/30 backdrop-blur-[2px]" onClick={aoFechar} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={idTitulo}
        className="relative flex max-h-[85dvh] w-full flex-col rounded-t-3xl border border-linha bg-fundo pb-[env(safe-area-inset-bottom)] md:max-h-none md:w-96 md:rounded-none md:rounded-l-3xl md:pb-0"
      >
        <div className="flex items-center justify-between border-b border-linha px-5 py-4">
          <h2 id={idTitulo} ref={titulo} tabIndex={-1} className="font-titulo text-2xl font-semibold outline-none">
            Filtros
          </h2>
          <button
            type="button"
            onClick={aoFechar}
            className="rounded-full border border-linha px-3.5 py-1.5 text-sm hover:border-dourado"
          >
            Fechar
          </button>
        </div>
        <div className="flex-1 overflow-y-auto overscroll-contain px-5 py-4">
          {grupos.map((g) => (
            <fieldset key={g.faceta} className="mb-6">
              <legend className="mb-2 text-sm tracking-wide text-texto-suave uppercase">{g.titulo}</legend>
              <div className="flex flex-wrap gap-2">
                {g.opcoes.map((o) => {
                  const marcado = filtros[g.faceta].includes(o.valor)
                  const n = contagens[g.faceta].get(o.valor) ?? 0
                  return (
                    <label key={o.valor} className="cursor-pointer has-disabled:cursor-not-allowed">
                      <input
                        type="checkbox"
                        checked={marcado}
                        disabled={!marcado && n === 0}
                        onChange={(e) => aoMudar(g.faceta, o.valor, e.target.checked)}
                        className="peer sr-only"
                      />
                      <span className="block rounded-full border border-linha px-3 py-1.5 text-sm transition-colors duration-200 peer-checked:border-texto peer-checked:bg-texto peer-checked:text-fundo peer-focus-visible:ring-2 peer-focus-visible:ring-dourado peer-disabled:opacity-40">
                        {o.rotulo} <span className="text-[0.85em] opacity-70">({n})</span>
                      </span>
                    </label>
                  )
                })}
              </div>
            </fieldset>
          ))}
        </div>
        <div className="flex items-center justify-between gap-3 border-t border-linha px-5 py-4">
          <button type="button" onClick={aoLimpar} className="text-sm text-texto-suave underline-offset-4 hover:underline">
            Limpar filtros
          </button>
          <button
            type="button"
            onClick={aoFechar}
            className="rounded-full bg-texto px-5 py-2.5 text-sm text-fundo"
          >
            Ver {resultados} {resultados === 1 ? 'perfume' : 'perfumes'}
          </button>
        </div>
      </div>
    </div>
  )
}
