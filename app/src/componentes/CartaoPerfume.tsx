import { Link } from 'react-router'
import { ROTULO_CONCENTRACAO } from '@core/catalogo/rotulos'
import type { PerfumeVista } from '@core/catalogo/vista'

/**
 * Cartão tipográfico que ocupa o lugar da fotografia (o site é público: não usamos imagens das marcas).
 * Na lista é uma ligação para a ficha; em destaque (na ficha) é só decorativo.
 */
export function CartaoPerfume({ vista, nivel = 'lista' }: { vista: PerfumeVista; nivel?: 'lista' | 'destaque' }) {
  const { perfume, marca } = vista
  const conteudo = (
    <>
      <span className="text-[11px] font-medium tracking-[0.18em] text-texto-suave uppercase">{marca.nome}</span>
      <span
        className={`font-titulo leading-[1.05] font-semibold [overflow-wrap:anywhere] hyphens-auto ${
          nivel === 'destaque' ? 'text-2xl md:text-4xl' : 'text-2xl'
        }`}
      >
        {perfume.nome}
      </span>
      <span className="flex items-center gap-2 text-xs text-texto-suave">
        <span aria-hidden="true" className="h-px w-5 bg-dourado" />
        {ROTULO_CONCENTRACAO[perfume.concentracao]}
      </span>
    </>
  )
  const forma =
    'flex aspect-[4/5] flex-col justify-between rounded-2xl border border-linha bg-areia p-4 text-texto'

  if (nivel === 'destaque') {
    return (
      <div aria-hidden="true" className={`${forma} w-36 md:w-full md:max-w-64 md:p-6`}>
        {conteudo}
      </div>
    )
  }
  return (
    <Link
      to={`/perfume/${perfume.id}`}
      className={`${forma} transition-[border-color,transform] duration-200 hover:border-dourado focus-visible:outline-2 focus-visible:outline-dourado active:scale-[0.98]`}
    >
      {conteudo}
    </Link>
  )
}
