import { Ecra } from '../componentes/Ecra'
import { EstadoVazio } from '../componentes/EstadoVazio'

export default function Consultor() {
  return (
    <Ecra titulo="Consultor">
      <EstadoVazio
        titulo="O consultor chega quando houver catálogo."
        texto="Vai responder a pedidos como «um perfume fresco para o verão até 70 €», sempre com base no catálogo e nos preços reais."
      />
    </Ecra>
  )
}
