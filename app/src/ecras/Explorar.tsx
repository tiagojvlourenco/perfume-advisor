import { Ecra } from '../componentes/Ecra'
import { EstadoVazio } from '../componentes/EstadoVazio'

export default function Explorar() {
  return (
    <Ecra titulo="Explorar">
      <EstadoVazio
        titulo="A pesquisa e os filtros chegam com o catálogo."
        texto="Vais poder pesquisar por nome, marca e notas olfativas."
      />
    </Ecra>
  )
}
