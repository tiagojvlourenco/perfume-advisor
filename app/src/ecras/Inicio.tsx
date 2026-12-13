import { Ecra } from '../componentes/Ecra'
import { EstadoVazio } from '../componentes/EstadoVazio'
import { useCatalogo } from '../dados/ContextoCatalogo'

export default function Inicio() {
  const c = useCatalogo()

  return (
    <Ecra titulo="Início">
      {'estado' in c && <p className="mt-4 text-texto-suave" aria-busy="true">A carregar o catálogo…</p>}
      {/* Sem dados (primeira abertura sem rede), o aviso da FaixaLigacao basta. */}
      {'catalogo' in c &&
        (c.catalogo.perfumes.length === 0 ? (
          <EstadoVazio
            titulo="Ainda não há perfumes no catálogo."
            texto="Cada perfume só entra depois de verificado, com a fonte de cada informação."
          />
        ) : (
          <p className="mt-4 text-texto-suave">
            {c.catalogo.perfumes.length} {c.catalogo.perfumes.length === 1 ? 'perfume' : 'perfumes'} no catálogo
          </p>
        ))}
    </Ecra>
  )
}
