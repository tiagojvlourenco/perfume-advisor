import { Link } from 'react-router'
import { Ecra } from '../componentes/Ecra'

export default function NaoEncontrado() {
  return (
    <Ecra titulo="Página não encontrada">
      <p className="mt-4 text-texto-suave">Este endereço não corresponde a nenhum ecrã da app.</p>
      <Link to="/" className="mt-6 inline-block border-b border-dourado pb-0.5 text-dourado">
        Voltar ao Início
      </Link>
    </Ecra>
  )
}
