import { Ecra } from '../componentes/Ecra'
import { EstadoVazio } from '../componentes/EstadoVazio'

export default function Comparar() {
  return (
    <Ecra titulo="Comparar">
      <EstadoVazio
        titulo="A comparação de preços chega com as primeiras lojas."
        texto="Só se comparam produtos iguais: a mesma fragrância, concentração e volume."
      />
    </Ecra>
  )
}
