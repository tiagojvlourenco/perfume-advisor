import { Ecra } from '../componentes/Ecra'
import { EstadoVazio } from '../componentes/EstadoVazio'

export default function Inicio() {
  return (
    <Ecra titulo="Início">
      <EstadoVazio
        titulo="Ainda não há perfumes no catálogo."
        texto="Cada perfume só entra depois de verificado, com a fonte de cada informação."
      />
    </Ecra>
  )
}
