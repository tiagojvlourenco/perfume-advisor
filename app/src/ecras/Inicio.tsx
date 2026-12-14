import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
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
          <>
            <PesquisaRapida />
            <p className="mt-4 text-texto-suave">
              {c.catalogo.perfumes.length} {c.catalogo.perfumes.length === 1 ? 'perfume' : 'perfumes'} no catálogo
            </p>
          </>
        ))}
    </Ecra>
  )
}

function PesquisaRapida() {
  const [termo, setTermo] = useState('')
  const navigate = useNavigate()

  function procurar(e: FormEvent) {
    e.preventDefault()
    const q = termo.trim()
    navigate(q ? { pathname: '/explorar', search: `?${new URLSearchParams({ q })}` } : '/explorar')
  }

  return (
    <form role="search" onSubmit={procurar} className="mt-6">
      <input
        type="search"
        aria-label="Pesquisar perfumes"
        placeholder="Pesquisar por nome, marca ou nota"
        value={termo}
        onChange={(e) => setTermo(e.target.value)}
        enterKeyHint="search"
        autoComplete="off"
        className="w-full rounded-full border border-linha bg-superficie px-5 py-3 text-[16px] outline-none placeholder:text-texto-suave focus:border-dourado"
      />
    </form>
  )
}
