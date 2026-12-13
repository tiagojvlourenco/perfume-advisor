import { Ecra } from '../componentes/Ecra'
import { EstadoVazio } from '../componentes/EstadoVazio'

export default function Colecao() {
  return (
    <Ecra titulo="Coleção">
      <EstadoVazio
        titulo="A tua coleção está vazia."
        texto="Vais poder registar os perfumes que tens, quanto pagaste e a tua avaliação."
      />
    </Ecra>
  )
}
