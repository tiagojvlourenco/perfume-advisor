import { Ecra } from '../componentes/Ecra'
import { EstadoVazio } from '../componentes/EstadoVazio'

export default function Favoritos() {
  return (
    <Ecra titulo="Favoritos">
      <EstadoVazio
        titulo="Ainda não tens favoritos."
        texto="Os favoritos ficam guardados neste aparelho."
      />
    </Ecra>
  )
}
