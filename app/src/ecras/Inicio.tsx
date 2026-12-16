import { useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { ROTULO_CONCENTRACAO, ROTULO_FORMATO } from '@core/catalogo/rotulos'
import type { CatalogoPublicado } from '@core/dados/esquemas'
import { formatarPreco, formatarVariacao } from '@core/formatacao'
import { descidas } from '@core/precos/vista'
import { AvisoPrecosParados } from '../componentes/AvisoPrecosParados'
import { Ecra } from '../componentes/Ecra'
import { EstadoVazio } from '../componentes/EstadoVazio'
import { useCatalogo } from '../dados/ContextoCatalogo'

export default function Inicio() {
  const c = useCatalogo()
  const catalogo = 'catalogo' in c ? c.catalogo : undefined
  const agora = useMemo(() => new Date(), [catalogo])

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
            <AvisoPrecosParados catalogo={c.catalogo} agora={agora} />
            <DescidasDePreco catalogo={c.catalogo} agora={agora} />
            <p className="mt-6 text-texto-suave">
              {c.catalogo.perfumes.length} {c.catalogo.perfumes.length === 1 ? 'perfume' : 'perfumes'} no catálogo
            </p>
          </>
        ))}
    </Ecra>
  )
}

function DescidasDePreco({ catalogo, agora }: { catalogo: CatalogoPublicado; agora: Date }) {
  const lista = descidas(catalogo, agora, 3)
  if (lista.length === 0) return null
  const marcas = new Map(catalogo.marcas.map((m) => [m.id, m.nome]))
  return (
    <section aria-labelledby="inicio-descidas" className="mt-8 rounded-2xl border border-linha bg-superficie px-5 py-4">
      <h2 id="inicio-descidas" className="text-sm tracking-wide text-texto-suave uppercase">
        Descidas de preço
      </h2>
      <ul className="mt-2 divide-y divide-linha">
        {lista.map(({ perfume, variante, linha, percentagem }) => {
          const formato = ROTULO_FORMATO[variante.formato]
          return (
            <li key={variante.id}>
              <Link
                to={`/perfume/${perfume.id}`}
                className="grid grid-cols-[1fr_auto] gap-x-4 py-3 transition-colors duration-200 hover:text-dourado"
              >
                <span className="min-w-0">
                  <span className="block font-medium [overflow-wrap:anywhere]">
                    {marcas.get(perfume.marcaId)} {perfume.nome}
                  </span>
                  <span className="block text-sm text-texto-suave">
                    {`${ROTULO_CONCENTRACAO[perfume.concentracao]} · ${variante.volumeMl} ml${formato ? ` (${formato})` : ''} · ${linha.loja.nome}`}
                  </span>
                </span>
                <span className="text-right tabular-nums">
                  <span className="block font-semibold">{formatarPreco(linha.precoCentimos!)}</span>
                  <span className="block text-sm text-texto-suave">{formatarVariacao(-percentagem)}</span>
                </span>
              </Link>
            </li>
          )
        })}
      </ul>
    </section>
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
