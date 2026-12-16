import { useState } from 'react'
import { Link } from 'react-router'
import { Ecra } from '../componentes/Ecra'
import { escolherTema, lerPreferenciaTema, type PreferenciaTema } from '../tema'

const OPCOES: ReadonlyArray<{ valor: PreferenciaTema; rotulo: string }> = [
  { valor: 'automatico', rotulo: 'Automático' },
  { valor: 'claro', rotulo: 'Claro' },
  { valor: 'escuro', rotulo: 'Escuro' },
]

export default function Definicoes() {
  const [preferencia, setPreferencia] = useState(lerPreferenciaTema)

  function mudar(valor: PreferenciaTema) {
    setPreferencia(valor)
    escolherTema(valor)
  }

  return (
    <Ecra titulo="Definições">
      <fieldset className="mt-8">
        <legend className="text-sm tracking-wide text-texto-suave uppercase">Tema</legend>
        <div className="mt-3 inline-flex rounded-full border border-linha bg-superficie p-1">
          {OPCOES.map((opcao) => (
            <label key={opcao.valor} className="cursor-pointer">
              <input
                type="radio"
                name="tema"
                value={opcao.valor}
                checked={preferencia === opcao.valor}
                onChange={() => mudar(opcao.valor)}
                className="peer sr-only"
              />
              <span className="block rounded-full px-4 py-1.5 text-sm transition-colors duration-200 peer-checked:bg-texto peer-checked:text-fundo peer-focus-visible:ring-2 peer-focus-visible:ring-dourado">
                {opcao.rotulo}
              </span>
            </label>
          ))}
        </div>
        <p className="mt-3 text-sm text-texto-suave">
          «Automático» segue o modo claro ou escuro do aparelho.
        </p>
      </fieldset>
      <section aria-labelledby="definicoes-precos" className="mt-10">
        <h2 id="definicoes-precos" className="text-sm tracking-wide text-texto-suave uppercase">
          Preços
        </h2>
        <Link to="/gestao" className="mt-3 inline-block border-b border-dourado pb-0.5 text-dourado">
          Gestão da recolha de preços
        </Link>
      </section>
    </Ecra>
  )
}
